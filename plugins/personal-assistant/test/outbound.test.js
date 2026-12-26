import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { normalizeConfig } from '../lib/config.js';
import { buildSpeech, createOutbound } from '../lib/outbound.js';

const make = (raw = {}) => {
  const config = normalizeConfig({ myTelegramId: '111', ...raw });
  return createOutbound(() => config, () => {}, join(mkdtempSync(join(tmpdir(), 'pa-test-')), 'outbound.json'));
};

test('one call at a time goes to the user, with its note', async () => {
  const out = make();
  assert.equal(await out.claim(), undefined);
  assert.equal((await out.request('看牙')).ok, true);
  assert.equal((await out.request('again')).ok, false);
  const call = await out.claim();
  assert.equal(call.userId, '111');
  assert.deepEqual(out.current(call.id), { note: '看牙' });
  assert.equal(out.current('other'), undefined);
  assert.equal(await out.claim(), undefined, 'only one call in flight');
  assert.deepEqual(await out.report('nope', 'answered'), { ok: false });
  await out.report(call.id, 'answered');
  assert.deepEqual((await out.snapshot()).history.map((h) => h.outcome), ['answered']);
  assert.equal((await make({ myTelegramId: '' }).request('x')).ok, false, 'nobody to call');
});

test('a missed call is retried once, an answered or declined call is not', async () => {
  const out = make({ retries: 1 });
  await out.request('x');
  await out.report((await out.claim()).id, 'noanswer');
  assert.equal(await out.claim(Date.now() + 1000), undefined, 'retry waits');
  const retry = await out.claim(Date.now() + 3 * 60_000);
  assert.equal(out.current(retry.id).note, 'x');
  await out.report(retry.id, 'noanswer');
  assert.equal(await out.claim(Date.now() + 10 * 60_000), undefined, 'retries exhausted');
  await out.request('y');
  await out.report((await out.claim()).id, 'declined');
  assert.equal(await out.claim(Date.now() + 10 * 60_000), undefined);
});

test('a gateway that never reports does not block later calls', async () => {
  const out = make({ retries: 0 });
  await out.request('x');
  await out.claim();
  assert.equal(await out.claim(Date.now() + 10 * 60_000), undefined);
  assert.equal((await out.request('y')).ok, true);
});

test('the note is read out in its own language, and nothing without one', () => {
  assert.equal(buildSpeech('看牙。15:00。', 'Muse'), '你好，看牙。15:00。下面为你接通 Muse。');
  assert.equal(buildSpeech('BTC is at 90k.', 'Dot'), 'Hello. BTC is at 90k. Connecting you to Dot.');
  assert.equal(buildSpeech(' ', 'Muse'), '');
});
