// Putting a reminder off: on the host, and with the buttons on Today.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { miniReact, loadClient, text, find } from './helpers/mini-react.mjs';

const home = mkdtempSync(join(tmpdir(), 'snooze-')); process.env.DSH_HOME = home;
after(() => rmSync(home, { recursive: true, force: true }));
const { apply, snoozeTo } = await import('../plugins/calendar-reminders/index.js');
let tool; apply({ effect: (f) => f(), get: () => null, tools: { register: (t) => { tool = t; } }, webServer: { register() {} }, connection: { requestRejection: () => null } });
const run = (a) => tool.execute(a, {});
const pad = (n) => String(n).padStart(2, '0');
const day = (n = 0) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const open = async () => (await run({ action: 'list', scope: 'open' })).items;

test('an hour can cross midnight, tonight ends at eight, tomorrow keeps the time', () => {
  const now = new Date(2026, 10, 30, 23, 20);
  assert.deepEqual(snoozeTo({ time: '15:00' }, '1h', now), { date: '2026-12-01', time: '00:20' });
  assert.equal(snoozeTo({}, 'tonight', now), null);
  assert.deepEqual(snoozeTo({}, 'tonight', new Date(2026, 10, 30, 19, 59)), { date: '2026-11-30', time: '20:00' });
  assert.deepEqual(snoozeTo({ time: '15:00' }, 'tomorrow', now), { date: '2026-12-01', time: '15:00' });
  assert.deepEqual(snoozeTo({}, 'tomorrow', now), { date: '2026-12-01', time: null });
});

test('a plain reminder moves; a done one, a bad choice and an unknown id are refused', async () => {
  const { item } = await run({ action: 'add', title: '看牙', date: day(-2), time: '15:00' });
  const r = await run({ action: 'snooze', id: item.id, until: 'tomorrow' });
  assert.deepEqual([r.item.id, r.item.date, r.item.time], [item.id, day(1), '15:00']);
  await assert.rejects(run({ action: 'snooze', id: item.id, until: 'someday' }), /until/);
  await run({ action: 'complete', id: item.id });
  await assert.rejects(run({ action: 'snooze', id: item.id, until: '1h' }), /done/);
  await assert.rejects(run({ action: 'snooze', id: 'nope', until: '1h' }), /No item/);
  await run({ action: 'delete', id: item.id });
});

test('a repeating reminder moves only this once and keeps its rhythm', async () => {
  const { item } = await run({ action: 'add', title: '交周报', date: day(), repeat: 'weekly', call: true });
  const r = await run({ action: 'snooze', id: item.id, until: 'tomorrow' });
  assert.notEqual(r.item.id, item.id); assert.equal(r.next, day(7));
  const list = await open();
  assert.deepEqual(list.map((i) => [i.date, i.repeat || null, !!i.call]), [[day(1), null, true], [day(7), 'weekly', true]]);
  for (const i of list) await run({ action: 'delete', id: i.id });
});

test('a daily one put off to tomorrow is simply tomorrow\'s, not two of them', async () => {
  const { item } = await run({ action: 'add', title: '倒垃圾', date: day(-3), repeat: 'daily' });
  await run({ action: 'snooze', id: item.id, until: 'tomorrow' });
  assert.deepEqual((await open()).map((i) => [i.id, i.date]), [[item.id, day(1)]]);
  await run({ action: 'delete', id: item.id });
});

test('Today offers the choices per reminder and moves everything unfinished in the evening', async () => {
  const sent = []; const RealDate = Date; let hour = 14; let refuse = false;
  const list = [{ id: 'late', title: '交材料', date: day(-1), time: null }, { id: 'noon', title: '看牙', date: day(), time: '12:00' }, { id: 'night', title: '追剧', date: day(), time: '22:30' }, { id: 'loose', title: '想一想', date: null }];
  globalThis.fetch = async (url, init) => {
    const id = String(url).split('/')[2]; const body = JSON.parse(init.body);
    if (id !== 'calendar-reminders') return { ok: false, status: 404, json: async () => ({ ok: false, error: 'not found' }) };
    if (body.action !== 'list') sent.push(body);
    return body.action !== 'list' && refuse ? { ok: false, status: 500, json: async () => ({ ok: false, error: 'disk full' }) } : { ok: true, status: 200, json: async () => ({ ok: true, today: day(), items: list }) };
  };
  globalThis.setInterval = () => 0; globalThis.clearInterval = () => {};
  globalThis.localStorage = { _m: {}, getItem(k) { return this._m[k] ?? null; }, setItem(k, v) { this._m[k] = String(v); } };
  globalThis.document = { hidden: false, head: { appendChild() {} }, addEventListener() {}, removeEventListener() {}, createElement: () => ({ style: {}, addEventListener() {} }) };
  globalThis.window = globalThis; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
  const midnight = new RealDate().setHours(0, 0, 0, 0);
  globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(midnight + hour * 3600e3); } };
  const ui = miniReact(); const c = loadClient('elans-stack', ui.React, ui.errors);
  const root = ui.h((p) => window.__lifeSuite.panels['elans-overview'].render(p), {});
  const btn = (tree, re) => find(tree, (n) => n.type === 'button' && re.test((n.props['aria-label'] || '') + text(n)));
  try {
    let tree = await ui.settle(root);
    assert.equal(btn(tree, /^推迟/).length, 3, 'an undated item has nothing to put off'); assert.doesNotMatch(text(tree), /挪到明天/);
    btn(tree, /推迟 交材料/)[0].props.onClick(); tree = await ui.settle(root);
    assert.equal(btn(tree, /1 小时后|今晚 8 点/).length, 2);
    btn(tree, /^明天$/)[0].props.onClick(); tree = await ui.settle(root);
    assert.deepEqual(sent, [{ action: 'snooze', until: 'tomorrow', id: 'late' }]);
    hour = 21; tree = await ui.settle(root);
    btn(tree, /没做完的 2 件都挪到明天/)[0].props.onClick(); await ui.settle(root);
    assert.deepEqual(sent.slice(1).map((x) => x.id), ['late', 'noon'], 'what is planned for later tonight stays');
    btn(tree, /推迟 看牙/)[0].props.onClick(); tree = await ui.settle(root);
    assert.equal(btn(tree, /今晚 8 点/).length, 0);
    refuse = true; btn(tree, /1 小时后/)[0].props.onClick(); assert.match(text(await ui.settle(root)), /没有保存：disk full/);
    assert.deepEqual(ui.errors.map(String), []);
  } finally { c.dispose(); globalThis.Date = RealDate; }
});
