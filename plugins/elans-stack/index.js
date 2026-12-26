import { promises as fs } from 'node:fs';
import { Store, dataFile, registerRoute, registerTool, fetchText, errorText, clip, lanRegistry } from './common.js';
import { classify } from './capture.js';
import { describeAlert } from './alerts.js';
import { createWatcher } from './watch.js';
import { announce } from './notify.js';
import { composeBrief, SLOTS } from './briefing.js';

export const inject = ['tools', 'webServer', 'connection'];

// Host half of elans-stack. The grouping of panels happens in the browser, where the member panels register
// themselves; this half only serves the overview's weather card and remembers the city.
const ROUTE = '/plugin-api/elans-stack';
const WATCH_MS = 20 * 1000;
const WEATHER_TTL = 20 * 60 * 1000;
const FEATURE_ID = /^[\w:-]{1,60}$/;
const MAX_DISABLED = 80;
// The overview tab and the features tab itself stay on, so there is always a way back in.
const PROTECTED = new Set(['elans-overview', 'elans-features']);

export function apply(ctx) {
  const store = new Store(dataFile('elans-stack'), () => ({ version: 1, city: '', location: null, disabled: [] }));
  const cache = new Map(); // "lat,lon" -> { at, value }

  // Alerts and what was already announced belong to this machine, so they live outside the synced settings file.
  const watcher = createWatcher({
    store: new Store(dataFile('elans-watch'), () => ({ version: 1, alerts: [], feed: [], seen: {} })),
    prices: async (keys) => {
      const r = await panel('market', { action: 'ticker', keys });
      return Object.fromEntries(r.items.map((x) => [x.key, x]));
    },
    watchKeys: async () => (JSON.parse(await fs.readFile(dataFile('market'), 'utf8')).watchlist || []).map((w) => w.key),
    reminders: async () => (lanRegistry().runs.has('calendar-reminders') ? (await panel('calendar-reminders', { action: 'list', scope: 'open' })).items : []),
    notify: announce,
    brief: collectBrief,
  });
  /** Run another panel's operation in this process; throws when it is missing or refuses. */
  async function panel(id, input) {
    const entry = lanRegistry().runs.get(id);
    if (!entry) throw new Error('The ' + id + ' panel is not installed');
    const r = await entry.run(input, undefined);
    if (!r || r.ok === false) throw new Error((r && r.error) || id + ' failed');
    return r;
  }
  /** What a briefing is made of; panels that are missing or switched off in ElansStack are left out. A calendar that fails throws, so the watcher tries again instead of calling the day empty. */
  async function collectBrief(slot, now) {
    const off = new Set((await store.load()).disabled || []);
    const ask = (id, input) => (off.has(id) || !lanRegistry().runs.has(id) ? null : panel(id, input));
    const [cal, trips, wx] = await Promise.all([
      ask('calendar-reminders', { action: 'list', scope: 'open' }), Promise.resolve(ask('travel-planner', { action: 'list_trips' })).catch(() => null),
      off.has('card:weather') ? null : run({ action: 'weather' }).catch(() => null),
    ]);
    return composeBrief(slot, { items: cal ? cal.items : null, trips: (trips && trips.trips) || [], weather: wx, now });
  }
  ctx.effect(() => {
    const timer = setInterval(() => { watcher.tick().catch((e) => console.warn('elans-stack watch:', errorText(e))); }, WATCH_MS);
    timer.unref?.();
    return () => clearInterval(timer);
  }, 'elans-stack: watcher');

  async function addAlert(input) {
    const symbol = String(input.symbol || '').trim().toUpperCase();
    const value = Number(input.value);
    if (!/^[A-Z0-9][A-Z0-9.]{0,11}$/.test(symbol)) return { ok: false, error: 'symbol is required, for example BTC or NVDA' };
    if (!['below', 'above', 'reach', 'move'].includes(input.op)) return { ok: false, error: 'op must be below, above, reach or move' };
    if (!Number.isFinite(value) || value <= 0 || (input.op === 'move' && value > 100)) return { ok: false, error: 'value must be a positive number' };
    const r = await watcher.add({ symbol, op: input.op, value, call: input.call === true });
    return r.ok ? { ...r, text: describeAlert(r.alert) } : r;
  }

  async function geocode(name) {
    const url = 'https://geocoding-api.open-meteo.com/v1/search?count=1&language=zh&name=' + encodeURIComponent(name);
    const { text } = await fetchText(url, { timeoutMs: 8000 });
    const r = JSON.parse(text).results;
    if (!r || !r.length) return null;
    const g = r[0];
    return { name: g.name, country: g.country || '', admin: g.admin1 || '', latitude: g.latitude, longitude: g.longitude, timezone: g.timezone || 'auto' };
  }

  async function weather(loc, refresh) {
    const key = loc.latitude + ',' + loc.longitude;
    const hit = cache.get(key);
    if (!refresh && hit && Date.now() - hit.at < WEATHER_TTL) return hit.value;
    const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + loc.latitude + '&longitude=' + loc.longitude
      + '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m'
      + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=4&timezone=auto';
    const { text } = await fetchText(url, { timeoutMs: 10000 });
    const j = JSON.parse(text);
    const c = j.current || {};
    const d = j.daily || {};
    const value = {
      now: { temp: c.temperature_2m, feels: c.apparent_temperature, code: c.weather_code, wind: c.wind_speed_10m, humidity: c.relative_humidity_2m },
      days: (d.time || []).map((date, i) => ({ date, code: d.weather_code[i], max: d.temperature_2m_max[i], min: d.temperature_2m_min[i], rain: d.precipitation_probability_max[i] })),
    };
    cache.set(key, { at: Date.now(), value });
    return value;
  }

  /** Save one captured line in the panel it belongs to, through that panel's own operation. */
  const TARGET_PLUGIN = { note: 'notes', reminder: 'calendar-reminders', reading: 'reading-list' };
  async function capture(input) {
    const text = clip(String(input.text || '').trim(), 4000);
    if (!text) return { ok: false, error: 'text is required' };
    const c = classify(text);
    if (input.target && TARGET_PLUGIN[input.target] && input.target !== c.target) {
      delete c.alert;
      // The user picked another destination: keep the text whole.
      Object.assign(c, input.target === 'note' ? { target: 'note', body: text } : input.target === 'reading' ? classify('读 ' + text) : classify('提醒 ' + text));
    }
    if (input.preview) return { ok: true, preview: c.alert ? { ...c, title: describeAlert(c.alert) } : c };
    if (c.target === 'alert') {
      const r = await addAlert(c.alert);
      return r.ok ? { ok: true, target: 'alert', plugin: 'elans-stack', id: r.alert.id, saved: { title: r.text, price: r.price }, duplicate: !!r.duplicate } : r;
    }
    const plugin = TARGET_PLUGIN[c.target];
    const entry = lanRegistry().runs.get(plugin);
    if (!entry) return { ok: false, error: 'The ' + plugin + ' panel is not installed' };
    const args = c.target === 'note' ? { action: 'add', body: c.body }
      : c.target === 'reading' ? { action: 'add', url: c.url, ...(c.notes ? { notes: c.notes } : {}) }
        : { action: 'add', title: c.title, ...(c.date ? { date: c.date } : {}), ...(c.time ? { time: c.time } : {}), ...(c.repeat ? { repeat: c.repeat } : {}), ...(c.call ? { call: true } : {}), ...(c.notes ? { notes: c.notes } : {}) };
    if (c.target === 'reading' && !c.url) return { ok: false, error: 'No link found to save for later' };
    const r = await entry.run(args, undefined, { capture: true });
    if (!r || r.ok === false) return { ok: false, error: (r && r.error) || 'save failed' };
    const saved = r.note || r.item || {};
    return { ok: true, target: c.target, plugin, id: saved.id || null, saved: { title: saved.title || c.title || null, date: saved.date || null, time: saved.time || null, repeat: saved.repeat || null, url: saved.url || null }, duplicate: !!r.duplicate };
  }

  async function run(input) {
    const data = await store.load();
    const action = input.action || 'weather';
    if (action === 'capture') return capture(input);
    if (action === 'watch') return { ok: true, ...(await watcher.view()) };
    if (action === 'set_briefing') return watcher.setBriefing(input);
    if (action === 'briefing_now') return SLOTS.includes(input.slot) ? watcher.briefNow(input.slot) : { ok: false, error: 'slot must be morning or evening' };
    if (action === 'alert_add') return addAlert(input);
    if (action === 'alert_remove') return watcher.remove(String(input.id || ''));
    if (action === 'weather') {
      if (!data.location) return { ok: true, city: data.city || '', location: null, weather: null };
      try { return { ok: true, city: data.city, location: data.location, weather: await weather(data.location, !!input.refresh) }; }
      catch (error) { return { ok: true, city: data.city, location: data.location, weather: null, error: errorText(error) }; }
    }
    if (action === 'settings') return { ok: true, disabled: Array.isArray(data.disabled) ? data.disabled : [] };
    if (action === 'set_disabled') {
      // The full list of hidden features replaces the old one: panel ids, and card:<name> for overview cards.
      const list = Array.isArray(input.disabled) ? input.disabled : null;
      if (!list) return { ok: false, error: 'disabled must be a list of feature ids' };
      const clean = [...new Set(list.map((x) => String(x)).filter((x) => FEATURE_ID.test(x)))].slice(0, MAX_DISABLED);
      if (clean.some((x) => PROTECTED.has(x))) return { ok: false, error: 'This feature cannot be turned off' };
      data.disabled = clean; data.updatedAt = new Date().toISOString();
      await store.save();
      return { ok: true, disabled: clean };
    }
    if (action === 'set_city') {
      const city = clip(String(input.city || '').trim(), 60);
      if (!city) { data.city = ''; data.location = null; data.updatedAt = new Date().toISOString(); await store.save(); return { ok: true, city: '', location: null, weather: null }; }
      let loc;
      try { loc = await geocode(city); } catch (error) { return { ok: false, error: 'Could not look up the city: ' + errorText(error) }; }
      if (!loc) return { ok: false, error: 'City not found: ' + city };
      data.city = city; data.location = loc; data.updatedAt = new Date().toISOString();
      await store.save();
      try { return { ok: true, city, location: loc, weather: await weather(loc, true) }; } catch (error) { return { ok: true, city, location: loc, weather: null, error: errorText(error) }; }
    }
    return { ok: false, error: 'Unknown action: ' + String(action) };
  }

  registerRoute(ctx, ROUTE, run, 'elans-stack');
  registerTool(ctx, {
    name: 'quick_capture',
    description: 'Save one line from Elan into the right panel: a link goes to the reading list, text with a date or time ("明天下午3点 看牙", "周五 交周报", "tomorrow 7pm call mom") becomes a reminder, a price condition ("BTC 跌破 45000 提醒我") becomes a price alert, anything else becomes a note. A leading 记/提醒/读 (note/todo/read) forces the target, or pass target. preview=true only reports where it would go. Returns the target, the saved id and the parsed date and time.',
    parameters: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'What Elan said, as written.' },
        target: { type: 'string', enum: ['note', 'reminder', 'reading'], description: 'Optional: force the destination.' },
        preview: { type: 'boolean', description: 'Only classify; save nothing.' },
      },
      required: ['text'],
      additionalProperties: false,
    },
  }, (input) => capture(input), 'elans-stack');
  registerTool(ctx, {
    name: 'daily_briefing',
    description: 'The daily briefing: a system notification in the morning with today\'s reminders, overdue items, trip and weather, and one in the evening with what is still open and what comes tomorrow. Actions: get, set (morning and/or evening as { on, time HH:mm }, and call), now (slot: give one right away). Set call=true only when the user asked to be phoned with it.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['get', 'set', 'now'], description: 'Operation to perform.' },
        morning: { type: 'object', properties: { on: { type: 'boolean' }, time: { type: 'string' } }, additionalProperties: false, description: 'set: the morning briefing.' },
        evening: { type: 'object', properties: { on: { type: 'boolean' }, time: { type: 'string' } }, additionalProperties: false, description: 'set: the evening briefing.' },
        call: { type: 'boolean', description: 'set: also phone the user and read it out.' },
        slot: { type: 'string', enum: SLOTS, description: 'now: which briefing to give.' },
      },
      required: ['action'],
      additionalProperties: false,
    },
  }, async (input) => (input.action === 'set' ? watcher.setBriefing(input) : input.action === 'now' ? run({ action: 'briefing_now', slot: input.slot }) : { ok: true, briefing: (await watcher.view()).briefing }), 'elans-stack');
  registerTool(ctx, {
    name: 'price_alerts',
    description: 'Price alerts for coins and stocks, checked every 20 seconds while DSH runs; a hit shows a system notification and appears over the TV. Actions: list, add (symbol, op, value, optional call), remove (id). op: below or above a price, reach (either side), or move (percent change within one hour). Set call=true only when the user asked to be phoned.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['list', 'add', 'remove'], description: 'Operation to perform.' },
        symbol: { type: 'string', description: 'add: ticker such as BTC, ETH or NVDA.' },
        op: { type: 'string', enum: ['below', 'above', 'reach', 'move'], description: 'add: condition.' },
        value: { type: 'number', description: 'add: price, or percent for move.' },
        call: { type: 'boolean', description: 'add: also phone the user.' },
        id: { type: 'string', description: 'remove: alert id from list.' },
      },
      required: ['action'],
      additionalProperties: false,
    },
  }, (input) => (input.action === 'add' ? addAlert(input) : input.action === 'remove' ? watcher.remove(String(input.id || '')) : run({ action: 'watch' })), 'elans-stack');
}
