import { execFile } from 'node:child_process';

/**
 * Tell the user: a macOS notification, and a phone call when they asked for one. The personal assistant offers the
 * call under this process-wide key; it is deliberately not in the registry that serves devices on the network.
 */
export const CALL_KEY = Symbol.for('dsh.personal-assistant.call');

function banner(title, body) {
  if (process.platform !== 'darwin') return Promise.resolve();
  // Title and body go in as arguments, so their text is never read as script.
  const script = ['on run argv', 'display notification (item 2 of argv) with title (item 1 of argv) sound name "Glass"', 'end run'];
  return new Promise((resolve) => {
    execFile('/usr/bin/osascript', [...script.flatMap((l) => ['-e', l]), title, body], { timeout: 10000 }, (error) => {
      if (error) console.warn('elans-stack notification:', error.message);
      resolve();
    });
  });
}

const ICON = { alert: '📈 ', reminder: '⏰ ', morning: '☀️ ', evening: '🌙 ' };

export async function announce({ kind, slot, title, body, call }, { show = banner } = {}) {
  await show((ICON[slot] || ICON[kind] || '') + title, body || ' ');
  if (!call) return {};
  const phone = globalThis[CALL_KEY];
  if (typeof phone !== 'function') return { error: '语音通话插件没有启用，没有打电话' };
  const r = await phone(title + (body ? '。' + body : ''));
  return r && r.ok ? { called: true } : { error: '电话没有打出去：' + ((r && r.error) || '未知原因') };
}
