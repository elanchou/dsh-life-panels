// What the redesigned panels promise: content first, nothing reloads when a tab is reopened, playback follows you around.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { miniReact, loadClient, text, find } from './helpers/mini-react.mjs';

const replies = {}; const sent = [];
globalThis.fetch = async (url, init) => {
  const id = String(url).split('/')[2]; const body = JSON.parse(init.body); sent.push([id, body]);
  const r = replies[id + ':' + body.action];
  if (r === undefined) return { ok: false, status: 404, json: async () => ({ ok: false, error: 'not found' }) };
  const data = await (typeof r === 'function' ? r(body) : r);
  return { ok: true, status: 200, json: async () => data };
};
globalThis.setInterval = () => 0; globalThis.clearInterval = () => {};
globalThis.localStorage = { _m: {}, getItem(k) { return this._m[k] ?? null; }, setItem(k, v) { this._m[k] = String(v); } };
const el = () => ({ style: {}, paused: true, currentTime: 0, duration: 6000, addEventListener() {}, removeEventListener() {}, removeAttribute() {}, load() {}, play() { this.paused = false; return Promise.resolve(); }, pause() { this.paused = true; } });
globalThis.document = { hidden: false, head: { appendChild() {} }, addEventListener() {}, removeEventListener() {}, createElement: el };
globalThis.window = globalThis; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
const audios = []; globalThis.Audio = function Audio() { const a = el(); audios.push(a); return a; };
const nap = () => new Promise((r) => setTimeout(r, 15));
const never = () => new Promise(() => {});

