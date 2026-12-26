// The host half of the price ticker, alerts and TV source repair, run against a temporary DSH_HOME and a fake network.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { lanRegistry } from '../plugins/elans-stack/common.js';

const home = await fs.mkdtemp(path.join(os.tmpdir(), 'elans-watch-'));
process.env.DSH_HOME = home;
await fs.mkdir(path.join(home, 'plugin-data'));
const realFetch = globalThis.fetch;
const net = new Map(); // url prefix -> () => Response
const asked = [];
globalThis.fetch = async (url) => {
  asked.push(String(url));
  for (const [prefix, fn] of net) if (String(url).startsWith(prefix)) return fn(String(url));
  throw new Error('offline');
};
after(async () => { globalThis.fetch = realFetch; await fs.rm(home, { recursive: true, force: true }); });
const cleanups = [];
after(() => { for (const f of cleanups) if (typeof f === 'function') f(); });
const ctx = () => ({ effect: (f) => { cleanups.push(f()); }, get: () => null, tools: { register() {} }, webServer: { register() {} }, connection: { requestRejection: () => null } });
const json = (o) => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } });
const runOf = (id) => lanRegistry().runs.get(id).run;

const bybit = { BTCUSDT: { lastPrice: '49443.5', prevPrice1h: '49988.7', price24hPcnt: '0.003496', fundingRate: '0.0001', nextFundingTime: '1798272000000', openInterestValue: '3307928755.41' } };
net.set('https://api.bybit.com/v5/market/tickers', (u) => {
  const s = new URL(u).searchParams.get('symbol');
  return json(bybit[s] ? { retCode: 0, result: { list: [{ symbol: s, ...bybit[s] }] } } : { retCode: 10001, result: {} });
});
net.set('https://api.coinlore.net/', (u) => json({ data: u.includes('start=0') ? [
  { symbol: 'ETH', name: 'Ethereum', price_usd: '1800', percent_change_24h: '1', percent_change_1h: '-10', rank: 2 },
] : [] }));

test('the ticker gives price, hour-ago price and funding from Bybit, and falls back to CoinLore', async () => {
  (await import('../plugins/market/index.js?watch')).apply(ctx());
  const r = await runOf('market')({ action: 'ticker', keys: ['c:BTC', 'c:ETH', 'c:NOPE', 'bad key'] });
  assert.equal(r.ok, true);
  const by = Object.fromEntries(r.items.map((x) => [x.key, x]));
  assert.deepEqual(Object.keys(by), ['c:BTC', 'c:ETH']);
  assert.equal(by['c:BTC'].price, 49443.5); assert.equal(by['c:BTC'].price1h, 49988.7); assert.equal(by['c:BTC'].pct, 0.35);
  assert.equal(by['c:BTC'].funding, 0.01, 'percent per interval'); assert.equal(by['c:BTC'].nextFunding, 1798272000000);
  assert.equal(by['c:ETH'].price, 1800); assert.equal(Math.round(by['c:ETH'].price1h), 2000); assert.equal(by['c:ETH'].funding, null);
});

test('without keys the ticker covers BTC, ETH and the coins on the watchlist', async () => {
  await fs.writeFile(path.join(home, 'plugin-data', 'market.json'), JSON.stringify({ version: 2, watchlist: [{ id: 'c:BNB', key: 'c:BNB', name: 'BNB' }, { id: 'usAAPL', key: 'usAAPL', name: 'Apple' }] }));
  asked.length = 0;
  await runOf('market')({ action: 'ticker' });
  assert.ok(asked.some((u) => u.includes('symbol=BNBUSDT')));
  assert.ok(!asked.some((u) => /AAPL/.test(u)));
});

test('capturing a price line saves an alert; it can be listed and removed', async () => {
  const mod = await import('../plugins/elans-stack/index.js?watch');
  mod.apply(ctx());
  const run = runOf('elans-stack');
  assert.equal((await run({ action: 'capture', text: 'BTC 跌破 45000 提醒我', preview: true })).preview.target, 'alert');
  const r = await run({ action: 'capture', text: 'BTC 跌破 45000 提醒我' });
  assert.equal(r.ok, true, r.error); assert.equal(r.target, 'alert'); assert.equal(r.saved.title, 'BTC 跌破 45,000');
  const v = await run({ action: 'watch' });
  assert.equal(v.alerts.length, 1); assert.equal(v.alerts[0].key, 'c:BTC');
  assert.match((await run({ action: 'capture', text: 'BTC 跌破 60000 提醒我' })).error, /49,443\.5/);
  assert.equal((await run({ action: 'capture', text: 'BTC 跌破 45000 提醒我', target: 'note', preview: true })).preview.body, 'BTC 跌破 45000 提醒我');
  assert.equal((await run({ action: 'alert_remove', id: v.alerts[0].id })).ok, true);
  assert.equal((await run({ action: 'watch' })).alerts.length, 0);
});

test('alerts stay on this machine: they are not in the synced settings file', async () => {
  const run = runOf('elans-stack');
  await run({ action: 'alert_add', symbol: 'btc', op: 'above', value: 90000 });
  assert.ok((await fs.readFile(path.join(home, 'plugin-data', 'elans-watch.json'), 'utf8')).includes('90000'));
  await assert.rejects(async () => { if (!(await fs.readFile(path.join(home, 'plugin-data', 'elans-stack.json'), 'utf8')).includes('90000')) throw new Error('absent'); });
  assert.equal((await run({ action: 'alert_add', symbol: 'BTC', op: 'sideways', value: 1 })).ok, false);
  assert.equal((await run({ action: 'alert_add', symbol: 'BTC', op: 'above', value: 'x' })).ok, false);
});

