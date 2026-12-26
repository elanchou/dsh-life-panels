import { randomUUID } from 'node:crypto';
import { checkAlert, describeAlert, fmtNum, HOUR } from './alerts.js';
import { briefSettings, changeBrief, dueBriefs, dayOf } from './briefing.js';

/**
 * The part of ElansStack that watches while nobody looks: price alerts, due reminders and the daily briefing.
 * All I/O comes in as functions, so the rules can be tested without a network or a clock.
 *   prices(keys)  -> { key: { price, price1h? } }   keys are market keys: c:BTC, usAAPL, hk00700
 *   notify({ kind, title, body, call }) -> { called?, error? }
 */
const MAX_ALERTS = 100;
const MAX_FEED = 50;
const LATE = 3 * HOUR; // a reminder missed by more than this (Mac asleep, DSH closed) stays quiet
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

/** Open reminders whose time has come and that were not announced yet. All-day ones count from 9:00 until the day ends. */
export function dueReminders(items, seen, now) {
  const today = ymd(new Date(now));
  const out = [];
  for (const item of items) {
    if (item.done || !item.date || item.scheduleId) continue; // scheduleId: the chat session already announces it
    const at = new Date(item.date + 'T' + (item.time || '09:00') + ':00').getTime();
    if (!(at <= now)) continue;
    if (item.time ? now - at > LATE : item.date !== today) continue;
    const key = item.id + '@' + item.date + 'T' + (item.time || '');
    if (!seen[key]) out.push({ item, key });
  }
  return out;
}

