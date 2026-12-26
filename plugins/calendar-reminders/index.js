import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { merge3, withFileLock } from './merge.js';
import { lanExpose, exposeTool, routeRejection } from './common.js';

export const inject = ['tools', 'webServer', 'connection'];

const ROUTE = '/plugin-api/calendar-reminders';
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
export const REPEATS = ['daily', 'weekdays', 'weekly', 'monthly', 'yearly'];

/**
 * The next date of a repeating item after `from` (YYYY-MM-DD). Monthly and yearly keep the original day and
 * fall back to the month's last day (Jan 31 -> Feb 28 -> Mar 31). `anchor` is the day of month to keep.
 */
export function nextDate(from, repeat, anchor) {
  const [y, m, d] = from.split('-').map(Number);
  const pad = (n) => String(n).padStart(2, '0');
  const fmt = (x) => x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate());
  const day = anchor || d;
  const clampDay = (yy, mm) => new Date(yy, mm, Math.min(day, new Date(yy, mm + 1, 0).getDate()));
  if (repeat === 'daily') return fmt(new Date(y, m - 1, d + 1));
  if (repeat === 'weekly') return fmt(new Date(y, m - 1, d + 7));
  if (repeat === 'weekdays') {
    const x = new Date(y, m - 1, d + 1);
    while (x.getDay() === 0 || x.getDay() === 6) x.setDate(x.getDate() + 1);
    return fmt(x);
  }
  if (repeat === 'monthly') return fmt(clampDay(y, m));
  if (repeat === 'yearly') return fmt(clampDay(y + 1, m - 1));
  return null;
}

function dataFile() {
  const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
  return path.join(home, 'plugin-data', 'calendar-reminders.json');
}

async function mtimeOf(file) {
  try { return (await fs.stat(file)).mtimeMs; } catch { return null; }
}
async function readItems(file) {
  try {
    const parsed = JSON.parse(await fs.readFile(file, 'utf8'));
    return Array.isArray(parsed.items) ? parsed.items : [];
  } catch (error) {
    if (error && error.code === 'ENOENT') return [];
    throw error;
  }
}

/**
 * Small JSON store; writes are serialized, atomic (temp file + rename) and hold the shared per-file lock.
 * When another writer (cloud sync) replaced the file, load() re-reads it and save() three-way merges onto it.
 */
class Store {
  constructor(file) {
    this.file = file;
    this.items = null;
    this.baseText = null;
    this.mtime = null;
    this.queue = Promise.resolve();
  }
  async load() {
    const mtime = await mtimeOf(this.file);
    if (this.items && mtime === this.mtime) return this.items;
    this.items = await readItems(this.file);
    this.baseText = JSON.stringify(this.items);
    this.mtime = mtime;
    return this.items;
  }
  save() {
    const run = () => withFileLock(this.file, async () => {
      const mtime = await mtimeOf(this.file);
      if (this.baseText !== null && mtime !== this.mtime) {
        const merged = merge3(JSON.parse(this.baseText), this.items, await readItems(this.file));
        this.items.length = 0;
        this.items.push(...merged);
      }
      await fs.mkdir(path.dirname(this.file), { recursive: true });
      const tmp = this.file + '.' + process.pid + '.tmp';
      await fs.writeFile(tmp, JSON.stringify({ version: 1, items: this.items }, null, 2));
      await fs.rename(tmp, this.file);
      this.baseText = JSON.stringify(this.items);
      this.mtime = await mtimeOf(this.file);
    });
    this.queue = this.queue.then(run, run);
    return this.queue;
  }
}

function localToday() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

function validate(input) {
  const out = {};
  if (input.title !== undefined) {
    const title = String(input.title).trim();
    if (!title) return { error: 'title must not be empty' };
    out.title = title.slice(0, 200);
  }
  if (input.date !== undefined) {
    if (input.date === null || input.date === '') out.date = null;
    else if (!DATE_RE.test(String(input.date)) || Number.isNaN(Date.parse(input.date))) return { error: 'date must be YYYY-MM-DD' };
    else out.date = String(input.date);
  }
  if (input.time !== undefined) {
    if (input.time === null || input.time === '') out.time = null;
    else if (!TIME_RE.test(String(input.time))) return { error: 'time must be HH:mm (24-hour)' };
    else out.time = String(input.time);
  }
  if (input.notes !== undefined) out.notes = String(input.notes).slice(0, 2000);
  if (input.call !== undefined) out.call = input.call === true;
  if (input.repeat !== undefined) {
    if (input.repeat === null || input.repeat === '' || input.repeat === 'none') out.repeat = null;
    else if (!REPEATS.includes(String(input.repeat))) return { error: 'repeat must be one of ' + REPEATS.join(', ') + ' or none' };
    else out.repeat = String(input.repeat);
  }
  return { value: out };
}

