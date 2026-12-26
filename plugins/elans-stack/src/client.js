window.__ModuleLoader__.load({
  id: '@local/elans-stack',
  factory(require) {
    /* @kit */
    /* @suite */

    const NS = 'elans-stack';
    const GROUP_ORDER = ['overview', 'news', 'personal', 'settings'];

    const zh = {
      panel: 'ElansStack', overview: '总览', personal: '个人事务', news: '资讯', settings: '设置', tabToday: '今日',
      tabFeatures: '功能', tabSettings: '设置', setNav: '设置项目', ftTitle: '功能开关', ftReset: '全部恢复',
      ftIntro: '关掉的功能不再出现在 ElansStack 的标签页和总览里。它们的数据和对话里的工具都不受影响，随时可以再打开。',
      ftCards: '“今日”里显示的内容', ftFollows: '（跟随对应功能）', ftFailed: '保存失败：{error}',
      ftNote: '这里只控制 ElansStack 里显示什么。想彻底停用某个插件（比如停掉它的后台任务），请在插件管理里关闭它。',
      ovToday: '今天', ovWeather: '天气', ovTodo: '待办', ovTrip: '行程', ovMarket: '行情', ovNews: '资讯', ovNotes: '最近笔记', ovCrypto: '行情里的加密货币', ovPods: '播客', ovPlay: '播放', ovPause: '暂停', ovLeft: '还剩 {n} 分钟', ovLen: '{n} 分钟', ovAll: '全部', ovApiDown: '没有在运行', ovCryptoFail: '行情暂时加载失败，稍后自动重试。', ovFunding: '费率 {n}%', ovLate: '连接中断，显示的是旧价格', ovAlertRemove: '删除提醒',
      ovTv: '电视', ovTvOn: '正在播放', ovTvLast: '上次看的', capCall: '会打电话', cap_alert: '盯价格',
      ovOpen: '打开', ovRefresh: '刷新', ovSave: '保存', ovSaving: '保存中…', ovDone: '完成',

      ovCityPh: '城市，例如 上海', ovWxFail: '天气暂时加载失败。',
      ovFeels: '体感 {n}°', ovHumidity: '湿度 {n}%', ovWind: '风 {n} km/h', ovTomorrow: '明天',
      ovNothingDue: '没有待办', ovNext: '今天没有安排。下一件：{d} {title}', ovOverdue: '已过期', ovMoreN: '还有 {n} 项',
      ovFocusToday: '专注 {n}/{goal} 个番茄 · {m} 分钟', ovWords: '待复习 {due} · 新词 {fresh}',
      ovSnooze: '推迟', ovSnz_1h: '1 小时后', ovSnz_tonight: '今晚 8 点', ovSnz_tomorrow: '明天', ovSnoozeFail: '没有保存：{error}', ovAllTomorrow: '没做完的 {n} 件都挪到明天',
      brTitle: '每日简报', brIntro: '到点在这台电脑上弹一条通知：早上说今天的安排、过期的事、行程和天气，晚上说还没做完的和明天的。没什么可说时不打扰。', brMorning: '早上', brEvening: '晚上', brTime: '{slot}的时间', brCall: '同时打电话念给我听', brCallHint: '需要语音通话插件在运行', brTry: '现在发一条试试', brSent: '已发到这台电脑：{title}', brNothing: '现在没什么可说的，所以没有发。',
      ovTripOn: '旅行第 {n} 天', ovDays: '天后出发',
      capPh: '记一条：想法、“明天下午3点 看牙”，或者贴个链接', capSwitch: '点一下或按 Tab 换个地方存', cap_note: '存为笔记', cap_reminder: '存为提醒', cap_reading: '存到稍后读', capDone_alert: '开始盯：{title}', capDone_note: '已存为笔记', capDone_reminder: '已加提醒：{title} {when}', capDone_reading: '已加到稍后读', capDup: '（之前就存过）',
      ovSessions: 'DSH 会话', ovSesNeed: '{n} 个等你回复', ovSesWait: '等你回复', ovSesRun: '运行中', ovSesDone: '已完成', ovSesIdle: '没有运行中或等你回复的会话', ovUntitled: '未命名会话',
      ovReach: '连接出了问题', ovSync: '云同步', ovApi: 'Agent 接口',
      ovAllOff: '总览里的卡片都关掉了，可以在「功能」标签里重新打开。', ovNewVideos: '{n} 个未看新视频', ovUnread: '{n} 篇待读',
      empty: '没有启用任何面板。', paneFail: '这一页出错了', paneHint: '其他页面照常可用。', paneRetry: '重试',
    };
    const en = {
      panel: 'ElansStack', overview: 'Overview', personal: 'Personal', news: 'Feeds', settings: 'Settings', tabToday: 'Today',
      tabFeatures: 'Features', tabSettings: 'Settings', setNav: 'Settings sections', ftTitle: 'Feature switches', ftReset: 'Reset all',
      ftIntro: 'A feature you turn off no longer appears in the ElansStack tabs or the overview. Its data and its chat tool are untouched, and you can turn it back on any time.',
      ftCards: 'What Today shows', ftFollows: '(follows its feature)', ftFailed: 'Could not save: {error}',
      ftNote: 'This only controls what ElansStack shows. To stop a plugin completely, including its background work, turn it off in the plugin manager.',
      ovToday: 'Today', ovWeather: 'Weather', ovTodo: 'To do', ovTrip: 'Trip', ovMarket: 'Markets', ovNews: 'Headlines', ovNotes: 'Recent notes', ovCrypto: 'Coins in the market table', ovPods: 'Podcasts', ovPlay: 'Play', ovPause: 'Pause', ovLeft: '{n} min left', ovLen: '{n} min', ovAll: 'All', ovApiDown: 'not running', ovCryptoFail: 'Prices could not be loaded; retrying shortly.', ovFunding: 'funding {n}%', ovLate: 'Connection lost, showing old prices', ovAlertRemove: 'Remove alert',
      ovTv: 'TV', ovTvOn: 'Playing now', ovTvLast: 'Last watched', capCall: 'phones you', cap_alert: 'watch price',
      ovOpen: 'Open', ovRefresh: 'Refresh', ovSave: 'Save', ovSaving: 'Saving…', ovDone: 'Done',

      ovCityPh: 'City, e.g. Shanghai', ovWxFail: 'Weather could not be loaded right now.',
      ovFeels: 'Feels {n}°', ovHumidity: 'Humidity {n}%', ovWind: 'Wind {n} km/h', ovTomorrow: 'Tomorrow',
      ovNothingDue: 'Nothing to do', ovNext: 'Nothing today. Next: {d} {title}', ovOverdue: 'Overdue', ovMoreN: '{n} more',
      ovFocusToday: 'Focus {n}/{goal} pomodoros · {m} min', ovWords: '{due} to review · {fresh} new',
      ovSnooze: 'Put off', ovSnz_1h: 'In 1 hour', ovSnz_tonight: 'Tonight at 8', ovSnz_tomorrow: 'Tomorrow', ovSnoozeFail: 'Not saved: {error}', ovAllTomorrow: 'Move the {n} unfinished ones to tomorrow',
      brTitle: 'Daily briefing', brIntro: 'A notification on this computer: in the morning today\'s plan, overdue items, trip and weather; in the evening what is still open and what comes tomorrow. Quiet when there is nothing to say.', brMorning: 'Morning', brEvening: 'Evening', brTime: '{slot} time', brCall: 'Also phone me and read it out', brCallHint: 'needs the voice call plugin running', brTry: 'Send one now', brSent: 'Sent to this computer: {title}', brNothing: 'Nothing to say right now, so nothing was sent.',
      ovTripOn: 'Trip day {n}', ovDays: 'days to go',
      capPh: 'Jot something down: a thought, “tomorrow 3pm dentist”, or a link', capSwitch: 'Click or press Tab to save it elsewhere', cap_note: 'as a note', cap_reminder: 'as a reminder', cap_reading: 'to read later', capDone_alert: 'Watching: {title}', capDone_note: 'Saved as a note', capDone_reminder: 'Reminder added: {title} {when}', capDone_reading: 'Added to the reading list', capDup: '(already saved before)',
      ovSessions: 'DSH sessions', ovSesNeed: '{n} need you', ovSesWait: 'needs you', ovSesRun: 'running', ovSesDone: 'finished', ovSesIdle: 'Nothing running or waiting for you', ovUntitled: 'Untitled session',
      ovReach: 'Connection problems', ovSync: 'Cloud sync', ovApi: 'Agent API',
      ovAllOff: 'All overview cards are off. Turn them back on in the Features tab.', ovNewVideos: '{n} new videos', ovUnread: '{n} to read',
      empty: 'No panels are enabled.', paneFail: 'This page hit an error', paneHint: 'The other pages still work.', paneRetry: 'Try again',
    };

    Object.assign(zh, { dateLocale: 'zh-CN', justNow: '刚刚', minutesAgo: '{n} 分钟前', hoursAgo: '{n} 小时前', daysAgo: '{n} 天前' });
    Object.assign(en, { dateLocale: 'en-US', justNow: 'just now', minutesAgo: '{n}m ago', hoursAgo: '{n}h ago', daysAgo: '{n}d ago' });
    Object.assign(ICONS, {
      yt: ['M3 8.5a3.5 3.5 0 0 1 3.5-3.5h11A3.5 3.5 0 0 1 21 8.5v7a3.5 3.5 0 0 1-3.5 3.5h-11A3.5 3.5 0 0 1 3 15.5z', 'M10 9.2v5.6l4.8-2.8z'],
      tv: ['M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z', 'M9 21h6', 'M8 3l4 2 4-2'], play: ['M8 5.5v13l10.5-6.5z'],
      chart: ['M4 19V5', 'M4 19h16', 'M7 15l3.5-4 3 2.5L19 7'],
      globe: ['M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0', 'M3 12h18', 'M12 3c2.5 3 2.5 15 0 18', 'M12 3c-2.5 3-2.5 15 0 18'],
      home: ['M4 11l8-7 8 7', 'M6 10v9a1 1 0 0 0 1 1h3.5v-5h3V20H17a1 1 0 0 0 1-1v-9'],
    });

    /* @include features.js */
    /* @include overview.js */

    /** All member panels, overview first, then personal, each group in its own order. */
    // What is opened every day comes first; anything not named here follows in its own order.
    const TAB_ORDER = ['iptv', 'podcasts', 'market', 'news-feeds', 'youtube', 'reading-list'];
    const place = (p) => { const i = TAB_ORDER.indexOf(p.id); return i < 0 ? 100 + (p.order || 0) : i; };
    const HIDE_FROM_SETTINGS = ['elans-overview', 'elans-features'];
    const members = () => Object.values(lifeReg().panels)
      .filter((p) => GROUP_ORDER.includes(p.group) && !isOff(p.id))
      .sort((a, b) => (GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group)) || (place(a) - place(b)));
    const labelOf = (p) => (typeof p.label === 'function' ? p.label() : p.label || p.id);
    const SETTINGS_TAB = 'elans-settings';
    const SETTINGS_LS = 'elans-stack.settings';
    const isSetting = (m) => m.group === 'settings';
    /** The tab bar: every member except the settings ones, which share one Settings tab at the end. */
    function barTabs() {
      const all = members();
      const out = all.filter((m) => !isSetting(m));
      const inner = all.filter(isSetting);
      if (inner.length) out.push({ id: SETTINGS_TAB, group: 'settings', order: 0, label: () => TT('tabSettings'), icon: PanelGlyph('settings'), render: (p) => h(SettingsPage, p), inner });
      return out;
    }
    let TT = (k) => k; // the hub's translator, set when the panel renders

    /** Re-render when members come or go, or a member asks for a tab. */
    function useRegistry() {
      const [, setN] = useState(0);
      useEffect(() => { const reg = lifeReg(); const f = () => setN((n) => n + 1); reg.subs.add(f); return () => { reg.subs.delete(f); }; }, []);
    }
    function savedTab() {
      let id = lifeReg().tab;
      if (!id) { try { id = localStorage.getItem('elans-stack.tab') || ''; } catch { id = ''; } }
      return id;
    }
    function currentTab(list) {
      const id = savedTab();
      // A deep link to one settings panel (cloud-sync, agent-api, …) lands on the Settings tab.
      const tab = list.find((m) => m.id === id) || list.find((m) => m.inner && m.inner.some((x) => x.id === id));
      return tab ? tab.id : (list[0] && list[0].id) || '';
    }
    function currentSetting(inner) {
      const id = savedTab();
      if (inner.some((x) => x.id === id)) return id;
      let sub = ''; try { sub = localStorage.getItem(SETTINGS_LS) || ''; } catch { sub = ''; }
      return inner.some((x) => x.id === sub) ? sub : inner[0].id;
    }
    function pickTab(id) {
      if (id === SETTINGS_TAB) {
        // The bar's Settings tab: reopen the settings panel used last.
        let sub = ''; try { sub = localStorage.getItem(SETTINGS_LS) || ''; } catch { sub = ''; }
        id = lifeReg().panels[sub] && isSetting(lifeReg().panels[sub]) ? sub : (members().find(isSetting) || {}).id || id;
      }
      const entry = lifeReg().panels[id];
      if (entry && isSetting(entry)) { try { localStorage.setItem(SETTINGS_LS, id); } catch { /* storage blocked */ } }
      lifeReg().tab = id;
      try { localStorage.setItem('elans-stack.tab', id); } catch { /* storage blocked */ }
      lifeNotify();
    }

    const Pane = (props) => props.draw() || null;
    /** A panel that throws while drawing costs its own page only. React can only catch this in a class. */
    class Guard extends React.Component {
      constructor(props) {
        super(props);
        this.state = { error: null, tries: 0 };
        this.retry = () => {
          // What a panel kept from last time may be what broke it, so it starts from scratch.
          if (window.__lifeKept) window.__lifeKept.clear();
          this.setState({ error: null, tries: this.state.tries + 1 });
        };
      }
      static getDerivedStateFromError(error) { return { error }; }
      render() {
        const { error, tries } = this.state;
        if (!error) return h(Pane, { key: tries, draw: this.props.draw });
        if (this.props.quiet) return null;
        return h('div', { className: 'lp-root' }, h('div', { className: 'lp-inner' },
          h(Empty, { icon: 'alert', text: TT('paneFail') },
            h('p', { className: 'lp-muted' }, TT('paneHint') + ' ' + String((error && error.message) || error)),
            h('button', { type: 'button', className: 'lp-primary', onClick: this.retry }, TT('paneRetry')))));
      }
    }

    /** One Settings page: the panels of the settings group as a list on the left (a strip on narrow screens). */
    function SettingsPage(props) {
      const { t: _t, ...rest } = props;
      useRegistry();
      const inner = members().filter(isSetting);
      if (!inner.length) return null;
      const active = currentSetting(inner);
      const current = inner.find((x) => x.id === active);
      return h('div', { className: 'st-page' },
        h('nav', { className: 'st-nav', role: 'tablist', 'aria-label': TT('setNav') }, inner.map((x) => h('button', {
          key: x.id, type: 'button', role: 'tab', 'aria-selected': active === x.id, className: 'st-item' + (active === x.id ? ' is-active' : ''), onClick: () => pickTab(x.id),
        }, h('span', { className: 'st-ico' }, h(x.icon, { size: 16, active: active === x.id })), h('span', { className: 'st-name' }, labelOf(x))))),
        h('div', { className: 'st-body' }, current ? h(Guard, { key: current.id, draw: () => current.render(rest) }) : null));
    }

    function HubPanel(props) {
      const t = props.t || ((k) => k);
      const { t: _t, ...rest } = props;
      useRegistry();
      TT = t;
      const list = barTabs();
      const active = currentTab(list);
      const current = list.find((m) => m.id === active);
      const onKey = (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const i = list.findIndex((m) => m.id === active);
        const next = list[(i + (e.key === 'ArrowRight' ? 1 : list.length - 1)) % list.length];
        if (next) pickTab(next.id);
      };
      const tabs = [];
      list.forEach((m, i) => {
        if (i > 0 && list[i - 1].group !== m.group) tabs.push(h('span', { key: 'sep-' + m.group, className: 'lh-sep', role: 'separator', 'aria-label': t(m.group) }));
        tabs.push(h('button', {
          key: m.id, type: 'button', role: 'tab', 'aria-selected': active === m.id, tabIndex: active === m.id ? 0 : -1,
          className: 'lh-tab' + (active === m.id ? ' is-active' : ''), onClick: () => pickTab(m.id),
        }, h('span', { className: 'lh-tab-ico' }, h(m.icon, { size: 15, active: active === m.id })), h('span', null, labelOf(m))));
      });
      return h('div', { className: 'lh-hub' },
        h('style', null, KIT_CSS + HUB_CSS),
        list.length ? h('nav', { className: 'lh-bar', role: 'tablist', onKeyDown: onKey }, tabs) : null,
        h('div', { className: 'lh-body' },
          h('div', { className: 'lh-body-in' },
            current ? h(Guard, { key: current.id, draw: () => current.render(rest) })
              : h('div', { className: 'lp-root' }, h('div', { className: 'lp-inner' }, h(Empty, { icon: 'sparkle', text: t('empty') }))))),
        h(Guard, { quiet: true, draw: () => h(PodBar) }));
    }

    /** Sidebar glyph with a dot while a member reports activity (timer running, audio playing). */
    function HubGlyph(props) {
      const [, setN] = useState(0);
      const sig = members().map((m) => m.id).join(',');
      useEffect(() => {
        const reg = lifeReg();
        const f = () => setN((n) => n + 1);
        reg.subs.add(f);
        const offs = members().filter((m) => m.badge).map((m) => m.badge.subscribe(f));
        return () => { reg.subs.delete(f); offs.forEach((o) => { if (typeof o === 'function') o(); }); };
      }, [sig]);
      const tones = members().map((m) => (m.badge ? m.badge.tone() : null)).filter(Boolean);
      const tone = tones.includes('err') ? 'err' : tones.includes('ok') ? 'ok' : tones.includes('brand') ? 'brand' : null;
      return h('span', { className: 'lh-glyph' }, h(Icon, { name: 'home', size: props.size || 18, stroke: props.active ? 2 : 1.6 }),
        tone ? h('i', { className: 'lh-dot is-' + tone }) : null);
    }

    // The player of the podcasts plugin, under whichever tab is open.
    const PodBar = () => { const p = lifeReg().podcasts; return p && !isOff('podcasts') ? h(p.Bar) : null; };

    const HUB_CSS = [
      '.lh-hub{display:flex;flex-direction:column;height:100%;min-height:0;background:var(--dsw-alias-bg-base,#fff)}',
      '.lh-bar{flex:none;display:flex;gap:2px;padding:8px 18px;overflow-x:auto;border-bottom:1px solid ' + B1 + ';scrollbar-width:none}',
      '.lh-bar::-webkit-scrollbar{display:none}',
      '.lh-tab{flex:none;display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 11px;border:0;border-radius:8px;background:transparent;color:' + FG2 + ';font:inherit;font-size:13.5px;cursor:pointer;white-space:nowrap}',
      '.lh-tab:hover{color:' + FG + '}',
      '.lh-tab:focus-visible{outline:2px solid var(' + BRAND + ');outline-offset:1px}',
      '.lh-tab.is-active{color:' + FG + ';background:color-mix(in srgb,' + FG + ' 7%,transparent);font-weight:600}',
      '.lh-tab-ico{display:inline-flex}',
      '.st-page{display:flex;height:100%;min-height:0}',
      '.st-nav{flex:none;width:200px;display:flex;flex-direction:column;gap:2px;padding:14px 8px 14px 14px;border-right:1px solid ' + B1 + ';overflow-y:auto}',
      '.st-item{display:flex;align-items:center;gap:10px;height:36px;padding:0 12px;border:0;border-radius:8px;background:transparent;color:' + FG2 + ';font:inherit;font-size:13.5px;text-align:left;cursor:pointer}',
      '.st-item:hover{color:' + FG + '}',
      '.st-item:focus-visible{outline:2px solid var(' + BRAND + ');outline-offset:1px}',
      '.st-item.is-active{color:' + FG + ';background:color-mix(in srgb,' + FG + ' 7%,transparent);font-weight:600}',
      '.st-ico{display:inline-flex}',
      '.st-body{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;position:relative}',
      '.st-body > *{flex:1;min-height:0}',
      '@media (max-width:720px){.st-page{flex-direction:column}.st-nav{width:auto;flex-direction:row;padding:8px 12px;border-right:0;border-bottom:1px solid ' + B1 + ';overflow-x:auto;overflow-y:hidden}.st-item{flex:none;height:30px}}',
      '.lh-sep{flex:none;width:1px;height:18px;align-self:center;margin:0 6px;background:' + B2 + '}',
      '.lh-body{flex:1;min-height:0;position:relative}',
      '.lh-body-in{position:absolute;inset:0;display:flex;flex-direction:column;min-height:0}',
      '.lh-body-in > *{flex:1;min-height:0}',
      '.lh-glyph{position:relative;display:inline-flex}',
      '.lh-dot{position:absolute;top:-1px;right:-2px;width:7px;height:7px;border-radius:50%;background:var(' + BRAND + ');box-shadow:0 0 0 2px var(--dsw-specific-sidebar-fill,var(--dsw-alias-bg-base))}',
      '.lh-dot.is-err{background:var(' + ERR + ')}',
      '.lh-dot.is-ok{background:var(' + OK + ')}',
    ].join('');

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'elans-stack: dictionaries');
        const t = ctx.locale.bind(NS);
        // While this plugin is active the members hand their sidebar icons over to this one entry.
        ctx.effect(() => {
          const reg = lifeReg(); reg.suite += 1; lifeNotify();
          return () => { reg.suite -= 1; lifeNotify(); };
        }, 'elans-stack: take over member icons');
        // The overview is the hub's own first tab; it joins the same registry the member panels use.
        ctx.effect(() => {
          const reg = lifeReg();
          const entry = { id: 'elans-overview', group: 'overview', order: 0, label: () => t('tabToday'), icon: PanelGlyph('home'), render: (p) => h(Overview, { ...p, t, openSession: (id) => { let ws = null; try { ws = ctx.get('uiWorkspace'); } catch { ws = null; } if (ws) { try { ws.openSession(id); } catch { /* gone */ } } }, go: (id) => {
            // A hub member opens as a tab; anything else (the iCafe panel) opens as its own panel.
            if (lifeReg().panels[id] && !isOff(id)) { pickTab(id); return; }
            let layout = null; try { layout = ctx.get('layout'); } catch { layout = null; }
            if (layout) { try { layout.selectPanel(id); } catch { /* not registered */ } }
          } }) };
          reg.panels[entry.id] = entry; lifeNotify();
          return () => { if (reg.panels[entry.id] === entry) delete reg.panels[entry.id]; lifeNotify(); };
        }, 'elans-stack: overview tab');
        ctx.effect(() => {
          const reg = lifeReg();
          const entry = { id: 'elans-features', group: 'settings', order: 99, label: () => t('tabFeatures'), icon: PanelGlyph('settings'), render: (p) => h(FeaturesPanel, { ...p, t }) };
          reg.panels[entry.id] = entry; lifeNotify();
          return () => { if (reg.panels[entry.id] === entry) delete reg.panels[entry.id]; lifeNotify(); };
        }, 'elans-stack: features tab');
        // Load the stored switches once; until they arrive the local copy keeps the tabs from flashing.
        ctx.effect(() => { loadFeatureSettings(); }, 'elans-stack: feature settings');
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: LIFE_PANEL, locale: NS }, HubPanel));
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: LIFE_PANEL, order: 20, label: () => t('panel'), locale: NS,
        }, HubGlyph));
      },
    };
  },
});
