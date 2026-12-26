    /* ===== Today overview: reads the member panels' own routes, so it shows whatever is enabled ===== */
    const ovCal = makeCall('/plugin-api/calendar-reminders');
    const ovFocus = makeCall('/plugin-api/focus');
    const ovVocab = makeCall('/plugin-api/vocabulary');
    const ovNews = makeCall('/plugin-api/news-feeds');
    const ovTube = makeCall('/plugin-api/youtube');
    const ovRead = makeCall('/plugin-api/reading-list');
    const ovMarket = makeCall('/plugin-api/market');
    const ovTv = makeCall('/plugin-api/iptv');
    const ovNotes = makeCall('/plugin-api/notes');
    const ovPods = makeCall('/plugin-api/podcasts');
    const ovTrips = makeCall('/plugin-api/travel-planner');
    const ovShop = makeCall('/plugin-api/ecommerce');
    const ovSelf = makeCall('/plugin-api/elans-stack');
    const ovAgent = makeCall('/plugin-api/agent-api');
    const ovSync = makeCall('/plugin-api/cloud-sync');

    /** A member that is not installed answers 404; that hides its card instead of showing an error. */
    async function settle(p) {
      try { return { ok: true, data: await p }; } catch (e) { return { ok: false, missing: e.status === 404, error: e.message }; }
    }
    const WX = [[0, '☀️'], [2, '⛅'], [3, '☁️'], [48, '🌫️'], [57, '🌦️'], [67, '🌧️'], [77, '🌨️'], [82, '🌧️'], [86, '🌨️'], [99, '⛈️']];
    const wxIcon = (code) => { for (const [max, icon] of WX) if (code <= max) return icon; return '🌡️'; };
    const marketColors = () => { try { return localStorage.getItem('market.updown') === 'down' ? 'down' : 'up'; } catch { return 'up'; } };
    const signed = (n) => (n > 0 ? '+' : '') + n.toFixed(2);

    /** One block of the page: a heading that opens the panel behind it, and the content. */
    function OvCard(props) {
      const { title, onOpen, openLabel, children, note } = props;
      return h('section', { className: 'ov-s' },
        h('h2', { className: 'lp-h2' }, h('span', null, title, note ? h('span', { className: 'ov-note' }, note) : null),
          onOpen ? h('button', { type: 'button', className: 'lp-more', onClick: onOpen, 'aria-label': openLabel + ' ' + title }, openLabel, h(Icon, { name: 'right', size: 13 })) : null),
        children);
    }
    const Lines = (props) => h('div', null, Array.from({ length: props.n }, (_, i) => h('div', { key: i, className: 'lp-skel', style: { height: 16, margin: '10px 0', width: (92 - (i % 3) * 14) + '%' } })));

    /** The weather is one line in the header; a click opens the next days and the city. */
    function WeatherLine(props) {
      const { t, res, onSaved } = props;
      const [open, setOpen] = useState(false);
      const [city, setCity] = useState('');
      const [busy, setBusy] = useState(false);
      const [err, setErr] = useState(null);
      const d = res && res.ok ? res.data : null;
      const w = d && d.weather;
      const save = async (e) => {
        e.preventDefault();
        setBusy(true); setErr(null);
        try { await ovSelf({ action: 'set_city', city: city.trim() }); setOpen(false); setCity(''); onSaved(); } catch (x) { setErr(x.message); } finally { setBusy(false); }
      };
      const form = h('form', { className: 'ov-city', onSubmit: save },
        h('input', { className: 'lp-input', value: city, onChange: (e) => setCity(e.target.value), placeholder: t('ovCityPh'), 'aria-label': t('ovCityPh') }),
        h('button', { type: 'submit', className: 'lp-ghost', disabled: busy || !city.trim() }, busy ? t('ovSaving') : t('ovSave')),
        err ? h('div', { className: 'ov-err' }, err) : null);
      if (!res) return null;
      if (d && !d.location) return form;
      if (!w) return d ? h('span', { className: 'lp-muted' }, t('ovWxFail')) : null;
      const day = w.days[1];
      return h('div', { className: 'ov-wx' },
        h('button', { type: 'button', className: 'ov-wx-now', 'aria-expanded': open, onClick: () => setOpen(!open) },
          h('span', { className: 'ov-wx-ico' }, wxIcon(w.now.code)), h('b', null, Math.round(w.now.temp) + '°'), h('span', null, d.city),
          day ? h('span', { className: 'lp-muted ov-wx-next' }, t('ovTomorrow') + ' ' + wxIcon(day.code) + ' ' + Math.round(day.min) + '° / ' + Math.round(day.max) + '°') : null),
        open ? h('div', { className: 'ov-wx-pop' },
          h('div', { className: 'lp-muted' }, t('ovFeels', { n: Math.round(w.now.feels) }) + '  ' + t('ovHumidity', { n: w.now.humidity }) + '  ' + t('ovWind', { n: Math.round(w.now.wind) })),
          h('ul', { className: 'ov-wx-days' }, w.days.slice(0, 5).map((x, i) => h('li', { key: x.date },
            h('span', null, i === 0 ? t('ovToday') : i === 1 ? t('ovTomorrow') : fmtDate(x.date, t('dateLocale'), { weekday: 'long' })),
            h('span', null, wxIcon(x.code)), h('span', { className: 'lp-muted' }, x.rain >= 30 ? x.rain + '%' : ''),
            h('span', null, Math.round(x.min) + '° / ' + Math.round(x.max) + '°')))),
          form) : null);
    }

    function TodayCard(props) {
      const { t, cal, focus, vocab, go, reload } = props;
      const [busyId, setBusyId] = useState(null);
      const items = cal && cal.ok ? (cal.data.items || []) : [];
      const today = cal && cal.ok ? cal.data.today : '';
      const due = items.filter((i) => i.date && i.date <= today).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
      const loose = items.filter((i) => !i.date).slice(0, Math.max(3, 6 - due.length));
      const looseTotal = items.filter((i) => !i.date).length;
      const next = items.filter((i) => i.date && i.date > today).sort((a, b) => a.date.localeCompare(b.date))[0];
      const complete = async (id) => { setBusyId(id); try { await ovCal({ action: 'complete', id }); await reload(); } catch { /* the next refresh shows the truth */ } finally { setBusyId(null); } };
      const f = focus && focus.ok ? focus.data : null;
      const v = vocab && vocab.ok ? vocab.data : null;
      if (cal && !cal.ok && cal.missing) return null;
      return h(OvCard, { title: t('ovTodo'), onOpen: () => go('calendar-reminders'), openLabel: t('ovOpen') },
        !cal ? h(Lines, { n: 2 })
          : !cal.ok ? h('p', { className: 'lp-muted ov-p' }, cal.error)
            : due.length || loose.length ? h('ul', { className: 'ov-list' }, [...due.slice(0, 6), ...loose].map((i) => h('li', { key: i.id, className: 'ov-todo' + (i.date && i.date < today ? ' is-late' : '') },
              h('button', { type: 'button', className: 'ov-check', disabled: busyId === i.id, onClick: () => complete(i.id), 'aria-label': t('ovDone') + ' ' + i.title, title: t('ovDone') }),
              h('span', { className: 'ov-todo-t' }, i.title),
              h('span', { className: 'lp-muted ov-todo-d' }, !i.date ? '' : i.date < today ? t('ovOverdue') : i.time || ''))))
              : h('p', { className: 'lp-muted ov-p' }, next ? t('ovNext', { d: fmtDate(next.date, t('dateLocale')), title: next.title }) : t('ovNothingDue')),
        due.length > 6 || looseTotal > loose.length ? h('p', { className: 'lp-muted ov-p' }, t('ovMoreN', { n: Math.max(0, due.length - 6) + looseTotal - loose.length })) : null,
        f && f.timer ? h('button', { type: 'button', className: 'ov-line', onClick: () => go('focus') }, t('ovFocusToday', { n: f.stats.today.count, goal: f.stats.today.goal, m: f.stats.today.minutes })) : null,
        v && v.due ? h('button', { type: 'button', className: 'ov-line', onClick: () => go('vocabulary') }, t('ovWords', { due: v.due, fresh: v.newRemaining })) : null);
    }

    const shopMoney = (n, currency, loc) => {
      try { return new Intl.NumberFormat(loc, { style: 'currency', currency, currencyDisplay: 'narrowSymbol', ...(Math.abs(n) >= 100 ? { maximumFractionDigits: 0 } : {}) }).format(n); } catch { return n.toFixed(2) + ' ' + currency; }
    };
    /** The shop, only while something needs a decision. What costs money right now comes first; thin margins stay in the panel. */
    function ShopCard(props) {
      const { t, res, go } = props;
      const d = res && res.ok ? res.data : null;
      if (!d) return null;
      const loc = t('dateLocale');
      const stock = (d.restock || []).map((r) => ({ key: 'r:' + r.id, name: r.title || r.sku, bad: r.status === 'out',
        why: r.status === 'out' ? t('ovShopOut', { n: r.suggestedQty }) : t('ovShopLow', { d: Math.floor(r.daysCover), n: r.suggestedQty }) }));
      const losing = (d.losingListings || []).map((r) => ({ key: 'l:' + [r.sku, r.platform, r.market].join(':'), name: (r.title || r.sku) + ' ' + r.market, bad: true, why: t('ovShopLoss', { m: shopMoney(-r.profit, r.currency, loc) }) }));
      const late = (d.lateBatches || []).map((r) => ({ key: 'b:' + r.id, name: r.sku + ' × ' + r.qty, bad: true, why: t('ovShopLate', { n: r.daysLate }) }));
      const rows = [...stock.filter((r) => r.bad), ...losing, ...late, ...stock.filter((r) => !r.bad)];
      const owed = d.unpaidSuppliers || [];
      if (!rows.length && !owed.length) return null;
      return h(OvCard, { title: t('ovShop'), onOpen: () => go('ecommerce'), openLabel: t('ovOpen') },
        rows.length ? h('ul', { className: 'ov-list' }, rows.slice(0, 5).map((r) => h('li', { key: r.key, className: 'ov-todo' + (r.bad ? ' is-late' : '') },
          h('span', { className: 'ov-todo-t', title: r.name }, r.name), h('span', { className: 'lp-muted ov-todo-d' }, r.why)))) : null,
        rows.length > 5 ? h('p', { className: 'lp-muted ov-p' }, t('ovMoreN', { n: rows.length - 5 })) : null,
        owed.length ? h('p', { className: 'lp-muted ov-p' }, t('ovShopOwed', { n: owed.length, m: shopMoney(owed.reduce((a, r) => a + r.unpaidCny, 0), 'CNY', loc) })) : null);
    }

    function TripCard(props) {
      const { t, res, go } = props;
      const today = (() => { const d = new Date(); return ymd(d); })();
      const trips = res && res.ok ? (res.data.trips || []) : [];
      const active = trips.find((x) => x.startDate <= today && x.endDate >= today);
      const upcoming = trips.filter((x) => x.startDate > today).sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
      const trip = active || upcoming;
      if (!trip) return null;
      const days = dayDiff(trip.startDate, today);
      return h(OvCard, { title: t('ovTrip'), onOpen: () => go('travel-planner'), openLabel: t('ovOpen') },
        h('div', { className: 'ov-trip' },
          h('div', { className: 'ov-trip-main' }, h('b', null, trip.name || trip.destination), h('span', { className: 'lp-muted' }, fmtDate(trip.startDate, t('dateLocale')) + ' – ' + fmtDate(trip.endDate, t('dateLocale')))),
          h('div', { className: 'ov-trip-count' }, active ? h('span', null, t('ovTripOn', { n: dayDiff(today, trip.startDate) + 1 })) : h(React.Fragment, null, h('b', null, days), h('span', null, t('ovDays'))))));
    }

    const fmtPrice = (n) => n.toLocaleString('en-US', { maximumFractionDigits: n >= 100 ? 2 : n >= 1 ? 4 : 8 });
    /** One table for everything with a price: coins (every 10 seconds), indices and what is on the watchlist. Alerts only when there are any. */
    function MarketCard(props) {
      const { t, res, go, stamp } = props;
      const coins = cardOn('crypto');
      const [tick, setTick] = useKept('ov.tick', null);
      const [watch, setWatch] = useState(null);
      const [gone, setGone] = useState(() => new Set());
      useEffect(() => {
        if (!coins) return undefined;
        let on = true;
        const load = () => {
          settle(ovMarket({ action: 'ticker' })).then((r) => { if (on) setTick((old) => (r.ok || !old || !old.ok ? r : { ...old, late: true })); });
          settle(ovSelf({ action: 'watch' })).then((r) => { if (on && r.ok) setWatch(r.data); });
        };
        load();
        const id = setInterval(() => { if (!document.hidden) load(); }, 10000);
        return () => { on = false; clearInterval(id); };
      }, [stamp, coins]);
      const remove = async (id) => {
        setGone((g) => new Set([...g, id]));
        const r = await settle(ovSelf({ action: 'alert_remove', id }));
        if (!r.ok) setGone((g) => new Set([...g].filter((x) => x !== id)));
      };
      const d = res && res.ok ? res.data : null;
      const crypto = coins && tick && tick.ok ? tick.data.items : [];
      const nm = (i) => (t('dateLocale') === 'zh-CN' ? i.name : i.nameEn || i.name);
      const seen = new Set(crypto.map((i) => i.key));
      const rows = d && cardOn('market') ? [...(d.headline || d.indices || []).slice(0, 3), ...d.items].filter((i) => i.quote && i.quote.pct !== null && !seen.has(i.key) && !(coins && i.key.startsWith('c:')) && seen.add(i.key)).slice(0, 9) : [];
      if ((!coins || (tick && !tick.ok)) && (!cardOn('market') || (res && !res.ok))) return tick && !tick.missing ? h(OvCard, { title: t('ovMarket') }, h('p', { className: 'lp-muted ov-p' }, t('ovCryptoFail'))) : null;
      const alerts = ((watch && watch.alerts) || []).filter((a) => !gone.has(a.id) && (a.op === 'move' || !a.firedAt));
      const row = (key, name, sub, price, pct) => h('li', { key, className: 'ov-mk-row ' + (pct > 0 ? 'is-up' : pct < 0 ? 'is-down' : '') },
        h('span', { className: 'ov-mk-n' }, name, sub ? h('small', null, sub) : null), h('span', { className: 'ov-mk-p' }, fmtPrice(price)), h('b', null, pct === null ? '–' : signed(pct) + '%'));
      return h(OvCard, { title: t('ovMarket'), onOpen: () => go('market'), openLabel: t('ovOpen') },
        !rows.length && !crypto.length ? h(Lines, { n: 6 })
          : h('ul', { className: 'ov-list ov-mk is-' + marketColors() },
            crypto.map((i) => row(i.key, i.symbol, i.funding === null ? null : t('ovFunding', { n: i.funding.toFixed(4).replace(/0{1,2}$/, '') }), i.price, i.pct)),
            rows.map((i) => row(i.key, nm(i), null, i.quote.price, i.quote.pct))),
        crypto.length && cardOn('market') && !res ? h(Lines, { n: 5 }) : null,
        tick && tick.late ? h('p', { className: 'lp-muted ov-p' }, t('ovLate')) : null,
        alerts.length ? h('ul', { className: 'ov-list ov-alerts' }, alerts.slice(0, 8).map((a) => h('li', { key: a.id }, h(Icon, { name: 'alert', size: 14 }), h('span', null, a.text),
          h('button', { type: 'button', className: 'lp-round lp-round-sm', onClick: () => remove(a.id), 'aria-label': t('ovAlertRemove') + ' ' + a.text, title: t('ovAlertRemove') }, h(Icon, { name: 'x', size: 13 }))))) : null);
    }

    /** Pick up where you left off: the episode that is half heard, and the last channel. Both start here, without leaving the page. */
    function Resume(props) {
      const { t, queue, latest, tvRes, go } = props;
      const pods = cardOn('podcasts') ? lifeReg().podcasts : null;
      const tv = cardOn('tv') ? lifeReg().tv : null;
      const [, setN] = useState(0);
      useEffect(() => {
        const bump = () => setN((n) => n + 1);
        const offs = [pods, tv].filter(Boolean).map((x) => x.subscribe(bump));
        return () => offs.forEach((f) => f());
      }, [pods, tv]);
      const q = queue && queue.ok ? queue.data.queue : [];
      const fresh = (latest && latest.ok ? latest.data.episodes : []).filter((e) => !e.played);
      const now = pods ? pods.get() : null;
      const half = q.filter((e) => e.position > 0 && !e.played).sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
      const main = pods ? (now.ep || half[0] || q[0] || fresh[0]) : null;
      const others = pods ? [...new Map([...half, ...fresh, ...q].filter((e) => !main || e.id !== main.id).map((e) => [e.id, e])).values()] : [];
      // Two at most that are already started, so new episodes always get a place.
      const shelf = [...others.filter((e) => e.position > 0).slice(0, 2), ...others.filter((e) => !(e.position > 0))].slice(0, 6);
      const cur = main && now.ep && now.ep.id === main.id;
      const pos = main ? (cur ? now.position : main.position || 0) : 0;
      const mins = main && main.duration ? Math.max(1, Math.round((main.duration - pos) / 60)) : 0;
      const td = tvRes && tvRes.ok ? tvRes.data : null;
      const live = tv ? tv.get() : null;
      const last = live ? live.channel || (td && td.last) : null;
      const favs = td ? td.items.filter((c) => !last || c.id !== last.id).slice(0, 5) : [];
      const watch = (c) => { if (!live.channel || live.channel.url !== c.url) tv.play(c); go('iptv'); };
      const showTv = tv && (last || favs.length > 0);
      const waiting = pods && !main && !(queue && latest);
      if (!main && !showTv && !waiting) return null;
      return h(React.Fragment, null,
        h('div', { className: 'ov-resume' + (showTv && (main || waiting) ? ' is-two' : '') },
          waiting ? h('div', { className: 'lp-skel ov-now-skel' }) : main ? h('section', { className: 'ov-now' },
            h('button', { type: 'button', className: 'ov-now-art', onClick: () => pods.play(main), 'aria-label': (cur && now.playing ? t('ovPause') : t('ovPlay')) + ' ' + main.title },
              h(pods.Cover, { src: main.image, title: main.show, size: 148 }), h('span', { className: 'ov-now-go' }, h(Icon, { name: cur && now.playing ? 'pause' : 'play', size: 22, stroke: 2.2 }))),
            h('div', { className: 'ov-now-t' },
              h('div', { className: 'lp-muted' }, main.show),
              h('button', { type: 'button', className: 'ov-now-title', title: main.title, onClick: () => go('podcasts') }, main.title),
              pos > 0 && main.duration ? h('div', { className: 'lp-progress' }, h('i', { style: { width: Math.min(100, (pos / main.duration) * 100) + '%' } })) : null,
              mins ? h('div', { className: 'lp-muted ov-now-left' }, t(pos > 0 ? 'ovLeft' : 'ovLen', { n: mins })) : null)) : null,
          showTv ? h('section', { className: 'ov-tv' },
            last ? h('button', { type: 'button', className: 'ov-tv-main', onClick: () => watch(last) }, h(TvLogo, { key: last.logo || 'none', src: last.logo, name: last.name }),
              h('span', { className: 'ov-tv-t' }, h('b', null, last.name), h('span', null, live.channel ? t('ovTvOn') : t('ovTvLast')))) : null,
            favs.length ? h('div', { className: 'ov-tv-favs' }, favs.map((c) => h('button', { key: c.id, type: 'button', onClick: () => watch(c), title: c.name }, h(TvLogo, { key: c.logo || 'none', src: c.logo, name: c.name }), h('span', null, c.name)))) : null) : null),
        shelf.length ? h(OvCard, { title: t('ovPods'), onOpen: () => go('podcasts'), openLabel: t('ovAll') },
          h('ul', { className: 'ov-shelf' }, shelf.map((e) => h('li', { key: e.id },
            h('button', { type: 'button', onClick: () => pods.play(e), title: e.title, 'aria-label': t('ovPlay') + ' ' + e.title }, h('span', { className: 'ov-shelf-art' }, h(pods.Cover, { src: e.image, title: e.show, size: 120 }), h('span', { className: 'ov-now-go' }, h(Icon, { name: 'play', size: 18 }))),
              h('span', { className: 'ov-shelf-t' }, e.title), h('span', { className: 'lp-muted ov-shelf-s' }, e.position > 0 && e.duration ? t('ovLeft', { n: Math.max(1, Math.round((e.duration - e.position) / 60)) }) : e.publishedAt ? ago(e.publishedAt, t) : e.show)))))) : null);
    }
    function TvLogo(props) {
      const [broken, setBroken] = useState(false);
      return h('span', { className: 'ov-tv-logo' }, props.src && !broken
        ? h('img', { src: props.src, alt: '', referrerPolicy: 'no-referrer', onError: () => setBroken(true) }) : h('span', { className: 'ov-tv-ini' }, (props.name || '?').trim().slice(0, 1)));
    }

    function NewsPic(props) {
      const [bad, setBad] = useState(false);
      return bad ? null : h('img', { className: 'ov-lead-pic', src: props.src, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer', onError: () => setBad(true) });
    }
    function FeedsCard(props) {
      const { t, news, tube, read, go } = props;
      if (news && !news.ok && news.missing) return null;
      // At most two stories per source, so one busy feed does not fill the page.
      const per = {};
      const all = (news && news.ok ? news.data.items || [] : []).filter((n) => (per[n.source] = (per[n.source] || 0) + 1) <= 2);
      const lead = all.find((n) => n.image);
      const items = all.filter((n) => n !== lead).slice(0, 7);
      const newVideos = tube && tube.ok ? (tube.data.channels || []).reduce((a, c) => a + (c.newCount || 0), 0) : 0;
      const unread = read && read.ok ? (read.data.counts || {}).unread : 0;
      const link = (n, body, cls) => h('a', { href: n.link, target: '_blank', rel: 'noopener noreferrer', className: cls, title: n.title }, body);
      const by = (n) => h('span', { className: 'lp-muted ov-by' }, h('span', null, n.source), n.publishedAt ? h('span', null, ago(n.publishedAt, t)) : null);
      return h(OvCard, { title: t('ovNews'), onOpen: () => go('news-feeds'), openLabel: t('ovAll') },
        !news ? h(Lines, { n: 7 })
          : !news.ok ? h('p', { className: 'lp-muted ov-p' }, news.error)
            : h('div', { className: 'ov-news' + (lead ? ' has-lead' : '') },
              lead ? link(lead, [h(NewsPic, { key: 'p' + lead.id, src: lead.image }), h('span', { key: 't', className: 'ov-lead-t' }, lead.title), h(React.Fragment, { key: 'b' }, by(lead))], 'ov-lead') : null,
              h('ul', { className: 'ov-list' }, items.map((n) => h('li', { key: n.id }, link(n, n.title, 'ov-head'), by(n))))),
        newVideos ? h('button', { type: 'button', className: 'ov-line', onClick: () => go('youtube') }, t('ovNewVideos', { n: newVideos })) : null,
        unread ? h('button', { type: 'button', className: 'ov-line', onClick: () => go('reading-list') }, t('ovUnread', { n: unread })) : null);
    }

    function NotesCard(props) {
      const { t, res, go } = props;
      const items = res && res.ok ? (res.data.items || []).slice(0, 4) : [];
      if (!items.length) return null;
      return h(OvCard, { title: t('ovNotes'), onOpen: () => go('notes'), openLabel: t('ovOpen') },
        h('ul', { className: 'ov-list' }, items.map((n) => h('li', { key: n.id, className: 'ov-todo' },
          h('span', { className: 'ov-todo-t' }, n.title || n.body.split('\n').map((l) => l.replace(/^\s*(#{1,4}|[-*+]|\d+[.)]|>)\s*(\[[ xX]\]\s*)?/, '').trim()).find(Boolean) || ''),
          h('span', { className: 'lp-muted ov-todo-d' }, n.tasks && n.tasks.total ? n.tasks.done + '/' + n.tasks.total : ago(n.updatedAt, t))))));
    }

    /** Cloud sync and the Agent API speak up only when something is wrong; a working connection needs no space here. */
    function ReachCard(props) {
      const { t, sync, agent, go } = props;
      const sy = sync && sync.ok ? sync.data : null;
      const ag = agent && agent.ok ? agent.data.api : null;
      const bad = [];
      if (sy && sy.connected && sy.lastError) bad.push(['cloud-sync', t('ovSync'), sy.lastError.slice(0, 120)]);
      if (ag && ag.enabled && (!ag.running || ag.error)) bad.push(['agent-api', t('ovApi'), ag.error || t('ovApiDown')]);
      if (!bad.length) return null;
      return h(OvCard, { title: t('ovReach') }, h('ul', { className: 'ov-list' }, bad.map(([id, label, why]) => h('li', { key: id, className: 'ov-reach' },
        h(Icon, { name: 'alert', size: 14 }), h('button', { type: 'button', className: 'lp-link', onClick: () => go(id) }, label), h('span', { className: 'lp-muted' }, why)))));
    }

    /**
     * Quick capture: one box for everything. The host decides where it goes (link -> reading list, date/time ->
     * reminder, otherwise a note); a preview chip shows the destination while typing and a click switches it.
     */
    const CAP_TARGETS = ['note', 'reminder', 'reading'];
    function CaptureBar(props) {
      const { t, onSaved, go } = props;
      const [text, setText] = useState('');
      const [guess, setGuess] = useState(null);
      const [forced, setForced] = useState(null);
      const [busy, setBusy] = useState(false);
      const [done, setDone] = useState(null);
      const [err, setErr] = useState(null);
      useEffect(() => {
        const v = text.trim();
        if (!v) { setGuess(null); setForced(null); return undefined; }
        const id = setTimeout(async () => { try { const r = await ovSelf({ action: 'capture', text: v, preview: true }); setGuess(r.preview); } catch { setGuess(null); } }, 220);
        return () => clearTimeout(id);
      }, [text]);
      const target = forced || (guess && guess.target) || 'note';
      const save = async (e) => {
        e.preventDefault();
        const v = text.trim();
        if (!v || busy) return;
        setBusy(true); setErr(null);
        try {
          const r = await ovSelf({ action: 'capture', text: v, ...(forced ? { target: forced } : {}) });
          setDone(r); setText((now) => (now.trim() === v ? '' : now)); setForced(null); onSaved(); // keep what was typed meanwhile
          setTimeout(() => setDone((d) => (d === r ? null : d)), 6000);
        } catch (x) { setErr(x.message); } finally { setBusy(false); }
      };
      const choices = guess && guess.target === 'alert' ? ['alert', ...CAP_TARGETS] : CAP_TARGETS;
      const cycle = () => { const to = choices[(choices.indexOf(target) + 1) % choices.length]; setForced(to === 'alert' ? null : to); };
      const when = guess && target === 'alert' ? ' · ' + guess.title : guess && target === 'reminder' && !forced && guess.date ? ' · ' + fmtDate(guess.date, t('dateLocale'), { month: 'short', day: 'numeric', weekday: 'short' }) + (guess.time ? ' ' + guess.time : '') + (guess.call ? ' · ' + t('capCall') : '') : '';
      const plugin = { note: 'notes', reminder: 'calendar-reminders', reading: 'reading-list', alert: isOff('market') ? null : 'market' };
      return h('form', { className: 'ov-cap', onSubmit: save },
        h('span', { className: 'ov-cap-ico' }, h(Icon, { name: 'plus', size: 16 })),
        h('input', {
          className: 'ov-cap-in', value: text, onChange: (e) => { setText(e.target.value); setDone(null); }, placeholder: t('capPh'), 'aria-label': t('capPh'), maxLength: 4000,
          onKeyDown: (e) => { if (e.key === 'Tab' && text.trim() && !e.shiftKey) { e.preventDefault(); cycle(); } },
        }),
        text.trim() ? h('button', { type: 'button', className: 'ov-cap-tgt is-' + target, onClick: cycle, title: t('capSwitch') }, t('cap_' + target) + when) : null,
        h('button', { type: 'submit', className: 'lp-primary ov-cap-go', disabled: !text.trim() || busy }, busy ? t('ovSaving') : t('ovSave')),
        err ? h('div', { className: 'ov-err ov-cap-msg' }, err) : null,
        done ? h('div', { className: 'ov-cap-msg lp-muted' }, h(Icon, { name: 'check', size: 13 }), ' ', t('capDone_' + done.target, { title: done.saved.title || '', when: done.saved.date ? fmtDate(done.saved.date, t('dateLocale'), { month: 'short', day: 'numeric' }) + (done.saved.time ? ' ' + done.saved.time : '') : '' }),
          done.duplicate ? ' ' + t('capDup') : '', ' ', plugin[done.target] ? h('button', { type: 'button', className: 'lp-link', onClick: () => go(plugin[done.target]) }, t('ovOpen')) : null) : null);
    }

    /**
     * DSH sessions that need Elan: waiting for an answer, still running, or finished while he looked elsewhere.
     * Reads the standard useSessions / useSessionStatus props the main slot provides; absent (e.g. on the iPad
     * LAN page) the card is not shown.
     */
    const EMPTY_LIST = { ids: [], byId: {} };
    const sameKeys = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
    function SessionsCard(props) {
      const { t, useSessions, useSessionStatus, openSession } = props;
      const rows = useSessions((s) => {
        const st = s || EMPTY_LIST;
        return st.ids.map((id) => st.byId[id]).filter((r) => r && !r.blank && r.origin !== 'subagent' && !r.parentId)
          .map((r) => r.id + '|' + (r.running ? 1 : 0) + '|' + r.updatedAt + '|' + (r.displayTitle || r.title || ''));
      }, sameKeys);
      const statusKeys = useSessionStatus((m) => {
        const out = [];
        if (m && typeof m.forEach === 'function') m.forEach((v, id) => { if (v && (v.pendingInteraction || v.completionUnread || v.running)) out.push(id + '|' + (v.pendingInteraction ? 'w' : v.running ? 'r' : 'u')); });
        return out.sort();
      }, sameKeys);
      const status = new Map(statusKeys.map((k) => { const i = k.lastIndexOf('|'); return [k.slice(0, i), k.slice(i + 1)]; }));
      const list = rows.map((k) => { const [id, run, at, ...title] = k.split('|'); return { id, running: run === '1', at: Number(at), title: title.join('|') }; });
      const waiting = list.filter((r) => status.get(r.id) === 'w');
      const running = list.filter((r) => status.get(r.id) !== 'w' && (status.get(r.id) === 'r' || r.running));
      const unread = list.filter((r) => status.get(r.id) === 'u');
      const shown = [...waiting.map((r) => [r, 'w']), ...running.map((r) => [r, 'r']), ...unread.map((r) => [r, 'u'])].slice(0, 6);
      const recent = shown.length ? [] : list.slice().sort((a, b) => b.at - a.at).slice(0, 3);
      const item = ([r, kind]) => h('li', { key: r.id, className: 'ov-ses' },
        h('i', { className: 'ov-dot ' + (kind === 'w' ? 'is-bad' : kind === 'r' ? 'is-run' : kind === 'u' ? 'is-ok' : '') }),
        h('button', { type: 'button', className: 'ov-ses-t', onClick: () => openSession(r.id), title: r.title }, r.title || t('ovUntitled')),
        h('span', { className: 'lp-muted ov-ses-k' }, kind === 'w' ? t('ovSesWait') : kind === 'r' ? t('ovSesRun') : kind === 'u' ? t('ovSesDone') : ago(new Date(r.at).toISOString(), t)));
      return h(OvCard, { title: t('ovSessions'), note: waiting.length ? t('ovSesNeed', { n: waiting.length }) : null },
        shown.length ? h('ul', { className: 'ov-list' }, shown.map(item))
          : recent.length ? h('ul', { className: 'ov-list' }, recent.map((r) => item([r, '']))) : h('p', { className: 'lp-muted ov-p' }, t('ovSesIdle')));
    }

    function Overview(props) {
      const { t, go } = props;
      const [s, setS] = useKept('ov.data', {});
      const alive = useRef(true);
      const sig = [...disabledSet()].sort().join(',');
      const asks = useRef({});
      const again = useRef(null);
      // Every source fills its own card as soon as it answers; one slow or broken source holds nothing else back.
      const load = useCallback((refresh) => {
        const ask = (key, on, fn) => {
          const mine = asks.current[key] = (asks.current[key] || 0) + 1;
          // A card or feature that is switched off is not even asked for its data.
          return (on ? settle(fn()) : Promise.resolve({ ok: false, missing: true })).then((r) => {
            if (!alive.current || asks.current[key] !== mine) return;
            setS((old) => ({ ...old, [key]: r }));
            // Some feeds were still loading: pick them up in a moment instead of a minute.
            if (key === 'news' && r.ok && r.data.pending) { clearTimeout(again.current); again.current = setTimeout(() => { if (alive.current) ask(key, on, fn); }, 3000); }
          });
        };
        return Promise.all([
          ask('wx', cardOn('weather'), () => ovSelf({ action: 'weather', refresh: !!refresh })),
          ask('cal', cardOn('todo'), () => ovCal({ action: 'list', scope: 'open' })),
          ask('focus', cardOn('todo') && !isOff('focus'), () => ovFocus({ action: 'status' })),
          ask('vocab', cardOn('todo') && !isOff('vocabulary'), () => ovVocab({ action: 'status' })),
          ask('shop', cardOn('shop'), () => ovShop({ action: 'todo' })),
          ask('trips', cardOn('trip'), () => ovTrips({ action: 'list_trips' })),
          ask('market', cardOn('market'), () => ovMarket({ action: 'quotes' })),
          ask('tv', cardOn('tv'), () => ovTv({ action: 'channels', favorites: true, limit: 9 })),
          ask('queue', cardOn('podcasts'), () => ovPods({ action: 'queue' })),
          ask('latest', cardOn('podcasts'), () => ovPods({ action: 'latest', unplayed: true, limit: 8 })),
          ask('news', cardOn('feeds'), () => ovNews({ action: 'headlines', limit: 80, quick: true })),
          ask('tube', cardOn('feeds') && !isOff('youtube'), () => ovTube({ action: 'channels' })),
          ask('read', cardOn('feeds') && !isOff('reading-list'), () => ovRead({ action: 'list', status: 'unread' })),
          ask('notes', cardOn('notes'), () => ovNotes({ action: 'list', limit: 4 })),
          ask('sync', cardOn('reach'), () => ovSync({ action: 'status' })),
          ask('agent', cardOn('reach'), () => ovAgent({ action: 'status' })),
        ]);
      }, [sig]);
      useEffect(() => {
        alive.current = true; load();
        const id = setInterval(() => { if (!document.hidden) load(); }, 60000);
        return () => { alive.current = false; clearInterval(id); clearTimeout(again.current); };
      }, [load]);
      const [stamp, setStamp] = useState(0);
      const reload = () => { setStamp((n) => n + 1); return load(false); };
      return h('div', { className: 'lp-root ov-root' },
        h('div', { className: 'lp-inner' },
          h(Head, { title: fmtDate(todayStr(), t('dateLocale'), { month: 'long', day: 'numeric', weekday: 'long' }) },
            cardOn('weather') ? h(WeatherLine, { t, res: s.wx, onSaved: () => load(true) }) : null,
            h('button', { type: 'button', className: 'lp-round', onClick: () => { setStamp((n) => n + 1); load(true); }, title: t('ovRefresh'), 'aria-label': t('ovRefresh') }, h(Icon, { name: 'refresh', size: 16 }))),
          h(CaptureBar, { t, go, onSaved: reload }),
          OV_CARDS.every(([id]) => !cardOn(id)) ? h(Empty, { icon: 'sparkle', text: t('ovAllOff') }) : h('div', { className: 'ov-grid' },
            h('div', { className: 'ov-main' },
              h(Resume, { t, queue: s.queue, latest: s.latest, tvRes: s.tv, go }),
              cardOn('feeds') ? h(FeedsCard, { t, news: s.news, tube: isOff('youtube') ? null : s.tube, read: isOff('reading-list') ? null : s.read, go }) : null),
            h('aside', { className: 'ov-side' },
              cardOn('reach') ? h(ReachCard, { t, sync: s.sync, agent: s.agent, go }) : null,
              cardOn('todo') ? h(TodayCard, { t, cal: s.cal, focus: isOff('focus') ? null : s.focus, vocab: isOff('vocabulary') ? null : s.vocab, go, reload }) : null,
              cardOn('shop') ? h(ShopCard, { t, res: s.shop, go }) : null,
              cardOn('trip') ? h(TripCard, { t, res: s.trips, go }) : null,
              cardOn('market') || cardOn('crypto') ? h(MarketCard, { t, res: s.market, go, stamp }) : null,
              cardOn('notes') ? h(NotesCard, { t, res: s.notes, go }) : null,
              cardOn('sessions') && typeof props.useSessions === 'function' && typeof props.useSessionStatus === 'function' && props.openSession
                ? h(SessionsCard, { t, useSessions: props.useSessions, useSessionStatus: props.useSessionStatus, openSession: props.openSession }) : null))),
        h('style', null, KIT_CSS + OV_CSS));
    }

    const OV_CSS = [
      '.ov-cap{display:flex;align-items:center;gap:10px;margin:0 0 26px;padding:4px 4px 4px 14px;border-radius:12px;' + GLASS_SOFT + ';flex-wrap:wrap}',
      '.ov-cap:focus-within{box-shadow:inset 0 0 0 1px ' + FG2 + '}',
      '.ov-cap-ico{display:inline-flex;color:' + FG2 + '}',
      '.ov-cap-in{flex:1;min-width:180px;height:36px;border:0;outline:0;background:transparent;color:' + FG + ';font:inherit;font-size:14px}',
      '.ov-cap-in::placeholder{color:' + FG2 + '}',
      '.ov-cap-tgt{flex:none;height:28px;padding:0 10px;border:0;border-radius:7px;background:var(--lp-seg);color:' + FG + ';font-size:12.5px;cursor:pointer;white-space:nowrap}',
      '.lp-root .ov-cap-in:focus-visible{outline:0}', '.ov-cap-msg svg{display:inline-block!important;vertical-align:-2px}',
      '.ov-cap-msg{flex-basis:100%;padding:0 30px 6px;font-size:12.5px}',
      '.ov-err{flex-basis:100%;color:var(' + ERR + ');font-size:12px}',
      '.ov-grid{display:grid;grid-template-columns:minmax(0,1fr) 316px;gap:30px 48px;align-items:start}',
      '.ov-main,.ov-side{display:flex;flex-direction:column;gap:32px;min-width:0}',
      '@media (max-width:980px){.ov-grid{grid-template-columns:minmax(0,1fr)}}',
      '.ov-s{min-width:0}', '.ov-note{margin-left:8px;font-size:12.5px;font-weight:400;color:' + FG2 + '}',
      '.ov-p{margin:4px 0 0;font-size:13px;line-height:20px}',
      '.ov-line{display:block;margin-top:8px;padding:0;border:0;background:transparent;color:' + FG2 + ';font-size:13px;line-height:20px;text-align:left;cursor:pointer;text-decoration:underline;text-decoration-color:var(--lp-glass-edge);text-underline-offset:3px}', '.ov-line:hover{color:' + FG + '}',
      '.ov-list{list-style:none;margin:0;padding:0}',
      '.ov-wx{position:relative}',
      '.ov-wx-now{display:flex;align-items:baseline;gap:7px;height:32px;padding:0 10px;border:0;border-radius:8px;background:transparent;color:' + FG + ';font-size:13.5px;line-height:32px;cursor:pointer}', '.ov-wx-now:hover{' + GLASS_SOFT + '}',
      '.ov-wx-next{margin-left:8px}', '@media (max-width:560px){.ov-wx-next{display:none}}',
      '.ov-wx-pop{position:absolute;right:0;top:38px;z-index:20;width:290px;padding:14px;border-radius:12px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--lp-glass-edge);box-shadow:0 12px 32px rgba(0,0,0,.16);white-space:pre-wrap}',
      '.ov-wx-days{list-style:none;margin:10px 0 12px;padding:0}', '.ov-wx-days li{display:grid;grid-template-columns:1fr 24px 40px 62px;gap:8px;padding:5px 0;font-size:13px;font-variant-numeric:tabular-nums}', '.ov-wx-days li span:last-child{text-align:right}',
      '.ov-city{display:flex;gap:6px;flex-wrap:wrap}', '.ov-city .lp-input{flex:1;min-width:130px;width:auto}',
      '.ov-resume{display:grid;gap:20px}', '.ov-resume.is-two{grid-template-columns:minmax(0,1fr) 248px}', '@media (max-width:760px){.ov-resume.is-two{grid-template-columns:minmax(0,1fr)}}',
      '.ov-now-skel{height:148px;border-radius:14px}',
      '.ov-now{display:flex;align-items:center;gap:20px;min-width:0}',
      '.ov-now-art,.ov-shelf-art{position:relative;flex:none;display:inline-flex;padding:0;border:0;background:transparent;cursor:pointer}', '.ov-now-art .pc-cover{border-radius:14px!important;font-size:48px}',
      '.ov-now-go{position:absolute;right:10px;bottom:10px;display:flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.94);color:#0f1115;box-shadow:0 2px 10px rgba(0,0,0,.28)}', '.ov-now-go svg{fill:currentColor}', '.ov-now-art:hover .ov-now-go{background:#fff}',
      '.ov-now-t{flex:1;min-width:0}',
      '.ov-now-title{margin:3px 0 14px;padding:0;border:0;background:transparent;color:' + FG + ';text-align:left;font-size:19px;line-height:27px;font-weight:650;letter-spacing:-.01em;cursor:pointer;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}',
      '.ov-now .lp-progress{max-width:360px}', '.ov-now-left{margin-top:8px;font-variant-numeric:tabular-nums}',
      '@media (max-width:560px){.ov-now{gap:14px}.ov-now-art .pc-cover{width:104px!important;height:104px!important}.ov-now-title{font-size:16px;line-height:23px;margin-bottom:8px}.ov-now-go{width:36px;height:36px;right:6px;bottom:6px}}',
      // The TV keeps its own dark face in both themes, like the player it opens.
      '.ov-tv{display:flex;flex-direction:column;gap:10px;min-height:148px;padding:12px;border-radius:14px;background:#15171c;color:#fff}',
      '.ov-tv-main{flex:1;display:flex;align-items:center;gap:12px;width:100%;padding:0;border:0;background:transparent;color:inherit;text-align:left;cursor:pointer}',
      '.ov-tv-logo{flex:none;display:inline-flex;align-items:center;justify-content:center;width:64px;height:64px;border-radius:12px;overflow:hidden;background:#262a33}', '.ov-tv-logo img{width:100%;height:100%;object-fit:contain;padding:6px;box-sizing:border-box}', '.ov-tv-ini{font-size:20px;font-weight:650;color:#c6cad3}',
      '.ov-tv-t{min-width:0;display:flex;flex-direction:column;font-size:12.5px;color:#a9afbb}', '.ov-tv-t b{font-size:15px;line-height:21px;font-weight:600;color:#fff;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
      '.ov-tv-favs{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}',
      '.ov-tv-favs button{display:block;min-width:0;padding:0;border:0;background:transparent;color:#a9afbb;cursor:pointer}', '.ov-tv-favs button>span:last-child{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}',
      '.ov-tv-favs .ov-tv-logo{width:100%;height:36px;border-radius:8px}', '.ov-tv-favs .ov-tv-logo img{padding:4px}', '.ov-tv-favs .ov-tv-ini{font-size:13px}', '.ov-tv-favs button:hover .ov-tv-logo{background:#363b46}', '.ov-tv button:focus-visible{outline-color:#fff}',
      '.ov-shelf{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:18px}', '@media (max-width:760px){.ov-shelf{grid-template-columns:repeat(3,minmax(0,1fr))}}',
      '.ov-shelf li>button{display:flex;flex-direction:column;width:100%;padding:0;border:0;background:transparent;color:inherit;text-align:left;cursor:pointer}',
      '.ov-shelf-art{width:100%}', '.ov-shelf-art .pc-cover{width:100%!important;height:auto!important;aspect-ratio:1;border-radius:10px!important;font-size:32px}',
      '.ov-shelf-art .ov-now-go{width:32px;height:32px;right:6px;bottom:6px;opacity:0;transition:opacity .12s}', '.ov-shelf button:hover .ov-now-go,.ov-shelf button:focus-visible .ov-now-go{opacity:1}',
      '.ov-shelf-t{margin-top:8px;font-size:12.5px;line-height:18px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}', '.ov-shelf-s{font-size:12px;line-height:18px;white-space:nowrap}',
      '.ov-news.has-lead{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:28px}', '@media (max-width:680px){.ov-news.has-lead{grid-template-columns:minmax(0,1fr);gap:14px}}',
      '.ov-news a{color:inherit;text-decoration:none}', '.ov-news a:hover .ov-lead-t,.ov-news a.ov-head:hover{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px}',
      '.ov-lead{display:block}', '.ov-lead-pic{display:block;width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:10px;margin-bottom:10px;' + GLASS_SOFT + '}', '.ov-lead-t{display:block;font-size:17px;line-height:25px;font-weight:650;margin-bottom:3px}',
      '.ov-news li{padding:8px 0;border-top:1px solid var(--lp-glass-edge)}', '.ov-news li:first-child{border-top:0;padding-top:0}',
      '.ov-head{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:14px;line-height:21px}',
      '.ov-by{display:flex;gap:10px;font-size:12px;line-height:18px}',
      '.ov-todo{display:flex;align-items:center;gap:10px;min-height:34px}',
      '.ov-todo-t{flex:1;min-width:0;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.ov-todo-d{font-size:12.5px;font-variant-numeric:tabular-nums}', '.ov-todo.is-late .ov-todo-d{color:var(' + ERR + ')}',
      '.ov-check{flex:none;width:18px;height:18px;border-radius:50%;border:1.5px solid ' + FG2 + ';background:transparent;cursor:pointer;padding:0}', '.ov-check:hover{border-color:var(' + OK + ');background:' + tint(OK, 20) + '}', '.ov-check:disabled{opacity:.4}',
      '.ov-trip{display:flex;align-items:center;justify-content:space-between;gap:12px}', '.ov-trip-main{display:flex;flex-direction:column;min-width:0}', '.ov-trip-main b{font-size:15px;line-height:22px}', '.ov-trip-count{display:flex;align-items:baseline;gap:4px}', '.ov-trip-count b{font-size:22px;font-variant-numeric:tabular-nums}',
      '.ov-mk{--mk-up:var(' + OK + ');--mk-down:var(' + ERR + ')}', '.ov-mk.is-down{--mk-up:var(' + ERR + ');--mk-down:var(' + OK + ')}',
      '.ov-mk-row{display:grid;grid-template-columns:minmax(0,1fr) auto 66px;gap:10px;align-items:baseline;padding:6px 0;border-top:1px solid var(--lp-glass-edge);font-size:13.5px;line-height:20px;font-variant-numeric:tabular-nums}', '.ov-mk-row:first-child{border-top:0}',
      '.ov-mk-n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}', '.ov-mk-n small{margin-left:8px;font-size:11.5px;color:' + FG2 + '}', '.ov-mk-row b{text-align:right;font-weight:550}', '.ov-mk .is-up b{color:var(--mk-up)}', '.ov-mk .is-down b{color:var(--mk-down)}',
      '.ov-alerts{margin-top:8px}', '.ov-alerts li{display:flex;align-items:center;gap:8px;min-height:28px;font-size:13px;color:' + FG2 + '}', '.ov-alerts li span{flex:1;min-width:0}',
      '.ov-reach{display:flex;align-items:center;gap:8px;font-size:13px;line-height:20px;color:var(' + ERR + ')}', '.ov-reach .lp-muted{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.ov-dot{flex:none;width:8px;height:8px;border-radius:50%;background:var(' + IDLE + ')}', '.ov-dot.is-ok{background:var(' + OK + ')}', '.ov-dot.is-run{background:var(' + BRAND + ');animation:ov-pulse 1.4s ease-in-out infinite}', '.ov-dot.is-bad{background:var(' + ERR + ')}', '@keyframes ov-pulse{50%{opacity:.35}}',
      '.ov-ses{display:flex;align-items:center;gap:10px;min-height:32px}',
      '.ov-ses-t{flex:1;min-width:0;border:0;padding:0;background:transparent;color:' + FG + ';font:inherit;font-size:13.5px;text-align:left;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}', '.ov-ses-t:hover{text-decoration:underline}', '.ov-ses-k{flex:none;font-size:12px}',
    ].join('');
    /* ===== end overview ===== */
