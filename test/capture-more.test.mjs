import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classify } from '../plugins/elans-stack/capture.js';

const now = new Date(2026, 10, 16, 13, 0); // Monday 2026-11-16 13:00 local
const c = (s) => classify(s, now);

test('Traditional Chinese parses like Simplified and the saved text keeps its own characters', () => {
  assert.deepEqual(c('明天下午3點 看醫生'), { target: 'reminder', title: '看醫生', date: '2026-11-17', time: '15:00' });
  assert.deepEqual(c('下週三 開會'), { target: 'reminder', title: '開會', date: '2026-11-25', time: null });
  assert.deepEqual(c('每週五 10點 週會'), { target: 'reminder', title: '週會', date: '2026-11-20', time: '10:00', repeat: 'weekly' });
  assert.equal(c('大後天 交貨').date, '2026-11-19');
  assert.equal(c('晚上八點半 跑步').time, '20:30');
});

test('Traditional keywords force the target', () => {
  assert.deepEqual(c('待辦 打電話'), { target: 'reminder', title: '打電話', date: null, time: null });
  assert.deepEqual(c('記 買牛奶'), { target: 'note', body: '買牛奶' });
  assert.equal(c('讀 https://example.com/a 有意思').target, 'reading');
});

test('relative minutes and hours resolve to a clock time', () => {
  assert.deepEqual(c('30分钟后看盘'), { target: 'reminder', title: '看盘', date: '2026-11-16', time: '13:30' });
  assert.deepEqual(c('兩小時後 開會'), { target: 'reminder', title: '開會', date: '2026-11-16', time: '15:00' });
  assert.equal(c('半小时后 看盘').time, '13:30');
  assert.equal(c('一个半小时后 看盘').time, '14:30');
  assert.deepEqual(c('12小时后 补仓'), { target: 'reminder', title: '补仓', date: '2026-11-17', time: '01:00' });
  assert.equal(c('in 45 minutes check the chart').time, '13:45');
});

test('month end and next month are dates', () => {
  assert.equal(c('月底 对账').date, '2026-11-30');
  assert.deepEqual(c('下個月5號 交房租'), { target: 'reminder', title: '交房租', date: '2026-12-05', time: null });
  assert.equal(c('下个月底 结算').date, '2026-12-31');
});

test('fractions and decimals are not dates or times', () => {
  assert.equal(c('仓位比例 3/4').target, 'note');
  assert.equal(c('留 3/4 的倉位').target, 'note');
  assert.equal(c('2.5点手续费').target, 'note');
  assert.equal(c('有3点建议').target, 'note');
  assert.equal(c('11/20 15:00 dentist').date, '2026-11-20');
});

test('a trailing request to be reminded or called is taken off the title', () => {
  assert.deepEqual(c('明天9點 開盤 提醒我'), { target: 'reminder', title: '開盤', date: '2026-11-17', time: '09:00' });
  assert.deepEqual(c('明天9点 开盘 打给我'), { target: 'reminder', title: '开盘', date: '2026-11-17', time: '09:00', call: true });
  assert.equal(c('明天9点 打电话给我妈').call, undefined);
  assert.equal(c('明天9点 打电话给我妈').title, '打电话给我妈');
});
