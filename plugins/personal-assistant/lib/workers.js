import { execFile } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { createService, runOnce } from './supervisor.js';
import { WORKER_DIR, WORKER_SRC, migrateLegacy } from './paths.js';

const WORKER_FILES = ['telegram_gateway.py', 'requirements.txt', 'dot_voice.py', 'dot_audio.js', 'muse_voice.py', 'muse_teach.js', 'page_voice.py', 'plain_chrome.py'];
/** Voices that are a web page in the gateway's own Chrome: their setup script, and the file it leaves behind. */
const PAGES = { muse: ['muse_voice.py', 'muse-target.json'], dot: ['dot_voice.py', 'dot-url'] };

/** Workers run from the data directory so installing or upgrading the package never touches their venv, node_modules or login. */
function syncWorkerFiles() {
  migrateLegacy();
  mkdirSync(WORKER_DIR, { recursive: true, mode: 0o700 });
  for (const file of WORKER_FILES) copyFileSync(join(WORKER_SRC, file), join(WORKER_DIR, file));
}
const EXTRA_BIN = ['/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', join(homedir(), '.local', 'bin')];

const exec = (cmd, args) => new Promise((resolve) => {
  execFile(cmd, args, { timeout: 15_000 }, (error, stdout, stderr) => resolve(error ? '' : `${stdout}${stderr}`.trim()));
});

function findBinary(name, override) {
  if (override) return existsSync(override) ? override : undefined;
  const dirs = [...(process.env.PATH ?? '').split(delimiter), ...EXTRA_BIN];
  for (const dir of dirs) {
    const candidate = join(dir, name);
    if (dir && existsSync(candidate)) return candidate;
  }
  return undefined;
}

async function findPython(override) {
  const names = override ? [override] : ['python3.13', 'python3.12', 'python3.11', 'python3.10', 'python3'];
  for (const name of names) {
    const path = name.includes('/') ? (existsSync(name) ? name : undefined) : findBinary(name);
    if (!path) continue;
    const version = await exec(path, ['-c', 'import sys;print(sys.version_info[0]*100+sys.version_info[1])']);
    if (Number(version) >= 310) return path;
  }
  return undefined;
}

/**
 * The Telegram gateway process. Its credentials come from the DSH credential store at every (re)start, so a changed
 * secret reaches the next restart without editing any file.
 */
export function createWorkers(ctx, getConfig) {
  async function resolveEnv(config) {
    const read = async (ref) => (await ctx.credentials.resolve(ref))?.value;
    const values = {
      DSH_VOICE_BRIDGE_TOKEN: await read(config.bridgeTokenEnv),
      TG_API_ID: await read(config.telegramApiIdEnv),
      TG_API_HASH: await read(config.telegramApiHashEnv),
    };
    const missing = Object.entries(values).filter(([, v]) => !v).map(([k]) => k);
    return { values, missing };
  }

  function baseEnv(values) {
    const path = [...(process.env.PATH ?? '').split(delimiter), ...EXTRA_BIN].filter(Boolean).join(delimiter);
    return {
      ...process.env,
      PATH: path,
      ...values,
      DSH_BASE_URL: ctx.webServer.getOrigin(),
      INCOMING_VOICE: getConfig().incomingVoice,
      PYTHONUNBUFFERED: '1',
    };
  }

  const secretsOf = (values) => Object.entries(values)
    .filter(([key]) => /SECRET|TOKEN|HASH|KEY/.test(key)).map(([, v]) => v);

  const gateway = createService({
    name: 'gateway',
    async prepare(log, status) {
      syncWorkerFiles();
      const config = getConfig();
      const { values, missing } = await resolveEnv(config);
      if (missing.length) return { ok: false, reason: `missing credentials: ${missing.join(', ')}` };
      const venvPython = join(WORKER_DIR, '.venv', 'bin', 'python');
      const env = baseEnv(values);
      if (!existsSync(venvPython)) {
        const python = await findPython(config.pythonPath);
        if (!python) return { ok: false, reason: 'Python 3.10 or newer was not found (set pythonPath)' };
        status('creating Python environment');
        if (await runOnce(python, ['-m', 'venv', join(WORKER_DIR, '.venv')], { cwd: WORKER_DIR, env }, log) !== 0) {
          return { ok: false, reason: 'creating the Python venv failed; see logs' };
        }
        status('installing gateway dependencies');
        const pip = await runOnce(venvPython, ['-m', 'pip', 'install', '-q', '-r', 'requirements.txt'], { cwd: WORKER_DIR, env }, log);
        if (pip !== 0) return { ok: false, reason: 'pip install failed; see logs' };
      }
      if (!await exec(venvPython, ['-c', 'import playwright; print("ready")'])) {
        status('installing the browser dependency');
        const code = await runOnce(venvPython, ['-m', 'pip', 'install', 'playwright>=1.55,<2'], { cwd: WORKER_DIR, env }, log);
        if (code !== 0) return { ok: false, reason: 'could not install the browser dependency' };
      }
      const session = join(WORKER_DIR, `${config.telegramSession}.session`);
      if (!existsSync(session)) {
        return { ok: false, reason: `Telegram login required: run  ${join(WORKER_DIR, '.venv/bin/python')} ${join(WORKER_DIR, 'telegram_gateway.py')} --login  in a terminal` };
      }
      return {
        ok: true, command: venvPython, args: ['telegram_gateway.py'], cwd: WORKER_DIR,
        env: { ...env, TG_SESSION: config.telegramSession }, secrets: secretsOf(values),
      };
    },
  });

  const setup = { voice: '', running: false, error: '' };

  /** How the gateway currently runs the page: hidden, window, signin, setup or blocked. */
  function pageState(voice) {
    if (gateway.snapshot().state !== 'running') return '';
    try {
      const saved = JSON.parse(readFileSync(join(WORKER_DIR, 'voice-state.json'), 'utf8'));
      return saved.voice === voice ? String(saved.state) : '';
    } catch {
      return '';
    }
  }

  return {
    /** Open Chrome so the user can sign in to the chosen voice page. Resolves as soon as it is under way. */
    async setupPage() {
      const voice = getConfig().incomingVoice;
      if (setup.running) return { ok: true };
      const python = join(WORKER_DIR, '.venv', 'bin', 'python');
      if (!existsSync(python) || !await exec(python, ['-c', 'import playwright; print("ready")'])) {
        return { ok: false, error: 'the gateway is still installing its dependencies' };
      }
      syncWorkerFiles();
      Object.assign(setup, { voice, running: true, error: '' });
      let last = '';
      void runOnce(python, [PAGES[voice][0], '--setup'], { cwd: WORKER_DIR, env: process.env }, (line) => { last = line; })
        .then((code) => Object.assign(setup, { running: false, error: code === 0 ? '' : last.slice(0, 300) }));
      return { ok: true };
    },
    /** The voice page's setup and state, so the panel can say what is needed. */
    page() {
      const voice = getConfig().incomingVoice;
      const own = setup.voice === voice;
      return { voice, ready: existsSync(join(WORKER_DIR, PAGES[voice][1])), running: own && setup.running, error: own ? setup.error : '', state: pageState(voice) };
    },
    start: () => gateway.start(),
    /** Apply new settings: stop the gateway and start it again when autoStart is on. */
    async restart() {
      await gateway.stop();
      if (getConfig().autoStart) gateway.start();
    },
    stop: () => gateway.stop(),
    snapshot: () => gateway.snapshot(),
  };
}
