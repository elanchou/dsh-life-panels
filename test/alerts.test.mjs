import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAlert, checkAlert, describeAlert } from '../plugins/elans-stack/alerts.js';
import { classify } from '../plugins/elans-stack/capture.js';

test('a price line becomes an alert, in either script and in English', () => {
  assert.deepEqual(parseAlert('BTC 跌破 45000 提醒我'), { symbol: 'BTC', op: 'below', value: 45000 });
  assert.deepEqual(parseAlert('ETH漲到4,200叫我'), { symbol: 'ETH', op: 'above', value: 4200 });
  assert.deepEqual(parseAlert('比特币突破 12万 打给我'), { symbol: 'BTC', op: 'above', value: 120000, call: true });
  assert.deepEqual(parseAlert('btc 到 52k 通知我'), { symbol: 'BTC', op: 'reach', value: 52000 });
  assert.deepEqual(parseAlert('SOL below 98.5 alert me'), { symbol: 'SOL', op: 'below', value: 98.5 });
  assert.deepEqual(parseAlert('提醒我 BTC 跌破 45000'), { symbol: 'BTC', op: 'below', value: 45000 });
  assert.deepEqual(parseAlert('BTC 1小時波動 3% 提醒我'), { symbol: 'BTC', op: 'move', value: 3 });
  assert.deepEqual(parseAlert('ETH 急跌5%'), { symbol: 'ETH', op: 'move', value: 5 });
});

test('trade notes and ordinary sentences are not alerts', () => {
  for (const s of ['買入 ETH 0.5 @ 3000', '付供應商 5000 元', 'BTC 今天到了 52000 很猛', '明天 BTC 到 52000 要减仓', '房租涨到 5000', 'PDF 到 30 页', 'BTC 跌破 0']) assert.equal(parseAlert(s), null, s);
});

test('quick capture routes a price line to the alerts', () => {
  assert.deepEqual(classify('BTC 跌破 45000 提醒我'), { target: 'alert', alert: { symbol: 'BTC', op: 'below', value: 45000 } });
  assert.equal(classify('记 BTC 跌破 45000').target, 'note');
});

const at = 1_800_000_000_000;
test('a level alert fires on its own side only', () => {
  const a = { op: 'below', value: 45000 };
  assert.equal(checkAlert(a, { price: 45001, now: at, samples: [] }), null);
  assert.deepEqual(checkAlert(a, { price: 45000, now: at, samples: [] }), { price: 45000 });
  assert.equal(checkAlert({ op: 'above', value: 52000 }, { price: 51999, now: at, samples: [] }), null);
  assert.ok(checkAlert({ op: 'above', value: 52000 }, { price: 52000, now: at, samples: [] }));
  assert.equal(checkAlert(a, { price: null, now: at, samples: [] }), null, 'no quote never fires');
  assert.equal(checkAlert(a, { price: 0, now: at, samples: [] }), null, 'a zero quote is bad data');
});

test('a move alert compares with the last hour and reports the largest move', () => {
  const a = { op: 'move', value: 3 };
  const samples = [{ t: at - 70 * 60e3, p: 50000 }, { t: at - 50 * 60e3, p: 103 }, { t: at - 10 * 60e3, p: 100 }];
  assert.equal(checkAlert(a, { price: 101, now: at, samples }), null, 'older than an hour is ignored');
  assert.deepEqual(checkAlert(a, { price: 97, now: at, samples }), { price: 97, movePct: -5.83 });
});

test('alerts describe themselves', () => {
  assert.equal(describeAlert({ symbol: 'BTC', op: 'below', value: 45000 }), 'BTC 跌破 45,000');
  assert.equal(describeAlert({ symbol: 'BTC', op: 'move', value: 3 }), 'BTC 1 小时内波动 3%');
});
