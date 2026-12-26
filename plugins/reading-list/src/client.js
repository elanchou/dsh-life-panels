window.__ModuleLoader__.load({
  id: '@local/reading-list',
  factory(require) {
    /* @kit */
    /* @suite */

    const PANEL_ID = 'reading-list';
    const NS = 'readingList';
    const call = makeCall('/plugin-api/reading-list');

    const zh = {
      dateLocale: 'zh-CN', panel: '阅读', title: '稍后读',
      addPlaceholder: '粘贴文章链接，或输入一段文字', add: '收藏',
      tabAll: '全部', tab_unread: '未读', tab_reading: '在读', tab_done: '已读',
      s_unread: '未读', s_reading: '在读', s_done: '已读',
      search: '搜索标题、笔记、标签', allTags: '全部标签',
      justNow: '刚刚', minutesAgo: '{n} 分钟前', hoursAgo: '{n} 小时前', daysAgo: '{n} 天前',
      minutes: '约 {n} 分钟', fetching: '正在抓取正文…', fetchFailed: '正文抓取失败', refetch: '重新抓取',
      open: '打开原文', back: '返回列表', delete: '删除', notes: '笔记', notesPlaceholder: '写下想法、摘录或待办…',
      tags: '标签', tagsPlaceholder: '用逗号分隔，例如：AI, 产品', save: '保存', saved: '已保存',
      progress: '进度 {n}%', markDone: '标为已读', markUnread: '标为未读',
      noText: '没有保存正文，可以打开原文阅读。', empty: '书架还是空的，先收藏一篇文章吧',
      emptyFilter: '没有符合条件的条目', loadFailed: '加载失败：{error}', saveFailed: '操作失败：{error}', retry: '重试',
    };
    const en = {
      dateLocale: 'en-US', panel: 'Reading', title: 'Read Later',
      addPlaceholder: 'Paste an article link, or type some text', add: 'Save',
      tabAll: 'All', tab_unread: 'Unread', tab_reading: 'Reading', tab_done: 'Read',
      s_unread: 'Unread', s_reading: 'Reading', s_done: 'Read',
      search: 'Search titles, notes, tags', allTags: 'All tags',
      justNow: 'just now', minutesAgo: '{n}m ago', hoursAgo: '{n}h ago', daysAgo: '{n}d ago',
      minutes: '{n} min read', fetching: 'Fetching article…', fetchFailed: 'Could not fetch article', refetch: 'Fetch again',
      open: 'Open original', back: 'Back to list', delete: 'Delete', notes: 'Notes', notesPlaceholder: 'Thoughts, quotes, follow-ups…',
      tags: 'Tags', tagsPlaceholder: 'Comma separated, e.g. AI, product', save: 'Save', saved: 'Saved',
      progress: '{n}% read', markDone: 'Mark read', markUnread: 'Mark unread',
      noText: 'No article text was saved; open the original to read it.', empty: 'Your shelf is empty. Save an article to start.',
      emptyFilter: 'Nothing matches these filters', loadFailed: 'Failed to load: {error}', saveFailed: 'Action failed: {error}', retry: 'Retry',
    };

    function Cover(props) {
      const { item } = props;
      const [bad, setBad] = useState(false);
      return h('span', { className: 'rl-cover' }, item.image && !bad
        ? h('img', { src: item.image, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer', onError: () => setBad(true) })
        : h('b', null, (item.source || item.title || '?').trim().charAt(0).toUpperCase()));
    }

    function Row(props) {
      const { item, t, onOpen, onStatus, onDelete } = props;
      const done = item.status === 'done';
      return h('li', { className: 'rl-row' + (done ? ' is-done' : '') },
        h('button', { type: 'button', className: 'rl-main', onClick: () => onOpen(item) },
          h(Cover, { item }),
          h('span', { className: 'rl-text' },
            h('span', { className: 'rl-title' }, item.title),
            item.summary ? h('span', { className: 'rl-sum' }, item.summary) : null,
            h('span', { className: 'rl-meta' },
              item.source ? h('span', null, item.source) : null,
              item.minutes ? h('span', null, t('minutes', { n: item.minutes })) : null,
              h('span', null, ago(item.addedAt, t)),
              (item.tags || []).map((tg) => h('span', { key: tg }, '#' + tg)),
              item.notes ? h('span', null, t('notes')) : null,
              item.fetching ? h('span', null, t('fetching')) : item.fetchError && !item.hasText ? h('span', { className: 'rl-bad' }, t('fetchFailed')) : null,
              item.status === 'reading' ? h('span', { className: 'rl-prog' }, h('span', { className: 'lp-progress' }, h('i', { style: { width: (item.progress || 0) + '%' } })), (item.progress || 0) + '%') : null))),
        h('div', { className: 'rl-actions' },
          h('button', { type: 'button', className: 'lp-round' + (done ? ' is-on' : ''), title: done ? t('markUnread') : t('markDone'), 'aria-label': done ? t('markUnread') : t('markDone'), onClick: () => onStatus(item, done ? 'unread' : 'done') }, h(Icon, { name: 'check', size: 16 })),
          item.url ? h('a', { className: 'lp-round', href: item.url, target: '_blank', rel: 'noopener noreferrer', title: t('open'), 'aria-label': t('open') }, h(Icon, { name: 'external', size: 15 })) : null,
          h('button', { type: 'button', className: 'lp-round is-danger', title: t('delete'), 'aria-label': t('delete'), onClick: () => onDelete(item) }, h(Icon, { name: 'trash', size: 15 }))));
    }

    function Reader(props) {
      const { id, t, onBack, onChanged } = props;
      const [item, setItem] = useState(null);
      const [error, setError] = useState(null);
      const [notes, setNotes] = useState('');
      const [tags, setTags] = useState('');
      const [dirty, setDirty] = useState(false);
      const [savedAt, setSavedAt] = useState(0);
      const [busy, setBusy] = useState(false);
      const scroller = useRef(null);
      const lastProgress = useRef(0);

      const load = useCallback(async () => {
        try {
          const r = await call({ action: 'get', id });
          setItem(r.item); setNotes(r.item.notes || ''); setTags((r.item.tags || []).join(', ')); setDirty(false); setError(null);
          lastProgress.current = r.item.progress || 0;
        } catch (e) { setError(t('loadFailed', { error: e.message })); }
      }, [id, t]);
      useEffect(() => { load(); }, [load]);
      useEffect(() => {
        if (!item || !item.fetching) return undefined;
        const timer = setTimeout(load, 2500);
        return () => clearTimeout(timer);
      }, [item, load]);

      const update = async (body) => {
        setBusy(true);
        try { const r = await call({ action: 'update', id, ...body }); setItem((cur) => ({ ...cur, ...r.item })); onChanged(); return true; }
        catch (e) { setError(t('saveFailed', { error: e.message })); return false; }
        finally { setBusy(false); }
      };
      const saveNotes = async () => {
        if (await update({ notes, tags: tags.split(/[,，]/).map((s) => s.trim()).filter(Boolean) })) { setDirty(false); setSavedAt(Date.now()); }
      };
      const refetch = async () => {
        setBusy(true);
        try { await call({ action: 'refetch', id }); await load(); onChanged(); }
        catch (e) { setError(t('saveFailed', { error: e.message })); }
        finally { setBusy(false); }
      };

      useEffect(() => {
        const el = scroller.current && scroller.current.closest('.lp-root');
        if (!el || !item || !item.text) return undefined;
        let timer = null;
        const onScroll = () => {
          const max = el.scrollHeight - el.clientHeight;
          if (max <= 0) return;
          const p = Math.min(100, Math.round((el.scrollTop / max) * 100));
          if (p <= lastProgress.current + 4 && p < 100) return;
          lastProgress.current = p;
          clearTimeout(timer);
          timer = setTimeout(() => { if (item.status !== 'done' || p < 100) update({ progress: p }); }, 800);
        };
        el.addEventListener('scroll', onScroll, { passive: true });
        return () => { el.removeEventListener('scroll', onScroll); clearTimeout(timer); };
      }, [item && item.id, item && !!item.text]);

      if (error && !item) return h(ErrorBar, { error, onRetry: load, retryLabel: t('retry') });
      if (!item) return h('div', { className: 'lp-loading' }, t('fetching'));
      const paras = (item.text || '').split(/\n{2,}/).filter(Boolean);
      return h('div', { className: 'rl-reader' },
        h('div', { className: 'rl-reader-bar' },
          h('button', { type: 'button', className: 'lp-ghost', onClick: onBack }, h(Icon, { name: 'left', size: 14 }), t('back')),
          h('div', { className: 'lp-progress rl-reader-progress' + (item.status === 'done' ? ' tone-success' : '') }, h('i', { style: { width: (item.progress || 0) + '%' } })),
          h('span', { className: 'rl-reader-pct' }, t('progress', { n: item.progress || 0 })),
          item.url ? h('a', { className: 'lp-ghost', href: item.url, target: '_blank', rel: 'noopener noreferrer' }, h(Icon, { name: 'external', size: 14 }), t('open')) : null,
          h('button', { type: 'button', className: 'lp-primary', disabled: busy, onClick: () => update({ status: item.status === 'done' ? 'unread' : 'done' }) },
            h(Icon, { name: 'check', size: 14 }), item.status === 'done' ? t('markUnread') : t('markDone'))),
        h(ErrorBar, { error, onClose: () => setError(null) }),
        h('div', { className: 'rl-reader-cols' },
          h('article', { className: 'rl-article', ref: scroller },
            h('h1', { className: 'rl-article-title' }, item.title),
            h('div', { className: 'rl-article-meta' }, [item.source, item.minutes ? t('minutes', { n: item.minutes }) : null].filter(Boolean).join('  ')),
            item.fetching ? h('div', { className: 'lp-muted' }, t('fetching'))
              : paras.length ? paras.map((p, i) => p.startsWith('## ') ? h('h2', { key: i }, p.slice(3)) : h('p', { key: i, className: p.startsWith('• ') ? 'is-li' : '' }, p))
                : h('div', { className: 'rl-article-empty' },
                  h('p', null, item.fetchError ? t('fetchFailed') + '：' + item.fetchError : t('noText')),
                  item.url ? h('button', { type: 'button', className: 'lp-ghost', onClick: refetch, disabled: busy }, h(Icon, { name: 'refresh', size: 14 }), t('refetch')) : null)),
          h('aside', { className: 'rl-notes' },
            h('h2', { className: 'lp-h2' }, t('notes')),
            h('textarea', { className: 'lp-textarea rl-notes-text', value: notes, placeholder: t('notesPlaceholder'), onChange: (e) => { setNotes(e.target.value); setDirty(true); } }),
            h('label', { className: 'rl-label' }, t('tags')),
            h('input', { className: 'lp-input', value: tags, placeholder: t('tagsPlaceholder'), onChange: (e) => { setTags(e.target.value); setDirty(true); } }),
            h('div', { className: 'rl-notes-foot' },
              savedAt && !dirty ? h('span', { className: 'lp-pill tone-success' }, h(Icon, { name: 'check', size: 11 }), t('saved')) : h('span'),
              h('button', { type: 'button', className: 'lp-primary', disabled: !dirty || busy, onClick: saveNotes }, t('save'))))));
    }

    function Panel(props) {
      const t = props.t || ((k) => k);
      const [data, setData] = useKept('reading.data', null);
      const [error, setError] = useState(null);
      const [tab, setTab] = useState('all');
      const [query, setQuery] = useState('');
      const [tag, setTag] = useState('');
      const [input, setInput] = useState('');
      const [busy, setBusy] = useState(false);
      const [openId, setOpenId] = useState(null);
      const alive = useRef(true);

      const load = useCallback(async () => {
        try {
          const r = await call({ action: 'list' });
          if (alive.current) { setData(r); setError(null); }
        } catch (e) { if (alive.current) setError(t('loadFailed', { error: e.message })); }
      }, [t]);
      useEffect(() => {
        alive.current = true;
        load();
        const id = setInterval(load, 30000);
        return () => { alive.current = false; clearInterval(id); };
      }, [load]);
      const pending = data && data.items.some((i) => i.fetching);
      useEffect(() => {
        if (!pending) return undefined;
        const id = setTimeout(load, 2500);
        return () => clearTimeout(id);
      }, [pending, data, load]);

      const act = async (body) => {
        setBusy(true);
        try { const r = await call(body); await load(); return r; }
        catch (e) { setError(t('saveFailed', { error: e.message })); return null; }
        finally { if (alive.current) setBusy(false); }
      };
      const onAdd = async (e) => {
        e.preventDefault();
        const v = input.trim();
        if (!v || busy) return;
        const isUrl = /^https?:\/\/\S+$/i.test(v);
        const r = await act(isUrl ? { action: 'add', url: v } : { action: 'add', text: v });
        if (r) setInput('');
      };
      const onStatus = (item, status) => act({ action: 'update', id: item.id, status });
      const onDelete = (item) => act({ action: 'delete', id: item.id });

      const items = (data && data.items) || [];
      const counts = (data && data.counts) || { unread: 0, reading: 0, done: 0 };
      const allTags = [...new Set(items.flatMap((i) => i.tags || []))].sort();
      const q = query.trim().toLowerCase();
      const visible = items.filter((i) => (tab === 'all' || i.status === tab)
        && (!tag || (i.tags || []).includes(tag))
        && (!q || [i.title, i.summary, i.notes, i.source, (i.tags || []).join(' ')].join(' ').toLowerCase().includes(q)));
      const RANK = { reading: 0, unread: 1, done: 2 };
      visible.sort((a, b) => RANK[a.status] - RANK[b.status]); // what was started comes first, what is finished last

      let body;
      if (openId) {
        body = h(Reader, { key: openId, id: openId, t, onBack: () => { setOpenId(null); load(); }, onChanged: load });
      } else {
        body = h(React.Fragment, null,
          h('form', { className: 'lp-bar rl-add', onSubmit: onAdd },
            h('span', { className: 'lp-bar-icon' }, h(Icon, { name: 'bookmark', size: 18 })),
            h('input', { className: 'lp-bar-input', value: input, onChange: (e) => setInput(e.target.value), placeholder: t('addPlaceholder'), 'aria-label': t('addPlaceholder') }),
            h('button', { type: 'submit', className: 'lp-primary', disabled: busy || !input.trim() }, h(Icon, { name: 'plus', size: 14 }), t('add'))),
          items.length ? h('div', { className: 'rl-toolbar' },
            h(Tabs, { value: tab, onChange: setTab, items: [{ id: 'all', label: t('tabAll') }, { id: 'unread', label: t('tab_unread'), count: counts.unread }, { id: 'reading', label: t('tab_reading'), count: counts.reading }, { id: 'done', label: t('tab_done'), count: counts.done }] }),
            h('div', { className: 'rl-tools' },
              h('label', { className: 'lp-field rl-search' }, h(Icon, { name: 'search', size: 14 }),
                h('input', { value: query, onChange: (e) => setQuery(e.target.value), placeholder: t('search'), 'aria-label': t('search') })),
              allTags.length ? h('label', { className: 'lp-field' }, h(Icon, { name: 'tag', size: 14 }),
                h('select', { value: tag, onChange: (e) => setTag(e.target.value), 'aria-label': t('allTags') },
                  h('option', { value: '' }, t('allTags')), allTags.map((tg) => h('option', { key: tg, value: tg }, tg)))) : null)) : null,
          !data && !error ? h('div', null, [0, 1, 2, 3].map((i) => h('div', { key: i, className: 'lp-skel', style: { height: 78, margin: '16px 0' } })))
            : !visible.length ? h(Empty, { icon: items.length ? 'search' : 'bookmark', text: items.length ? t('emptyFilter') : t('empty') })
              : h('ul', { className: 'rl-list' }, visible.map((item) => h(Row, { key: item.id, item, t, onOpen: (it) => setOpenId(it.id), onStatus, onDelete }))));
      }

      return h('div', { className: 'lp-root' },
        h('style', null, KIT_CSS + CSS),
        h('div', { className: 'lp-inner' },
          openId ? null : h(Head, { title: t('title') }),
          openId ? null : h(ErrorBar, { error, onRetry: load, retryLabel: t('retry') }),
          body));
    }

    const CSS = [
      '.rl-add{margin-bottom:18px}',
      '.rl-toolbar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:6px}',
      '.rl-tools{display:flex;align-items:center;gap:6px;flex-wrap:wrap}', '.rl-search input{width:170px}',
      '.rl-list{list-style:none;margin:0;padding:0}',
      '.rl-row{display:flex;align-items:center;gap:12px;border-top:1px solid var(--lp-glass-edge)}', '.rl-row:first-child{border-top:0}',
      '.rl-main{flex:1;min-width:0;display:flex;align-items:center;gap:18px;padding:14px 0;border:0;background:transparent;color:inherit;text-align:left;cursor:pointer}',
      '.rl-cover{flex:none;display:flex;align-items:center;justify-content:center;width:124px;height:78px;border-radius:9px;overflow:hidden;' + GLASS_SOFT + '}', '.rl-cover img{width:100%;height:100%;object-fit:cover}', '.rl-cover b{font-size:26px;font-weight:600;color:' + FG2 + '}',
      '.rl-text{flex:1;min-width:0;display:block}', '.rl-text > span{display:block}',
      '.rl-title{font-size:15.5px;line-height:23px;font-weight:600;text-wrap:pretty}', '.rl-main:hover .rl-title{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px}',
      '.rl-sum{margin-top:2px;max-width:86ch;font-size:13px;line-height:20px;color:' + FG2 + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.rl-text > .rl-meta{display:flex;align-items:center;flex-wrap:wrap;gap:0 12px;margin-top:3px;font-size:12.5px;line-height:20px;color:' + FG2 + '}', '.rl-bad{color:var(' + WARN + ')}',
      '.rl-prog{display:inline-flex;align-items:center;gap:7px;font-variant-numeric:tabular-nums}', '.rl-prog .lp-progress{width:70px}',
      '.rl-row.is-done .rl-title{color:' + FG2 + ';font-weight:450}', '.rl-row.is-done .rl-cover{opacity:.55}',
      '.rl-actions{flex:none;display:flex;opacity:0}', '.rl-row:hover .rl-actions,.rl-actions:focus-within{opacity:1}', '@media (hover:none){.rl-actions{opacity:1}}',
      '@media (max-width:620px){.rl-cover{width:84px;height:62px}.rl-main{gap:12px}.rl-sum{display:none!important}}',
      '.rl-reader-bar{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:-18px 0 24px;padding:12px 0;background:var(--dsw-alias-bg-base)}',
      '.rl-reader-progress{flex:1;min-width:120px}', '.rl-reader-pct{font-size:12.5px;color:' + FG2 + ';font-variant-numeric:tabular-nums;white-space:nowrap}',
      '.rl-reader-cols{display:grid;grid-template-columns:minmax(0,1fr) 270px;gap:56px;align-items:start}', '@media (max-width:900px){.rl-reader-cols{grid-template-columns:minmax(0,1fr);gap:28px}}',
      '.rl-article{max-width:40em;font-size:16px;margin:0 auto;width:100%}',
      '.rl-article-title{margin:0;font-size:28px;line-height:39px;font-weight:650;letter-spacing:-.01em;text-wrap:pretty}', '.rl-article-meta{margin:8px 0 26px;font-size:13px;color:' + FG2 + ';white-space:pre}',
      '.rl-article p{margin:0 0 18px;font-size:16px;line-height:29px}', '.rl-article p.is-li{padding-left:6px}', '.rl-article h2{margin:32px 0 12px;font-size:19px;line-height:28px;font-weight:650}',
      '.rl-article-empty{display:flex;flex-direction:column;align-items:flex-start;gap:10px;color:' + FG2 + '}',
      '.rl-notes{position:sticky;top:70px;display:flex;flex-direction:column;gap:8px}', '.rl-notes-text{min-height:180px}', '.rl-label{font-size:12.5px;color:' + FG2 + ';margin-top:4px}', '.rl-notes-foot{display:flex;align-items:center;justify-content:space-between;margin-top:4px}',
    ].join('');

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'reading-list: dictionaries');
        const t = ctx.locale.bind(NS);
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL_ID, locale: NS }, Panel));
        lifeGroupRegister(ctx, {
          id: PANEL_ID, group: 'news', order: 40, label: () => t('panel'), icon: PanelGlyph('book'), render: (p) => h(Panel, { ...p, t }),
        }, () => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: PANEL_ID, order: 22, label: () => t('panel'), locale: NS,
        }, PanelGlyph('book'))));
      },
    };
  },
});
