import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { promises as fs } from 'node:fs';

const home = await fs.mkdtemp(path.join(os.tmpdir(), 'elans-stack-'));
process.env.DSH_HOME = home;
after(() => fs.rm(home, { recursive: true, force: true }));
const mod = await import('../plugins/elans-stack/index.js');
function register(connection) {
  let route;
  mod.apply({ effect: (f) => f(), tools: { register() {} }, webServer: { register: (d) => { route = d; } }, connection });
  return route;
}

async function request(route, body, peer) {
  const req = { method: 'POST', headers: {}, async *[Symbol.asyncIterator]() { yield JSON.stringify(body); } };
  const reply = {};
  await route.handler(req, {
    writeHead(status) { reply.status = status; },
    end(text) { reply.body = JSON.parse(text); },
  }, peer);
  return reply;
}

test('settings route accepts the authenticated peer supplied by newer DSH hosts', async () => {
  const route = register({});
  const body = { action: 'settings' };
  assert.deepEqual(await request(route, body, { principal: { kind: 'owner' } }), {
    status: 200, body: { ok: true, disabled: [] },
  });
  assert.deepEqual(await request(route, body), {
    status: 401, body: { ok: false, error: 'unauthorized' },
  });
});

test('settings route honors legacy host authentication rejections', async () => {
  const route = register({ requestRejection: () => 403 });
  assert.deepEqual(await request(route, { action: 'settings' }), {
    status: 403, body: { ok: false, error: 'unauthorized' },
  });
});

test('feature switches store a clean list and protect the overview and features tabs', async () => {
  const route = register({ requestRejection: () => null });
  const call = async (body) => (await request(route, body)).body;
  assert.deepEqual((await call({ action: 'settings' })).disabled, []);
  const r = await call({ action: 'set_disabled', disabled: ['market', 'card:weather', 'market', 'bad id!', 7] });
  assert.deepEqual(r.disabled, ['market', 'card:weather', '7']);
  assert.equal((await call({ action: 'set_disabled', disabled: ['elans-features'] })).ok, false);
  assert.equal((await call({ action: 'set_disabled', disabled: 'market' })).ok, false);
  assert.deepEqual((await call({ action: 'settings' })).disabled, ['market', 'card:weather', '7']);
  const saved = JSON.parse(await fs.readFile(path.join(home, 'plugin-data', 'elans-stack.json'), 'utf8'));
  assert.deepEqual(saved.disabled, ['market', 'card:weather', '7']);
  assert.deepEqual((await call({ action: 'set_disabled', disabled: [] })).disabled, []);
});
