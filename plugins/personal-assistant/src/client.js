window.__ModuleLoader__.load({
  id: '@local/livekit-telegram-voice',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    /* @suite */
    const NS = 'livekit-telegram-voice';
    const PANEL_ID = 'livekit-telegram-voice';
    const API = '/livekit-telegram/api';
    const HEADERS = { 'content-type': 'application/json', 'x-pa-request': '1' };

    const VOICES = { muse: 'Muse', dot: 'ChatGPT Dot' };

    const dict = {
      en: {
        panel: 'Voice calls', tab: 'Voice calls', title: 'Voice calls', subtitle: 'Call your second Telegram account and talk to {voice}.',
        pg_setup_muse: 'Set up Muse', pg_setup_dot: 'Set up Dot', pg_again: 'Sign in again', pg_fail: 'Setup did not finish',
        pg_open_muse: 'Follow the two steps at the top of the Chrome window', pg_open_dot: 'In the Chrome window, pass the check, sign in and open your Dot',
        pg_todo_muse: 'Needed once: sign in to Muse, then press its call button and its hang-up button.', pg_todo_dot: 'Needed once: sign in to ChatGPT and open your Dot.',
        pg_ready: 'Signed in.', pg_hidden: 'Signed in. Runs in the background, no window needed.', pg_window: 'Signed in. This site does not work without a window, so one is kept minimized.', pg_signin: 'The page needs you to sign in or pass its check. Do it in the Chrome window and stay on the page with the call button, or press the button here.',
        pg_blocked: 'The page asks for a human check every time a call is about to use it, so it cannot take calls now. Switch to Muse in the settings, or press the button later.',
        online: 'Online', offline: 'Offline', starting: 'Starting', incoming: 'You called', outgoing: 'Called you',
        calls_active: 'On the line', calls_none: 'No call right now.', events: 'Activity', noEvents: 'Nothing yet.',
        gateway: 'Telegram gateway', autoOff: 'Auto start is off in the settings.',
        w_running: 'running', w_preparing: 'preparing', w_blocked: 'waiting', w_backoff: 'restarting', w_failed: 'failed', w_stopped: 'stopped',
        loadError: 'Could not reach the plugin.', retry: 'Retry', settings: 'Settings', set: 'configured', unset: 'missing',
        callMe: 'Call me', callMeBusy: 'Calling...', callMeSent: 'Ringing soon', callMeFail: 'Could not start the call',
        outbound: 'Calls to you', outboundNone: 'None yet.',
        o_answered: 'Answered', o_noanswer: 'No answer', o_busy: 'Busy', o_declined: 'Declined', o_error: 'Failed', o_privacy: 'Blocked by your Telegram privacy',
        needSetup: 'Enter your Telegram user id in the settings first.', notRunning: 'The gateway is not running yet.',
      },
      zh: {
        panel: '语音通话', tab: '语音通话', title: '语音通话', subtitle: '在 Telegram 给你的小号打电话，就能和 {voice} 通话。',
        pg_setup_muse: '设置 Muse', pg_setup_dot: '设置 Dot', pg_again: '重新登录', pg_fail: '设置没有完成',
        pg_open_muse: '按 Chrome 窗口顶部的提示点两下', pg_open_dot: '在 Chrome 窗口里通过验证、登录，再打开你的 Dot',
        pg_todo_muse: '只需一次：登录 Muse，然后各点一下网页上的拨号和挂断按钮。', pg_todo_dot: '只需一次：登录 ChatGPT，打开你的 Dot。',
        pg_ready: '已登录。', pg_hidden: '已登录，在后台运行，不用开着窗口。', pg_window: '已登录。这个网站不接受隐藏运行，所以留了一个最小化的窗口。', pg_signin: '网页需要你登录或通过验证。请在弹出的 Chrome 窗口里完成，然后停在能打电话的那一页，或点按钮重来。',
        pg_blocked: '网页每次接通前都要求真人验证，现在接不了电话。可以先在设置里换成 Muse，或者晚点再点按钮重试。',
        online: '在线', offline: '离线', starting: '启动中', incoming: '你打来的', outgoing: '打给你的',
        calls_active: '正在通话', calls_none: '现在没有通话。', events: '动态', noEvents: '暂无动态。',
        gateway: 'Telegram 网关', autoOff: '设置里关闭了自动启动。',
        w_running: '运行中', w_preparing: '准备中', w_blocked: '等待条件', w_backoff: '重启中', w_failed: '失败', w_stopped: '已停止',
        loadError: '无法连接插件。', retry: '重试', settings: '设置', set: '已配置', unset: '缺失',
        callMe: '打给我', callMeBusy: '呼叫中...', callMeSent: '马上来电', callMeFail: '无法发起通话',
        outbound: '打给你的电话', outboundNone: '还没有。',
        o_answered: '已接听', o_noanswer: '未接听', o_busy: '占线', o_declined: '已拒接', o_error: '失败', o_privacy: '被你的隐私设置拦截',
        needSetup: '先在设置里填入你的 Telegram 用户 ID。', notRunning: '网关还没有运行。',
      },
    };

    const CSS = `
.lkt{--lkt-accent:oklch(0.62 0.14 235);--lkt-ok:var(--dsw-alias-state-success-primary);--lkt-warn:var(--dsw-alias-state-warn-primary);--lkt-bad:var(--dsw-alias-state-error-primary);
 height:100%;overflow:auto;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.5}
.lkt *{box-sizing:border-box}
.lkt-wrap{max-width:1180px;margin:0 auto;padding:clamp(20px,4vw,40px) clamp(16px,4vw,40px) 56px;display:grid;gap:28px}
.lkt-head{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;flex-wrap:wrap}
.lkt-title{margin:0;font-size:clamp(26px,3.2vw,34px);font-weight:650;letter-spacing:-.02em;line-height:1.1}
.lkt-sub{margin:8px 0 0;max-width:46ch;color:var(--dsw-alias-label-secondary);font-size:13.5px;text-wrap:pretty}
.lkt-pill{display:inline-flex;align-items:center;gap:8px;padding:6px 12px 6px 10px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);font-size:12px;font-weight:550;white-space:nowrap}
.lkt-dot{width:8px;height:8px;border-radius:50%;background:var(--dsw-alias-state-idle-primary);flex:none}
.lkt-dot[data-on="1"]{background:var(--lkt-ok);box-shadow:0 0 0 0 color-mix(in oklch,var(--lkt-ok) 50%,transparent);animation:lkt-ping 2.4s cubic-bezier(.22,1,.36,1) infinite}
.lkt-dot[data-warn="1"]{background:var(--lkt-warn)}
@keyframes lkt-ping{0%{box-shadow:0 0 0 0 color-mix(in oklch,var(--lkt-ok) 45%,transparent)}70%,100%{box-shadow:0 0 0 7px transparent}}
.lkt-call{appearance:none;display:inline-flex;align-items:center;gap:8px;padding:8px 16px;border-radius:999px;border:0;background:var(--lkt-accent);color:#fff;font:inherit;font-weight:600;cursor:pointer;transition:transform .18s cubic-bezier(.22,1,.36,1),opacity .18s}
.lkt-call:hover{transform:translateY(-1px)}.lkt-call:active{transform:translateY(0)}
.lkt-call[disabled]{opacity:.5;cursor:default;transform:none}
.lkt-call:focus-visible{outline:2px solid var(--lkt-accent);outline-offset:3px}
.lkt-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.lkt-note{color:var(--dsw-alias-label-secondary);font-size:12px}
.lkt-btn{appearance:none;border:0;background:none;padding:2px 6px;border-radius:5px;font:inherit;font-size:11.5px;color:var(--dsw-alias-label-secondary);cursor:pointer;opacity:.6;transition:opacity .15s,color .15s,background .15s}
.lkt-btn:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2)}
.lkt-none{padding:14px 2px;color:var(--dsw-alias-label-secondary);font-size:12px}
.lkt-cols2{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:36px}
.lkt-sec{display:grid;gap:12px;align-content:start}
.lkt-sec h3{margin:0;font-size:12px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--dsw-alias-label-secondary)}
.lkt-row{display:flex;justify-content:space-between;gap:16px;padding:9px 0;border-bottom:1px solid var(--dsw-alias-border-l1)}
.lkt-row span:first-child{color:var(--dsw-alias-label-secondary)}
.lkt-row span:last-child{text-align:right;word-break:break-all}
.lkt-ev{display:grid;grid-template-columns:64px 76px 1fr;gap:10px;padding:7px 0;border-bottom:1px solid var(--dsw-alias-border-l1);font-size:12px}
.lkt-ev time{color:var(--dsw-alias-label-secondary)}
.lkt-pre{margin:0;max-height:140px;overflow:auto;padding:10px;border-radius:6px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:11px;white-space:pre-wrap;word-break:break-all}
.lkt-err{padding:20px 0;display:flex;gap:12px;align-items:center;color:var(--lkt-bad)}
@media (prefers-reduced-motion:reduce){.lkt *{animation:none!important;transition:none!important}}
`;

    function Icon({ size }) {
      return h('svg', {
        viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, style: { display: 'block' },
      }, h('path', { d: 'M21 16.4v2.9a1.9 1.9 0 0 1-2.1 1.9 18.9 18.9 0 0 1-8.2-2.9 18.6 18.6 0 0 1-5.7-5.7A18.9 18.9 0 0 1 2.1 4.3 1.9 1.9 0 0 1 4 2.2h2.9a1.9 1.9 0 0 1 1.9 1.6c.1.9.3 1.8.7 2.7a1.9 1.9 0 0 1-.4 2L7.8 9.7a15.2 15.2 0 0 0 5.7 5.7l1.2-1.2a1.9 1.9 0 0 1 2-.4c.9.3 1.8.6 2.7.7a1.9 1.9 0 0 1 1.6 1.9z' }));
    }

    async function getJson(url, signal) {
      const response = await fetch(url, { signal, cache: 'no-store' });
      if (!response.ok) throw new Error(String(response.status));
      return response.json();
    }

    function usePoll(url, ms) {
      const [state, setState] = React.useState({});
      const [tick, setTick] = React.useState(0);
      React.useEffect(() => {
        const controller = new AbortController();
        const run = async () => {
          try { setState({ data: await getJson(url, controller.signal) }); }
          catch { if (!controller.signal.aborted) setState((s) => ({ data: s.data, failed: true })); }
        };
        void run();
        const timer = setInterval(run, ms);
        return () => { clearInterval(timer); controller.abort(); };
      }, [url, ms, tick]);
      return [state, () => setTick((n) => n + 1)];
    }

    const SETTINGS_CSS = `
.lkt-icon{appearance:none;display:inline-grid;place-items:center;width:34px;height:34px;border-radius:50%;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);cursor:pointer;transition:color .18s,background .18s,transform .18s cubic-bezier(.22,1,.36,1)}
.lkt-icon:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2)}
.lkt-icon[aria-pressed="true"]{color:var(--lkt-accent);border-color:var(--lkt-accent)}
.lkt-icon:focus-visible{outline:2px solid var(--lkt-accent);outline-offset:2px}
.lkt-set{display:grid;gap:28px;max-width:760px}
.lkt-group{display:grid;gap:4px}
.lkt-group>h3{margin:0 0 6px;font-size:12px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--dsw-alias-label-secondary)}
.lkt-field{display:grid;grid-template-columns:minmax(0,220px) minmax(0,1fr);gap:6px 24px;align-items:start;padding:12px 0;border-bottom:1px solid var(--dsw-alias-border-l1)}
.lkt-field>label,.lkt-field>.lkt-lab{font-weight:550;padding-top:6px}
.lkt-hint{display:block;margin-top:3px;font-weight:400;font-size:11.5px;color:var(--dsw-alias-label-secondary);text-wrap:pretty}
.lkt-in,.lkt-sel{width:100%;font:inherit;font-size:13px;padding:7px 10px;border-radius:7px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary)}
.lkt-in:focus-visible,.lkt-sel:focus-visible{outline:2px solid var(--lkt-accent);outline-offset:1px}
.lkt-checks{display:flex;gap:16px;flex-wrap:wrap;padding-top:6px}
.lkt-checks label{display:inline-flex;gap:6px;align-items:center;cursor:pointer}
.lkt-savebar{position:sticky;bottom:0;display:flex;align-items:center;gap:12px;padding:12px 0;background:linear-gradient(to top,var(--dsw-alias-bg-base) 70%,transparent)}
.lkt-adv>summary{cursor:pointer;font-weight:550;padding:6px 0;color:var(--dsw-alias-label-secondary)}
.lkt-creds{display:grid;gap:2px;padding-top:6px}
@media (max-width:640px){.lkt-field{grid-template-columns:1fr}}
`;

    const FIELDS = [
      { key: 'incomingVoice', type: 'select', options: ['muse', 'dot'], zh: ['和谁通话', '在插件自己的 Chrome 里登录一次，之后在后台运行。'], en: ['Who you talk to', 'Signed in once in the plugin\'s own Chrome, then runs in the background.'] },
      { key: 'myTelegramId', type: 'text', zh: ['我的 Telegram 用户 ID', '一串数字。只有这个账号能接通，也只会打给它。'], en: ['My Telegram user id', 'A number. Only this account is put through, and only it is called.'] },
      { key: 'ringTimeoutSeconds', type: 'number', min: 15, max: 120, zh: ['打给我时响多久（秒）', '超时算未接。'], en: ['Ring time when calling me (seconds)', 'After this it counts as missed.'] },
      { key: 'retries', type: 'number', min: 0, max: 3, zh: ['未接重拨次数', '每次间隔 2 分钟。'], en: ['Retries after a missed call', '2 minutes apart.'] },
    ];

    const ADVANCED = [
      { key: 'autoStart', type: 'bool', zh: ['随插件自动启动', '关闭后需要自己运行网关。'], en: ['Start with the plugin', 'Turn off to run the gateway yourself.'] },
      { key: 'telegramSession', type: 'text', zh: ['Telegram 登录文件名', '对应 worker 目录下的 .session 文件。'], en: ['Telegram session name', 'The .session file in the worker directory.'] },
      { key: 'pythonPath', type: 'text', zh: ['Python 路径', '需要 3.10 或更高。找不到时才填。'], en: ['Python path', '3.10 or newer. Only if not on PATH.'] },
    ];

    const fromForm = (form) => ({ ...form, ringTimeoutSeconds: Number(form.ringTimeoutSeconds), retries: Number(form.retries) });

    function Field({ f, form, set, zh, idPrefix }) {
      const [label, hint] = zh ? f.zh : f.en;
      const id = idPrefix + f.key;
      const value = form[f.key];
      let input;
      if (f.type === 'select') {
        input = h('select', { id, className: 'lkt-sel', value, onChange: (e) => set(f.key, e.target.value) },
          f.options.map((o) => h('option', { key: o, value: o }, VOICES[o])));
      } else if (f.type === 'bool') {
        input = h('div', { className: 'lkt-checks' }, h('label', null,
          h('input', { id, type: 'checkbox', checked: Boolean(value), onChange: (e) => set(f.key, e.target.checked) }), zh ? '开启' : 'On'));
      } else {
        input = h('input', { id, className: 'lkt-in', type: f.type === 'number' ? 'number' : 'text', min: f.min, max: f.max,
          value: value == null ? '' : value, placeholder: f.placeholder, onChange: (e) => set(f.key, e.target.value), spellCheck: false });
      }
      return h('div', { className: 'lkt-field' },
        h('label', { htmlFor: id }, label, h('span', { className: 'lkt-hint' }, hint)),
        input);
    }

    function Settings({ t, onBack }) {
      const zh = t('settings') === '设置';
      const [state, refresh] = usePoll(API + '/settings', 600000);
      const [form, setForm] = React.useState(null);
      const [phase, setPhase] = React.useState('idle');
      const [error, setError] = React.useState('');
      React.useEffect(() => { if (state.data && !form) setForm(state.data.values); }, [state.data]);
      if (state.failed && !state.data) return h('div', { className: 'lkt-err' }, t('loadError'), h('button', { className: 'lkt-btn', style: { opacity: 1 }, onClick: refresh }, t('retry')));
      if (!form) return null;
      const set = (key, value) => { setForm((f) => ({ ...f, [key]: value })); setPhase('dirty'); };
      const save = async () => {
        setPhase('saving'); setError('');
        try {
          const response = await fetch(API + '/settings', { method: 'POST', headers: HEADERS, body: JSON.stringify({ values: fromForm(form) }) });
          const body = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(body.error || String(response.status));
          setForm(body.values);
          setPhase(body.restarted ? 'restarted' : 'saved');
        } catch (e) { setError(String(e && e.message || e)); setPhase('error'); }
      };
      const reset = () => { setForm({ ...state.data.defaults, myTelegramId: form.myTelegramId }); setPhase('dirty'); };
      const msg = { saved: zh ? '已保存' : 'Saved', restarted: zh ? '已保存，网关正在重启' : 'Saved. Restarting the gateway.', saving: zh ? '保存中...' : 'Saving...', error: (zh ? '保存失败：' : 'Could not save: ') + error }[phase];
      return h('div', { className: 'lkt-set' },
        h('div', { className: 'lkt-actions' }, h('button', { className: 'lkt-btn', style: { opacity: 1 }, onClick: onBack }, '← ' + (zh ? '返回' : 'Back'))),
        h('section', { className: 'lkt-group' }, FIELDS.map((f) => h(Field, { key: f.key, f, form, set, zh, idPrefix: 'lkt-f-' }))),
        h('details', { className: 'lkt-group lkt-adv' }, h('summary', null, zh ? '高级' : 'Advanced'),
          ADVANCED.map((f) => h(Field, { key: f.key, f, form, set, zh, idPrefix: 'lkt-f-' })),
          h('div', { className: 'lkt-field' }, h('span', { className: 'lkt-lab' }, zh ? '凭据' : 'Credentials',
            h('span', { className: 'lkt-hint' }, zh ? '密钥存放在 DSH 凭据库里，这里只显示是否已配置。' : 'Secrets live in the DSH credential store. Only their presence is shown.')),
            h('div', { className: 'lkt-creds' }, state.data.credentials.map((c) => h(Row, { key: c.ref, label: c.label + ' · ' + c.ref },
              h('span', { style: { display: 'inline-flex', gap: 8, alignItems: 'center' } }, h('i', { className: 'lkt-dot', 'data-on': c.configured ? 1 : 0, 'data-warn': c.configured ? 0 : 1 }), c.configured ? t('set') : t('unset'))))))),
        h('div', { className: 'lkt-savebar' },
          h('button', { className: 'lkt-call', disabled: phase === 'saving' || phase === 'idle' || phase === 'saved' || phase === 'restarted', onClick: save }, zh ? '保存' : 'Save'),
          h('button', { className: 'lkt-btn', style: { opacity: 1 }, onClick: reset }, zh ? '恢复默认' : 'Reset to defaults'),
          msg ? h('span', { className: 'lkt-note', role: 'status', style: phase === 'error' ? { color: 'var(--lkt-bad)' } : null }, msg) : null));
    }

    function Row({ label, children }) {
      return h('div', { className: 'lkt-row' }, h('span', null, label), h('span', null, children));
    }

    const clock = (at) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    function Overview({ t, data }) {
      const history = data.outbound.history;
      const gateway = data.gateway;
      return h('div', { className: 'lkt-cols2' },
        h('div', { className: 'lkt-sec' },
          h('h3', null, t('calls_active')),
          data.activeCalls.length === 0 ? h('div', { className: 'lkt-none' }, t('calls_none'))
            : data.activeCalls.map((call, i) => h(Row, { key: i, label: t(call.outgoing ? 'outgoing' : 'incoming') + ' · ' + clock(call.startedAt) }, VOICES[call.voice])),
          h('h3', null, t('outbound')),
          history.length === 0 ? h('div', { className: 'lkt-none' }, t('outboundNone'))
            : history.slice(0, 5).map((item, i) => h(Row, { key: i, label: new Date(item.at).toLocaleString([], { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) }, t('o_' + item.outcome)))),
        h('div', { className: 'lkt-sec' },
          h('h3', null, t('gateway')),
          data.autoStart === false ? h('div', { className: 'lkt-none' }, t('autoOff')) : null,
          h(Row, { label: t('w_' + gateway.state) }, gateway.pid ? 'pid ' + gateway.pid : ''),
          gateway.reason ? h('div', { style: { color: 'var(--lkt-bad)', fontSize: 12, wordBreak: 'break-word' } }, gateway.reason) : null,
          gateway.logs.length ? h('pre', { className: 'lkt-pre' }, gateway.logs.filter((l) => !l.includes('objc[')).slice(-5).map((l) => l.slice(0, 220)).join('\n')) : null,
          h('h3', null, t('events')),
          data.events.length === 0 ? h('div', { className: 'lkt-none' }, t('noEvents'))
            : data.events.slice(0, 8).map((event, i) => h('div', { key: i, className: 'lkt-ev' },
              h('time', null, clock(event.at)),
              h('span', { style: { color: event.kind === 'error' ? 'var(--lkt-bad)' : 'var(--lkt-accent)', fontWeight: 600 } }, event.kind),
              h('span', { style: { wordBreak: 'break-word' } }, event.detail)))));
    }

    /** Sign-in and state of the voice page. One press opens Chrome; nothing else ever needs its window. */
    function PageSetup({ t, page }) {
      const [error, setError] = React.useState('');
      const [opened, setOpened] = React.useState(false);
      React.useEffect(() => { if (page.running) setOpened(false); }, [page.running]);
      const press = async () => {
        setError(''); setOpened(true);
        try {
          const response = await fetch(API + '/page/setup', { method: 'POST', headers: HEADERS, body: '{}' });
          if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || String(response.status));
        } catch (e) { setOpened(false); setError(String(e && e.message || e)); }
      };
      const busy = opened || page.running;
      const stuck = ['signin', 'blocked'].includes(page.state);
      const problem = error || page.error || (stuck ? t('pg_' + page.state) : '');
      const fine = page.ready && !stuck;
      const said = t(['hidden', 'window'].includes(page.state) ? 'pg_' + page.state : 'pg_ready');
      return h('div', { className: 'lkt-actions', style: { flexWrap: 'wrap' } },
        h('button', { className: fine ? 'lkt-btn' : 'lkt-call', style: fine ? { opacity: 1 } : null, disabled: busy, onClick: press }, t(page.ready ? 'pg_again' : 'pg_setup_' + page.voice)),
        h('span', { className: 'lkt-note', role: 'status', style: problem && !busy ? { color: 'var(--lkt-bad)' } : null },
          busy ? t('pg_open_' + page.voice) : error || page.error ? t('pg_fail') + ': ' + problem : problem || (page.ready ? said : t('pg_todo_' + page.voice))));
    }

    function CallMe({ t, data, online, refresh }) {
      const [phase, setPhase] = React.useState('idle');
      const [reason, setReason] = React.useState('');
      const missing = data.outbound.target !== 'configured' ? 'needSetup' : !online ? 'notRunning' : '';
      const busy = phase === 'busy' || data.outbound.dialing || data.outbound.queued > 0 || data.activeCalls.length > 0;
      const press = async () => {
        setPhase('busy');
        try {
          const response = await fetch(API + '/call/me', {
            method: 'POST', headers: HEADERS, body: '{}',
          });
          if (response.ok) setPhase('sent');
          else {
            const body = await response.json().catch(() => ({}));
            setReason(body.error || String(response.status));
            setPhase('fail');
          }
        } catch (error) { setReason(String(error && error.message || error)); setPhase('fail'); }
        refresh();
        setTimeout(() => setPhase('idle'), 4000);
      };
      return h('div', { className: 'lkt-actions' },
        h('button', { className: 'lkt-call', disabled: Boolean(missing) || busy, onClick: press },
          phase === 'busy' ? t('callMeBusy') : t('callMe')),
        missing ? h('span', { className: 'lkt-note' }, t(missing))
          : phase === 'sent' ? h('span', { className: 'lkt-note' }, t('callMeSent'))
          : phase === 'fail' ? h('span', { className: 'lkt-note', style: { color: 'var(--lkt-bad)' } }, t('callMeFail') + (reason ? ': ' + reason : '')) : null);
    }

    function Page({ t }) {
      const [view, setView] = React.useState('main');
      const [status, refresh] = usePoll(API + '/status', 4000);
      const data = status.data;
      const online = Boolean(data) && data.gateway.state === 'running';
      const starting = Boolean(data) && ['preparing', 'backoff', 'blocked'].includes(data.gateway.state);
      return h('div', { className: 'lkt' },
        h('style', null, CSS + SETTINGS_CSS),
        h('div', { className: 'lkt-wrap' },
          h('header', { className: 'lkt-head' },
            h('div', null, h('h2', { className: 'lkt-title' }, t('title')), data ? h('p', { className: 'lkt-sub' }, t('subtitle', { voice: VOICES[data.incomingVoice] })) : null),
            h('div', { className: 'lkt-actions' },
              data ? h(CallMe, { t, data, online, refresh }) : null,
              data ? h('span', { className: 'lkt-pill' },
                h('i', { className: 'lkt-dot', 'data-on': online ? 1 : 0, 'data-warn': starting ? 1 : 0 }),
                t(online ? 'online' : starting ? 'starting' : 'offline')) : null,
              h('button', {
                className: 'lkt-icon', title: t('settings'), 'aria-label': t('settings'), 'aria-pressed': view === 'settings',
                onClick: () => setView(view === 'settings' ? 'main' : 'settings'),
              }, h('svg', { width: 17, height: 17, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
                h('circle', { cx: 12, cy: 12, r: 3 }),
                h('path', { d: 'M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z' }))))),
          view === 'settings' ? h(Settings, { t, onBack: () => { setView('main'); refresh(); } })
            : data ? h(React.Fragment, null, h(PageSetup, { t, page: data.page }), h(Overview, { t, data }))
              : status.failed ? h('div', { className: 'lkt-err' }, t('loadError'), h('button', { className: 'lkt-btn', style: { opacity: 1 }, onClick: refresh }, t('retry'))) : null));
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, dict), 'livekit-telegram-voice: dictionaries');
        const t = ctx.locale.bind(NS);
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main', key: PANEL_ID, locale: NS, inject: () => ({ t }),
        }, Page));
        // Inside ElansStack this is a tab of the Personal group; on its own it keeps its sidebar icon.
        lifeGroupRegister(ctx, {
          id: PANEL_ID, group: 'personal', order: 35, label: () => t('tab'), icon: Icon, render: () => h(Page, { t }),
        }, () => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: PANEL_ID, order: 20, locale: NS, label: () => t('panel'),
        }, Icon)));
      },
    };
  },
});