export const SNOOZE = ['1h', 'tonight', 'tomorrow'];
const TONIGHT = '20:00';
/** Where a reminder goes when it is put off. "tomorrow" keeps its time of day. */
export function snoozeTo(item, until, now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  const day = (d) => d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  const clock = (d) => p(d.getHours()) + ':' + p(d.getMinutes());
  if (until === '1h') { const d = new Date(now.getTime() + 3600 * 1000); return { date: day(d), time: clock(d) }; }
  if (until === 'tonight') return clock(now) < TONIGHT ? { date: day(now), time: TONIGHT } : null;
  return { date: day(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)), time: item.time || null };
}

function sortItems(items) {
  return [...items].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    const ka = (a.date || '9999-99-99') + ' ' + (a.time || '99:99');
    const kb = (b.date || '9999-99-99') + ' ' + (b.time || '99:99');
    return ka < kb ? -1 : ka > kb ? 1 : 0;
  });
}

function filterScope(items, scope) {
  const today = localToday();
  switch (scope) {
    case 'today': return items.filter((i) => !i.done && i.date === today);
    case 'overdue': return items.filter((i) => !i.done && i.date && i.date < today);
    case 'upcoming': return items.filter((i) => !i.done && i.date && i.date > today);
    case 'open': return items.filter((i) => !i.done);
    case 'done': return items.filter((i) => i.done);
    default: return items;
  }
}

