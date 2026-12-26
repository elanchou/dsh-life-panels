window.__ModuleLoader__.load({
  id: '@local/news-feeds',
  factory(require) {
    /* @kit */
    /* @suite */

    const PANEL_ID = 'news-feeds';
    const NS = 'newsFeeds';
    const call = makeCall('/plugin-api/news-feeds');
    const READING_API = '/plugin-api/reading-list';

    const zh = {
      dateLocale: 'zh-CN', panel: '新闻', title: '新闻', sources: '来源', gToday: '今天', gYesterday: '昨天', gWeek: '这一周', gEarlier: '更早', points: '{n} 分', comments: '{n} 条评论', showMore: '再显示 {n} 条',
      catAll: '全部', cat_tech: '科技', cat_business: '财经', cat_world: '国际', cat_other: '其他',
      search: '搜索标题或摘要', refresh: '刷新', refreshing: '刷新中', manage: '订阅源',
      updated: '更新于 {time}',
      justNow: '刚刚', minutesAgo: '{n} 分钟前', hoursAgo: '{n} 小时前', daysAgo: '{n} 天前',
      save: '稍后读', saved: '已存入', saveFailed: '保存失败：{error}',
      readingMissing: '需要先安装“阅读”插件', empty: '没有匹配的资讯',
      loadFailed: '加载失败：{error}', retry: '重试', allSources: '全部来源',
      feedsTitle: '订阅源', addFeed: '添加', feedUrl: 'RSS / Atom 地址', feedName: '名称（可选）',
      remove: '删除', enabled: '启用', failed: '获取失败', items: '{n} 条', close: '收起',
      adding: '添加中…', added: '已添加 {title}',
    };
    const en = {
      dateLocale: 'en-US', panel: 'News', title: 'News', sources: 'Sources', gToday: 'Today', gYesterday: 'Yesterday', gWeek: 'This week', gEarlier: 'Earlier', points: '{n} points', comments: '{n} comments', showMore: 'Show {n} more',
      catAll: 'All', cat_tech: 'Tech', cat_business: 'Business', cat_world: 'World', cat_other: 'Other',
      search: 'Search titles or summaries', refresh: 'Refresh', refreshing: 'Refreshing', manage: 'Feeds',
      updated: 'Updated {time}',
      justNow: 'just now', minutesAgo: '{n}m ago', hoursAgo: '{n}h ago', daysAgo: '{n}d ago',
      save: 'Read later', saved: 'Saved', saveFailed: 'Save failed: {error}',
      readingMissing: 'Install the Reading plugin first', empty: 'No matching stories',
      loadFailed: 'Failed to load: {error}', retry: 'Retry', allSources: 'All sources',
      feedsTitle: 'Feeds', addFeed: 'Add', feedUrl: 'RSS / Atom URL', feedName: 'Name (optional)',
      remove: 'Remove', enabled: 'Enabled', failed: 'Failed', items: '{n} items', close: 'Done',
      adding: 'Adding…', added: 'Added {title}',
    };
    const CATS = ['tech', 'business', 'world', 'other'];

    /** Some feeds put bookkeeping where the summary belongs. Hacker News: keep the score, drop the addresses. */
    function gist(item) {
      // Agency style openings ("IT之家 12 月 26 日消息，") say what the line below already says.
      const text = String(item.summary || '').trim().replace(/^\S{2,12}\s*\d{1,2}\s*月\s*\d{1,2}\s*日(?:消息|讯|电)[，,]\s*/, '');
      if (!/^Article URL:|Comments URL:/.test(text)) return { text: text === item.title ? '' : text };
      const n = (re) => { const m = re.exec(text); return m ? Number(m[1]) : null; };
      const link = /Comments URL:\s*(https?:\/\/\S+)/.exec(text);
      return { text: '', points: n(/Points:\s*(\d+)/), comments: n(/# Comments:\s*(\d+)/), link: link ? link[1] : null };
    }
    const READ_LS = 'news-feeds.read';
    const readIds = () => { try { const l = JSON.parse(localStorage.getItem(READ_LS) || '[]'); return Array.isArray(l) ? l : []; } catch { return []; } };
    const dayGroup = (iso) => { const d = iso ? dayDiff(todayStr(), ymd(new Date(iso))) : 99; return d <= 0 ? 'gToday' : d === 1 ? 'gYesterday' : d < 7 ? 'gWeek' : 'gEarlier'; };

    function Pic(props) {
      const [bad, setBad] = useState(false);
      return bad ? null : h('img', { className: props.className, src: props.src, alt: '', referrerPolicy: 'no-referrer', onError: () => setBad(true) });
    }

    function Story(props) {
      const { item, t, lead, onSave, saved, read, onRead } = props;
      const g = gist(item);
      const link = { href: item.link, target: '_blank', rel: 'noopener noreferrer', onClick: () => onRead(item.id) };
      return h(lead ? 'article' : 'li', { className: 'nf-story' + (lead ? ' is-lead' : '') + (read ? ' is-read' : '') },
        lead ? h('a', { ...link, className: 'nf-pic', tabIndex: -1, 'aria-hidden': true }, h(Pic, { src: item.image })) : null,
        h('div', { className: 'nf-body' },
          h('a', { ...link, className: 'nf-headline' }, item.title),
          g.text ? h('p', { className: 'nf-summary' }, g.text) : null,
          h('div', { className: 'nf-meta' },
            h('span', null, item.source), item.publishedAt ? h('span', null, ago(item.publishedAt, t)) : null,
            g.points ? h('span', null, t('points', { n: g.points })) : null,
            g.comments && g.link ? h('a', { href: g.link, target: '_blank', rel: 'noopener noreferrer' }, t('comments', { n: g.comments })) : null,
            h('button', { type: 'button', className: 'nf-save' + (saved ? ' is-on' : ''), onClick: () => onSave(item), disabled: saved }, h(Icon, { name: saved ? 'check' : 'bookmark', size: 13 }), saved ? t('saved') : t('save')))),
        !lead && item.image ? h('a', { ...link, className: 'nf-thumb', tabIndex: -1, 'aria-hidden': true }, h(Pic, { src: item.image })) : null);
    }

    function FeedManager(props) {
      const { t, feeds, onChange, onClose, status } = props;
      const [url, setUrl] = useState('');
      const [name, setName] = useState('');
      const [cat, setCat] = useState('tech');
      const [busy, setBusy] = useState(false);
      const [msg, setMsg] = useState(null);
      const byId = {};
      for (const s of status || []) byId[s.id] = s;
      const add = async (e) => {
        e.preventDefault();
        if (!url.trim() || busy) return;
        setBusy(true); setMsg(null);
        try {
          const r = await call({ action: 'add_feed', url: url.trim(), title: name.trim(), category: cat });
          setUrl(''); setName(''); setMsg({ ok: true, text: t('added', { title: r.feed.title }) });
          onChange();
        } catch (err) { setMsg({ ok: false, text: err.message }); }
        finally { setBusy(false); }
      };
      const update = async (body) => {
        try { await call(body); onChange(); } catch (err) { setMsg({ ok: false, text: err.message }); }
      };
      return h('section', { className: 'nf-manager' },
        h('div', { className: 'lp-h2' }, t('feedsTitle'),
          h('button', { type: 'button', className: 'lp-ghost', onClick: onClose }, t('close'))),
        h('form', { className: 'nf-add', onSubmit: add },
          h('input', { className: 'lp-input', value: url, onChange: (e) => setUrl(e.target.value), placeholder: t('feedUrl'), 'aria-label': t('feedUrl'), type: 'url' }),
          h('input', { className: 'lp-input', value: name, onChange: (e) => setName(e.target.value), placeholder: t('feedName'), 'aria-label': t('feedName') }),
          h('select', { className: 'lp-select', value: cat, onChange: (e) => setCat(e.target.value), 'aria-label': 'category' },
            CATS.map((c) => h('option', { key: c, value: c }, t('cat_' + c)))),
          h('button', { type: 'submit', className: 'lp-primary', disabled: busy || !url.trim() }, busy ? t('adding') : t('addFeed'))),
        msg ? h('div', { className: 'nf-msg' + (msg.ok ? '' : ' is-error') }, msg.text) : null,
        h('div', { className: 'nf-feed-list' }, feeds.map((f) => {
          const s = byId[f.id];
          return h('div', { key: f.id, className: 'nf-feed' + (f.enabled ? '' : ' is-off') },
            h('button', {
              type: 'button', role: 'switch', 'aria-checked': f.enabled, 'aria-label': t('enabled') + ' ' + f.title,
              className: 'nf-switch' + (f.enabled ? ' is-on' : ''), onClick: () => update({ action: 'update_feed', id: f.id, enabled: !f.enabled }),
            }, h('i')),
            h('div', { className: 'nf-feed-body' },
              h('div', { className: 'nf-feed-name' }, f.title, h('span', { className: 'lp-muted' }, t('cat_' + f.category))),
              h('div', { className: 'nf-feed-url' }, f.url)),
            s && s.error ? h('span', { className: 'nf-failed', title: s.error }, t('failed'))
              : s ? h('span', { className: 'lp-muted' }, t('items', { n: s.count })) : null,
            h('button', { type: 'button', className: 'lp-round lp-round-sm is-danger', title: t('remove'), 'aria-label': t('remove') + ' ' + f.title, onClick: () => update({ action: 'remove_feed', id: f.id }) },
              h(Icon, { name: 'trash', size: 14 })));
        })),
      );
    }

    function Panel(props) {
      const t = props.t || ((k) => k);
      const [data, setData] = useKept('news.data', null);
      const [error, setError] = useState(null);
      const [cat, setCat] = useKept('news.cat', 'all');
      const [read, setRead] = useState(readIds);
      const [limit, setLimit] = useState(40);
      const [source, setSource] = useState('');
      const [query, setQuery] = useState('');
      const [busy, setBusy] = useState(false);
      const [manage, setManage] = useState(false);
      const [feeds, setFeeds] = useKept('news.feeds', []);
      const [saved, setSaved] = useState({});
      const [toast, setToast] = useState(null);
      const alive = useRef(true);

      const load = useCallback(async (refresh) => {
        setBusy(true);
        try {
          const [r, f] = await Promise.all([call({ action: 'headlines', limit: 200, refresh: !!refresh, quick: true }), call({ action: 'feeds' })]);
          if (!alive.current) return;
          setData({ ...r, at: Date.now() }); setFeeds(f.feeds); setError(null);
        } catch (e) { if (alive.current) setError(t('loadFailed', { error: e.message })); }
        finally { if (alive.current) setBusy(false); }
      }, [t]);
      // The slow sources are still being fetched: look again for what they brought.
      useEffect(() => {
        if (!data || !data.pending) return undefined;
        const id = setTimeout(() => load(false), 3000);
        return () => clearTimeout(id);
      }, [data, load]);

      useEffect(() => {
        alive.current = true;
        load(false);
        const id = setInterval(() => load(false), 15 * 60 * 1000);
        return () => { alive.current = false; clearInterval(id); };
      }, [load]);

      useEffect(() => {
        if (!toast) return undefined;
        const id = setTimeout(() => setToast(null), 2600);
        return () => clearTimeout(id);
      }, [toast]);

      const onSave = async (item) => {
        try {
          const response = await fetch(READING_API, {
            method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin',
            body: JSON.stringify({ action: 'add', url: item.link, title: item.title, source: item.source, summary: item.summary }),
          });
          if (response.status === 404) throw new Error(t('readingMissing'));
          const body = await response.json().catch(() => null);
          if (!response.ok || !body || body.ok === false) throw new Error((body && body.error) || 'HTTP ' + response.status);
          setSaved((s) => ({ ...s, [item.id]: true }));
          setToast({ ok: true, text: t('saved') + ': ' + item.title });
        } catch (e) { setToast({ ok: false, text: t('saveFailed', { error: e.message }) }); }
      };

      const onRead = (id) => setRead((l) => { const n = [id, ...l.filter((x) => x !== id)].slice(0, 600); try { localStorage.setItem(READ_LS, JSON.stringify(n)); } catch { /* storage blocked */ } return n; });

      const items = (data && data.items) || [];
      const catOf = useMemo(() => { const m = {}; for (const f of feeds) m[f.id] = f.category; return m; }, [feeds]);
      const q = query.trim().toLowerCase();
      const visible = items.filter((i) => (cat === 'all' || (catOf[i.feedId] || i.category) === cat)
        && (!source || i.feedId === source)
        && (!q || (i.title + ' ' + i.summary).toLowerCase().includes(q)));
      const catCounts = {};
      for (const i of items) { const c = catOf[i.feedId] || i.category; catCounts[c] = (catCounts[c] || 0) + 1; }
      const status = {}; for (const f of (data && data.feeds) || []) status[f.id] = f;
      const sources = feeds.filter((f) => f.enabled && (cat === 'all' || f.category === cat));
      const perSource = {}; for (const i of items) perSource[i.feedId] = (perSource[i.feedId] || 0) + 1;
      const lead = !q ? visible.slice(0, 30).find((i) => i.image && !read.includes(i.id)) : null;
      const rest = visible.filter((i) => i !== lead);
      const timeStr = data && data.at ? new Date(data.at).toLocaleTimeString(safeLocale(t), { hour: '2-digit', minute: '2-digit' }) : '';
      const story = (item, isLead) => h(Story, { key: item.id, item, t, lead: isLead, onSave, saved: !!saved[item.id], read: read.includes(item.id), onRead });
      const rows = []; let last = '';
      rest.slice(0, limit).forEach((item) => { const g = dayGroup(item.publishedAt); if (g !== last) { rows.push(h('li', { key: g + rows.length, className: 'nf-day' }, t(g))); last = g; } rows.push(story(item, false)); });
      const tabs = [{ id: 'all', label: t('catAll') }].concat(CATS.filter((c) => catCounts[c]).map((c) => ({ id: c, label: t('cat_' + c) })));
      const pickSource = (id) => { setSource(id); setLimit(40); };

      return h('div', { className: 'lp-root' },
        h('style', null, KIT_CSS + CSS),
        h('div', { className: 'lp-inner' },
          h(Head, { title: t('title') },
            data ? h(Tabs, { items: tabs, value: cat, onChange: (c) => { setCat(c); pickSource(''); } }) : null,
            h('label', { className: 'lp-field nf-search' }, h(Icon, { name: 'search', size: 14 }),
              h('input', { value: query, onChange: (e) => setQuery(e.target.value), placeholder: t('search'), 'aria-label': t('search') })),
            h('button', { type: 'button', className: 'lp-round', onClick: () => load(true), disabled: busy, title: (busy ? t('refreshing') : t('refresh')) + (timeStr ? '  ' + t('updated', { time: timeStr }) : ''), 'aria-label': t('refresh') }, h(Icon, { name: 'refresh', size: 16, className: busy ? 'lp-spin' : undefined }))),
          h(ErrorBar, { error, onRetry: () => load(true), retryLabel: t('retry') }),
          manage ? h(FeedManager, { t, feeds, status: data && data.feeds, onChange: () => load(false), onClose: () => setManage(false) }) : null,
          h('div', { className: 'nf-cols' },
            h('div', { className: 'nf-main' },
              !data && !error ? h('div', null, h('div', { className: 'lp-skel', style: { height: 200, marginBottom: 24 } }), [0, 1, 2, 3, 4].map((i) => h('div', { key: i, className: 'lp-skel', style: { height: 44, margin: '14px 0' } })))
                : !visible.length ? h(Empty, { icon: 'search', text: t('empty') })
                  : h(React.Fragment, null, lead ? story(lead, true) : null, h('ul', { className: 'nf-list' }, rows),
                    rest.length > limit ? h('button', { type: 'button', className: 'lp-ghost', onClick: () => setLimit(limit + 40) }, t('showMore', { n: Math.min(40, rest.length - limit) })) : null)),
            h('aside', { className: 'nf-side' },
              h('h2', { className: 'lp-h2' }, t('sources'), h('button', { type: 'button', className: 'lp-more', 'aria-expanded': manage, onClick: () => setManage(!manage) }, t('manage'))),
              h('ul', null, [{ id: '', title: t('allSources') }, ...sources].map((f) => h('li', { key: f.id || '*' },
                h('button', { type: 'button', className: 'nf-src' + (source === f.id ? ' is-on' : ''), 'aria-pressed': source === f.id, onClick: () => pickSource(f.id) },
                  h('span', null, f.title), f.id && status[f.id] && status[f.id].error ? h('span', { className: 'nf-failed', title: status[f.id].error }, t('failed')) : f.id && perSource[f.id] ? h('span', { className: 'lp-muted' }, perSource[f.id]) : null))))))),
        toast ? h('div', { className: 'nf-toast' + (toast.ok ? '' : ' is-error'), role: 'status' }, h(Icon, { name: toast.ok ? 'check' : 'alert', size: 14 }), h('span', null, toast.text)) : null,
      );
    }

    const CSS = [
      '.nf-search input{width:150px}',
      '.nf-cols{display:grid;grid-template-columns:minmax(0,1fr) 210px;gap:48px;align-items:start}',
      '@media (max-width:860px){.nf-cols{grid-template-columns:minmax(0,1fr);gap:20px}.nf-side{order:-1}.nf-side .lp-h2{display:none}.nf-side ul{display:flex;overflow-x:auto}.nf-side li{flex:none}}',
      '.nf-main a{color:inherit;text-decoration:none}',
      '.nf-story{display:flex;align-items:flex-start;gap:20px}',
      '.nf-list{list-style:none;margin:0 0 16px;padding:0}', '.nf-list .nf-story{padding:13px 0;border-top:1px solid var(--lp-glass-edge)}', '.nf-list .nf-day + .nf-story{border-top:0}',
      '.nf-day{padding:16px 0 2px;font-size:12.5px;color:' + FG2 + '}', '.nf-day:first-child{padding-top:0}',
      '.nf-story.is-lead{gap:28px;margin-bottom:26px;align-items:center}', '.nf-pic{flex:0 0 46%}', '.nf-pic img{display:block;width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:12px;' + GLASS_SOFT + '}', '.nf-pic:empty{display:none}',
      '@media (max-width:620px){.nf-story.is-lead{flex-direction:column;align-items:stretch;gap:12px}}',
      '.nf-body{flex:1;min-width:0}',
      '.nf-headline{display:block;font-size:15px;line-height:23px;font-weight:550;text-wrap:pretty}', '.nf-headline:hover{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px}', '.is-lead .nf-headline{font-size:22px;line-height:31px;font-weight:650;letter-spacing:-.01em}',
      '.nf-story.is-read .nf-headline{color:' + FG2 + ';font-weight:450}',
      '.nf-summary{margin:3px 0 0;max-width:76ch;font-size:13px;line-height:20px;color:' + FG2 + ';display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden}', '.is-lead .nf-summary{margin-top:8px;font-size:14px;line-height:22px;-webkit-line-clamp:3}',
      '.nf-meta{display:flex;align-items:center;gap:12px;margin-top:4px;font-size:12.5px;line-height:20px;color:' + FG2 + '}', '.nf-meta a:hover{color:' + FG + ';text-decoration:underline}',
      '.nf-save{display:inline-flex;align-items:center;gap:4px;padding:0;border:0;background:transparent;color:inherit;font-size:12.5px;cursor:pointer;opacity:0}', '.nf-story:hover .nf-save,.nf-save:focus-visible,.nf-save.is-on,.is-lead .nf-save{opacity:1}', '.nf-save:hover{color:' + FG + '}', '@media (hover:none){.nf-save{opacity:1}}',
      '.nf-thumb{flex:none}', '.nf-thumb img{display:block;width:112px;height:74px;object-fit:cover;border-radius:8px;' + GLASS_SOFT + '}',
      '.nf-side ul{list-style:none;margin:0 -10px;padding:0}',
      '.nf-src{width:100%;display:flex;align-items:center;justify-content:space-between;gap:10px;height:32px;padding:0 10px;border:0;border-radius:8px;background:transparent;color:' + FG + ';font-size:13.5px;text-align:left;white-space:nowrap;cursor:pointer}', '.nf-src > span:first-child{overflow:hidden;text-overflow:ellipsis}', '.nf-src .lp-muted{font-size:12px;font-variant-numeric:tabular-nums}', '.nf-src:hover{' + GLASS_SOFT + '}', '.nf-src.is-on{background:' + tint('--dsw-alias-label-primary', 8) + ';font-weight:550}',
      '.nf-failed{flex:none;font-size:12px;font-weight:400;color:var(' + ERR + ')}',
      '.nf-manager{margin-bottom:28px;padding-bottom:22px;border-bottom:1px solid var(--lp-glass-edge)}',
      '.nf-add{display:grid;grid-template-columns:2fr 1fr 110px auto;gap:8px;margin-bottom:10px}',
      '@media (max-width:760px){.nf-add{grid-template-columns:1fr}}',
      '.nf-msg{font-size:12px;margin:0 0 10px;color:var(' + OK + ')}',
      '.nf-msg.is-error{color:var(' + ERR + ')}',
      '.nf-feed-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:2px 28px}',
      '.nf-feed{display:flex;align-items:center;gap:10px;padding:7px 0}',
      '.nf-feed.is-off .nf-feed-body{opacity:.5}',
      '.nf-feed-body{flex:1;min-width:0}',
      '.nf-feed-name{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:600}',
      '.nf-feed-url{font-size:11px;color:' + FG2 + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.nf-switch{flex:none;position:relative;width:32px;height:18px;padding:0;border-radius:999px;border:0;background:' + B2 + ';cursor:pointer;transition:background .15s}',
      '.nf-switch i{position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:#fff;transition:transform .15s;box-shadow:0 1px 2px rgba(0,0,0,.25)}',
      '.nf-switch.is-on{background:var(' + BRAND + ')}',
      '.nf-switch.is-on i{background:' + ON_BRAND + '}',
      '.nf-switch.is-on i{transform:translateX(14px)}',
      '.nf-toast{position:sticky;bottom:20px;margin:0 auto;width:max-content;max-width:min(560px,90%);display:flex;align-items:center;gap:8px;padding:10px 16px;border-radius:12px;background:var(--lp-glass-strong);border:1px solid var(--lp-glass-edge);box-shadow:inset 0 1px 0 var(--lp-glass-hi),0 12px 30px -8px ' + tint('--dsw-alias-label-primary', 24) + ';' + GLASS_BLUR + ';font-size:12.5px;color:var(' + OK + ')}',
      '.nf-toast span{color:' + FG + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.nf-toast.is-error{color:var(' + ERR + ')}',
    ].join('');

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'news-feeds: dictionaries');
        const t = ctx.locale.bind(NS);
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL_ID, locale: NS }, Panel));
        lifeGroupRegister(ctx, {
          id: PANEL_ID, group: 'news', order: 10, label: () => t('panel'), icon: PanelGlyph('rss'), render: (p) => h(Panel, { ...p, t }),
        }, () => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: PANEL_ID, order: 21, label: () => t('panel'), locale: NS,
        }, PanelGlyph('rss'))));
      },
    };
  },
});
