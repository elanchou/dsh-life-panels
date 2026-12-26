// The shop on Today: there while something needs a decision, gone otherwise. The same facts reach outside agents.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { miniReact, loadClient, text, find } from './helpers/mini-react.mjs';

const home = mkdtempSync(join(tmpdir(), 'shop-')); process.env.DSH_HOME = home;
after(() => rmSync(home, { recursive: true, force: true }));
const quiet = { ok: true, restock: [], losingListings: [], thinListings: [], lateBatches: [], unpaidSuppliers: [], soldOut: [] };
let todo;
globalThis.fetch = async (url, init) => {
  const hit = String(url).split('/')[2] === 'ecommerce' && JSON.parse(init.body).action === 'todo' && todo;
  return hit ? { ok: true, status: 200, json: async () => todo } : { ok: false, status: 404, json: async () => ({ ok: false, error: 'not found' }) };
};
globalThis.setInterval = () => 0; globalThis.clearInterval = () => {};
globalThis.localStorage = { _m: {}, getItem(k) { return this._m[k] ?? null; }, setItem(k, v) { this._m[k] = String(v); } };
globalThis.document = { hidden: false, head: { appendChild() {} }, addEventListener() {}, removeEventListener() {}, createElement: () => ({ style: {}, addEventListener() {} }) };
globalThis.window = globalThis; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};

async function today(reply) {
  todo = reply; const opened = [];
  const ui = miniReact(); const c = loadClient('elans-stack', ui.React, ui.errors, opened);
  const tree = await ui.settle(ui.h((p) => window.__lifeSuite.panels['elans-overview'].render(p), {}));
  c.dispose();
  assert.deepEqual(ui.errors.map(String), []);
  return { tree, opened, s: text(tree).replace(/\s+/g, ' ') };
}

test('Today lists what the shop needs, the costly things first, and opens the shop', async () => {
  const { s, tree, opened } = await today({ ...quiet,
    restock: [{ id: 'p1', sku: 'LP-07', title: '氛围灯', status: 'order_now', daysCover: 5.6, suggestedQty: 60 }, { id: 'p2', sku: 'GR-01', title: '咖啡磨', status: 'out', daysCover: 0, suggestedQty: 120 }],
    losingListings: [{ sku: 'BT-12', title: '折叠水杯', platform: 'amazon', market: 'US', profit: -1.2, currency: 'USD' }],
    thinListings: [{ sku: 'THIN', title: '薄利款', platform: 'amazon', market: 'US', marginPct: 4 }],
    lateBatches: [{ id: 'b1', sku: 'GR-01', qty: 200, daysLate: 3 }],
    unpaidSuppliers: [{ id: 'b1', sku: 'GR-01', unpaidCny: 4000 }, { id: 'b2', sku: 'LP-07', unpaidCny: 200 }] });
  const at = ['咖啡磨 断货，补 120', '折叠水杯 US 每件亏 $1.20', 'GR-01 × 200 采购迟到 3 天', '氛围灯 剩 5 天，补 60', '待付供应商 2 笔，共 ¥4,200'].map((x) => { assert.ok(s.includes(x), x + ' in: ' + s); return s.indexOf(x); });
  assert.deepEqual(at, [...at].sort((a, b) => a - b));
  assert.doesNotMatch(s, /薄利款/);
  find(tree, (n) => n.type === 'button' && n.props['aria-label'] === '打开 电商')[0].props.onClick();
  assert.deepEqual(opened, ['ecommerce']);
});

test('a long list is cut short, and a quiet or missing shop takes no room', async () => {
  const many = Array.from({ length: 8 }, (_, i) => ({ id: 'p' + i, sku: 'S' + i, title: '货' + i, status: 'out', daysCover: 0, suggestedQty: 1 }));
  assert.match((await today({ ...quiet, restock: many })).s, /还有 3 项/);
  assert.doesNotMatch((await today(quiet)).s, /电商/);
  assert.doesNotMatch((await today(null)).s, /电商/);
});

test('dashboard_today carries the shop, and leaves it out when it is not installed', async () => {
  const tools = {}; const ctx = { effect: (f) => f(), tools: { register: (t) => { tools[t.name] = t; } }, webServer: { register() {} }, connection: { requestRejection: () => null } };
  (await import('../plugins/agent-api/index.js')).apply(ctx);
  const get = async () => { const r = await tools.dashboard_today.execute({ action: 'get' }, {}); return typeof r === 'string' ? JSON.parse(r) : r; };
  assert.equal('ecommerce' in await get(), false);
  const { setRatesForTest, setHistoryForTest } = await import('../plugins/ecommerce/rates.js');
  setRatesForTest({ base: 'CNY', date: '2026-01-01', rates: { CNY: 1, USD: 0.15 }, fetchedAt: Date.now(), source: 'test', stale: false });
  setHistoryForTest({ ok: true, from: '2020-01-01', dates: ['2020-01-01'], byDate: { '2020-01-01': { USD: 0.15 } }, fetchedAt: Date.now() });
  (await import('../plugins/ecommerce/index.js')).apply(ctx);
  const run = (a) => tools.ecommerce.execute(a, {});
  await run({ action: 'add_product', sku: 'GR-01', title: '咖啡磨', costCny: 58, stock: 0 });
  await run({ action: 'set_listing', id: 'GR-01', platform: 'amazon', market: 'US', price: 3 });
  await run({ action: 'add_purchase', id: 'GR-01', sku: 'GR-01', qty: 10, unitCostCny: 50, eta: '2020-01-02', status: 'ordered' });
  const shop = (await get()).ecommerce;
  assert.equal(shop.losingListings[0].sku, 'GR-01'); assert.ok(shop.losingListings[0].profit < 0);
  assert.equal(shop.lateBatches[0].qty, 10); assert.ok(shop.lateBatches[0].daysLate > 0);
  assert.deepEqual(shop.unpaidSuppliers, { count: 1, totalCny: 500 });
});
