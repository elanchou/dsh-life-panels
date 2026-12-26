window.__ModuleLoader__.load({
  id: '@local/calendar-reminders',
  factory(require) {
    /* @kit */
    /* @suite */

    const PANEL_ID = 'calendar-reminders';
    const NS = 'calendarReminders';
    const call = makeCall('/plugin-api/calendar-reminders');

    const zh = {
      dateLocale: 'zh-CN',
      panel: '日历',
      today: '今天',
      tomorrow: '明天',
      yesterday: '昨天',
      prev: '上个月',
      next: '下个月',
      monthTitle: '{year}年{month}月',
      weekdays: '日,一,二,三,四,五,六',
      addPlaceholder: '加一条提醒，例如：明天下午3点 看牙、每周五 交周报',
      add: '添加',
      date: '日期',
      time: '时间', repeat: '重复', rep_none: '不重复', rep_daily: '每天', rep_weekdays: '工作日', rep_weekly: '每周', rep_monthly: '每月', rep_yearly: '每年',
      delete: '删除',
      tabDone: '已完成 {n}',
      overdue: '已逾期',
      upcoming: '即将到来',
      someday: '未排期',
      emptyDay: '这一天没有安排',
      loadFailed: '加载失败：{error}',
      saveFailed: '操作失败：{error}',
      retry: '重试',
      markDone: '标记完成',
      markOpen: '恢复为未完成',
      moreN: '还有 {n} 项',
      whenAuto: '按文字里的时间',
    };
    const en = {
      dateLocale: 'en-US',
      panel: 'Calendar',
      today: 'Today',
      tomorrow: 'Tomorrow',
      yesterday: 'Yesterday',
      prev: 'Previous month',
      next: 'Next month',
      monthTitle: '{monthName} {year}',
      weekdays: 'Sun,Mon,Tue,Wed,Thu,Fri,Sat',
      addPlaceholder: 'Add a reminder, e.g. dentist tomorrow 3pm, report every Friday',
      add: 'Add',
      date: 'Date',
      time: 'Time', repeat: 'Repeat', rep_none: 'Once', rep_daily: 'Daily', rep_weekdays: 'Weekdays', rep_weekly: 'Weekly', rep_monthly: 'Monthly', rep_yearly: 'Yearly',
      delete: 'Delete',
      tabDone: 'Done {n}',
      overdue: 'Overdue',
      upcoming: 'Upcoming',
      someday: 'Unscheduled',
      emptyDay: 'Nothing planned for this day',
      loadFailed: 'Failed to load: {error}',
      saveFailed: 'Action failed: {error}',
      retry: 'Retry',
      markDone: 'Mark done',
      markOpen: 'Mark not done',
      moreN: '{n} more',
      whenAuto: 'From the text',
    };

    // The same reading of "明天下午3点 看牙" that the box on the Today page uses; without that plugin the text is taken as it is.
    const self = makeCall('/plugin-api/elans-stack');
    const understand = async (text) => {
      try { const r = await self({ action: 'capture', text, preview: true }); return r.preview && r.preview.target === 'reminder' ? r.preview : null; } catch { return null; }
    };
    const REPEATS = ['none', 'daily', 'weekdays', 'weekly', 'monthly', 'yearly'];
    function relLabel(s, today, t) {
      const diff = dayDiff(s, today);
      if (diff === 0) return t('today');
      if (diff === 1) return t('tomorrow');
      if (diff === -1) return t('yesterday');
      return fmtDate(s, safeLocale(t), s.slice(0, 4) === today.slice(0, 4) ? { month: 'short', day: 'numeric', weekday: 'short' } : { year: 'numeric', month: 'short', day: 'numeric' });
    }

    function PanelIcon(props) {
      const size = props.size || 18;
      return h('svg', {
        viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor',
        strokeWidth: props.active ? 2 : 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, style: { display: 'block' },
      }, h('rect', { x: 3.5, y: 5, width: 17, height: 15.5, rx: 2.5 }), h('path', { d: 'M3.5 10h17M8 3v4M16 3v4' }), h('path', { d: 'M8.5 14.5l2 2 4-4' }));
    }

    function Item(props) {
      const { item, t, onToggle, onDelete, today, showDate } = props;
      const late = !item.done && item.date && item.date < today;
      const when = [showDate && item.date ? relLabel(item.date, today, t) : '', item.time, item.repeat ? t('rep_' + item.repeat) : ''].filter(Boolean).join('  ');
      const label = item.done ? t('markOpen') : t('markDone');
      return h('li', { className: 'cr-item' + (item.done ? ' is-done' : '') + (late ? ' is-late' : '') },
        h('button', { type: 'button', className: 'cr-check', role: 'checkbox', 'aria-checked': !!item.done, 'aria-label': label + ' ' + item.title, title: label, onClick: () => onToggle(item) }, h(Icon, { name: 'check', size: 12, stroke: 2.6 })),
        h('div', { className: 'cr-item-body' },
          h('div', { className: 'cr-item-title' }, item.title),
          when ? h('div', { className: 'cr-item-when' }, when) : null,
          item.notes ? h('div', { className: 'cr-item-notes' }, item.notes) : null),
        h('button', { type: 'button', className: 'lp-round lp-round-sm is-danger cr-del', 'aria-label': t('delete') + ' ' + item.title, title: t('delete'), onClick: () => onDelete(item) }, h(Icon, { name: 'trash', size: 14 })));
    }

    function Group(props) {
      if (!props.items.length) return null;
      return h('section', { className: 'cr-group' + (props.late ? ' is-late' : '') },
        h('h3', null, props.title),
        h('ul', null, props.items.map((item) => h(Item, { key: item.id, item, ...props.shared, showDate: props.showDate }))));
    }

    function Month(props) {
      const { cursor, selected, byDay, today, t } = props;
      const start = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
      const lead = start.getDay();
      const weeks = Math.ceil((lead + new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate()) / 7);
      const cells = Array.from({ length: weeks * 7 }, (_, i) => {
        const d = new Date(cursor.getFullYear(), cursor.getMonth(), 1 - lead + i);
        const key = ymd(d);
        const list = byDay[key] || [];
        const show = list.length > 3 ? 2 : 3;
        const cls = 'cr-day' + (d.getMonth() !== cursor.getMonth() ? ' is-out' : '') + (key === today ? ' is-today' : '') + (key === selected ? ' is-selected' : '');
        return h('button', { key, type: 'button', className: cls, onClick: () => props.onSelect(key), 'aria-pressed': key === selected, 'aria-label': key + (list.length ? ' (' + list.length + ')' : '') },
          h('span', { className: 'cr-day-num' }, d.getDate()),
          list.slice(0, show).map((x) => h('span', { key: x.id, className: 'cr-ev' + (x.done ? ' is-done' : key < today ? ' is-late' : '') }, x.time ? h('b', null, x.time) : null, x.title)),
          list.length > show ? h('span', { className: 'cr-ev-more' }, t('moreN', { n: list.length - show })) : null);
      });
      return h('div', { className: 'cr-month' },
        h('div', { className: 'cr-week', 'aria-hidden': true }, t('weekdays').split(',').map((l) => h('span', { key: l }, l))),
        h('div', { className: 'cr-grid' }, cells));
    }

    /** One line to add with. What the sentence says about time is used, unless the date or time was set by hand. */
    function AddLine(props) {
      const { t, today, selected, busy, onAdd } = props;
      const blank = { title: '', date: '', time: '', repeat: '' };
      const [v, setV] = useState(blank);
      const [seen, setSeen] = useState(null);
      const text = v.title.trim();
      useEffect(() => {
        if (!text) { setSeen(null); return undefined; }
        let live = true;
        const id = setTimeout(() => understand(text).then((p) => { if (live) setSeen(p); }), 250);
        return () => { live = false; clearTimeout(id); };
      }, [text]);
      const put = (k) => (e) => { const x = e.target.value; setV((o) => ({ ...o, [k]: x })); };
      const submit = async (e) => {
        e.preventDefault();
        if (!text || busy) return;
        const p = (await understand(text)) || {};
        const repeat = v.repeat || p.repeat || 'none';
        const ok = await onAdd({ title: p.title || text, date: v.date || p.date || selected, time: v.time || p.time || '', ...(repeat !== 'none' ? { repeat } : {}), ...(p.call ? { call: true } : {}) });
        if (ok) setV(blank);
      };
      const p = seen || {};
      return h('form', { className: 'cr-add', onSubmit: submit },
        h('span', { className: 'cr-add-icon' }, h(Icon, { name: 'plus', size: 17 })),
        h('input', { className: 'cr-add-title', value: v.title, onChange: put('title'), placeholder: t('addPlaceholder'), 'aria-label': t('addPlaceholder'), maxLength: 200 }),
        h('span', { className: 'cr-add-when', title: seen && !v.date ? t('whenAuto') : undefined },
          h('input', { type: 'date', value: v.date || p.date || selected || today, onChange: put('date'), 'aria-label': t('date') }),
          h('input', { type: 'time', value: v.time || p.time || '', onChange: put('time'), 'aria-label': t('time') }),
          h('select', { value: v.repeat || p.repeat || 'none', onChange: put('repeat'), 'aria-label': t('repeat') }, REPEATS.map((r) => h('option', { key: r, value: r }, t('rep_' + r))))),
        h('button', { type: 'submit', className: 'lp-primary', disabled: busy || !text }, t('add')));
    }

    function Panel(props) {
      const t = props.t || ((k) => k);
      const [items, setItems] = useKept('calendar.items', null);
      const [error, setError] = useState(null);
      const [today, setToday] = useState(todayStr());
      const [cursor, setCursor] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
      const [selected, setSelected] = useState(todayStr());
      const [showDone, setShowDone] = useState(false);
      const [busy, setBusy] = useState(false);
      const alive = useRef(true);

      const refresh = useCallback(async () => {
        try {
          const data = await call({ action: 'list' });
          if (!alive.current) return;
          setItems(data.items); setToday(data.today); setError(null);
        } catch (e) { if (alive.current) setError(t('loadFailed', { error: e.message })); }
      }, [t]);
      useEffect(() => {
        alive.current = true;
        refresh();
        const id = setInterval(refresh, 30000);
        return () => { alive.current = false; clearInterval(id); };
      }, [refresh]);
      const act = useCallback(async (body) => {
        setBusy(true);
        try { await call(body); await refresh(); return true; }
        catch (e) { if (alive.current) setError(t('saveFailed', { error: e.message })); return false; }
        finally { if (alive.current) setBusy(false); }
      }, [refresh, t]);

      const list = items || [];
      const byTime = (a, b) => (a.date || '').localeCompare(b.date || '') || (a.time || '99').localeCompare(b.time || '99');
      const byDay = useMemo(() => {
        const map = {};
        for (const x of [...list].sort((a, b) => Number(!!a.done) - Number(!!b.done) || byTime(a, b))) if (x.date) (map[x.date] = map[x.date] || []).push(x);
        return map;
      }, [list]);
      const open = list.filter((i) => !i.done).sort(byTime);
      const elsewhere = open.filter((i) => i.date !== selected);
      const doneItems = list.filter((i) => i.done).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
      const shared = { t, today, onToggle: (x) => act({ action: x.done ? 'reopen' : 'complete', id: x.id }), onDelete: (x) => act({ action: 'delete', id: x.id }) };

      const loc = safeLocale(t);
      const monthLabel = t('monthTitle', { year: cursor.getFullYear(), month: cursor.getMonth() + 1, monthName: cursor.toLocaleDateString(loc, { month: 'long' }) });
      const shift = (n) => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1));
      const selectDay = (k) => {
        setSelected(k);
        const d = parseYmd(k);
        if (d.getMonth() !== cursor.getMonth() || d.getFullYear() !== cursor.getFullYear()) setCursor(new Date(d.getFullYear(), d.getMonth(), 1));
      };
      const dayItems = byDay[selected] || [];
      const dayName = fmtDate(selected, loc, { month: 'long', day: 'numeric', weekday: 'long' });

      return h('div', { className: 'lp-root cr-root' },
        h('style', null, KIT_CSS + CSS),
        h('div', { className: 'lp-inner' },
          h(Head, { title: monthLabel },
            h('button', { type: 'button', className: 'lp-ghost', onClick: () => selectDay(todayStr()) }, t('today')),
            h('button', { type: 'button', className: 'lp-round', onClick: () => shift(-1), 'aria-label': t('prev'), title: t('prev') }, h(Icon, { name: 'left' })),
            h('button', { type: 'button', className: 'lp-round', onClick: () => shift(1), 'aria-label': t('next'), title: t('next') }, h(Icon, { name: 'right' }))),
          h(ErrorBar, { error, onRetry: refresh, retryLabel: t('retry'), onClose: () => setError(null) }),
          h(AddLine, { t, today, selected, busy, onAdd: (x) => act({ action: 'add', ...x }) }),
          h('div', { className: 'cr-cols' },
            h(Month, { cursor, selected, byDay, today, t, onSelect: selectDay }),
            h('aside', { className: 'cr-side' },
              h('h2', { className: 'lp-h2' }, dayName, selected === today ? h('span', { className: 'cr-now' }, t('today')) : null),
              !items && !error ? [0, 1, 2].map((i) => h('div', { key: i, className: 'lp-skel', style: { height: 30, margin: '10px 0' } })) : dayItems.length ? h('ul', null, dayItems.map((x) => h(Item, { key: x.id, item: x, ...shared }))) : h('p', { className: 'lp-muted cr-none' }, t('emptyDay')),
              items ? h('div', { className: 'cr-rest' },
                h(Group, { title: t('overdue'), late: true, showDate: true, items: elsewhere.filter((i) => i.date && i.date < today), shared }),
                h(Group, { title: t('today'), items: elsewhere.filter((i) => i.date === today), shared }),
                h(Group, { title: t('upcoming'), showDate: true, items: elsewhere.filter((i) => i.date && i.date > today), shared }),
                h(Group, { title: t('someday'), items: elsewhere.filter((i) => !i.date), shared }),
                doneItems.length ? h('button', { type: 'button', className: 'lp-more cr-more', 'aria-expanded': showDone, onClick: () => setShowDone(!showDone) }, t('tabDone', { n: doneItems.length }), h(Icon, { name: showDone ? 'down' : 'right', size: 13 })) : null,
                showDone ? h('ul', null, doneItems.slice(0, 50).map((x) => h(Item, { key: x.id, item: x, ...shared, showDate: true }))) : null) : null))));
    }

    const LINE = 'var(--lp-glass-edge)';
    const CSS = [
      '.cr-root ul{list-style:none;margin:0;padding:0}',
      '.cr-add{display:flex;align-items:center;gap:8px;min-height:44px;margin-bottom:20px;padding:4px 4px 4px 14px;border-radius:12px;' + GLASS_SOFT + '}',
      '.cr-add:focus-within{box-shadow:inset 0 0 0 1px ' + FG2 + '}',
      '.cr-add-icon{color:' + FG2 + '}',
      '.cr-add-title{flex:1 1 220px;min-width:0;height:36px;border:0;background:transparent;color:' + FG + ';font-size:14px}',
      '.cr-add-title::placeholder{color:' + FG2 + '}', '.cr-root .cr-add-title:focus-visible{outline:0}',
      '.cr-add-when{display:inline-flex;align-items:center;gap:2px;color:' + FG2 + '}',
      '.cr-add-when input,.cr-add-when select{height:32px;padding:0 6px;border:0;border-radius:7px;background:transparent;color:' + FG + ';font-size:13px;font-variant-numeric:tabular-nums;color-scheme:light dark;cursor:pointer}', '.cr-add-when input:hover,.cr-add-when select:hover{background:' + tint('--dsw-alias-label-primary', 6) + '}',
      '@media (max-width:760px){.cr-add{flex-wrap:wrap}.cr-add-when{order:3;flex:1}}',
      '.cr-cols{display:grid;grid-template-columns:minmax(0,1fr) 290px;gap:36px;align-items:start}',
      '@media (max-width:860px){.cr-cols{grid-template-columns:minmax(0,1fr);gap:22px}}',
      '.cr-week,.cr-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr))}',
      '.cr-week span{padding:0 8px 6px;font-size:12.5px;color:' + FG2 + '}',
      '.cr-grid{border-top:1px solid ' + LINE + ';border-left:1px solid ' + LINE + ';border-radius:10px;overflow:hidden}',
      '.cr-day{display:flex;flex-direction:column;align-items:stretch;gap:2px;min-width:0;height:clamp(84px,13vh,118px);padding:5px;border:0;border-right:1px solid ' + LINE + ';border-bottom:1px solid ' + LINE + ';background:transparent;color:' + FG + ';text-align:left;overflow:hidden;cursor:pointer}',
      '.cr-day:hover{' + GLASS_SOFT + '}', '.cr-day.is-selected{background:' + tint('--dsw-alias-label-primary', 7) + '}', '.cr-root .cr-day:focus-visible{outline-offset:-2px}',
      '.cr-day-num{align-self:flex-start;min-width:24px;height:24px;padding:0 4px;border-radius:12px;font-size:13px;line-height:24px;text-align:center;font-variant-numeric:tabular-nums}',
      '.cr-day.is-out .cr-day-num{color:' + FG2 + ';opacity:.55}', '.cr-day.is-today .cr-day-num{background:var(' + ERR + ');color:#fff;font-weight:650}',
      '.cr-ev{display:block;padding:0 5px;border-radius:4px;background:' + tint('--dsw-alias-label-primary', 8) + ';font-size:12px;line-height:19px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}', '.cr-ev b{margin-right:4px;font-weight:400;color:' + FG2 + ';font-variant-numeric:tabular-nums}',
      '.cr-ev.is-late{background:' + tint(ERR, 12) + '}', '.cr-ev.is-done{background:transparent;color:' + FG2 + ';text-decoration:line-through}',
      '.cr-ev-more{padding:0 5px;font-size:11.5px;line-height:16px;color:' + FG2 + '}',
      '@media (max-width:620px){.cr-day{height:56px;align-items:center}.cr-day-num{align-self:center}.cr-ev{width:6px;height:6px;padding:0;border-radius:50%;background:' + FG2 + ';font-size:0;flex:none}.cr-ev.is-late{background:var(' + ERR + ')}.cr-ev-more{display:none}.cr-week span{text-align:center;padding:0 0 6px}}',
      '.cr-now{font-size:12.5px;font-weight:400;color:var(' + ERR + ')}',
      '.cr-none{margin:0;font-size:13.5px;line-height:24px}', '.cr-rest{margin-top:22px}',
      '.cr-group{margin-bottom:16px}', '.cr-group h3{margin:0 0 2px;font-size:12.5px;line-height:20px;font-weight:400;color:' + FG2 + '}', '.cr-group.is-late h3{color:var(' + ERR + ')}',
      '.cr-item{display:flex;align-items:flex-start;gap:10px;padding:7px 0}',
      '.cr-check{flex:none;display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;margin-top:2px;padding:0;border:1.5px solid ' + FG2 + ';border-radius:50%;background:transparent;color:transparent;cursor:pointer}', '.cr-check:hover{color:' + FG2 + '}',
      '.cr-item.is-late .cr-check{border-color:var(' + ERR + ')}', '.cr-item.is-done .cr-check{border-color:' + FG2 + ';background:' + FG2 + ';color:var(--dsw-alias-bg-base)}',
      '.cr-item-body{flex:1;min-width:0}', '.cr-item-title{font-size:14px;line-height:22px;overflow-wrap:anywhere}', '.cr-item.is-done .cr-item-title{color:' + FG2 + ';text-decoration:line-through}',
      '.cr-item-when,.cr-item-notes{font-size:12.5px;line-height:18px;color:' + FG2 + ';font-variant-numeric:tabular-nums;overflow-wrap:anywhere}', '.cr-item.is-late .cr-item-when{color:var(' + ERR + ')}',
      '.cr-del{opacity:0}', '.cr-item:hover .cr-del,.cr-del:focus-visible{opacity:1}', '@media (hover:none){.cr-del{opacity:1}}', '.cr-more{margin:0 0 6px -6px}',
    ].join('');

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'calendar-reminders: dictionaries');
        const t = ctx.locale.bind(NS);

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main', key: PANEL_ID, locale: NS,
        }, Panel));

        lifeGroupRegister(ctx, {
          id: PANEL_ID, group: 'personal', order: 10, label: () => t('panel'), icon: PanelIcon, render: (p) => h(Panel, { ...p, t }),
        }, () => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: PANEL_ID, order: 20, label: () => t('panel'), locale: NS,
        }, PanelIcon)));
      },
    };
  },
});
