// One broken panel must cost one page, not the whole of ElansStack.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { miniReact, loadClient, text, find } from './helpers/mini-react.mjs';

globalThis.fetch = async () => ({ ok: false, status: 404, json: async () => ({ ok: false, error: 'not found' }) });
globalThis.setInterval = () => 0; globalThis.clearInterval = () => {};
globalThis.localStorage = { _m: {}, getItem(k) { return this._m[k] ?? null; }, setItem(k, v) { this._m[k] = String(v); } };
globalThis.document = { hidden: false, head: { appendChild() {} }, addEventListener() {}, removeEventListener() {}, createElement: () => ({ style: {} }) };
globalThis.window = globalThis; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
const logged = []; const realError = console.error; console.error = (...a) => logged.push(a);

const ui = miniReact();
const client = loadClient('elans-stack', ui.React, ui.errors);
after(() => { client.dispose(); console.error = realError; });
const reg = window.__lifeSuite;
const Hub = client.slots['main:elans-stack'];
const page = ui.h(Hub, { t: client.t });
const boom = { on: true };
const Broken = () => { if (boom.on) throw new Error('bad data'); return ui.h('p', null, '修好的内容'); };
const Fine = () => ui.h('p', null, '好的内容');
const add = (id, group, label, render) => { reg.panels[id] = { id, group, order: 50, label: () => label, icon: () => null, render }; };
add('broken', 'news', '坏页', () => ui.h(Broken));
add('throws-early', 'news', '早坏页', () => { throw new Error('render itself failed'); });
add('fine', 'news', '好页', () => ui.h(Fine));
add('bad-setting', 'settings', '坏设置', () => ui.h(Broken));
const open = async (id) => { reg.tab = id; return ui.settle(page); };
const retry = (tree) => find(tree, (n) => n.type === 'button' && text(n).includes('重试'))[0];

test('a panel that throws shows an error on its own page and leaves the tabs usable', async () => {
  const tree = await open('broken');
  assert.match(text(tree), /这一页出错了/); assert.match(text(tree), /bad data/);
  assert.match(text(tree), /好页/, 'the tab bar is still there'); assert.ok(retry(tree));
  assert.match(text(await open('fine')), /好的内容/);
});

test('retry renders the panel again', async () => {
  const tree = await open('broken');
  boom.on = false; retry(tree).props.onClick();
  assert.match(text(await ui.settle(page)), /修好的内容/);
  boom.on = true;
});

test('a panel whose render call itself throws is contained too', async () => {
  const s = text(await open('throws-early'));
  assert.match(s, /这一页出错了/); assert.match(s, /好页/);
});

test('a broken settings page keeps the settings list', async () => {
  const s = text(await open('bad-setting'));
  assert.match(s, /这一页出错了/); assert.match(s, /坏设置/); assert.match(s, /功能/);
});

test('a broken podcast bar disappears instead of taking the page with it', async () => {
  reg.podcasts = { Bar: () => { throw new Error('bar'); } };
  try {
    const s = text(await open('fine'));
    assert.match(s, /好的内容/); assert.doesNotMatch(s, /这一页出错了/);
  } finally { delete reg.podcasts; }
});
