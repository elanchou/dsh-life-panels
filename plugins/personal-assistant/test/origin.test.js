import assert from 'node:assert/strict';
import test from 'node:test';
import { Readable } from 'node:stream';
import { controlAuth, createBridge, isSameOriginPage } from '../lib/bridge.js';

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

test('only the callback user with valid worker credentials is routed to Dot', async () => {
  const config = { allowedCallers: ['100', '200'], callbackUser: '200', incomingVoice: 'dot' };
  const ctx = { credentials: { resolve: async () => ({ value: 'test-secret' }) } };
  const bridge = createBridge(ctx, () => config);

  async function call(userId, token = 'test-secret') {
    const req = Readable.from([Buffer.from(JSON.stringify({ room: 'test-room-' + userId, userId }))]);
    req.method = 'POST';
    req.url = '/livekit-telegram/api/call/start';
    req.socket = { remoteAddress: '127.0.0.1' };
    req.headers = { authorization: 'Bearer ' + token };
    const response = {};
    await bridge.handleApi(req, {
      writeHead(status) { response.status = status; },
      end(data) { response.body = JSON.parse(data); },
    });
    return response;
  }

  assert.equal((await call(200, 'wrong')).status, 401);
  assert.equal((await call(300)).body.allowed, false);
  assert.equal((await call(100)).body.voice, 'lucy');
  assert.equal((await call(200)).body.voice, 'dot');
});

test('Muse answers the callback user and nobody else', async () => {
  const config = { allowedCallers: ['100', '200'], callbackUser: '200', incomingVoice: 'muse', language: 'zh', assistantName: 'Lucy' };
  const ctx = { credentials: { resolve: async () => ({ value: 'test-secret' }) } };
  const bridge = createBridge(ctx, () => config);

  async function call(userId, token = 'test-secret') {
    const req = Readable.from([Buffer.from(JSON.stringify({ room: 'test-room-' + userId, userId }))]);
    req.method = 'POST';
    req.url = '/livekit-telegram/api/call/start';
    req.socket = { remoteAddress: '127.0.0.1' };
    req.headers = { authorization: 'Bearer ' + token };
    const response = {};
    await bridge.handleApi(req, {
      writeHead(status) { response.status = status; },
      end(data) { response.body = JSON.parse(data); },
    });
    return response;
  }

  assert.equal((await call(200, 'wrong')).status, 401);
  assert.equal((await call(300)).body.allowed, false);
  assert.deepEqual((await call(100)).body, { allowed: false }, 'an allowed caller must not reach a Muse signed in as somebody else');
  assert.equal((await call(200)).body.voice, 'muse');
  config.incomingVoice = 'lucy';
  assert.equal((await call(100)).body.voice, 'lucy');
});
