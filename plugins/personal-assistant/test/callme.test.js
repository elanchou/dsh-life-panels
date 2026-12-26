import assert from 'node:assert/strict';
import test from 'node:test';
import { createCallMe } from '../lib/callme.js';

test('another plugin can ask for a call only while the phone gateway runs', async () => {
  const asked = [];
  const outbound = { requestManual: async (note, tasks) => { asked.push([note, tasks]); return { ok: true }; } };
  let state = 'stopped';
  const callMe = createCallMe(outbound, { snapshot: () => ({ agent: { state }, gateway: { state } }) });
  assert.equal((await callMe('BTC')).ok, false);
  assert.equal(asked.length, 0, 'nothing is left in the queue to ring hours later');
  state = 'running';
  assert.deepEqual(await callMe('BTC'), { ok: true });
  assert.deepEqual(asked, [['BTC', []]]);
});
