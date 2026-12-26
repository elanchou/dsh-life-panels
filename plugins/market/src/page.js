    function Panel(props) {
      const t = props.t || ((k) => k);
      const [data, setData] = useKept('market.data', null);
      const [error, setError] = useState(null);
      const [refreshing, setRefreshing] = useState(false);
      const [picked, setSelected] = useKept('market.selected', '');
      const [view, setView] = useKept('market.view', 'list');
      const [selectedEx, setSelectedEx] = useState('nyse');
      const [tab, setTab] = useKept('market.tab', 'watch');
      const [colors, setColors] = useState(readColors);
      const alive = useRef(true);

      const load = useCallback(async (refresh) => {
        if (refresh) setRefreshing(true);
        try { const r = await call({ action: 'quotes', refresh: !!refresh }); if (alive.current) { setData(r); setError(null); } }
        catch (e) { if (alive.current) setError(t('loadFailed', { error: e.message })); }
        finally { if (alive.current) setRefreshing(false); }
      }, [t]);
      useEffect(() => {
        alive.current = true; load();
        const id = setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS);
        return () => { alive.current = false; clearInterval(id); };
      }, [load]);

      const flip = (next) => { setColors(next); try { localStorage.setItem(LS_COLOR, next); } catch { /* storage blocked */ } };
      const items = (data && data.items) || [];
      const exchanges = (data && data.exchanges) || [];
      const cryptoRows = useMemo(() => ((data && data.crypto) || []).map((q) => ({ key: q.key, kind: 'crypto', name: q.name, nameEn: q.nameEn, quote: q })), [data]);
      const rowOf = useMemo(() => {
        const m = new Map();
        if (data) for (const r of [...data.headline, ...data.indices, ...data.macro, ...cryptoRows, ...items]) m.set(r.key, r);
        return m;
      }, [data, cryptoRows, items]);
      // Until something is picked, the first thing being watched is what is shown.
      const selected = picked || (items[0] && items[0].key) || 'c:BTC';
      const watched = items.find((i) => i.key === selected) || null;
      const sheet = watched || rowOf.get(selected) || { key: selected, name: selected, nameEn: selected, kind: 'stock', quote: null };

      const select = (key) => {
        setSelected(key);
        const ex = exchanges.find((e) => e.index === key);
        if (ex) setSelectedEx(ex.id);
      };
      const pickExchange = (id) => {
        setSelectedEx(id);
        const ex = exchanges.find((e) => e.id === id);
        if (ex) setSelected(ex.index);
      };
      const addSymbol = async (key) => {
        try { await call({ action: 'add', symbol: key }); await load(); return ''; }
        catch (e) { return t('saveFailed', { error: e.message }); }
      };
      const removeItem = async (item) => {
        try { await call({ action: 'remove', id: item.key }); await load(); } catch (e) { setError(t('saveFailed', { error: e.message })); }
      };

      const lists = { watch: items, crypto: cryptoRows, indices: (data && data.indices) || [], macro: (data && data.macro) || [] };
      const at = data ? new Date(data.at).toLocaleTimeString(isZh(t) ? 'zh-CN' : 'en-US', { hour: '2-digit', minute: '2-digit', hour12: false }) : '';
      const skel = (n, height) => Array.from({ length: n }, (_, i) => h('div', { key: i, className: 'lp-skel', style: { height, margin: '8px 0' } }));

      return h('div', { className: 'lp-root mkd', 'data-colors': colors === 'down' ? 'down' : 'up' },
        h('style', null, KIT_CSS + CSS + CSS2),
        h('div', { className: 'lp-inner' },
          h(Head, { title: t('title'), note: data && data.openCount ? t('openNow', { n: data.openCount }) : null },
            h(Tabs, { value: view, onChange: setView, items: [{ id: 'list', label: t('viewList') }, { id: 'map', label: t('viewMap') }] }),
            h('button', { type: 'button', className: 'mkd-colors', title: t('colorTitle'), onClick: () => flip(colors === 'down' ? 'up' : 'down') }, h('i', { className: 'is-u' }), h('i', { className: 'is-d' }), t(colors === 'down' ? 'colorDown' : 'colorUp')),
            h('button', { type: 'button', className: 'lp-round', disabled: refreshing, onClick: () => load(true), title: t('refresh') + (at ? '  ' + t('updated', { t: at }) : ''), 'aria-label': t('refresh') }, h(Icon, { name: 'refresh', size: 16, className: refreshing ? 'lp-spin' : undefined }))),
          h(ErrorBar, { error, onRetry: () => load(true), retryLabel: t('retry') }),
          data && data.stale ? h('p', { className: 'mkd-mu mkd-stale' }, t('stale')) : null,
          view === 'map' ? (data ? h(GlobeHero, { t, exchanges, selectedEx, onPick: pickExchange }) : h('div', { className: 'lp-skel', style: { height: 520 } }))
            : h('div', { className: 'mkd-cols' },
              h('aside', { className: 'mkd-lists' },
                h(Finder, { t, onAdd: addSymbol, onOpen: select }),
                h(Tabs, { value: tab, onChange: setTab, items: [['watch', 'tabWatch'], ['crypto', 'tabCrypto'], ['indices', 'tabIndices'], ['macro', 'tabMacro']].map(([id, k]) => ({ id, label: t(k) })) }),
                !data ? h('div', null, skel(9, 34)) : lists[tab].length ? h(QuoteRows, { t, rows: lists[tab], selected, select }) : h('p', { className: 'mkd-mu mkd-none' }, t('empty'))),
              h('div', { className: 'mkd-main' },
                data ? h(Detail, { key: sheet.key, t, item: sheet, watched: !!watched, onSaved: () => load(), onRemove: removeItem, onAdd: async (k) => { const f = await addSymbol(k); if (f) setError(f); }, onError: setError }) : h('div', null, skel(1, 48), skel(1, 320)),
                h(News, { t, selected }),
                h('p', { className: 'mkd-mu mkd-foot' }, t('delayed'))))));
    }
