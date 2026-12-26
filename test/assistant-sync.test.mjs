import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { promises as fs } from 'node:fs';

const home = await fs.mkdtemp(path.join(os.tmpdir(), 'assistant-sync-'));
process.env.DSH_HOME = home;
const { exportDoc, importDoc } = await import('../plugins/cloud-sync/assistant.js');

const vault = () => {
  const m = new Map();
  return { m, resolve: async (ref) => (m.has(ref) ? { value: m.get(ref) } : null), set: async (ref, v) => { m.set(ref, v); } };
};
const dir = path.join(home, 'personal-assistant');

test('export carries settings, the credentials the settings point at, and the Telegram session', async () => {
  await fs.mkdir(path.join(dir, 'worker'), { recursive: true });
  await fs.writeFile(path.join(dir, 'settings.json'), JSON.stringify({ myTelegramId: '111', telegramApiIdEnv: 'MY_TG_ID', telegramSession: 'dsh-voice' }));
  await fs.writeFile(path.join(dir, 'worker', 'dsh-voice.session'), Buffer.from([1, 2, 3]));
  const v = vault();
  v.m.set('MY_TG_ID', '1'); v.m.set('TG_API_HASH', 'h'); v.m.set('UNRELATED', 'nope');
  const doc = await exportDoc(v);
  assert.equal(doc.settings.myTelegramId, '111');
  assert.deepEqual(doc.credentials, { MY_TG_ID: '1', TG_API_HASH: 'h' });
  assert.equal(doc.session.data, Buffer.from([1, 2, 3]).toString('base64'));
});

test('import writes files and credentials on a new machine, and never replaces an existing session', async () => {
  const other = await fs.mkdtemp(path.join(os.tmpdir(), 'assistant-sync-b-'));
  process.env.DSH_HOME = other;
  const doc = { version: 1, settings: { myTelegramId: '111' }, credentials: { TG_API_HASH: 'h', 'bad ref': 'x' }, session: { name: 'dsh-voice', data: Buffer.from('abc').toString('base64') } };
  const v = vault();
  const changed = await importDoc(doc, v);
  assert.deepEqual(changed.sort(), ['credential:TG_API_HASH', 'session', 'settings']);
  assert.equal(v.m.get('TG_API_HASH'), 'h');
  assert.equal(v.m.has('bad ref'), false);
  const sessionFile = path.join(other, 'personal-assistant', 'worker', 'dsh-voice.session');
  assert.equal((await fs.readFile(sessionFile)).toString(), 'abc');
  assert.equal((await fs.stat(sessionFile)).mode & 0o077, 0, 'private file mode');
  await fs.writeFile(sessionFile, 'mine');
  doc.session.data = Buffer.from('theirs').toString('base64');
  assert.deepEqual(await importDoc(doc, v), []);
  assert.equal((await fs.readFile(sessionFile)).toString(), 'mine');
});
