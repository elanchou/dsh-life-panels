import { VOICES } from './config.js';
import { createOutbound, buildSpeech } from './outbound.js';
import { createCallMe } from './callme.js';
import { bearerOf, maskPhone, readBody, safeEqual, sendJson } from './util.js';

// The plugin's id, address and file names date from its LiveKit days. They stay, so installed copies keep working.
export const BASE = '/livekit-telegram';
const MAX_EVENTS = 50;
const BRIDGE_TOKEN_REF = 'DSH_VOICE_BRIDGE_TOKEN';

const FORWARD_HEADERS = ['x-forwarded-for', 'forwarded', 'cf-connecting-ip', 'x-real-ip', 'cf-ray'];

const LOOPBACK_HOST = /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/i;
const WORKER_ROUTES = new Set(['call/start', 'call/end', 'outbound/claim', 'outbound/report']);

export function controlAuth(request) {
  const path = request.url.pathname.slice(`${BASE}/api/`.length);
  if (request.method === 'POST' && WORKER_ROUTES.has(path)) {
    return isLocalRequest(request) ? 'anonymous' : 'deny';
  }
  return 'required';
}

/**
 * State-changing calls must come from the DSH page. A browser cannot add a custom header to a cross-site
 * request without a CORS preflight, and this API sends no CORS headers, so the header proves the caller is our own
 * page (or a local script). The Host check blocks DNS rebinding. Origin and Sec-Fetch-Site are not required because
 * some embedded browsers drop them, but when present they must say same-origin.
 */
export function isSameOriginPage(req) {
  if (req.headers['x-pa-request'] !== '1') return false;
  if (!LOOPBACK_HOST.test(String(req.headers.host ?? ''))) return false;
  const site = req.headers['sec-fetch-site'];
  if (typeof site === 'string' && site !== 'same-origin') return false;
  const origin = req.headers.origin;
  if (typeof origin === 'string') {
    try {
      if (new URL(origin).host !== req.headers.host) return false;
    } catch {
      return false;
    }
  }
  return true;
}

/** Status exposes call metadata, so refuse anything that arrived through a tunnel or proxy. */
function isLocalRequest(req) {
  const address = req.socket?.remoteAddress ?? '';
  const loopback = address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1';
  return loopback && !FORWARD_HEADERS.some((name) => req.headers[name] !== undefined);
}

/**
 * Control plane between the Telegram gateway and DSH. The gateway announces calls and is told whether to put them
 * through; the page reads the status, changes settings and asks for a call.
 */
