// The assistant page with Muse as the voice: online without an agent, and setup by one button.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { miniReact, loadClient, text, find } from './helpers/mini-react.mjs';

const web = { voice: 'muse', ready: false, running: false, error: '', state: '' };
const posts = [];
const worker = (state) => ({ state, reason: '', logs: [] });
const status = () => ({
  apiPath: '/x', agentName: 'dsh-voice', assistantName: 'Lucy', incomingVoice: 'muse', allowedCallers: 1, bridgeToken: { configured: true }, autoStart: true,
  workers: { agent: worker('stopped'), gateway: worker('running'), needed: ['gateway'] }, page: { ...web }, activeCalls: [], events: [],
  outbound: { target: 'configured', queued: 0, history: [], today: 0 },
});
globalThis.fetch = async (url, init) => {
  if (init?.method === 'POST') { posts.push(String(url)); web.running = true; }
  return { ok: true, status: 200, json: async () => (String(url).endsWith('/status') ? status() : { tasks: [] }) };
};
globalThis.setInterval = () => 0; globalThis.clearInterval = () => {};
globalThis.document = { hidden: false, head: { appendChild() {} }, addEventListener() {}, removeEventListener() {}, createElement: () => ({ style: {} }) };
globalThis.window = globalThis; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
globalThis.location = { origin: 'http://127.0.0.1:1' };

const ui = miniReact();
const client = loadClient('personal-assistant', ui.React, ui.errors);
after(() => client.dispose());
const page = ui.h(client.slots['main:livekit-telegram-voice'], { t: client.t, ctx: {} });
const button = (tree, label) => find(tree, (n) => n.type === 'button' && text(n).includes(label))[0];

test('the page is online without the LiveKit agent and offers setup until it is done', async () => {
  let tree = await ui.settle(page);
  assert.match(text(tree), /语音在线/);
  assert.match(text(tree), /只需一次：登录 Muse/);
  button(tree, '设置 Muse').props.onClick();
  tree = await ui.settle(page);
  assert.deepEqual(posts, ['/livekit-telegram/api/page/setup']);
  assert.match(text(tree), /按 Chrome 窗口顶部的提示点两下/);
  assert.equal(button(tree, '设置 Muse').props.disabled, true);
  assert.deepEqual(ui.errors, []);
});

test('once signed in nothing is asked until the sign-in expires', async () => {
  const show = async (values) => {
    Object.assign(web, { running: false }, values);
    const fresh = miniReact();
    const own = loadClient('personal-assistant', fresh.React, fresh.errors);
    const tree = await fresh.settle(fresh.h(own.slots['main:livekit-telegram-voice'], { t: own.t, ctx: {} }));
    own.dispose();
    return tree;
  };
  assert.equal(button(await show({ ready: true, state: 'hidden' }), '重新登录'), undefined);
  const expired = await show({ ready: true, state: 'signin' });
  assert.match(text(expired), /登录已过期/);
  assert.ok(button(expired, '重新登录'));
  assert.match(text(await show({ voice: 'dot', ready: false, state: '' })), /登录 ChatGPT，打开你的 Dot/);
});
