// The Today overview and the TV player, rendered from the built bundles against a scripted host.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { miniReact, loadClient, text, find } from './helpers/mini-react.mjs';

const replies = {}; // "plugin:action" -> value | function(body)
const sent = [];
const never = () => new Promise(() => {});
globalThis.fetch = async (url, init) => {
  const id = String(url).split('/')[2]; const body = JSON.parse(init.body);
  sent.push([id, body]);
  const r = replies[id + ':' + body.action];
  if (r === undefined) return { ok: false, status: 404, json: async () => ({ ok: false, error: 'not found' }) };
  const data = await (typeof r === 'function' ? r(body) : r);
  return { ok: true, status: 200, json: async () => data };
};
globalThis.setInterval = () => 0;
globalThis.clearInterval = () => {};
globalThis.localStorage = { _m: {}, getItem(k) { return this._m[k] ?? null; }, setItem(k, v) { this._m[k] = String(v); } };
const videos = [];
globalThis.document = {
  hidden: false, head: { appendChild() {} }, addEventListener() {}, removeEventListener() {},
  createElement() {
    const v = { style: {}, on: {}, paused: true, addEventListener(k, f) { v.on[k] = f; }, removeAttribute() {}, load() {}, play() { v.paused = false; return Promise.resolve(); }, pause() { v.paused = true; } };
    videos.push(v); return v;
  },
};
globalThis.window = globalThis;
globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
const streams = []; const players = [];
globalThis.Hls = class {
  static isSupported() { return true; }
  static Events = { ERROR: 'e', MANIFEST_PARSED: 'm' }; static ErrorDetails = { MANIFEST_LOAD_ERROR: 'x', MANIFEST_LOAD_TIMEOUT: 'y' }; static ErrorTypes = { NETWORK_ERROR: 'n', MEDIA_ERROR: 'md' };
  constructor() { this.h = {}; players.push(this); }
  on(k, f) { this.h[k] = f; } loadSource(u) { streams.push(decodeURIComponent(u.split('u=')[1])); } attachMedia() {} destroy() {} startLoad() {}
};
const nap = () => new Promise((r) => setTimeout(r, 15));
const fatal = () => players.at(-1).h.e(null, { fatal: true, type: 'n', details: 'x', response: { code: 404, text: 'gone' } });

const ui = miniReact();
const opened = [];
const tv = loadClient('iptv', ui.React, ui.errors, opened);
const hub = loadClient('elans-stack', ui.React, ui.errors, opened);
after(() => { tv.dispose(); hub.dispose(); });
const root = ui.h((p) => window.__lifeSuite.panels['elans-overview'].render(p), {});

const today = new Date(); const iso = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
Object.assign(replies, {
  'elans-stack:settings': { ok: true, disabled: [] },
  'elans-stack:weather': never,
  'calendar-reminders:list': { ok: true, today: iso, items: [{ id: 'u', title: '想一下跨境选品', date: null, time: null }] },
  'market:ticker': { ok: true, items: [
    { key: 'c:BTC', symbol: 'BTC', price: 49443.5, pct: 0.35, funding: 0.01, nextFunding: Date.now() + 3600e3 },
    { key: 'c:ETH', symbol: 'ETH', price: 1800, pct: -1.2, funding: null }] },
  'elans-stack:watch': { ok: true, alerts: [{ id: 'a1', symbol: 'BTC', op: 'below', value: 45000, text: 'BTC 跌破 45,000' }], feed: [] },
  'elans-stack:alert_remove': { ok: true },
  'iptv:channels': { ok: true, last: { id: 'l', name: 'Bloomberg TV', url: 'https://live.test/bb.m3u8', logo: '', group: 'Business' }, items: [{ id: 'f', name: 'Red Bull TV', url: 'https://live.test/rb.m3u8', logo: '', group: 'Sports' }], total: 1 },
  'iptv:last': { ok: true },
});

test('one slow source does not hold back the rest of the overview', async () => {
  const s = text(await ui.settle(root));
  assert.match(s, /BTC/); assert.match(s, /49,443\.5/);
  assert.match(s, /想一下跨境选品/, 'a reminder without a date is visible');
  assert.deepEqual(ui.errors.map(String), []);
});