export function createBridge(ctx, getConfig, workers, store) {
  const events = [];
  const log = (kind, detail) => {
    events.unshift({ at: Date.now(), kind, detail });
    if (events.length > MAX_EVENTS) events.length = MAX_EVENTS;
  };
  const outbound = createOutbound(getConfig, log);
  const callMe = createCallMe(outbound, workers);
  const calls = new Map(); // room -> call

  async function bridgeToken() {
    const ref = getConfig().bridgeTokenEnv || BRIDGE_TOKEN_REF;
    return (await ctx.credentials.resolve(ref))?.value;
  }

  async function readJson(req) {
    try {
      return JSON.parse((await readBody(req, 64 * 1024)).toString('utf8') || '{}');
    } catch {
      return undefined;
    }
  }

  async function status() {
    const config = getConfig();
    const ref = config.bridgeTokenEnv || BRIDGE_TOKEN_REF;
    const info = await ctx.credentials.describe(ref);
    return {
      incomingVoice: config.incomingVoice,
      bridgeToken: { ref, configured: info.configured },
      autoStart: config.autoStart,
      gateway: workers.snapshot(),
      page: workers.page(),
      activeCalls: [...calls.values()].map(({ from, startedAt, outgoing, voice }) => ({ from, startedAt, outgoing, voice })),
      outbound: await outbound.snapshot(),
      events,
    };
  }

  async function handleApi(req, res) {
    const url = new URL(req.url ?? '/', 'http://local');
    const route = url.pathname.slice(`${BASE}/api/`.length);
    if (route === 'status' && req.method === 'GET') {
      if (!isLocalRequest(req)) return sendJson(res, 403, { error: 'status is local only' });
      return sendJson(res, 200, await status());
    }
    if (route === 'settings' && req.method === 'GET') {
      if (!isLocalRequest(req)) return sendJson(res, 403, { error: 'settings are local only' });
      const config = getConfig();
      const refs = [
        ['Bridge token', config.bridgeTokenEnv], ['Telegram api_id', config.telegramApiIdEnv], ['Telegram api_hash', config.telegramApiHashEnv],
      ];
      const credentials = [];
      for (const [label, ref] of refs) credentials.push({ label, ref, configured: (await ctx.credentials.describe(ref)).configured });
      return sendJson(res, 200, { values: config, defaults: store.defaults(), credentials });
    }
    if (route === 'settings' && req.method === 'POST') {
      if (!isLocalRequest(req) || !isSameOriginPage(req)) {
        log('error', `settings refused (local=${isLocalRequest(req)}, header=${req.headers['x-pa-request'] ?? 'none'}, origin=${req.headers.origin ?? 'none'}, host=${req.headers.host ?? 'none'})`);
        return sendJson(res, 403, { error: 'forbidden' });
      }
      const body = await readJson(req);
      if (!body || typeof body.values !== 'object' || Array.isArray(body.values)) return sendJson(res, 400, { error: 'values is required' });
      try {
        const result = await store.update(body.values);
        log('settings', result.restart ? 'saved; restarting the gateway' : 'saved');
        if (result.restart) void workers.restart().catch((error) => log('error', `restart failed: ${error?.message ?? error}`));
        return sendJson(res, 200, { ok: true, values: result.values, restarted: result.restart });
      } catch (error) {
        return sendJson(res, 500, { error: `could not save settings: ${error?.message ?? error}` });
      }
    }
    if (route === 'page/setup' && req.method === 'POST') {
      if (!isLocalRequest(req) || !isSameOriginPage(req)) return sendJson(res, 403, { error: 'forbidden' });
      const result = await workers.setupPage();
      return sendJson(res, result.ok ? 200 : 409, result);
    }
    if (route === 'call/me' && req.method === 'POST') {
      if (!isLocalRequest(req) || !isSameOriginPage(req)) {
        log('error', `call/me refused (local=${isLocalRequest(req)}, header=${req.headers['x-pa-request'] ?? 'none'}, origin=${req.headers.origin ?? 'none'}, host=${req.headers.host ?? 'none'})`);
        return sendJson(res, 403, { error: 'forbidden' });
      }
      const body = await readJson(req);
      const result = await callMe(body?.note);
      return sendJson(res, result.ok ? 200 : 409, result);
    }
    if (req.method !== 'POST' || !WORKER_ROUTES.has(route)) return sendJson(res, 405, { error: 'method not allowed' });
    if (!isLocalRequest(req)) return sendJson(res, 403, { error: 'control API is local only' });
    const expected = await bridgeToken();
    if (!expected || !safeEqual(bearerOf(req), expected)) return sendJson(res, 401, { error: 'unauthorized' });
    const body = await readJson(req);
    if (body === undefined) return sendJson(res, 400, { error: 'bad json' });
    const room = String(body.room ?? '');

    if (route === 'outbound/claim') {
      const call = await outbound.claim();
      return sendJson(res, 200, { call: call ?? null });
    }
    if (route === 'outbound/report') {
      return sendJson(res, 200, await outbound.report(String(body.id ?? ''), String(body.outcome ?? 'error'), String(body.detail ?? '')));
    }

    if (route === 'call/start') {
      if (!room) return sendJson(res, 400, { error: 'room is required' });
      const from = `tg:${maskPhone(body.userId)}`;
      const config = getConfig();
      const outboundId = String(body.outboundId ?? '');
      const plan = outboundId ? outbound.current(outboundId) : undefined;
      // The page is signed in as the user, so nobody else is ever put through to it.
      if (!config.myTelegramId || config.myTelegramId !== String(body.userId) || (outboundId && !plan)) {
        log('rejected', `call with ${from}: not your Telegram account`);
        return sendJson(res, 200, { allowed: false });
      }
      const voice = config.incomingVoice;
      calls.set(room, { from, startedAt: Date.now(), outgoing: Boolean(plan), voice });
      log('accepted', `${plan ? 'calling' : 'call from'} ${from} → ${VOICES[voice]}`);
      return sendJson(res, 200, { allowed: true, speech: plan ? buildSpeech(plan.note, VOICES[voice]) : '' });
    }
    if (route === 'call/end') {
      const call = calls.get(room);
      if (calls.delete(room)) log('ended', `call with ${call.from} ended`);
      return sendJson(res, 200, { ok: true });
    }
    return sendJson(res, 404, { error: 'unknown route' });
  }

  return { handleApi, callMe };
}
