/** Where other plugins in this DSH process find callMe(note). Not offered to devices on the network. */
export const CALL_KEY = Symbol.for('dsh.personal-assistant.call');

/** Phone the user with a note. Refused while the gateway is down: a queued call would ring hours later instead. */
export function createCallMe(outbound, workers) {
  return async (note) => {
    if (workers.snapshot().state !== 'running') return { ok: false, error: '语音服务没有在运行' };
    return outbound.request(String(note ?? ''));
  };
}
