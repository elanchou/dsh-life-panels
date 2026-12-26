import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { OUTBOUND_FILE } from './paths.js';

const RETRY_DELAY_MS = 2 * 60 * 1000;
const STALE_MS = 12 * 60 * 60 * 1000;
const LEASE_MARGIN_MS = 90 * 1000;
const MAX_HISTORY = 20;
const RETRYABLE = new Set(['noanswer', 'busy', 'error']);

const clip = (text, max) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/** What is read out when the user picks up, before the voice page joins. Nothing when there is nothing to tell. */
export function buildSpeech(note, voiceName) {
  const text = clip(note, 500).replace(/[。.\s]+$/, '');
  if (!text) return '';
  return /[\u4e00-\u9fff]/.test(text) ? `你好，${text}。下面为你接通 ${voiceName}。` : `Hello. ${text}. Connecting you to ${voiceName}.`;
}

/**
 * Calls to the user: from the "Call me" button, or a reminder of another plugin. The Telegram gateway polls `claim()`,
 * dials, and reports the outcome with `report()`; nothing here touches the network.
 */
export function createOutbound(getConfig, log, file = OUTBOUND_FILE) {
  let pending; // { note, attempts, queuedAt, notBefore }
  let inflight; // the same with { id, leasedAt }
  let history = [];
  let loaded = false;

  async function load() {
    if (loaded) return;
    loaded = true;
    try {
      const data = JSON.parse(await readFile(file, 'utf8'));
      if (Array.isArray(data.history)) history = data.history;
    } catch { /* first run */ }
  }

  async function persist() {
    try {
      await mkdir(dirname(file), { recursive: true, mode: 0o700 });
      const temp = `${file}.${process.pid}.tmp`;
      await writeFile(temp, JSON.stringify({ history }), { mode: 0o600 });
      await rename(temp, file);
    } catch (error) {
      log('error', `could not save call history: ${error?.message ?? error}`);
    }
  }

  async function request(note) {
    await load();
    if (!getConfig().myTelegramId) return { ok: false, error: 'your Telegram user id is not set' };
    if (inflight || pending) return { ok: false, error: 'a call is already on its way' };
    pending = { note: clip(note, 500), attempts: 0, queuedAt: Date.now(), notBefore: 0 };
    log('call-queued', 'call requested');
    return { ok: true };
  }

  /** The gateway asks for work when it is idle. */
  async function claim(now = Date.now()) {
    await load();
    const config = getConfig();
    if (inflight) {
      if (now - inflight.leasedAt < config.ringTimeoutSeconds * 1000 + LEASE_MARGIN_MS) return undefined;
      log('error', 'call lease expired without a report; treating it as failed');
      await report(inflight.id, 'error', 'gateway did not report');
    }
    if (pending && now - pending.queuedAt > STALE_MS) pending = undefined;
    if (!pending || pending.notBefore > now || !config.myTelegramId) return undefined;
    inflight = { ...pending, id: randomUUID(), leasedAt: now };
    pending = undefined;
    log('calling', `attempt ${inflight.attempts + 1}`);
    return { id: inflight.id, userId: config.myTelegramId, ringTimeoutSeconds: config.ringTimeoutSeconds };
  }

  /** The gateway reports how the dial ended: answered, noanswer, busy, declined, privacy or error. */
  async function report(id, outcome, detail = '') {
    await load();
    if (!inflight || inflight.id !== id) return { ok: false };
    const call = inflight;
    inflight = undefined;
    history = [{ at: Date.now(), outcome, detail: clip(detail, 120) }, ...history].slice(0, MAX_HISTORY);
    if (outcome === 'privacy') {
      log('call-failed', 'Telegram privacy settings block calls from the gateway account (Settings > Privacy > Calls)');
    } else if (RETRYABLE.has(outcome) && call.attempts < getConfig().retries) {
      pending = { note: call.note, attempts: call.attempts + 1, queuedAt: call.queuedAt, notBefore: Date.now() + RETRY_DELAY_MS };
      log('call-retry', `${outcome}; trying again in ${RETRY_DELAY_MS / 60000} min`);
    } else if (outcome !== 'answered' && outcome !== 'declined') {
      log('call-failed', `${outcome}${detail ? `: ${clip(detail, 80)}` : ''}`);
    }
    await persist();
    return { ok: true };
  }

  async function snapshot() {
    await load();
    return { target: getConfig().myTelegramId ? 'configured' : 'missing', queued: pending ? 1 : 0, dialing: Boolean(inflight), history };
  }

  /** The call being dialed right now, for the gateway's call/start. */
  const current = (id) => (inflight && inflight.id === id ? { note: inflight.note } : undefined);

  return { request, claim, report, snapshot, current };
}