test('a reminder captured with "打给我" keeps the wish to be called', async () => {
  (await import('../plugins/calendar-reminders/index.js?watch')).apply(ctx());
  const r = await runOf('elans-stack')({ action: 'capture', text: '明天9点 开盘 打给我' });
  assert.equal(r.ok, true, r.error);
  const items = (await runOf('calendar-reminders')({ action: 'list' })).items;
  assert.equal(items[0].call, true); assert.equal(items[0].title, '开盘');
});

const M3U = (...rows) => '#EXTM3U\n' + rows.map(([id, name, url]) => '#EXTINF:-1 tvg-id="' + id + '" group-title="Doc",' + name + '\n' + url).join('\n');
test('a dead channel is replaced by a live one with the same id from any playlist, and the favorite is repaired', async () => {
  await fs.writeFile(path.join(home, 'plugin-data', 'iptv.json'), JSON.stringify({
    version: 1,
    playlists: [{ id: 'on', name: 'on', url: 'https://lists.test/on.m3u', enabled: true }, { id: 'off', name: 'off', url: 'https://lists.test/off.m3u', enabled: false }],
    favorites: [{ id: 'old', name: 'Love Nature (720p)', url: 'https://dead.test/x.m3u8', tvgId: 'LoveNature.ca@SD', group: 'Doc', addedAt: 'then' }],
    last: null,
  }));
  net.set('https://lists.test/on.m3u', () => new Response(M3U(['Other.us@SD', 'Other', 'https://live.test/other.m3u8'])));
  net.set('https://lists.test/off.m3u', () => new Response(M3U(['LoveNature.ca@HD', 'Love Nature', 'https://dead.test/2.m3u8'], ['LoveNature.ca@SD', 'Love Nature [Geo-blocked]', 'https://live.test/ln.m3u8'])));
  net.set('https://dead.test/', () => new Response('gone', { status: 404 }));
  net.set('https://live.test/', () => new Response('#EXTM3U\n#EXT-X-TARGETDURATION:6\n#EXTINF:6,\na.ts\n', { headers: { 'content-type': 'application/vnd.apple.mpegurl' } }));
  (await import('../plugins/iptv/index.js?watch')).apply(ctx());
  const r = await runOf('iptv')({ action: 'rescue', id: 'old', name: 'Love Nature (720p)', url: 'https://dead.test/x.m3u8' });
  assert.equal(r.ok, true, r.error);
  assert.equal(r.channel.url, 'https://live.test/ln.m3u8'); assert.equal(r.repaired, true);
  const favs = JSON.parse(await fs.readFile(path.join(home, 'plugin-data', 'iptv.json'), 'utf8')).favorites;
  assert.deepEqual(favs.map((f) => [f.url, f.addedAt]), [['https://live.test/ln.m3u8', 'then']]);
});

test('a favorite whose own source still answers is not rewritten', async () => {
  const run = runOf('iptv');
  await run({ action: 'favorite', id: 'other2', name: 'Other', url: 'https://live.test/mine.m3u8', on: true });
  const r = await run({ action: 'rescue', id: 'other2', name: 'Other', url: 'https://live.test/mine.m3u8' });
  assert.equal(r.channel.url, 'https://live.test/other.m3u8', 'the player may still switch');
  assert.equal(r.repaired, false);
  assert.ok((await run({ action: 'channels', favorites: true })).items.some((c) => c.url === 'https://live.test/mine.m3u8'));
});

test('when nothing else carries the channel the favorite is left alone', async () => {
  const run = runOf('iptv');
  await run({ action: 'favorite', id: 'lonely', name: 'Lonely TV', url: 'https://dead.test/lonely.m3u8', on: true });
  const r = await run({ action: 'rescue', id: 'lonely', name: 'Lonely TV', url: 'https://dead.test/lonely.m3u8' });
  assert.equal(r.ok, true); assert.equal(r.channel, null);
  assert.ok((await run({ action: 'channels', favorites: true })).items.some((c) => c.url === 'https://dead.test/lonely.m3u8'));
});

test('a phone or tablet on the network cannot remove favorites by asking for a repair', async () => {
  const r = await runOf('iptv')({ action: 'rescue', id: 'lonely', name: 'x', url: 'file:///etc/passwd' });
  assert.equal(r.ok, false);
});

test('announce shows a notification, phones only when asked, and says why a call did not go out', async () => {
  const { announce, CALL_KEY } = await import('../plugins/elans-stack/notify.js');
  const shown = []; const show = async (...a) => { shown.push(a); };
  const calls = [];
  assert.deepEqual(await announce({ kind: 'alert', title: 'BTC 跌破 45,000', body: '现价 44,900' }, { show }), {});
  assert.deepEqual(shown, [['📈 BTC 跌破 45,000', '现价 44,900']]);
  assert.match((await announce({ kind: 'reminder', title: '开盘', call: true }, { show })).error, /语音通话插件/);
  globalThis[CALL_KEY] = async (note) => { calls.push(note); return calls.length > 1 ? { ok: false, error: 'busy' } : { ok: true }; };
  try {
    assert.deepEqual(await announce({ kind: 'reminder', title: '开盘', body: '09:00 到点了', call: true }, { show }), { called: true });
    assert.deepEqual(calls, ['开盘。09:00 到点了']);
    assert.match((await announce({ kind: 'reminder', title: '开盘', call: true }, { show })).error, /busy/);
  } finally { delete globalThis[CALL_KEY]; }
});