export function createWatcher({ store, prices, watchKeys, reminders, notify, brief = async () => null, now = Date.now }) {
  const samples = new Map(); // key -> [{ t, p }] of the last hour
  let running = null;

  async function open() {
    const d = await store.load();
    if (!Array.isArray(d.alerts)) d.alerts = [];
    if (!Array.isArray(d.feed)) d.feed = [];
    if (!d.seen || typeof d.seen !== 'object') d.seen = {};
    if (!d.briefed || typeof d.briefed !== 'object') d.briefed = {};
    return d;
  }
  const push = (d, entry) => { d.feed.unshift({ id: randomUUID(), at: now(), ...entry }); d.feed.length = Math.min(d.feed.length, MAX_FEED); };

  /** The market key a symbol means: the user's own watchlist first, then a coin, then a US stock. */
  async function resolve(symbol) {
    const own = (await watchKeys().catch(() => [])).filter((k) => k.replace(/^(c:|us|hk)/, '').toUpperCase() === symbol);
    for (const key of new Set([...own, 'c:' + symbol, 'us' + symbol])) {
      const q = (await prices([key]))[key];
      if (q && q.price > 0) return { key, price: q.price };
    }
    return null;
  }

  async function add(input) {
    const d = await open();
    let hit;
    try { hit = await resolve(input.symbol); } catch (e) { return { ok: false, error: '暂时拿不到 ' + input.symbol + ' 的价格，请稍后再试（' + e.message + '）' }; }
    if (!hit) return { ok: false, error: '找不到 ' + input.symbol + ' 的价格' };
    const alert = { symbol: input.symbol, key: hit.key, op: input.op, value: input.value, ...(input.call ? { call: true } : {}) };
    if (alert.op === 'reach') alert.op = alert.value >= hit.price ? 'above' : 'below';
    if (alert.op !== 'move' && checkAlert(alert, { price: hit.price, now: now(), samples: [] })) {
      return { ok: false, error: input.symbol + ' 现在是 ' + fmtNum(hit.price) + '，已经满足「' + describeAlert(alert) + '」' };
    }
    const same = d.alerts.find((a) => !a.firedAt && a.key === alert.key && a.op === alert.op && a.value === alert.value);
    if (same) {
      if (alert.call && !same.call) { same.call = true; await store.save(); }
      return { ok: true, alert: same, price: hit.price, duplicate: true };
    }
    if (d.alerts.length >= MAX_ALERTS) {
      const old = d.alerts.findIndex((a) => a.firedAt && a.op !== 'move');
      if (old < 0) return { ok: false, error: '提醒已达 ' + MAX_ALERTS + ' 条，请先删掉一些' };
      d.alerts.splice(old, 1);
    }
    const saved = { id: randomUUID(), ...alert, createdAt: now() };
    d.alerts.push(saved);
    await store.save();
    return { ok: true, alert: saved, price: hit.price };
  }

  async function remove(id) {
    const d = await open();
    const i = d.alerts.findIndex((a) => a.id === id);
    if (i < 0) return { ok: false, error: 'No alert with id ' + String(id) };
    d.alerts.splice(i, 1);
    await store.save();
    return { ok: true, removed: id };
  }

  async function view() {
    const d = await open();
    return { alerts: d.alerts.map((a) => ({ ...a, text: describeAlert(a) })), feed: d.feed, briefing: briefSettings(d.briefing) };
  }

  async function checkPrices(d) {
    // A level alert is done once it fired; a move alert keeps running and rests for an hour after each hit.
    const live = d.alerts.filter((a) => (a.op === 'move' ? !a.firedAt || now() - a.firedAt >= HOUR : !a.firedAt));
    if (!live.length) return [];
    const got = await prices([...new Set(live.map((a) => a.key))]);
    const t = now();
    const out = [];
    for (const key of new Set(live.map((a) => a.key))) {
      const q = got[key];
      if (!q || !(q.price > 0)) continue;
      const past = (samples.get(key) || []).filter((s) => t - s.t <= HOUR);
      const seen = q.price1h > 0 ? [{ t: t - HOUR, p: q.price1h }, ...past] : past;
      for (const a of live.filter((x) => x.key === key)) {
        const hit = checkAlert(a, { price: q.price, now: t, samples: seen });
        if (!hit) continue;
        a.firedAt = t; a.firedPrice = hit.price;
        const body = '现价 ' + fmtNum(hit.price) + (hit.movePct ? '，1 小时内 ' + (hit.movePct > 0 ? '+' : '') + hit.movePct + '%' : '');
        out.push({ kind: 'alert', title: describeAlert(a), body, symbol: a.symbol, call: !!a.call });
      }
      samples.set(key, [...past, { t, p: q.price }]);
    }
    return out;
  }

  async function checkReminders(d) {
    const due = dueReminders(await reminders(), d.seen, now());
    for (const x of due) d.seen[x.key] = now();
    for (const [k, t] of Object.entries(d.seen)) if (now() - t > 7 * 24 * HOUR) delete d.seen[k];
    return due.map(({ item }) => ({ kind: 'reminder', title: item.title, body: item.time ? item.time + ' 到点了' : '今天', call: !!item.call }));
  }

  async function setBriefing(input) {
    const d = await open();
    try { d.briefing = changeBrief(d.briefing, input); } catch (e) { return { ok: false, error: e.message }; }
    await store.save();
    return { ok: true, briefing: d.briefing };
  }
  /** Give a briefing right away, to hear what it is like; the scheduled one still comes. */
  async function briefNow(slot) {
    const d = await open();
    const b = await brief(slot, now());
    if (!b) return { ok: true, briefing: null };
    const r = await notify({ kind: 'brief', slot, ...b, call: briefSettings(d.briefing).call });
    return { ok: true, briefing: b, ...(r && r.error ? { warning: r.error } : {}) };
  }
  async function checkBriefing(d) {
    const s = briefSettings(d.briefing); const out = [];
    for (const slot of dueBriefs(s, d.briefed, now())) {
      const b = await brief(slot, now());
      d.briefed[slot] = dayOf(now());
      if (b) out.push({ kind: 'brief', slot, ...b, call: s.call });
    }
    return out;
  }

  async function run() {
    const d = await open();
    const events = [];
    for (const step of [checkPrices, checkReminders, checkBriefing]) {
      try { events.push(...await step(d)); } catch (e) { console.warn('elans-stack watch:', e && e.message ? e.message : e); }
    }
    if (!events.length) return;
    for (const e of events) push(d, e);
    await store.save(); // before notifying, so a crash cannot ring twice
    for (const e of events) {
      try {
        const r = await notify(e);
        if (r && r.error) { const f = d.feed.find((x) => x.title === e.title && x.kind === e.kind); if (f) { f.note = r.error; await store.save(); } }
      } catch (err) { console.warn('elans-stack notify:', err && err.message ? err.message : err); }
    }
  }

  /** One pass; a pass that is still running is shared instead of started twice. */
  function tick() {
    if (!running) running = run().finally(() => { running = null; });
    return running;
  }
  return { add, remove, view, tick, setBriefing, briefNow };
}
