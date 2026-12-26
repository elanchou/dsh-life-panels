// The daily briefing: what it says, when it comes, and that it never claims an empty day when the calendar failed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { briefSettings, changeBrief, dueBriefs, composeBrief, BRIEF_DEFAULTS } from '../plugins/elans-stack/briefing.js';
import { createWatcher } from '../plugins/elans-stack/watch.js';

const at = (h, m = 0, d = 16) => new Date(2026, 10, d, h, m).getTime();
const items = [
  { id: 'a', title: '看牙', date: '2026-11-16', time: '15:00' }, { id: 'b', title: '倒垃圾', date: '2026-11-16', time: null }, { id: 'c', title: '晨会', date: '2026-11-16', time: '09:30' },
  { id: 'd', title: '交材料', date: '2026-11-14', time: null }, { id: 'e', title: '周会', date: '2026-11-17', time: '10:00' }, { id: 'f', title: '随便想想', date: null },
];
const weather = { city: '上海', weather: { days: [{ date: '2026-11-16', min: 4.2, max: 9.8, rain: 60 }, { date: '2026-11-17', min: 5, max: 12, rain: 10 }] } };

test('the morning names the day in order, then what is overdue, the trip and the weather', () => {
  const b = composeBrief('morning', { items, weather, trips: [{ name: '大阪 5 日', startDate: '2026-11-22', endDate: '2026-11-26' }], now: at(8, 30) });
  assert.deepEqual(b, { title: '早上好，今天 3 件事', body: '09:30 晨会；15:00 看牙；倒垃圾。1 件已过期。6 天后出发：大阪 5 日。上海 4° 到 10°，可能下雨' });
  const many = Array.from({ length: 7 }, (_, i) => ({ id: String(i), title: '事' + i, date: '2026-11-16', time: null }));
  assert.match(composeBrief('morning', { items: many, now: at(8) }).body, /事3；还有 3 件$/);
});

test('the evening says what is left and what comes tomorrow, and stays quiet otherwise', () => {
  const b = composeBrief('evening', { items, weather, now: at(21) });
  assert.equal(b.title, '还有 4 件没做完'); assert.match(b.body, /交材料.*明天 1 件：10:00 周会。上海 5° 到 12°$/);
  assert.equal(composeBrief('evening', { items: [items[4]], now: at(21) }).title, '今天的事都做完了');
  assert.equal(composeBrief('evening', { items: [items[5]], weather, now: at(21) }), null);
  assert.equal(composeBrief('morning', { items: [], now: at(8) }), null);
  assert.equal(composeBrief('morning', { items: [], weather, now: at(8) }).title, '早上好，今天没有安排');
  assert.equal(composeBrief('morning', { weather, now: at(8) }).title, '早上好', 'without a calendar it does not call the day empty');
});

test('settings fill their gaps, change in part and refuse a bad time', () => {
  assert.deepEqual(briefSettings(undefined), BRIEF_DEFAULTS); assert.equal(BRIEF_DEFAULTS.call, false);
  assert.deepEqual(changeBrief({ call: true }, { morning: { time: '07:15' }, evening: { on: false } }), { morning: { on: true, time: '07:15' }, evening: { on: false, time: '21:00' }, call: true });
  assert.throws(() => changeBrief({}, { morning: { time: '25:00' } }), /HH:mm/);
});

test('a briefing is due from its time for three hours, once a day', () => {
  const s = briefSettings();
  assert.deepEqual(dueBriefs(s, {}, at(8, 29)), []); assert.deepEqual(dueBriefs(s, {}, at(8, 30)), ['morning']); assert.deepEqual(dueBriefs(s, {}, at(11, 31)), []);
  assert.deepEqual(dueBriefs(s, { morning: '2026-11-16' }, at(9)), []); assert.deepEqual(dueBriefs(s, { morning: '2026-11-15' }, at(9)), ['morning']);
  assert.deepEqual(dueBriefs({ ...s, evening: { on: false, time: '21:00' } }, {}, at(21, 5)), []);
});

test('the watcher gives it once, tries again after a failure, and phones only when asked', async () => {
  let now = at(8, 31); let data = {}; let fail = true; const sent = [];
  const w = createWatcher({ store: { load: async () => data, save: async () => { data = JSON.parse(JSON.stringify(data)); } }, prices: async () => ({}), watchKeys: async () => [], reminders: async () => [],
    notify: async (n) => { sent.push(n); return {}; }, brief: async (slot) => { if (fail) throw new Error('calendar busy'); return { title: slot, body: 'b' }; }, now: () => now });
  const warn = console.warn; console.warn = () => {};
  try { await w.tick(); } finally { console.warn = warn; }
  assert.equal(sent.length, 0);
  fail = false; await w.tick(); await w.tick();
  assert.deepEqual(sent, [{ kind: 'brief', slot: 'morning', title: 'morning', body: 'b', call: false }]);
  assert.equal((await w.setBriefing({ evening: { time: '20:00' }, call: true })).ok, true);
  assert.equal((await w.setBriefing({ evening: { time: 'x' } })).ok, false);
  now = at(20, 1); await w.tick();
  assert.equal(sent[1].slot, 'evening'); assert.equal(sent[1].call, true);
  assert.equal((await w.briefNow('morning')).briefing.title, 'morning'); assert.equal(sent.length, 3);
  assert.deepEqual((await w.view()).briefing.evening, { on: true, time: '20:00' });
});
