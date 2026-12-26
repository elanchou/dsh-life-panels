import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeConfig } from '../lib/config.js';

test('defaults apply and bad values are coerced', () => {
  const c = normalizeConfig({ myTelegramId: ' 123456 ', retries: 99, ringTimeoutSeconds: 1, incomingVoice: 'siri', evil: 1 });
  assert.equal(c.myTelegramId, '123456');
  assert.equal(c.retries, 3);
  assert.equal(c.ringTimeoutSeconds, 15);
  assert.equal(c.incomingVoice, 'muse');
  assert.equal('evil' in c, false);
  assert.equal(normalizeConfig({ myTelegramId: '@me' }).myTelegramId, '');
  assert.equal(normalizeConfig({ incomingVoice: 'dot' }).incomingVoice, 'dot');
});

test('settings of version 1 keep the account that was called back', () => {
  assert.equal(normalizeConfig({ allowedCallers: ['111', '222'], callbackUser: '222' }).myTelegramId, '222');
  assert.equal(normalizeConfig({ allowedCallers: ['111', '222'], callbackUser: '999' }).myTelegramId, '111');
  assert.equal(normalizeConfig({ allowedCallers: [], incomingVoice: 'lucy' }).myTelegramId, '');
  assert.equal(normalizeConfig({ incomingVoice: 'lucy' }).incomingVoice, 'muse');
  assert.equal(normalizeConfig({ allowedCallers: ['111'], myTelegramId: '333' }).myTelegramId, '333');
});
