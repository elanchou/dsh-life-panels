import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';

process.env.DSH_HOME = mkdtempSync(join(tmpdir(), 'pa-origin-'));
const { normalizeConfig } = await import('../lib/config.js');
const { controlAuth, createBridge, isSameOriginPage } = await import('../lib/bridge.js');

const req = (headers) => ({ headers });

test('the page header on a loopback host is accepted even without Origin', () => {
  assert.equal(isSameOriginPage(req({ 'x-pa-request': '1', host: '127.0.0.1:50231' })), true);
  assert.equal(isSameOriginPage(req({ 'x-pa-request': '1', host: 'localhost:3080', origin: 'http://localhost:3080' })), true);
});

test('missing header, foreign host or cross-site hints are refused', () => {
  assert.equal(isSameOriginPage(req({ host: '127.0.0.1:1' })), false);
  assert.equal(isSameOriginPage(req({ 'x-pa-request': '1', host: 'evil.example.com' })), false);
  assert.equal(isSameOriginPage(req({ 'x-pa-request': '1', host: '127.0.0.1:1', 'sec-fetch-site': 'cross-site' })), false);
  assert.equal(isSameOriginPage(req({ 'x-pa-request': '1', host: '127.0.0.1:1', origin: 'http://evil.example.com' })), false);
});

test('loopback worker calls reach the bearer check while desktop routes require a DSH peer', () => {
  const request = {
    method: 'POST',
    url: new URL('http://127.0.0.1/livekit-telegram/api/call/start'),
    socket: { remoteAddress: '127.0.0.1' },
    headers: {},
  };
  assert.equal(controlAuth(request), 'anonymous');
  assert.equal(controlAuth({ ...request, headers: { 'x-forwarded-for': '192.0.2.1' } }), 'deny');
  assert.equal(controlAuth({ ...request, socket: { remoteAddress: '192.0.2.1' } }), 'deny');
  assert.equal(controlAuth({ ...request, url: new URL('http://127.0.0.1/livekit-telegram/api/settings') }), 'required');
});

test('only the user is put through, and only with the gateway token', async () => {
  const config = { ...normalizeConfig({ myTelegramId: '200' }) };
  const ctx = { credentials: { resolve: async () => ({ value: 'test-secret' }), describe: async () => ({ configured: true }) } };
  const workers = { snapshot: () => ({ state: 'running' }), page: () => ({ voice: config.incomingVoice }) };
  const bridge = createBridge(ctx, () => config, workers);

  async function post(route, body, headers = { authorization: 'Bearer test-secret' }, method = 'POST') {
    const req = Readable.from([Buffer.from(JSON.stringify(body))]);
    Object.assign(req, { method, url: '/livekit-telegram/api/' + route, socket: { remoteAddress: '127.0.0.1' }, headers });
    const response = {};
    await bridge.handleApi(req, { writeHead(status) { response.status = status; }, end(data) { response.body = JSON.parse(data); } });
    return response;
  }
  const start = (userId, more = {}, headers) => post('call/start', { room: 'r' + userId, userId, ...more }, headers);

  assert.equal((await start(200, {}, { authorization: 'Bearer wrong' })).status, 401);
  assert.deepEqual((await start(100)).body, { allowed: false }, 'a stranger must not reach a page signed in as the user');
  assert.deepEqual((await start(200)).body, { allowed: true, speech: '' });
  assert.deepEqual((await start(200, { outboundId: 'made-up' })).body, { allowed: false });
  const status = (await post('status', {}, {}, 'GET')).body;
  assert.deepEqual(status.activeCalls.map((c) => [c.voice, c.outgoing]), [['muse', false]]);
  await post('call/end', { room: 'r200' });

  const page = { 'x-pa-request': '1', host: '127.0.0.1:1' };
  assert.equal((await post('call/me', {}, { host: '127.0.0.1:1' })).status, 403);
  assert.equal((await post('call/me', { note: '看牙' }, page)).status, 200);
  const { call } = (await post('outbound/claim', {})).body;
  assert.deepEqual((await start(200, { outboundId: call.id })).body, { allowed: true, speech: '你好，看牙。下面为你接通 Muse。' });
  assert.equal((await post('tasks/create', { room: 'r200' })).status, 405, 'calls no longer create anything in DSH');
  config.myTelegramId = '';
  assert.equal((await start(200)).body.allowed, false);
});
