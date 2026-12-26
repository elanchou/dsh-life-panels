/** Every setting with its default; the Schema below documents the same fields for the Settings UI. */
export const DEFAULTS = {
  incomingVoice: 'muse',
  myTelegramId: '',
  ringTimeoutSeconds: 45,
  retries: 1,
  autoStart: true,
  telegramSession: 'dsh-voice',
  pythonPath: '',
  bridgeTokenEnv: 'DSH_VOICE_BRIDGE_TOKEN',
  telegramApiIdEnv: 'TG_API_ID',
  telegramApiHashEnv: 'TG_API_HASH',
};

export const VOICES = { muse: 'Muse', dot: 'Dot' };

const int = (value, fallback, min, max) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, Math.round(number))) : fallback;
};

/** Before version 2 there was a list of allowed callers and a choice of whom to call back; that person is "me" now. */
export function migrate(raw = {}) {
  if (raw.myTelegramId || !Array.isArray(raw.allowedCallers)) return raw;
  const allowed = raw.allowedCallers.map((id) => String(id).trim());
  const wanted = String(raw.callbackUser ?? '').trim();
  return { ...raw, myTelegramId: allowed.includes(wanted) ? wanted : allowed[0] ?? '' };
}

/** Merge a raw plugin row config over the defaults and coerce every field to a safe value. */
export function normalizeConfig(raw = {}) {
  const c = { ...DEFAULTS, ...migrate(raw) };
  const out = {};
  for (const [key, fallback] of Object.entries(DEFAULTS)) {
    if (typeof fallback === 'string') out[key] = typeof c[key] === 'string' ? c[key].trim() : fallback;
  }
  out.incomingVoice = c.incomingVoice in VOICES ? c.incomingVoice : DEFAULTS.incomingVoice;
  out.myTelegramId = /^\d{3,20}$/.test(out.myTelegramId) ? out.myTelegramId : '';
  out.autoStart = typeof c.autoStart === 'boolean' ? c.autoStart : DEFAULTS.autoStart;
  out.ringTimeoutSeconds = int(c.ringTimeoutSeconds, DEFAULTS.ringTimeoutSeconds, 15, 120);
  out.retries = int(c.retries, DEFAULTS.retries, 0, 3);
  return out;
}

/** Settings schema for the Settings UI. Optional: the plugin works without it. */
export async function buildSchema() {
  let Schema;
  try {
    Schema = (await import('@deepseek-ai/schemastery')).default;
  } catch {
    return undefined;
  }
  const str = (key, text) => Schema.string().default(DEFAULTS[key]).description(text);
  const num = (key, text, min, max) => Schema.number().min(min).max(max).default(DEFAULTS[key]).description(text);
  return Schema.object({
    // Not a union: a row still holding the old value 'lucy' must not keep the plugin from loading.
    incomingVoice: str('incomingVoice', 'Who you talk to: muse or dot.'),
    myTelegramId: str('myTelegramId', 'Your numeric Telegram user id. Only this account is put through, and only it is called. Empty rejects every call.'),
    ringTimeoutSeconds: num('ringTimeoutSeconds', 'Seconds to let your phone ring.', 15, 120),
    retries: num('retries', 'Extra attempts after a missed or busy call.', 0, 3),
    autoStart: Schema.boolean().default(true).description('Start the Telegram gateway with the plugin.'),
    telegramSession: str('telegramSession', 'Name of the Telegram login session file.'),
    pythonPath: str('pythonPath', 'Path to Python 3.10 or newer when it is not on PATH.'),
    bridgeTokenEnv: str('bridgeTokenEnv', 'Credential ref holding the shared bridge token.'),
    telegramApiIdEnv: str('telegramApiIdEnv', 'Credential ref holding the Telegram api_id.'),
    telegramApiHashEnv: str('telegramApiHashEnv', 'Credential ref holding the Telegram api_hash.'),
  });
}
