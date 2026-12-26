import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWatcher, dueReminders } from '../plugins/elans-stack/watch.js';

const START = new Date(2026, 10, 16, 13, 0).getTime();
function setup({ quotes = { 'c:BTC': { price: 50000 } }, items = [], watch = [] } = {}) {
  const w = { now: START, quotes, items, sent: [], data: {} };
  w.watcher = createWatcher({
    store: { load: async () => w.data, save: async () => { w.saved = JSON.parse(JSON.stringify(w.data)); } },
    prices: async (keys) => Object.fromEntries(keys.filter((k) => w.quotes[k]).map((k) => [k, w.quotes[k]])),
    watchKeys: async () => watch,
    reminders: async () => w.items,
    notify: async (n) => { w.sent.push(n); return {}; },
    now: () => w.now,
  });
  return w;
}

test('a level alert fires once, is saved as fired before the notification, and stays in the list', async () => {
  const w = setup();
  const r = await w.watcher.add({ symbol: 'BTC', op: 'below', value: 45000 });
  assert.equal(r.ok, true); assert.equal(r.alert.key, 'c:BTC');
  await w.watcher.tick();
  assert.equal(w.sent.length, 0);
  w.quotes['c:BTC'] = { price: 44900 };
  await w.watcher.tick(); await w.watcher.tick();
  assert.equal(w.sent.length, 1);
  assert.match(w.sent[0].title, /BTC 跌破 45,000/); assert.match(w.sent[0].body, /44,900/);
  assert.equal(w.saved.alerts[0].firedPrice, 44900);
  assert.equal((await w.watcher.view()).feed[0].kind, 'alert');
});

test('"reach" takes its direction from the price when it is saved', async () => {
  const w = setup();
  assert.equal((await w.watcher.add({ symbol: 'BTC', op: 'reach', value: 52000 })).alert.op, 'above');
  assert.equal((await w.watcher.add({ symbol: 'BTC', op: 'reach', value: 48000 })).alert.op, 'below');
});

test('an alert already met, an unknown symbol and a duplicate are explained instead of saved', async () => {
  const w = setup();
  assert.match((await w.watcher.add({ symbol: 'BTC', op: 'below', value: 60000 })).error, /50,000/);
  assert.match((await w.watcher.add({ symbol: 'NOPE', op: 'below', value: 1 })).error, /NOPE/);
  await w.watcher.add({ symbol: 'BTC', op: 'below', value: 45000 });
  assert.equal((await w.watcher.add({ symbol: 'BTC', op: 'below', value: 45000 })).duplicate, true);
  assert.equal(w.data.alerts.length, 1);
});

test('a symbol on the watchlist wins, then a coin, then a US stock', async () => {
  const w = setup({ quotes: { 'c:MU': { price: 1 }, usMU: { price: 100 }, usNVDA: { price: 200 } }, watch: ['usMU'] });
  assert.equal((await w.watcher.add({ symbol: 'MU', op: 'below', value: 90 })).alert.key, 'usMU');
  assert.equal((await w.watcher.add({ symbol: 'NVDA', op: 'below', value: 90 })).alert.key, 'usNVDA');
});

test('a coin does not wait for the stock source', async () => {
  const asked = [];
  const w = createWatcher({ store: { load: async () => ({}), save: async () => {} }, prices: async (keys) => { asked.push(...keys); return { 'c:BTC': { price: 5 } }; }, watchKeys: async () => [], reminders: async () => [], notify: async () => {} });
  assert.equal((await w.add({ symbol: 'BTC', op: 'above', value: 9 })).ok, true);
  assert.deepEqual(asked, ['c:BTC']);
});

test('a move alert uses the price an hour ago at once, then rests for an hour', async () => {
  const w = setup({ quotes: { 'c:BTC': { price: 50000, price1h: 50100 } } });
  await w.watcher.add({ symbol: 'BTC', op: 'move', value: 3 });
  await w.watcher.tick(); assert.equal(w.sent.length, 0);
  w.quotes['c:BTC'] = { price: 48000, price1h: 50100 };
  w.now += 60e3; await w.watcher.tick(); assert.equal(w.sent.length, 1);
  assert.match(w.sent[0].body, /-4\.19%/);
  w.now += 60e3; await w.watcher.tick(); assert.equal(w.sent.length, 1, 'cooling down');
  w.now += 61 * 60e3; w.quotes['c:BTC'] = { price: 48000, price1h: 48100 };
  await w.watcher.tick(); assert.equal(w.sent.length, 1, 'quiet market after the cooldown');
});

test('a failing price source does not stop reminders', async () => {
  const w = setup({ items: [{ id: 'a', title: '看盘', date: '2026-11-16', time: '12:59' }] });
  await w.watcher.add({ symbol: 'BTC', op: 'below', value: 45000 });
  w.watcher = createWatcher({ store: { load: async () => w.data, save: async () => {} }, prices: async () => { throw new Error('offline'); }, watchKeys: async () => [], reminders: async () => w.items, notify: async (n) => { w.sent.push(n); }, now: () => w.now });
  await w.watcher.tick(); await w.watcher.tick();
  assert.deepEqual(w.sent.map((n) => [n.kind, n.title]), [['reminder', '看盘']]);
});

test('reminders are due at their time, all-day ones at 9:00, and old ones stay quiet', () => {
  const now = START; // 13:00
  const item = (over) => ({ id: over.id, title: 't', date: '2026-11-16', time: null, done: false, ...over });
  const due = (items, seen = {}) => dueReminders(items, seen, now).map((x) => x.item.id);
  assert.deepEqual(due([item({ id: 'past', time: '12:30' }), item({ id: 'later', time: '13:01' }), item({ id: 'allday' }), item({ id: 'undated', date: null }),
    item({ id: 'yesterday', date: '2026-11-15', time: '20:00' }), item({ id: 'chat', time: '12:30', scheduleId: 's' }), item({ id: 'done', time: '12:30', done: true })]), ['past', 'allday']);
  const [d] = dueReminders([item({ id: 'x', time: '12:30' })], {}, now);
  assert.deepEqual(due([item({ id: 'x', time: '12:30' })], { [d.key]: 1 }), []);
  assert.deepEqual(due([item({ id: 'x', time: '12:45' })], { [d.key]: 1 }), ['x'], 'a rescheduled reminder rings again');
});

test('a reminder or alert that asks for a call passes it on', async () => {
  const w = setup({ items: [{ id: 'a', title: '开盘', date: '2026-11-16', time: '13:00', call: true }] });
  await w.watcher.tick();
  assert.equal(w.sent[0].call, true);
});
