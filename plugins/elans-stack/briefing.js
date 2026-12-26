/**
 * The daily briefing: one notification in the morning with what the day holds, one in the evening with what is still
 * open. Pure functions; watch.js decides when, index.js collects the data.
 */
import { HOUR } from './alerts.js';

export const SLOTS = ['morning', 'evening'];
export const BRIEF_DEFAULTS = { morning: { on: true, time: '08:30' }, evening: { on: true, time: '21:00' }, call: false };
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const LATE = 3 * HOUR; // a computer that wakes up later than this skips the briefing
const NAMED = 4;
const pad = (n) => String(n).padStart(2, '0');
export const dayOf = (ms, plus = 0) => { const d = new Date(ms); d.setDate(d.getDate() + plus); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const between = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / (24 * HOUR));

/** Stored settings with every gap filled in. */
export function briefSettings(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const slot = (id) => { const s = r[id] || {}; return { on: s.on === undefined ? BRIEF_DEFAULTS[id].on : !!s.on, time: TIME_RE.test(s.time) ? s.time : BRIEF_DEFAULTS[id].time }; };
  return { morning: slot('morning'), evening: slot('evening'), call: r.call === true };
}

/** The settings after a partial change: { morning?: { on?, time? }, evening?: ..., call? }; throws on a bad time. */
export function changeBrief(raw, input) {
  const next = briefSettings(raw);
  for (const id of SLOTS) {
    const c = input[id];
    if (!c || typeof c !== 'object') continue;
    if (c.time !== undefined && !TIME_RE.test(String(c.time))) throw new Error('time must be HH:mm (24-hour)');
    next[id] = { on: c.on === undefined ? next[id].on : c.on === true, time: c.time === undefined ? next[id].time : String(c.time) };
  }
  if (input.call !== undefined) next.call = input.call === true;
  return next;
}

/** Which briefings are due now and were not given today. `given` is { morning: 'YYYY-MM-DD', evening: ... }. */
export function dueBriefs(settings, given, now) {
  const today = dayOf(now);
  return SLOTS.filter((id) => {
    const at = new Date(today + 'T' + settings[id].time + ':00').getTime();
    return settings[id].on && given[id] !== today && now >= at && now - at <= LATE;
  });
}

const byTime = (a, b) => (a.time || '99').localeCompare(b.time || '99');
function names(items) {
  const some = items.slice(0, NAMED).map((i) => (i.time ? i.time + ' ' : '') + i.title).join('；');
  return items.length > NAMED ? some + '；还有 ' + (items.length - NAMED) + ' 件' : some;
}
function tripLine(trips, today) {
  const on = trips.find((x) => x.startDate <= today && x.endDate >= today);
  if (on) return (on.name || on.destination) + '，第 ' + (between(today, on.startDate) + 1) + ' 天';
  const next = trips.filter((x) => x.startDate > today).sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
  const n = next ? between(next.startDate, today) : 99;
  return n <= 7 ? (n === 1 ? '明天' : n + ' 天后') + '出发：' + (next.name || next.destination) : '';
}
function weatherLine(wx, date) {
  const d = wx && wx.weather && (wx.weather.days || []).find((x) => x.date === date);
  return d ? wx.city + ' ' + Math.round(d.min) + '° 到 ' + Math.round(d.max) + '°' + (d.rain >= 50 ? '，可能下雨' : '') : '';
}

/** { title, body } for a slot, or null when there is nothing worth saying. `items` are the open reminders, null without a calendar. */
export function composeBrief(slot, { items: open = null, trips = [], weather = null, now }) {
  const items = open || [];
  const today = dayOf(now); const tomorrow = dayOf(now, 1);
  const on = (date) => items.filter((i) => i.date === date).sort(byTime);
  const late = items.filter((i) => i.date && i.date < today);
  const lines = (list) => list.filter(Boolean).join('。');
  if (slot === 'morning') {
    const day = on(today);
    const body = lines([names(day), late.length ? late.length + ' 件已过期' : '', tripLine(trips, today), weatherLine(weather, today)]);
    return body ? { title: day.length ? '早上好，今天 ' + day.length + ' 件事' : open ? '早上好，今天没有安排' : '早上好', body } : null;
  }
  const left = [...late, ...on(today)]; const next = on(tomorrow);
  if (!left.length && !next.length) return null;
  return {
    title: left.length ? '还有 ' + left.length + ' 件没做完' : '今天的事都做完了',
    body: lines([names(left), next.length ? '明天 ' + next.length + ' 件：' + names(next) : '', weatherLine(weather, tomorrow)]),
  };
}
