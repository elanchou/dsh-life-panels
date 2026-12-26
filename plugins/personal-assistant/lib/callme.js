/** Where other plugins in this DSH process find callMe(note). Not offered to devices on the network. */
export const CALL_KEY = Symbol.for('dsh.personal-assistant.call');

/** Whether calls can be made: every worker the chosen voice needs is running. Muse needs no LiveKit agent. */
export const voiceReady = (snapshot) => (snapshot.needed ?? ['agent', 'gateway']).every((name) => snapshot[name].state === 'running');

/** Phone the user with a note. Refused while the workers are down: a queued call would ring hours later instead. */
export function createCallMe(outbound, workers) {
  return async (note) => {
    if (!voiceReady(workers.snapshot())) return { ok: false, error: '语音服务没有在运行' };
    return outbound.requestManual(String(note ?? ''), []);
  };
}
