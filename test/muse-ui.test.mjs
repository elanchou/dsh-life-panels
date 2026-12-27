// The voice call page: state, setup by one button, and settings.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { miniReact, loadClient, text, find } from './helpers/mini-react.mjs';

const web = { voice: 'muse', ready: false, running: false, error: '', state: '' };
const posts = [];
const values = { incomingVoice: 'muse', myTelegramId: '111', ringTimeoutSeconds: 45, retries: 1, autoStart: true, telegramSession: 'dsh-voice', pythonPath: '' };
const SETTINGS = { values, defaults: { ...values, myTelegramId: '' }, credentials: [{ label: 'Bridge token', ref: 'X', configured: true }] };
const status = () => ({
  incomingVoice: web.voice, bridgeToken: { configured: true }, autoStart: true, gateway: { state: 'running', reason: '', logs: [] }, page: { ...web },
  activeCalls: [{ from: 'tg:***1', startedAt: Date.now(), outgoing: false, voice: web.voice }], events: [],
  outbound: { target: 'configured', queued: 0, dialing: false, history: [{ at: Date.now(), outcome: 'noanswer' }] },
});
globalThis.fetch = async (url, init) => {
  if (init?.method === 'POST') { posts.push(String(url)); web.running = true; }
  return { ok: true, status: 200, json: async () => (String(url).endsWith('/status') ? status() : SETTINGS) };
};
globalThis.setInterval = () => 0; globalThis.clearInterval = () => {};
globalThis.document = { hidden: false, head: { appendChild() {} }, addEventListener() {}, removeEventListener() {}, createElement: () => ({ style: {} }) };
globalThis.window = globalThis; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
globalThis.location = { origin: 'http://127.0.0.1:1' };

const ui = miniReact();
const client = loadClient('personal-assistant', ui.React, ui.errors);
after(() => client.dispose());
const page = ui.h(client.slots['main:livekit-telegram-voice'], { t: client.t });
const button = (tree, label) => find(tree, (n) => n.type === 'button' && text(n).includes(label))[0];

test('the page is online and offers setup until it is done', async () => {
  let tree = await ui.settle(page);
  assert.match(text(tree), /在线/);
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
    const tree = await fresh.settle(fresh.h(own.slots['main:livekit-telegram-voice'], { t: own.t }));
    own.dispose();
    return tree;
  };
  const signedIn = await show({ ready: true, state: 'hidden' });
  assert.match(text(signedIn), /已登录，在后台运行/);
  assert.match(text(signedIn), /和 Muse 通话[\s\S]*你打来的[\s\S]*未接听/);
  const expired = await show({ ready: true, state: 'signin' });
  assert.match(text(expired), /需要你登录或通过验证/);
  assert.ok(button(expired, '重新登录'));
  const blocked = await show({ voice: 'dot', ready: true, state: 'blocked' });
  assert.match(text(blocked), /每次接通前都要求真人验证/);
  assert.doesNotMatch(text(blocked), /已登录/);
  assert.match(text(await show({ voice: 'dot', ready: false, state: '' })), /登录 ChatGPT，打开你的 Dot/);
});

test('settings are only about the call', async () => {
  Object.assign(web, { voice: 'muse', ready: true, running: false, state: 'hidden' });
  find(await ui.settle(page), (n) => n.props['aria-label'] === '设置')[0].props.onClick();
  const tree = await ui.settle(page);
  assert.match(text(tree), /和谁通话[\s\S]*我的 Telegram 用户 ID/);
  assert.doesNotMatch(text(tree), /LiveKit|任务/);
  assert.deepEqual(find(tree, (n) => n.type === 'option').map(text), ['Muse', 'ChatGPT Dot']);
  assert.deepEqual(ui.errors, []);
});