test('the crypto card shows change, funding and the alerts, and an alert can be removed', async () => {
  const tree = await ui.settle(root);
  const s = text(tree);
  assert.match(s, /\+0\.35%/); assert.match(s, /-1\.20%/); assert.match(s, /0\.01%/); assert.match(s, /BTC 跌破 45,000/);
  find(tree, (n) => n.type === 'button' && /BTC 跌破 45,000/.test(n.props['aria-label'] || ''))[0].props.onClick();
  await nap();
  assert.ok(sent.some(([id, b]) => id === 'elans-stack' && b.action === 'alert_remove' && b.id === 'a1'));
});

test('words typed while the previous line is being saved are kept', async () => {
  let done; replies['elans-stack:capture'] = (b) => (b.preview ? { ok: true, preview: { target: 'note', body: b.text } } : new Promise((r) => { done = r; }));
  const box = async () => find(await ui.settle(root), (n) => n.type === 'input' && /ov-cap-in/.test(n.props.className))[0];
  const form = async () => find(await ui.settle(root), (n) => n.type === 'form' && n.props.className === 'ov-cap')[0];
  (await box()).props.onChange({ target: { value: 'first' } });
  (await form()).props.onSubmit({ preventDefault() {} });
  (await box()).props.onChange({ target: { value: 'second' } });
  done({ ok: true, target: 'note', saved: {} }); await nap();
  assert.equal((await box()).props.value, 'second');
  (await box()).props.onChange({ target: { value: 'third' } });
  (await form()).props.onSubmit({ preventDefault() {} });
  await nap(); done({ ok: true, target: 'note', saved: {} }); await nap();
  assert.equal((await box()).props.value, '');
});

test('continue watching starts the last channel and opens the TV', async () => {
  const tree = await ui.settle(root);
  assert.match(text(tree), /Red Bull TV/);
  find(tree, (n) => n.type === 'button' && text(n).includes('Bloomberg TV'))[0].props.onClick();
  await nap();
  assert.equal(streams.at(-1), 'https://live.test/bb.m3u8');
  assert.equal(window.__lifeSuite.tab, 'iptv');
});

test('a dead channel switches to the replacement the host found, once', async () => {
  replies['iptv:rescue'] = { ok: true, channel: { id: 'n', name: 'Bloomberg TV+', url: 'https://live.test/new.m3u8', logo: '', group: 'Business' }, repaired: true };
  const api = window.__lifeSuite.tv;
  api.play({ id: 'o', name: 'Bloomberg', url: 'https://dead.test/a.m3u8', logo: '', group: '' });
  await nap(); fatal(); await nap();
  assert.equal(streams.at(-1), 'https://live.test/new.m3u8');
  assert.equal(api.get().channel.id, 'n');
  replies['iptv:rescue'] = { ok: true, channel: null };
  fatal(); await nap();
  assert.equal(api.get().state, 'error');
  assert.match(api.get().error, /其他/, 'says that other sources were tried');
});

test('changing the channel while a replacement is being looked up keeps the new channel', async () => {
  let answer; replies['iptv:rescue'] = () => new Promise((r) => { answer = r; });
  const api = window.__lifeSuite.tv;
  api.play({ id: 'o2', name: 'X', url: 'https://dead.test/b.m3u8' });
  await nap(); fatal(); await nap();
  api.play({ id: 'y', name: 'Y', url: 'https://live.test/y.m3u8' }); await nap();
  answer({ ok: true, channel: { id: 'z', name: 'Z', url: 'https://live.test/z.m3u8' } }); await nap();
  assert.equal(api.get().channel.id, 'y'); assert.equal(streams.at(-1), 'https://live.test/y.m3u8');
});

test('the empty weather card does not take the cursor away from the capture box', async () => {
  replies['elans-stack:weather'] = { ok: true, city: '', location: null, weather: null };
  const fresh = miniReact();
  const again = loadClient('elans-stack', fresh.React, fresh.errors);
  const tree = await fresh.settle(fresh.h((p) => window.__lifeSuite.panels['elans-overview'].render(p), {}));
  again.dispose();
  const city = find(tree, (n) => n.type === 'input' && /城市/.test(n.props.placeholder || ''))[0];
  assert.ok(city); assert.ok(!city.props.autoFocus);
});

test('texts exist in both languages', () => {
  for (const d of [tv.dicts, hub.dicts]) assert.deepEqual(Object.keys(d.zh).sort(), Object.keys(d.en).sort());
  assert.deepEqual(ui.errors.map(String), []);
});
