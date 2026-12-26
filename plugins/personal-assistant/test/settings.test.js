import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { normalizeConfig } from '../lib/config.js';
import { createSettingsStore } from '../lib/settings.js';

const make = (saved) => {
  const file = join(mkdtempSync(join(tmpdir(), 'pa-set-')), 'settings.json');
  if (saved) writeFileSync(file, JSON.stringify(saved));
  return { file, store: createSettingsStore(() => normalizeConfig({ myTelegramId: '111' }), file) };
};

test('saved values override the plugin config and persist', async () => {
  const { store, file } = make();
  await store.load();
  assert.equal(store.get().myTelegramId, '111');
  const result = await store.update({ myTelegramId: '222', retries: 50, evil: 1 });
  assert.equal(result.values.myTelegramId, '222');
  assert.equal(result.values.retries, 3);
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), { myTelegramId: '222', retries: 50 });
  assert.equal((await store.update({ myTelegramId: '' })).values.myTelegramId, '', 'an emptied field stays empty');
});

test('a settings file of version 1 is read, and rewritten on the next save', async () => {
  const { store, file } = make({ allowedCallers: ['555', '666'], callbackUser: '666', incomingVoice: 'dot', assistantName: 'Lucy', telegramSession: 'mine' });
  await store.load();
  assert.equal(store.get().myTelegramId, '666');
  assert.equal(store.get().incomingVoice, 'dot');
  assert.equal(store.get().telegramSession, 'mine');
  await store.update({ retries: 2 });
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), { myTelegramId: '666', incomingVoice: 'dot', telegramSession: 'mine', retries: 2 });
});

test('only changes the gateway sees ask for a restart', async () => {
  const { store } = make();
  assert.equal((await store.update({ retries: 3 })).restart, false);
  assert.equal((await store.update({ incomingVoice: 'dot' })).restart, true);
  assert.equal((await store.update({ incomingVoice: 'dot' })).restart, false);
});
