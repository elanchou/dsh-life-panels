    function Detail(props) {
      const { t, item, watched, onSaved, onRemove, onAdd, onError } = props;
      const q = item.quote;
      const [hist, setHist] = useState(null);
      const [days, setDays] = useState(60);
      const [shares, setShares] = useState(item.shares ? String(item.shares) : '');
      const [cost, setCost] = useState(item.cost ? String(item.cost) : '');
      const [note, setNote] = useState(item.note || '');
      const [busy, setBusy] = useState(false);
      const [saved, setSaved] = useState(false);
      const [edit, setEdit] = useState(false);
      useEffect(() => {
        let live = true; setHist(null);
        call({ action: 'history', id: item.key, days }).then((r) => { if (live) setHist(r.candles || []); }).catch(() => { if (live) setHist(false); });
        return () => { live = false; };
      }, [item.key, days]);
      useEffect(() => { setShares(item.shares ? String(item.shares) : ''); setCost(item.cost ? String(item.cost) : ''); setNote(item.note || ''); }, [item.key]);
      const save = async (e) => {
        e.preventDefault();
        setBusy(true);
        try { await call({ action: 'update', id: item.key, shares: shares.trim(), cost: cost.trim(), note }); setSaved(true); setTimeout(() => { setSaved(false); setEdit(false); }, 900); onSaved(); }
        catch (err) { onError(t('saveFailed', { error: err.message })); } finally { setBusy(false); }
      };
      const facts = !q ? [] : q.kind === 'crypto'
        ? [[t('rank'), '#' + (q.rank || '—')], [t('cap'), '$' + compact(q.cap)], [t('volume'), '$' + compact(q.volume)], [t('h1'), pctText(q.pct1h)], [t('h24'), pctText(q.pct)], [t('d7'), pctText(q.pct7d)]]
        : [[t('prev'), fmt(q.prev, priceDigits(q.prev))], [t('open'), fmt(q.open, priceDigits(q.open))], [t('hi'), fmt(q.high, priceDigits(q.high))], [t('lo'), fmt(q.low, priceDigits(q.low))]];
      const pos = item.position;
      return h('section', { className: 'mkd-detail' },
        h('header', { className: 'mkd-dh' },
          h('div', null, h('h2', { className: 'mkd-name' }, nameOf(t, item), h('span', { className: 'mkd-mu' }, q ? q.code : '')),
            h('div', { className: 'mkd-price mkd-num' }, fmtPrice(q), q && q.currency ? h('small', null, q.currency) : null, q ? h('span', { className: tone(q.pct) }, pctText(q.pct)) : null)),
          h('div', { className: 'lp-head-x' },
            watched ? h('button', { type: 'button', className: 'lp-ghost', 'aria-expanded': edit, onClick: () => setEdit(!edit) }, t(pos ? 'position' : 'addPosition')) : null,
            h('button', { type: 'button', className: watched ? 'lp-ghost' : 'lp-primary', onClick: () => (watched ? onRemove(item) : onAdd(item.key)) }, t(watched ? 'remove' : 'add')))),
        pos ? h('div', { className: 'mkd-pnl mkd-num' }, h('span', null, t('value') + ' ' + money(pos.value, pos.currency)), h('b', { className: tone(pos.profit) }, sign(pos.profit) + money(pos.profit, pos.currency) + '  ' + pctText(pos.pct)), item.note ? h('span', null, item.note) : null) : null,
        edit && watched ? h('form', { className: 'mkd-pos', onSubmit: save },
          h('label', null, t('shares'), h('input', { className: 'lp-input', inputMode: 'decimal', value: shares, onChange: (e) => setShares(e.target.value), placeholder: '0' })),
          h('label', null, t('cost') + (q && q.currency ? ' (' + q.currency + ')' : ''), h('input', { className: 'lp-input', inputMode: 'decimal', value: cost, onChange: (e) => setCost(e.target.value), placeholder: '0.00' })),
          h('label', null, t('note'), h('input', { className: 'lp-input', value: note, onChange: (e) => setNote(e.target.value), maxLength: 200 })),
          h('button', { className: 'lp-primary', type: 'submit', disabled: busy }, saved ? t('saved') : t('save'))) : null,
        hist === null ? h('div', { className: 'lp-skel mkd-chart' }) : hist === false || hist.length < 2 ? h('div', { className: 'mkd-err mkd-chart' }, t(hist === false ? 'histFail' : 'histNone')) : h(Chart, { candles: hist }),
        h('div', { className: 'mkd-under' },
          h(Tabs, { value: days, onChange: setDays, items: [[20, 'd20'], [60, 'd60'], [120, 'd120'], [250, 'd250']].map(([n, k]) => ({ id: n, label: t(k) })) }),
          h('dl', { className: 'mkd-stats mkd-num' }, facts.map(([k, v]) => h('div', { key: k }, h('dt', null, k), h('dd', null, v))))));
    }

    function QuoteRows(props) {
      const { t, rows, selected, select } = props;
      return h('ul', { className: 'mkd-rows' }, rows.map((it) => {
        const q = it.quote;
        const sub = it.position ? sign(it.position.profit) + money(it.position.profit, it.position.currency) : q ? q.code : it.key;
        return h('li', { key: it.key }, h('button', { type: 'button', className: 'mkd-row', 'aria-pressed': it.key === selected, onClick: () => select(it.key) },
          h('span', { className: 'mkd-row-t' }, h('span', null, nameOf(t, it)), h('em', { className: it.position ? tone(it.position.profit) : '' }, sub)),
          h('span', { className: 'mkd-row-p mkd-num' }, h('span', null, q ? fmtPrice(q) : t('noData')), h('b', { className: q ? tone(q.pct) : '' }, q ? pctText(q.pct) : ''))));
      }));
    }

    /** Find a stock, coin or index: open it, or add it to the watchlist. */
    function Finder(props) {
      const { t, onAdd, onOpen } = props;
      const [text, setText] = useState('');
      const [busy, setBusy] = useState(false);
      const [hits, setHits] = useState(null);
      const [error, setError] = useState('');
      const seq = useRef(0);
      useEffect(() => {
        const v = text.trim(); const mine = ++seq.current;
        if (!v) { setHits(null); setBusy(false); return undefined; }
        setBusy(true);
        const id = setTimeout(async () => {
          try { const r = await call({ action: 'search', query: v }); if (mine === seq.current) { setHits(r.results); setError(''); } }
          catch (err) { if (mine === seq.current) setError(t('loadFailed', { error: err.message })); }
          finally { if (mine === seq.current) setBusy(false); }
        }, 300);
        return () => clearTimeout(id);
      }, [text]);
      const add = async (key) => { setBusy(true); const failure = await onAdd(key); setBusy(false); if (failure) setError(failure); else setText(''); };
      return h('div', { className: 'mkd-find' },
        h('label', { className: 'lp-field' }, h(Icon, { name: busy ? 'refresh' : 'search', size: 15, className: busy ? 'lp-spin' : undefined }),
          h('input', { value: text, placeholder: t('addPlaceholder'), 'aria-label': t('addPlaceholder'), onChange: (e) => { setText(e.target.value); setError(''); }, onKeyDown: (e) => { if (e.key === 'Escape') setText(''); }, autoComplete: 'off', spellCheck: false })),
        error ? h('p', { className: 'mkd-addErr', role: 'alert' }, error) : null,
        hits ? h('ul', { className: 'mkd-hits' },
          !hits.length ? h('li', { className: 'mkd-mu' }, t('noResults')) : hits.map((r) => h('li', { key: r.key },
            h('span', null, nameOf(t, r), h('span', { className: 'mkd-mu' }, ' ' + r.code)),
            r.watched ? h('button', { className: 'lp-ghost', type: 'button', onClick: () => { onOpen(r.key); setText(''); } }, t('view')) : h('button', { className: 'lp-ghost', type: 'button', disabled: busy, onClick: () => add(r.key) }, t('add'))))) : null);
    }

    function ago(t, at) {
      const m = Math.max(0, Math.round((Date.now() - at) / 60000));
      return m < 1 ? t('ago_now') : m < 60 ? t('ago_min', { n: m }) : m < 1440 ? t('ago_hr', { n: Math.round(m / 60) }) : t('ago_day', { n: Math.round(m / 1440) });
    }

    function News(props) {
      const { t, selected } = props;
      const [mode, setMode] = useState('market');
      const [items, setItems] = useState(null);
      const [failed, setFailed] = useState(false);
      useEffect(() => {
        let live = true;
        const run = () => call(mode === 'symbol' ? { action: 'news', scope: 'symbol', id: selected } : { action: 'news', scope: mode })
          .then((r) => { if (live) { setItems(r.items); setFailed(false); } })
          .catch(() => { if (live) { setFailed(true); } });
        setItems(null); setFailed(false); run();
        const id = setInterval(() => { if (!document.hidden) run(); }, 180000);
        return () => { live = false; clearInterval(id); };
      }, [mode, mode === 'symbol' ? selected : '']);
      const modes = [['market', 'n_all'], ['symbol', 'n_sel'], ['watchlist', 'n_watch'], ['crypto', 'n_crypto']];
      return h('section', { className: 'mkd-newsbox' },
        h('div', { className: 'lp-h2' }, t('news'), h(Tabs, { value: mode, onChange: setMode, items: modes.map(([id, k]) => ({ id, label: t(k) })) })),
        items
          ? h('ul', { className: 'mkd-news' }, items.length ? items.map((n) => h('li', { key: n.link },
            h('a', { href: n.link, target: '_blank', rel: 'noopener noreferrer' }, n.title),
            h('div', { className: 'mkd-meta' }, n.symbol ? h('b', null, n.symbol) : null, h('span', null, n.source), n.time ? h('span', null, ago(t, n.time)) : null)))
            : h('li', { className: 'mkd-mu' }, t('noNews')))
          : failed ? h('p', { className: 'mkd-mu' }, t('newsFail')) : h('div', null, [0, 1, 2, 3].map((i) => h('div', { key: i, className: 'lp-skel', style: { height: 18, margin: '14px 0', width: 90 - i * 9 + '%' } }))));
    }

    function GlobeHero(props) {
      const { t, exchanges, selectedEx, onPick } = props;
      const ref = useRef(null);
      const api = useRef(null);
      const pick = useRef(onPick); pick.current = onPick;
      const [failed, setFailed] = useState(false);
      const ranked = exchanges.filter((e) => e.quote && e.quote.pct !== null).slice().sort((a, b) => b.quote.pct - a.quote.pct);
      const upCount = ranked.filter((e) => e.quote.pct >= 0).length;
      const markers = (list) => list.map((e) => ({ symbol: e.id, lat: e.lat, lon: e.lon, name: isZh(t) ? e.cityZh : e.city, pct: e.quote && e.quote.pct !== null ? e.quote.pct : null }));
      useEffect(() => {
        let dead = false; let g = null;
        loadGlobe().then((lib) => {
          if (dead || !ref.current) return;
          g = lib.createGlobe(ref.current, { onSelect: (id) => pick.current(id) });
          if (!g) { setFailed(true); return; }
          api.current = g;
          g.setData(markers(exchanges), selectedEx || '');
        }).catch(() => { if (!dead) setFailed(true); });
        return () => { dead = true; api.current = null; if (g) g.dispose(); };
      }, []);
      useEffect(() => { if (api.current) api.current.setData(markers(exchanges), selectedEx || ''); }, [exchanges, selectedEx, t]);
      return h('div', { className: 'mkd-hero' + (failed ? ' is-flat' : '') },
        failed ? h('p', { className: 'mkd-mu mkd-hero-globe mkd-noglobe' }, t('noWebgl')) : h('div', { className: 'mkd-hero-globe', ref }),
        h('div', { className: 'mkd-side' },
          h('div', { className: 'mkd-side-h' },
            h('b', null, t('listTitle')),
            h('div', { className: 'mkd-split' },
              h('i', { style: { width: (ranked.length ? upCount / ranked.length * 100 : 0) + '%' } }),
              h('i', { style: { width: (ranked.length ? (ranked.length - upCount) / ranked.length * 100 : 0) + '%' } })),
            h('div', { className: 'mkd-split-l' },
              h('span', { className: 'mkd-up' }, t('advancing') + ' ' + upCount),
              h('span', { className: 'mkd-dn' }, t('declining') + ' ' + (ranked.length - upCount)))),
          h('div', { className: 'mkd-side-rows' }, ranked.map((e) => {
            const dir = e.quote.pct >= 0 ? 'mkd-up' : 'mkd-dn';
            return h('button', { key: e.id, type: 'button', className: 'mkd-ex', 'aria-pressed': e.id === selectedEx, onClick: () => pick.current(e.id) },
              h('div', { className: 'mkd-row-t' }, h('span', null, isZh(t) ? e.cityZh : e.city), h('em', null, fmtPrice(e.quote) + '  ' + t('state_' + e.state))),
              h('b', { className: 'mkd-num ' + dir }, pctText(e.quote.pct)));
          }))),
        failed ? null : h('div', { className: 'mkd-hero-hint' }, t('globeHint')));
    }