export function apply(ctx) {
  const store = new Store(dataFile());

  async function dropSchedule(item) {
    const schedule = ctx.get('schedule');
    if (!schedule || !item.scheduleId || !item.sessionId) return;
    try { await schedule.delete({ sessionId: item.sessionId, id: item.scheduleId }); } catch { /* already gone */ }
    delete item.scheduleId;
    delete item.sessionId;
  }

  async function createSchedule(item, sessionId) {
    const schedule = ctx.get('schedule');
    if (!schedule) return 'The schedule service is not available, so no chat notification was created.';
    if (!item.date) return 'A date is required to schedule a notification.';
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    try {
      const record = await schedule.create(sessionId, {
        title: item.title.slice(0, 100),
        prompt: 'Reminder due: ' + item.title + (item.notes ? '\n' + item.notes : ''),
        at: { date: item.date, time: (item.time || '09:00') + ':00', time_zone: zone },
      });
      item.scheduleId = record.id;
      item.sessionId = sessionId;
      return null;
    } catch (error) {
      return 'Saved, but the chat notification could not be scheduled: ' + (error && error.message ? error.message : String(error));
    }
  }

  /** The single operation used by both the UI route and the agent tool. */
  async function run(input, agentId) {
    const items = await store.load();
    const action = input.action;
    if (action === 'list') {
      return { ok: true, items: sortItems(filterScope(items, input.scope)), today: localToday() };
    }
    if (action === 'add') {
      const checked = validate({ ...input, title: input.title ?? '' });
      if (checked.error) return { ok: false, error: checked.error };
      const now = new Date().toISOString();
      const item = { id: randomUUID(), title: '', notes: '', date: null, time: null, done: false, createdAt: now, updatedAt: now, ...checked.value };
      if (item.repeat && !item.date) item.date = localToday(); // a repeating item needs a first date
      if (!item.repeat) delete item.repeat;
      if (!item.call) delete item.call;
      let warning = null;
      if (input.notify && agentId) warning = await createSchedule(item, agentId);
      else if (input.notify) warning = 'Chat notifications can only be created from an agent session.';
      items.push(item);
      await store.save();
      return { ok: true, item, ...(warning ? { warning } : {}) };
    }
    const item = items.find((i) => i.id === input.id);
    if (action === 'delete' || action === 'update' || action === 'complete' || action === 'reopen' || action === 'snooze') {
      if (!item) return { ok: false, error: 'No item with id ' + String(input.id) };
    }
    if (action === 'delete') {
      await dropSchedule(item);
      items.splice(items.indexOf(item), 1);
      await store.save();
      return { ok: true, deleted: item.id };
    }
    if (action === 'update') {
      const checked = validate(input);
      if (checked.error) return { ok: false, error: checked.error };
      if (Object.keys(checked.value).some((k) => k === 'date' || k === 'time')) await dropSchedule(item);
      Object.assign(item, checked.value, { updatedAt: new Date().toISOString() });
      await store.save();
      return { ok: true, item };
    }
    if (action === 'snooze') {
      if (item.done) return { ok: false, error: 'This item is already done' };
      if (!SNOOZE.includes(input.until)) return { ok: false, error: 'until must be one of ' + SNOOZE.join(', ') };
      const to = snoozeTo(item, input.until);
      if (!to) return { ok: false, error: 'It is already past ' + TONIGHT + '; use 1h or tomorrow' };
      const now = new Date().toISOString();
      await dropSchedule(item);
      if (!item.repeat || !item.date) {
        Object.assign(item, to, { updatedAt: now });
        await store.save();
        return { ok: true, item };
      }
      // Only this occurrence moves: the series goes on to its next date and a one-off stands in, unless the series is back by then.
      let next = nextDate(item.date, item.repeat, item.repeatDay);
      for (let i = 0; next && next <= localToday() && i < 1000; i++) next = nextDate(next, item.repeat, item.repeatDay);
      if (!item.repeatDay && (item.repeat === 'monthly' || item.repeat === 'yearly')) item.repeatDay = Number(item.date.slice(8, 10));
      let once = null;
      if (next > to.date) {
        once = { ...item, ...to, id: randomUUID(), createdAt: now, updatedAt: now };
        delete once.repeat; delete once.repeatDay;
        items.push(once);
      }
      Object.assign(item, { date: next, updatedAt: now });
      await store.save();
      return { ok: true, item: once || item, next };
    }
    if (action === 'complete' && item.repeat && item.date && !item.done) {
      // A repeating item stays open and moves to its next date; a done copy keeps the history.
      const now = new Date().toISOString();
      await dropSchedule(item);
      const doneCopy = { ...item, id: randomUUID(), done: true, createdAt: now, updatedAt: now, completedFrom: item.id };
      delete doneCopy.repeat; delete doneCopy.scheduleId; delete doneCopy.sessionId;
      items.push(doneCopy);
      let next = nextDate(item.date, item.repeat, item.repeatDay);
      const today = localToday();
      // Catching up after days away: skip past dates so the next one is today or later.
      for (let i = 0; next && next < today && i < 1000; i++) next = nextDate(next, item.repeat, item.repeatDay);
      if (!item.repeatDay && (item.repeat === 'monthly' || item.repeat === 'yearly')) item.repeatDay = Number(item.date.slice(8, 10));
      item.date = next;
      item.updatedAt = now;
      await store.save();
      return { ok: true, item, completed: doneCopy, next };
    }
    if (action === 'complete' || action === 'reopen') {
      item.done = action === 'complete';
      item.updatedAt = new Date().toISOString();
      if (item.done) await dropSchedule(item);
      await store.save();
      return { ok: true, item };
    }
    return { ok: false, error: 'Unknown action: ' + String(action) };
  }

  /* ---- HTTP route for the sidebar UI ---- */
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE,
    auth: 'required',
    async handler(req, res, peer) {
      const send = (status, body) => {
        res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
        res.end(JSON.stringify(body));
      };
      const rejection = routeRejection(ctx, req, peer);
      if (rejection) return send(rejection, { ok: false, error: 'unauthorized' });
      if (req.method !== 'POST') return send(405, { ok: false, error: 'POST only' });
      try {
        let raw = '';
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 64 * 1024) return send(413, { ok: false, error: 'request too large' });
        }
        const input = raw ? JSON.parse(raw) : {};
        send(200, await run(input, undefined));
      } catch (error) {
        send(500, { ok: false, error: error && error.message ? error.message : String(error) });
      }
    },
  }), 'calendar-reminders: route');
  lanExpose(ctx, 'calendar-reminders', run, 'calendar-reminders');

  /* ---- Agent tool ---- */
  const toolDefinition = {
    name: 'calendar_reminders',
    description: 'Manage the user\'s calendar and reminder list shown in the sidebar panel. Actions: list (optional scope: all|open|today|upcoming|overdue|done), add (title, optional date YYYY-MM-DD, time HH:mm, notes, repeat daily|weekdays|weekly|monthly|yearly, notify), update (id plus changed fields), complete, reopen, snooze (id plus until: 1h, tonight or tomorrow; a repeating item only moves this once), delete (id). Set notify=true on add to also schedule a chat message at the due time in this session. Dates use the user\'s local time zone.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['list', 'add', 'update', 'complete', 'reopen', 'snooze', 'delete'], description: 'Operation to perform.' },
        id: { type: 'string', description: 'Item id from a previous list or add result. Required for update, complete, reopen, snooze and delete.' },
        until: { type: 'string', enum: SNOOZE, description: 'snooze: put it off by an hour, to 20:00 today, or to tomorrow at the same time.' },
        title: { type: 'string', description: 'Item title. Required for add.' },
        date: { type: 'string', description: 'Due date, YYYY-MM-DD. Empty string clears it on update.' },
        time: { type: 'string', description: 'Due time, HH:mm in 24-hour form. Empty string clears it on update.' },
        notes: { type: 'string', description: 'Free-form notes.' },
        repeat: { type: 'string', enum: ['none', ...REPEATS], description: 'add/update: repeat rule. Completing a repeating item records a done copy and moves the item to its next date.' },
        call: { type: 'boolean', description: 'add/update: when it is due, also phone the user through the personal assistant. Only when the user asked to be called.' },
        notify: { type: 'boolean', description: 'On add: also create a chat notification in this session at date/time (09:00 when time is omitted).' },
        scope: { type: 'string', enum: ['all', 'open', 'today', 'upcoming', 'overdue', 'done'], description: 'On list: which items to return. Defaults to all.' },
      },
      required: ['action'],
      additionalProperties: false,
    },
    output: {
      schema: { type: 'object' },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }],
    },
  };
  ctx.effect(() => ctx.tools.register({
    ...toolDefinition,
    async execute(args, exec) {
      const result = await run(args || {}, exec && exec.agent ? exec.agent.id : undefined);
      if (!result.ok) throw new Error(result.error);
      return result;
    },
  }), 'calendar-reminders: tool');
  exposeTool(ctx, toolDefinition, run, 'calendar-reminders');
}