const iso = (n = 0) => { const d = new Date(Date.now() + n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const ep = (id, over) => ({ id, showId: 's1', show: '硅谷101', title: 'E262 黎曼猜想', audio: 'https://a.test/' + id + '.mp3', duration: 6000, publishedAt: new Date(Date.now() - 36e5).toISOString(), image: '', ...over });
const loaded = []; let stage;
const use = (name, ui = miniReact()) => { const c = loadClient(name, ui.React, ui.errors); loaded.push(c); return { ui, view: (id) => ui.h((p) => window.__lifeSuite.panels[id].render(p), {}) }; };
after(() => loaded.forEach((c) => c.dispose()));

test('Today opens with the episode that was left halfway, and plays it in place', async () => {
  Object.assign(replies, {
    'podcasts:queue': { ok: true, queue: [ep('e1', { position: 1800, queued: true }), ep('e2', { title: '下一集', queued: true })] },
    'podcasts:latest': { ok: true, episodes: [ep('e3', { title: '今天的新节目' })], errors: [] }, 'podcasts:shows': { ok: true, shows: [{ id: 's1', title: '硅谷101' }] },
    'podcasts:queue_add': { ok: true }, 'podcasts:progress': { ok: true },
  });
  const shared = miniReact(); use('podcasts', shared); const { ui, view } = use('elans-stack', shared); stage = shared;
  const tree = await ui.settle(view('elans-overview'));
  assert.match(text(tree), /E262 黎曼猜想/); assert.match(text(tree), /今天的新节目/);
  find(tree, (n) => n.type === 'button' && /播放/.test(n.props['aria-label'] || '') && /E262/.test(n.props['aria-label']))[0].props.onClick();
  await nap();
  assert.equal(audios.at(-1).src, 'https://a.test/e1.mp3');
  assert.deepEqual(ui.errors.map(String), []);
});

test('the podcast player stays on screen while another tab is open', async () => {
  window.__lifeSuite.tab = 'elans-overview';
  const hub = loaded.at(-1).slots['main:elans-stack'];
  const bar = find(await stage.settle(stage.h(hub, { t: loaded.at(-1).t })), (n) => n.props && n.props.role === 'region')[0];
  assert.match(text(bar), /E262 黎曼猜想/);
  // Starting a channel stops the episode: one sound at a time.
  audios.at(-1).paused = false; window.__lifeSuite.podcasts.pause();
  assert.equal(audios.at(-1).paused, true);
});

test('a news tab that was open before shows its stories at once when it is reopened', async () => {
  replies['news-feeds:headlines'] = { ok: true, feeds: [], items: [{ id: 'n1', title: '旧闻一条', summary: 'Article URL: https://x.test Comments URL: https://y.test Points: 53 # Comments: 54', source: 'Hacker News', feedId: 'f', category: 'tech', link: 'https://x.test', image: null }] };
  replies['news-feeds:feeds'] = { ok: true, feeds: [{ id: 'f', title: 'Hacker News', category: 'tech', enabled: true }] };
  const first = use('news-feeds');
  const s = text(await first.ui.settle(first.view('news-feeds')));
  assert.match(s, /旧闻一条/); assert.doesNotMatch(s, /Article URL/, 'feed boilerplate is not a summary');
  replies['news-feeds:headlines'] = never;
  const again = miniReact();
  assert.match(text(await again.settle(again.h((p) => window.__lifeSuite.panels['news-feeds'].render(p), {}))), /旧闻一条/);
});

test('the month shows what is planned, not just that something is', async () => {
  replies['calendar-reminders:list'] = { ok: true, today: iso(), items: [{ id: 'c1', title: '交房租', date: iso(), time: '10:00', done: false, updatedAt: '' }] };
  const { ui, view } = use('calendar-reminders');
  const tree = await ui.settle(view('calendar-reminders'));
  const cell = find(tree, (n) => n.type === 'button' && String(n.props['aria-label'] || '').startsWith(iso()))[0];
  assert.match(text(cell), /交房租/);
});

test('a reminder typed as one sentence gets its date and time from the sentence', async () => {
  replies['elans-stack:capture'] = (b) => ({ ok: true, preview: { target: 'reminder', title: '看牙', date: iso(1), time: '15:00' }, b });
  replies['calendar-reminders:add'] = { ok: true };
  const { ui, view } = use('calendar-reminders'); const root = view('calendar-reminders');
  const box = async () => find(await ui.settle(root), (n) => n.type === 'input' && /cr-add-title/.test(n.props.className || ''))[0];
  (await box()).props.onChange({ target: { value: '明天下午3点 看牙' } });
  find(await ui.settle(root), (n) => n.type === 'form' && /cr-add/.test(n.props.className))[0].props.onSubmit({ preventDefault() {} });
  await nap(); await nap();
  const add = sent.filter(([id, b]) => id === 'calendar-reminders' && b.action === 'add').at(-1)[1];
  assert.deepEqual([add.title, add.date, add.time], ['看牙', iso(1), '15:00']);
});

test('no panel shows a made-up zero while it is still loading', async () => {
  for (const [name, id] of [['podcasts', 'podcasts'], ['youtube', 'youtube'], ['travel-planner', 'travel-planner']]) {
    window.__lifeKept = undefined;
    for (const k of Object.keys(replies)) if (k.startsWith(name + ':')) replies[k] = never;
    const { ui, view } = use(name);
    assert.doesNotMatch(text(await ui.settle(view(id))), /(^|\s)0(\s|$)/, name);
  }
});

test('a trip opens at once; the weather joins when it arrives', async () => {
  const trip = { id: 't1', name: '京都', destination: '京都', startDate: iso(1), endDate: iso(2), currency: 'CNY', budget: 0, itinerary: [], packing: [], expenses: [], location: null };
  replies['travel-planner:list_trips'] = { ok: true, trips: [{ ...trip, stops: 0, packed: 0, packingTotal: 0, spent: 0 }] };
  let give; const slow = new Promise((r) => { give = r; });
  replies['travel-planner:get_trip'] = (b) => (b.includeWeather === false ? { ok: true, trip } : slow);
  const { ui, view } = use('travel-planner'); const page = view('travel-planner');
  find(await ui.settle(page), (n) => n.type === 'button' && /tp-trip/.test(n.props.className || ''))[0].props.onClick();
  assert.match(text(await ui.settle(page)), /行程安排/);
  give({ ok: true, trip, weather: { available: true, days: [{ date: iso(1), code: 0, max: 9, min: 2, rain: 10 }] } });
  await nap();
  assert.match(text(await ui.settle(page)), /9°/);
});
