    /* ===== Feature switches: which panels and overview cards ElansStack shows =====
     * Stored on the host (elans-stack.json, synced) and mirrored in localStorage so the tabs do not flash
     * on and off while the setting loads. Hiding a feature only removes it from ElansStack; its data and its
     * agent tool stay as they are. To stop a plugin entirely, turn it off in the plugin manager.
     */
    const FEATURE_LS = 'elans-stack.disabled';
    function disabledSet() {
      const reg = lifeReg();
      if (!reg.disabled) {
        let list = [];
        try { list = JSON.parse(localStorage.getItem(FEATURE_LS) || '[]'); } catch { list = []; }
        reg.disabled = new Set(Array.isArray(list) ? list.filter((x) => typeof x === 'string') : []);
      }
      return reg.disabled;
    }
    const isOff = (id) => disabledSet().has(id);
    function adoptDisabled(list) {
      const next = new Set((Array.isArray(list) ? list : []).filter((x) => typeof x === 'string'));
      const cur = disabledSet();
      if (next.size === cur.size && [...next].every((x) => cur.has(x))) return;
      lifeReg().disabled = next;
      try { localStorage.setItem(FEATURE_LS, JSON.stringify([...next])); } catch { /* storage blocked */ }
      lifeNotify();
    }
    async function loadFeatureSettings() {
      try { const r = await ovSelf({ action: 'settings' }); adoptDisabled(r.disabled); } catch { /* keep the local copy */ }
    }
    /** Turn one feature on or off; returns the error message, or null. Reverts the local change when the host refuses it. */
    async function setFeature(id, on) {
      const before = [...disabledSet()];
      const next = on ? before.filter((x) => x !== id) : [...new Set([...before, id])];
      adoptDisabled(next);
      try { const r = await ovSelf({ action: 'set_disabled', disabled: next }); adoptDisabled(r.disabled); return null; }
      catch (e) { adoptDisabled(before); return e.message; }
    }
    async function resetFeatures() {
      const before = [...disabledSet()];
      adoptDisabled([]);
      try { await ovSelf({ action: 'set_disabled', disabled: [] }); return null; } catch (e) { adoptDisabled(before); return e.message; }
    }

    /** Overview cards: [id, the panel it depends on, label key]. A card also hides when its panel is hidden. */
    const OV_CARDS = [['podcasts', 'podcasts', 'ovPods'], ['tv', 'iptv', 'ovTv'], ['feeds', 'news-feeds', 'ovNews'], ['weather', null, 'ovWeather'], ['todo', 'calendar-reminders', 'ovTodo'], ['trip', 'travel-planner', 'ovTrip'],
      ['market', 'market', 'ovMarket'], ['crypto', 'market', 'ovCrypto'], ['notes', 'notes', 'ovNotes'], ['sessions', null, 'ovSessions'], ['reach', null, 'ovReach']];
    const cardOn = (id) => { const c = OV_CARDS.find((x) => x[0] === id); return !isOff('card:' + id) && !(c && c[1] && isOff(c[1])); };

    function FeatureSwitch(props) {
      return h('button', {
        type: 'button', role: 'switch', 'aria-checked': !!props.on, 'aria-label': props.label, disabled: props.disabled,
        className: 'ft-switch' + (props.on ? ' is-on' : ''), onClick: () => props.onChange(!props.on),
      }, h('i'));
    }

    /** When the daily briefing comes. Kept on this computer, because that is where the notification appears. */
    function BriefingCard(props) {
      const { t, onError } = props;
      const [b, setB] = useState(null);
      const [busy, setBusy] = useState(false);
      const [said, setSaid] = useState(null);
      useEffect(() => { let on = true; ovSelf({ action: 'watch' }).then((r) => { if (on) setB(r.briefing || null); }).catch(() => {}); return () => { on = false; }; }, []);
      if (!b) return null;
      const save = async (change) => {
        setBusy(true); onError(null);
        try { setB((await ovSelf({ action: 'set_briefing', ...change })).briefing); } catch (e) { onError(t('ftFailed', { error: e.message })); } finally { setBusy(false); }
      };
      const tryIt = async () => {
        setBusy(true); setSaid(null); onError(null);
        try {
          const r = await ovSelf({ action: 'briefing_now', slot: new Date().getHours() < 15 ? 'morning' : 'evening' });
          setSaid(r.briefing ? t('brSent', { title: r.briefing.title }) + (r.warning ? ' · ' + r.warning : '') : t('brNothing'));
        } catch (e) { onError(e.message); } finally { setBusy(false); }
      };
      const slot = (id, name) => h('li', { key: id, className: 'ft-row' }, h('span', { className: 'ft-name' }, name),
        h('input', { type: 'time', className: 'lp-input ft-time', value: b[id].time, disabled: !b[id].on, 'aria-label': t('brTime', { slot: name }), onChange: (e) => { const time = e.target.value; if (time) setB((x) => ({ ...x, [id]: { ...x[id], time } })); }, onBlur: () => save({ [id]: { time: b[id].time } }) }),
        h(FeatureSwitch, { on: b[id].on, label: name, disabled: busy, onChange: (on) => save({ [id]: { on } }) }));
      return h('section', { className: 'ft-card' },
        h('div', { className: 'lp-card-head' }, h('h3', { className: 'lp-card-title' }, t('brTitle'))),
        h('p', { className: 'lp-muted ft-intro ft-brief' }, t('brIntro')),
        h('ul', { className: 'ft-list' }, slot('morning', t('brMorning')), slot('evening', t('brEvening')),
          h('li', { className: 'ft-row' }, h('span', { className: 'ft-name' }, t('brCall'), h('span', { className: 'lp-muted ft-sub' }, t('brCallHint'))), h(FeatureSwitch, { on: b.call, label: t('brCall'), disabled: busy, onChange: (on) => save({ call: on }) }))),
        h('div', { className: 'ft-try' }, h('button', { type: 'button', className: 'lp-ghost', disabled: busy, onClick: tryIt }, t('brTry')), said ? h('span', { className: 'lp-muted', role: 'status' }, said) : null));
    }

    function FeaturesPanel(props) {
      const t = props.t || ((k) => k);
      const [err, setErr] = useState(null);
      const [busyId, setBusyId] = useState(null);
      useRegistry();
      useEffect(() => { loadFeatureSettings(); }, []);
      const everyone = Object.values(lifeReg().panels).filter((p) => GROUP_ORDER.includes(p.group) && !HIDE_FROM_SETTINGS.includes(p.id))
        .sort((a, b) => (GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group)) || (place(a) - place(b)));
      const flip = async (id, on) => { setBusyId(id); setErr(null); const e = await setFeature(id, on); if (e) setErr(t('ftFailed', { error: e })); setBusyId(null); };
      const groups = ['news', 'personal', 'settings'].map((g) => [g, everyone.filter((p) => p.group === g)]).filter((x) => x[1].length);
      return h('div', { className: 'lp-root ft-root' },
        h('div', { className: 'lp-inner' },
          h(Head, { title: t('ftTitle') },
            h('button', { type: 'button', className: 'lp-ghost', disabled: !disabledSet().size, onClick: async () => { setErr(null); const e = await resetFeatures(); if (e) setErr(t('ftFailed', { error: e })); } }, t('ftReset'))),
          h(ErrorBar, { error: err, onClose: () => setErr(null) }),
          h(BriefingCard, { t, onError: setErr }),
          h('p', { className: 'lp-muted ft-intro' }, t('ftIntro')),
          groups.map(([g, list]) => h('section', { key: g, className: 'ft-card' },
            h('div', { className: 'lp-card-head' }, h('h3', { className: 'lp-card-title' }, t(g))),
            h('ul', { className: 'ft-list' }, list.map((p) => h('li', { key: p.id, className: 'ft-row' },
              h('span', { className: 'ft-ico' }, h(p.icon, { size: 16 })),
              h('span', { className: 'ft-name' }, labelOf(p)),
              h(FeatureSwitch, { on: !isOff(p.id), label: labelOf(p), disabled: busyId === p.id, onChange: (on) => flip(p.id, on) })))))),
          h('section', { className: 'ft-card' },
            h('div', { className: 'lp-card-head' }, h('h3', { className: 'lp-card-title' }, t('ftCards'))),
            h('ul', { className: 'ft-list' }, OV_CARDS.map(([id, dep, key]) => {
              const parentOff = dep && isOff(dep);
              return h('li', { key: id, className: 'ft-row' },
                h('span', { className: 'ft-name' }, t(key), parentOff ? h('span', { className: 'lp-muted ft-sub' }, t('ftFollows')) : null),
                h(FeatureSwitch, { on: cardOn(id), label: t(key), disabled: busyId === 'card:' + id || !!parentOff, onChange: (on) => flip('card:' + id, on) }));
            }))),
          h('p', { className: 'lp-muted ft-note' }, t('ftNote'))),
        h('style', null, KIT_CSS + FT_CSS));
    }

    const FT_CSS = [
      '.ft-intro,.ft-note{max-width:640px;margin:0 0 20px;font-size:12.5px;line-height:19px}',
      '.ft-card{max-width:640px;margin-bottom:26px}',
      '.ft-list{list-style:none;margin:6px 0 0;padding:0}',
      '.ft-row{display:flex;align-items:center;gap:12px;padding:10px 4px;border-top:1px solid var(--lp-glass-edge)}',
      '.ft-row:first-child{border-top:0}',
      '.ft-ico{display:inline-flex;color:' + FG2 + '}',
      '.ft-name{flex:1;min-width:0;font-size:14px}',
      '.ft-sub{margin-left:8px;font-size:11.5px}',
      '.ft-brief{margin:4px 0 0}', '.ft-time{width:auto;height:32px}', '.ft-try{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:8px;font-size:12.5px}',
      '.ft-switch{position:relative;flex:none;width:44px;height:26px;padding:0;border:0;border-radius:999px;background:var(' + IDLE + ');cursor:pointer;transition:background .15s}',
      '.ft-switch i{position:absolute;left:3px;top:3px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3);transition:transform .15s}',
      '.ft-switch.is-on{background:var(' + OK + ')}',
      '.ft-switch.is-on i{transform:translateX(18px)}',
      '.ft-switch:disabled{opacity:.45;cursor:default}',
      '.ft-switch:focus-visible{outline:2px solid var(' + BRAND + ');outline-offset:2px}',
    ].join('');
    /* ===== end feature switches ===== */
