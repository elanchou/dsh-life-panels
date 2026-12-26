// A slow feed must not hold back the news that is already there.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { miniReact, loadClient, text } from './helpers/mini-react.mjs';

const rss = (title) => '<rss><channel><item><title>' + title + '</title><link>https://x.test/' + title + '</link><pubDate>' + new Date().toUTCString() + '</pubDate></item></channel></rss>';

// The feed timers are unref'd, so nothing else would keep this process alive while a test waits for them.
let awake; const [hold, letGo] = [globalThis.setInterval, globalThis.clearInterval];
before(() => { awake = hold(() => {}, 1000); }); after(() => letGo(awake));

test('a quick request answers with the fast feeds and says the slow one is still loading', async () => {
  const home = mkdtempSync(join(tmpdir(), 'news-')); const before = [process.env.DSH_HOME, globalThis.fetch];
  process.env.DSH_HOME = home;
  let release; let slowGate = null; const gate = new Promise((r) => { release = r; });
  globalThis.fetch = async (url) => { const slow = String(url).includes('slow.test'); if (slow) await slowGate; return new Response(rss(slow ? 'late' : 'early'), { status: 200, headers: { 'content-type': 'application/rss+xml' } }); };
  try {
    const mod = await import('../plugins/news-feeds/index.js?quick'); const tools = []; const routes = [];
    mod.apply({ effect: (f) => f(), get: () => null, tools: { register: (t) => tools.push(t) }, webServer: { register: (r) => routes.push(r) }, connection: { requestRejection: () => null } });
    const { Readable } = await import('node:stream');
    const call = (body) => new Promise((resolve, reject) => {
      const req = Object.assign(Readable.from([Buffer.from(JSON.stringify(body))]), { method: 'POST', url: '/plugin-api/news-feeds', headers: { 'content-type': 'application/json' } });
      const res = { writeHead() { return res; }, setHeader() {}, end(s) { resolve(JSON.parse(String(s))); } };
      Promise.resolve(routes[0].handler(req, res, { principal: {} })).catch(reject);
    });
    const { feeds } = await call({ action: 'feeds' });
    for (const f of feeds) await call({ action: 'remove_feed', id: f.id });
    await call({ action: 'add_feed', title: 'Fast', url: 'https://fast.test/rss' });
    const { feed } = await call({ action: 'add_feed', title: 'Slow', url: 'https://slow.test/rss' });
    await call({ action: 'update_feed', id: feed.id, category: 'world' }); // forgets what it had loaded
    slowGate = gate;
    const quick = await call({ action: 'headlines', quick: true });
    assert.deepEqual(quick.items.map((i) => i.title), ['early']); assert.equal(quick.pending, true);
    release();
    const full = await call({ action: 'headlines' });
    assert.deepEqual(full.items.map((i) => i.title).sort(), ['early', 'late']); assert.equal(full.pending, false);
  } finally { release(); process.env.DSH_HOME = before[0] ?? ''; if (before[0] === undefined) delete process.env.DSH_HOME; globalThis.fetch = before[1]; rmSync(home, { recursive: true, force: true }); }
});

test('Today asks again shortly when some feeds were still loading', async () => {
  let asked = 0; const real = globalThis.setTimeout;
  globalThis.fetch = async (url, init) => {
    const id = String(url).split('/')[2];
    if (id !== 'news-feeds') return { ok: false, status: 404, json: async () => ({ ok: false, error: 'not found' }) };
    asked++;
    const items = [{ id: 'n' + asked, title: asked === 1 ? '先到的新闻' : '后到的新闻', summary: '', source: asked === 1 ? '甲' : '乙', feedId: 'f', category: 'tech', link: 'https://x.test/' + asked, image: null, publishedAt: new Date().toISOString() }];
    return { ok: true, status: 200, json: async () => ({ ok: true, feeds: [], items, pending: asked === 1 }) };
  };
  globalThis.setInterval = () => 0; globalThis.clearInterval = () => {};
  globalThis.setTimeout = (f, ms, ...a) => real(f, ms >= 1000 ? 5 : ms, ...a);
  globalThis.localStorage = { _m: {}, getItem(k) { return this._m[k] ?? null; }, setItem(k, v) { this._m[k] = String(v); } };
  const el = () => ({ style: {}, addEventListener() {}, removeEventListener() {} });
  globalThis.document = { hidden: false, head: { appendChild() {} }, addEventListener() {}, removeEventListener() {}, createElement: el };
  globalThis.window = globalThis; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
  const ui = miniReact(); const c = loadClient('elans-stack', ui.React, ui.errors);
  try {
    const tree = ui.h((p) => window.__lifeSuite.panels['elans-overview'].render(p), {});
    await ui.settle(tree); await new Promise((r) => real(r, 60));
    assert.match(text(await ui.settle(tree)), /后到的新闻/); assert.equal(asked, 2);
  } finally { c.dispose(); globalThis.setTimeout = real; }
});
