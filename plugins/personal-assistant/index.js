import { BASE, controlAuth, createBridge } from './lib/bridge.js';
import { CALL_KEY } from './lib/callme.js';
import { buildSchema, normalizeConfig } from './lib/config.js';
import { createSettingsStore } from './lib/settings.js';
import { createWorkers } from './lib/workers.js';

export const name = 'livekit-telegram-voice';
export const inject = ['webServer', 'credentials'];
export const Config = await buildSchema();

export function apply(ctx, rawConfig) {
  // Read through a function so a settings change applies without rebuilding the objects below.
  const store = createSettingsStore(() => normalizeConfig(rawConfig));
  const settings = () => store.get();
  const workers = createWorkers(ctx, settings);
  const bridge = createBridge(ctx, settings, workers, store);

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: `${BASE}/api`,
    auth: controlAuth,
    handler: async (req, res) => {
      try {
        await bridge.handleApi(req, res);
      } catch {
        if (!res.headersSent) res.writeHead(500, { 'content-type': 'application/json' });
        res.end('{"error":"internal error"}');
      }
    },
  }), 'livekit-telegram-voice: control api');

  // ElansStack phones through this when a reminder or price alert asks for a call.
  ctx.effect(() => {
    globalThis[CALL_KEY] = bridge.callMe;
    return () => { if (globalThis[CALL_KEY] === bridge.callMe) delete globalThis[CALL_KEY]; };
  }, 'livekit-telegram-voice: call me');

  // Start after the web server route is registered so the gateway can reach the API at once.
  // Settings saved on the page are read first, so autoStart reflects them.
  ctx.effect(() => {
    let disposed = false;
    void store.load().then(() => { if (!disposed && settings().autoStart) workers.start(); });
    return () => { disposed = true; return workers.stop(); };
  }, 'livekit-telegram-voice: gateway');
}
