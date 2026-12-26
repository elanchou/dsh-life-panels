import { simp } from './zh.js';

/**
 * Price alerts: read one line ("BTC 跌破 45000 提醒我"), decide whether an alert fires. Pure functions, no I/O.
 *   alert: { symbol, op: 'below'|'above'|'reach'|'move', value, call? }
 *   reach is resolved to above or below when the alert is saved, from the price at that moment.
 *   move is a change of `value` percent or more within the last hour, in either direction.
 */
const NAMES = { 比特币: 'BTC', 大饼: 'BTC', 以太坊: 'ETH', 以太: 'ETH', 狗狗币: 'DOGE', 索拉纳: 'SOL', 瑞波币: 'XRP', 币安币: 'BNB' };
const ASK = '(?:请)?(?:提醒我?|叫我|通知我?|告诉我|alert me|notify me|tell me)';
const CALL = '(?:打(?:电话)?给我|打我电话|call me)';
const BELOW = '跌破|跌到|跌至|低于|小于|下破|below|under|<=?';
const ABOVE = '涨破|涨到|涨至|突破|升破|升到|高于|大于|超过|站上|above|over|>=?';
const REACH = '到达|达到|到|reaches|hits|at';
const LEVEL = new RegExp('^(.+?)\\s*(?:价格)?\\s*(' + BELOW + '|' + ABOVE + '|' + REACH + ')\\s*\\$?\\s*([\\d,]+(?:\\.\\d+)?)\\s*(万|[kKwW])?\\s*(?:美元|美金|刀|u|usdt?)?$', 'i');
const MOVE = /^(.+?)\s*(?:1\s*小时|一小时|1h)?\s*内?\s*(?:波动|涨跌|异动|急涨|急跌|暴涨|暴跌|moves?)\s*(?:超过|over)?\s*(\d+(?:\.\d+)?)\s*[%％]$/i;

function symbolOf(raw) {
  const s = raw.trim().replace(/^\$/, '');
  if (NAMES[s]) return NAMES[s];
  return /^[A-Za-z][A-Za-z0-9.]{1,11}$/.test(s) ? s.toUpperCase() : null;
}

/** The alert a line asks for, or null when the whole line is not one. A bare "到" needs an explicit "提醒我" to count. */
export function parseAlert(input) {
  let s = simp(String(input || '')).trim().replace(/[。！!]+$/, '');
  let asked = false; let call = false;
  const strip = (re, fn) => { const m = re.exec(s); if (m) { s = s.replace(re, '').trim(); fn(); } };
  for (let i = 0; i < 2; i++) {
    strip(new RegExp('[\\s，,]*(?:就|时|的时候)?' + CALL + '$', 'i'), () => { call = true; asked = true; });
    strip(new RegExp('[\\s，,]*(?:就|时|的时候)?' + ASK + '$', 'i'), () => { asked = true; });
  }
  strip(new RegExp('^' + ASK + '[\\s:：,，]*', 'i'), () => { asked = true; });
  const extra = call ? { call: true } : {};
  const mv = MOVE.exec(s);
  if (mv) {
    const symbol = symbolOf(mv[1]); const value = Number(mv[2]);
    return symbol && value > 0 && value <= 100 ? { symbol, op: 'move', value, ...extra } : null;
  }
  const m = LEVEL.exec(s);
  if (!m) return null;
  const symbol = symbolOf(m[1]);
  const unit = (m[4] || '').toLowerCase();
  const value = Math.round(Number(m[3].replace(/,/g, '')) * (unit === '万' || unit === 'w' ? 1e4 : unit === 'k' ? 1e3 : 1) * 1e8) / 1e8;
  if (!symbol || !(value > 0)) return null;
  const is = (list) => new RegExp('^(?:' + list + ')$', 'i').test(m[2]);
  const op = is(BELOW) ? 'below' : is(ABOVE) ? 'above' : 'reach';
  if (op === 'reach' && !asked) return null;
  return { symbol, op, value, ...extra };
}

export const HOUR = 60 * 60 * 1000;

/** Whether an alert fires at this price. samples: [{ t, p }] of the same symbol. Returns { price, movePct? } or null. */
export function checkAlert(alert, { price, now, samples }) {
  if (!(price > 0)) return null;
  if (alert.op === 'below') return price <= alert.value ? { price } : null;
  if (alert.op === 'above') return price >= alert.value ? { price } : null;
  if (alert.op !== 'move') return null;
  let best = 0;
  for (const s of samples) {
    if (now - s.t > HOUR || !(s.p > 0)) continue;
    const pct = (price - s.p) / s.p * 100;
    if (Math.abs(pct) > Math.abs(best)) best = pct;
  }
  return Math.abs(best) >= alert.value ? { price, movePct: Math.round(best * 100) / 100 } : null;
}

export const fmtNum = (n) => Number(n).toLocaleString('en-US', { maximumFractionDigits: n >= 100 ? 2 : n >= 1 ? 4 : 8 });
export function describeAlert(a) {
  if (a.op === 'move') return a.symbol + ' 1 小时内波动 ' + a.value + '%';
  return a.symbol + ' ' + (a.op === 'below' ? '跌破' : a.op === 'above' ? '涨破' : '到') + ' ' + fmtNum(a.value);
}
