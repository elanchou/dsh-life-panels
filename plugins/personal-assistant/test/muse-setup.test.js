import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

process.env.DSH_HOME = mkdtempSync(join(tmpdir(), 'pa-muse-'));
const { WORKER_DIR } = await import('../lib/paths.js');
const { createWorkers } = await import('../lib/workers.js');
const { normalizeConfig } = await import('../lib/config.js');

const known = { DSH_VOICE_BRIDGE_TOKEN: 'b', TG_API_ID: '1', TG_API_HASH: 'h' };
const ctx = { credentials: { resolve: async (ref) => ({ value: known[ref] }) }, webServer: { getOrigin: () => 'http://127.0.0.1:1' } };
let incomingVoice = 'muse';
const workers = createWorkers(ctx, () => normalizeConfig({ incomingVoice, autoStart: true }));
const until = async (check) => { for (let i = 0; i < 200 && !check(); i += 1) await new Promise((r) => setTimeout(r, 25)); assert.ok(check()); };

/** Stands in for the gateway's Python: knows playwright, and "setup" does what the given line says. */
function python(setup) {
  mkdirSync(join(WORKER_DIR, '.venv', 'bin'), { recursive: true });
  const file = join(WORKER_DIR, '.venv', 'bin', 'python');
  writeFileSync(file, `#!/bin/sh\ncase "$1 $2" in\n  "-c "*) echo ready;;\n  "muse_voice.py --setup") ${setup};;\nesac\n`);
  chmodSync(file, 0o755);
}

test('the setup button reports a missing environment, a failure and success', async () => {
  assert.equal((await workers.setupPage()).ok, false);
  python('echo "The Chrome window was closed before setup finished." >&2; exit 1');
  assert.equal((await workers.setupPage()).ok, true);
  assert.equal(workers.page().running, true);
  await until(() => !workers.page().running);
  assert.deepEqual(workers.page(), { voice: 'muse', ready: false, running: false, error: 'The Chrome window was closed before setup finished.', state: '' });
  python('echo "{}" > muse-target.json');
  await workers.setupPage();
  await until(() => !workers.page().running);
  assert.deepEqual(workers.page(), { voice: 'muse', ready: true, running: false, error: '', state: '' });
  incomingVoice = 'dot';
  assert.equal(workers.page().ready, false, 'each page has its own sign-in');
  incomingVoice = 'muse';
});

test('the page state comes from the running gateway only', async () => {
  python('exit 0');
  const file = join(WORKER_DIR, '.venv', 'bin', 'python');
  writeFileSync(file, `#!/bin/sh\ncase "$1" in\n  -c) echo ready;;\n  telegram_gateway.py) printf '{"voice":"%s","state":"hidden"}' "$INCOMING_VOICE" > voice-state.json; exec sleep 30;;\nesac\n`);
  const session = join(WORKER_DIR, `${normalizeConfig({}).telegramSession}.session`);
  writeFileSync(session, '');
  try {
    workers.start();
    await until(() => workers.page().state);
    assert.equal(workers.page().state, 'hidden');
    incomingVoice = 'dot';
    assert.equal(workers.page().state, '', 'the state of the other page does not count');
    incomingVoice = 'muse';
  } finally {
    await workers.stop();
    rmSync(session);
  }
  assert.equal(workers.page().state, '', 'nor does what a stopped gateway left behind');
});

test('the gateway says what it is waiting for', async () => {
  try {
    workers.start();
    await until(() => workers.snapshot().reason);
    assert.match(workers.snapshot().reason, /Telegram login required/);
    delete known.TG_API_ID;
    await workers.restart();
    await until(() => workers.snapshot().reason);
    assert.equal(workers.snapshot().reason, 'missing credentials: TG_API_ID');
  } finally {
    await workers.stop();
  }
});
