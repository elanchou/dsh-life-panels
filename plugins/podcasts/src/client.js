window.__ModuleLoader__.load({
  id: '@local/podcasts',
  factory(require) {
    /* @kit */
    /* @suite */

    const PANEL_ID = 'podcasts';
    const NS = 'podcasts';
    const call = makeCall('/plugin-api/podcasts');

    const zh = {
      dateLocale: 'zh-CN', panel: '播客', title: '播客',
      tabListen: '收听', tabShows: '订阅', tabDiscover: '发现', latest: '新节目', upNext: '播放队列', goOn: '接着听', startWith: '从这期开始', showMore: '再显示 {n} 期', backToShows: '全部订阅', unsubSure: '再点一次确认取消', epN: '{n} 期',
      gToday: '今天', gYesterday: '昨天', gWeek: '这一周', gEarlier: '更早',
      play: '播放', pause: '暂停', back15: '后退 15 秒', fwd30: '前进 30 秒', speed: '倍速',
      queueAdd: '加入队列', queued: '已在队列', queueRemove: '移出队列', markPlayed: '标为已听', markUnplayed: '标为未听',
      played: '已听', left: '剩 {t}', notes: '节目简介', hideNotes: '收起', open: '打开网页', nowPlaying: '正在播放', closeBar: '停止并收起',
      searchPh: '搜索播客名称、主播或话题', search: '搜索', subscribe: '订阅', subscribed: '已订阅', unsubscribe: '取消订阅',
      top: '中国区热门播客', results: '搜索结果', feedPh: '或直接粘贴 RSS 地址', addFeed: '添加',
      emptyShows: '还没有订阅，去“发现”里找找', emptyQueue: '点节目旁的 + 排到这里，听完会自动接着放', emptyLatest: '订阅后，新节目会出现在这里',
      noResults: '没有找到相关播客', allShows: '全部节目', unplayedOnly: '只看未听', refresh: '刷新',
      justNow: '刚刚', minutesAgo: '{n} 分钟前', hoursAgo: '{n} 小时前', daysAgo: '{n} 天前',
      loadFailed: '加载失败：{error}', saveFailed: '操作失败：{error}', playFailed: '无法播放：{error}', retry: '重试', loading: '加载中…',
      picksTitle: 'AI 今天挑的', picksRegen: '重新推荐',
      importApple: '从 Apple 播客导入订阅', importing: '正在导入 {done}/{total}…', importDone: '已导入 {added} 个，已存在 {skipped} 个，失败 {failed} 个', importNone: 'Apple 播客里没有订阅', importFailedList: '无法导入的节目（订阅源失效）',
      feedErrors: '{n} 个订阅源暂时无法更新',
    };
    const en = {
      dateLocale: 'en-US', panel: 'Podcasts', title: 'Podcasts',
      tabListen: 'Listen', tabShows: 'Library', tabDiscover: 'Discover', latest: 'New episodes', upNext: 'Up next', goOn: 'Continue', startWith: 'Start here', showMore: 'Show {n} more', backToShows: 'All shows', unsubSure: 'Click again to confirm', epN: '{n} episodes',
      gToday: 'Today', gYesterday: 'Yesterday', gWeek: 'This week', gEarlier: 'Earlier',
      play: 'Play', pause: 'Pause', back15: 'Back 15s', fwd30: 'Forward 30s', speed: 'Speed',
      queueAdd: 'Add to queue', queued: 'Queued', queueRemove: 'Remove from queue', markPlayed: 'Mark played', markUnplayed: 'Mark unplayed',
      played: 'Played', left: '{t} left', notes: 'Show notes', hideNotes: 'Hide', open: 'Open page', nowPlaying: 'Now playing', closeBar: 'Stop and close',
      searchPh: 'Search shows, hosts or topics', search: 'Search', subscribe: 'Subscribe', subscribed: 'Subscribed', unsubscribe: 'Unsubscribe',
      top: 'Top podcasts (China store)', results: 'Results', feedPh: 'Or paste an RSS URL', addFeed: 'Add',
      emptyShows: 'No subscriptions yet. Find shows in Discover.', emptyQueue: 'Use + next to an episode to line it up here.', emptyLatest: 'New episodes from your shows appear here.',
      noResults: 'No podcasts found', allShows: 'All shows', unplayedOnly: 'Unplayed only', refresh: 'Refresh',
      justNow: 'just now', minutesAgo: '{n}m ago', hoursAgo: '{n}h ago', daysAgo: '{n}d ago',
      loadFailed: 'Failed to load: {error}', saveFailed: 'Action failed: {error}', playFailed: 'Cannot play: {error}', retry: 'Retry', loading: 'Loading…',
      picksTitle: 'Picked for you today', picksRegen: 'Pick again',
      importApple: 'Import from Apple Podcasts', importing: 'Importing {done}/{total}…', importDone: '{added} added, {skipped} already there, {failed} failed', importNone: 'No subscriptions in Apple Podcasts', importFailedList: 'Could not import (dead feeds)',
      feedErrors: '{n} feeds could not be refreshed',
    };

    Object.assign(ICONS, {
      play: ['M8 5.5v13l11-6.5z'],
      pause: ['M8 5v14', 'M16 5v14'],
      back: ['M4 12a8 8 0 1 0 2.3-5.7', 'M4 4v4h4', 'M10 10v5', 'M13 10h2v5'],
      fwd: ['M20 12a8 8 0 1 1-2.3-5.7', 'M20 4v4h-4', 'M9 10v5', 'M12 10h2.5v5'],
      list: ['M9 6h11', 'M9 12h11', 'M9 18h11', 'M4.5 6h.01', 'M4.5 12h.01', 'M4.5 18h.01'],
      mic: ['M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z', 'M5.5 11a6.5 6.5 0 0 0 13 0', 'M12 17.5V21'],
      headphones: ['M4 15v-3a8 8 0 0 1 16 0v3', 'M4 15a2 2 0 0 1 2-2h1v7H6a2 2 0 0 1-2-2z', 'M20 15a2 2 0 0 0-2-2h-1v7h1a2 2 0 0 0 2-2z'],
    });

    function fmtTime(sec) {
      const s = Math.max(0, Math.floor(sec || 0));
      const hh = Math.floor(s / 3600); const mm = Math.floor((s % 3600) / 60); const ss = s % 60;
      return (hh ? hh + ':' + pad(mm) : mm) + ':' + pad(ss);
    }
    function fmtDur(sec, t) {
      if (!sec) return '';
      const m = Math.round(sec / 60);
      if (m < 60) return t('dateLocale') === 'zh-CN' ? m + ' 分钟' : m + ' min';
      const hh = Math.floor(m / 60); const mm = m % 60;
      return t('dateLocale') === 'zh-CN' ? hh + ' 小时' + (mm ? ' ' + mm + ' 分' : '') : hh + 'h ' + (mm ? mm + 'm' : '');
    }

    /* ---- Audio singleton: lives outside React so playback survives panel switches. ---- */
    const player = { audio: null, ep: null, error: null, listeners: new Set(), lastSave: 0, speed: 1 };
    try { player.speed = Number(localStorage.getItem('dsh.podcasts.speed')) || 1; } catch {}
    const notify = () => player.listeners.forEach((fn) => fn());
    function saveProgress(extra) {
      const a = player.audio; const ep = player.ep;
      if (!a || !ep) return;
      player.lastSave = Date.now();
      call({ action: 'progress', id: ep.id, position: a.currentTime || 0, duration: Number.isFinite(a.duration) ? a.duration : undefined, ...extra }).catch(() => {});
    }
    function audio() {
      if (player.audio) return player.audio;
      const a = new Audio();
      a.preload = 'metadata';
      a.addEventListener('timeupdate', () => { if (!a.paused && Date.now() - player.lastSave > 15000) saveProgress(); notify(); });
      ['play', 'pause', 'loadedmetadata', 'durationchange', 'waiting', 'playing', 'ratechange', 'seeked'].forEach((e) => a.addEventListener(e, notify));
      a.addEventListener('pause', () => { if (a.currentTime > 0 && !a.ended) saveProgress(); });
      a.addEventListener('error', () => { if (!player.ep) return; player.error = (a.error && a.error.message) || 'media error'; notify(); });
      a.addEventListener('ended', async () => {
        saveProgress({ played: true });
        try {
          const q = await call({ action: 'queue' });
          const next = q.queue.find((x) => !player.ep || x.id !== player.ep.id);
          if (next) playEpisode(next, 0); else notify();
        } catch { notify(); }
      });
      player.audio = a;
      return a;
    }
    function playEpisode(ep, from) {
      const a = audio();
      if (player.ep && player.ep.id === ep.id) { a.paused ? a.play().catch((e) => { player.error = e.message; notify(); }) : a.pause(); return; }
      if (player.ep && a.currentTime > 0) saveProgress();
      player.ep = ep; player.error = null;
      const tv = lifeReg().tv; if (tv && tv.pause) tv.pause(); // one sound at a time
      a.src = ep.audio;
      a.playbackRate = player.speed;
      const start = from !== undefined ? from : (ep.played ? 0 : ep.position || 0);
      const seek = () => { if (start > 0 && start < (a.duration || Infinity) - 5) a.currentTime = start; a.removeEventListener('loadedmetadata', seek); };
      a.addEventListener('loadedmetadata', seek);
      a.play().catch((e) => { player.error = e.message; notify(); });
      if (!ep.queued) call({ action: 'queue_add', id: ep.id, next: true }).catch(() => {});
      notify();
    }
    /** Stop and put the bar away; the position is kept. */
    function closePlayer() {
      const a = player.audio;
      if (a) { if (a.currentTime > 0) saveProgress(); a.pause(); }
      player.ep = null; player.error = null; notify();
      if (a) { a.removeAttribute('src'); a.load(); }
    }
    function usePlayer() {
      const [, setTick] = useState(0);
      useEffect(() => { const fn = () => setTick((n) => n + 1); player.listeners.add(fn); return () => { player.listeners.delete(fn); }; }, []);
      return player;
    }

    function Cover(props) {
      const size = props.size || 56;
      const [bad, setBad] = useState(false);
      const label = (props.title || '?').trim().charAt(0).toUpperCase();
      const hue = [...String(props.title || '')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 3);
      return h('span', { className: 'pc-cover', style: { position: 'relative', flex: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', background: 'hsl(' + hue + ' 32% 46%)', color: '#fff', fontWeight: 650, width: size, height: size, borderRadius: Math.round(size * 0.2) } },
        props.src && !bad ? h('img', { src: props.src, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer', onError: () => setBad(true), style: { width: '100%', height: '100%', objectFit: 'cover', display: 'block' } }) : h('span', null, label));
    }

    function Episode(props) {
      const { ep, t, onChanged, showShow } = props;
      const p = usePlayer();
      const [open, setOpen] = useState(false);
      const [notes, setNotes] = useState(null);
      const current = p.ep && p.ep.id === ep.id;
      const playing = current && p.audio && !p.audio.paused;
      const pos = current && p.audio ? p.audio.currentTime : ep.position;
      const dur = (current && p.audio && Number.isFinite(p.audio.duration) ? p.audio.duration : 0) || ep.duration;
      const pct = dur && pos ? Math.min(100, (pos / dur) * 100) : 0;
      const act = async (body) => { try { await call(body); onChanged(); } catch (e) { props.onError(e.message); } };
      const toggleNotes = async () => {
        setOpen(!open);
        if (!open && notes === null) {
          try { const r = await call({ action: 'episode', id: ep.id }); setNotes(r.episode.notes || ''); } catch (e) { setNotes(e.message); }
        }
      };
      const meta = [showShow ? ep.show : null, ep.publishedAt && !props.compact ? ago(ep.publishedAt, t) : null,
        ep.played ? t('played') : pct > 0 ? t('left', { t: fmtDur(dur - pos, t) }) : fmtDur(dur, t)].filter(Boolean);
      return h('li', { className: 'pc-ep' + (current ? ' is-current' : '') + (ep.played ? ' is-played' : '') + (props.compact ? ' is-compact' : '') },
        h('div', { className: 'pc-ep-row' },
          h('button', { type: 'button', className: 'pc-ep-art' + (playing ? ' is-playing' : ''), 'aria-label': (playing ? t('pause') : t('play')) + ' ' + ep.title, onClick: () => playEpisode(ep) },
            h(Cover, { src: ep.image, title: ep.show, size: props.compact ? 40 : 48 }), h('span', { className: 'pc-ep-go' }, h(Icon, { name: playing ? 'pause' : 'play', size: 18, stroke: 2 }))),
          h('div', { className: 'pc-ep-body' },
            h('button', { type: 'button', className: 'pc-ep-title', onClick: toggleNotes, 'aria-expanded': open, title: ep.title }, ep.title),
            h('div', { className: 'pc-ep-meta' }, meta.map((m, i) => h('span', { key: i }, m))),
            ep.reason ? h('div', { className: 'pc-ep-reason' }, ep.reason) : null,
            pct > 0 && !ep.played ? h('div', { className: 'lp-progress pc-ep-progress' }, h('i', { style: { width: pct + '%' } })) : null),
          h('div', { className: 'pc-ep-actions' },
            h('button', {
              type: 'button', className: 'lp-round' + (ep.queued ? ' is-on' : ''), title: ep.queued ? t('queueRemove') : t('queueAdd'),
              'aria-label': ep.queued ? t('queueRemove') : t('queueAdd'), onClick: () => act({ action: ep.queued ? 'queue_remove' : 'queue_add', id: ep.id }),
            }, h(Icon, { name: ep.queued ? (props.compact ? 'x' : 'check') : 'plus', size: 16 })),
            props.compact ? null : h('button', {
              type: 'button', className: 'lp-round', title: ep.played ? t('markUnplayed') : t('markPlayed'),
              'aria-label': ep.played ? t('markUnplayed') : t('markPlayed'), onClick: () => act({ action: 'progress', id: ep.id, played: !ep.played }),
            }, h(Icon, { name: ep.played ? 'refresh' : 'headphones', size: 15 })))),
        open ? h('div', { className: 'pc-notes' },
          notes === null ? h('span', { className: 'lp-muted' }, t('loading'))
            : notes ? notes.split('\n').map((l, i) => h('p', { key: i }, l)) : h('span', { className: 'lp-muted' }, '—'),
          ep.link ? h('a', { className: 'lp-link pc-notes-link', href: ep.link, target: '_blank', rel: 'noopener noreferrer' }, t('open')) : null) : null);
    }

    function PlayerBar(props) {
      const { t } = props;
      const p = usePlayer();
      if (!p.ep) return null;
      const a = p.audio;
      const dur = a && Number.isFinite(a.duration) ? a.duration : p.ep.duration || 0;
      const cur = a ? a.currentTime : 0;
      const playing = a && !a.paused;
      const speeds = [1, 1.25, 1.5, 1.75, 2, 0.8];
      const cycle = () => {
        const next = speeds[(speeds.indexOf(p.speed) + 1) % speeds.length] || 1;
        p.speed = next; if (a) a.playbackRate = next;
        try { localStorage.setItem('dsh.podcasts.speed', String(next)); } catch {}
        notify();
      };
      return h('div', { className: 'pc-bar', role: 'region', 'aria-label': t('nowPlaying') }, h('style', null, BAR_CSS + ERR_CSS),
        h(Cover, { src: p.ep.image, title: p.ep.show, size: 42 }),
        h('div', { className: 'pc-bar-info' },
          h('div', { className: 'pc-bar-title' }, p.ep.title),
          h('div', { className: 'pc-bar-show' }, p.error ? h('span', { className: 'pc-bar-err' }, t('playFailed', { error: p.error })) : p.ep.show)),
        h('div', { className: 'pc-bar-ctrl' },
          h('button', { type: 'button', className: 'lp-round', 'aria-label': t('back15'), title: t('back15'), onClick: () => { if (a) a.currentTime = Math.max(0, a.currentTime - 15); } }, h(Icon, { name: 'back', size: 18 })),
          h('button', { type: 'button', className: 'pc-play pc-play-lg' + (playing ? ' is-playing' : ''), 'aria-label': playing ? t('pause') : t('play'), onClick: () => playEpisode(p.ep) },
            h(Icon, { name: playing ? 'pause' : 'play', size: 20, stroke: playing ? 2.4 : 1.6 })),
          h('button', { type: 'button', className: 'lp-round', 'aria-label': t('fwd30'), title: t('fwd30'), onClick: () => { if (a) a.currentTime = Math.min(dur || Infinity, a.currentTime + 30); } }, h(Icon, { name: 'fwd', size: 18 }))),
        h('div', { className: 'pc-bar-seek' },
          h('span', null, fmtTime(cur)),
          h('input', {
            type: 'range', min: 0, max: Math.max(1, Math.floor(dur)), step: 1, value: Math.floor(cur), 'aria-label': 'seek',
            style: { '--pc-pct': (dur ? (cur / dur) * 100 : 0) + '%' },
            onChange: (e) => { if (a) a.currentTime = Number(e.target.value); },
          }),
          h('span', null, dur ? '-' + fmtTime(dur - cur) : '--:--')),
        h('button', { type: 'button', className: 'pc-speed', title: t('speed'), onClick: cycle }, p.speed + '×'),
        h('button', { type: 'button', className: 'lp-round', title: t('closeBar'), 'aria-label': t('closeBar'), onClick: closePlayer }, h(Icon, { name: 'x', size: 15 })));
    }

    /** The daily AI picks. They can take a while to be chosen, so nothing waits for them: the block appears once they are there. */
    function Picks(props) {
      const { t, queued, onChanged, onError } = props;
      const [data, setData] = useKept('podcasts.picks', null);
      const [busy, setBusy] = useState(false);
      const alive = useRef(true);
      const fetchPicks = useCallback(async (refresh) => {
        setBusy(true);
        try { const r = await call({ action: 'picks', refresh: !!refresh }); if (alive.current) setData(r); }
        catch (err) { if (alive.current && refresh) onError(err.message); }
        finally { if (alive.current) setBusy(false); }
      }, []);
      useEffect(() => { alive.current = true; fetchPicks(false); return () => { alive.current = false; }; }, [fetchPicks]);
      const eps = (data && data.episodes) || [];
      if (!eps.length) return null;
      return h('section', { className: 'pc-side-s' },
        h('h2', { className: 'lp-h2' }, t('picksTitle'),
          h('button', { type: 'button', className: 'lp-round', disabled: busy, onClick: () => fetchPicks(true), title: t('picksRegen'), 'aria-label': t('picksRegen') }, h(Icon, { name: 'refresh', size: 14, className: busy ? 'lp-spin' : undefined }))),
        h('ul', { className: 'pc-eps' }, eps.map((ep) => h(Episode, { key: ep.id, ep: { ...ep, queued: queued.has(ep.id) }, t, compact: false, showShow: true, onChanged, onError }))));
    }

    /** The big one: what was left halfway, or what to start with. */
    function Feature(props) {
      const { t, ep } = props;
      const p = usePlayer();
      const current = p.ep && p.ep.id === ep.id;
      const playing = current && p.audio && !p.audio.paused;
      const pos = current && p.audio ? p.audio.currentTime : ep.position || 0;
      const dur = (current && p.audio && Number.isFinite(p.audio.duration) ? p.audio.duration : 0) || ep.duration || 0;
      return h('section', { className: 'pc-feature' },
        h(Cover, { src: ep.image, title: ep.show, size: 176 }),
        h('div', { className: 'pc-f-body' },
          h('div', { className: 'pc-f-show' }, ep.show),
          h('h2', { className: 'pc-f-title', title: ep.title }, ep.title),
          pos > 0 && dur ? h('div', { className: 'lp-progress pc-f-bar' }, h('i', { style: { width: Math.min(100, (pos / dur) * 100) + '%' } })) : null,
          h('div', { className: 'pc-f-act' },
            h('button', { type: 'button', className: 'lp-primary pc-f-play', onClick: () => playEpisode(ep) },
              h(Icon, { name: playing ? 'pause' : 'play', size: 17, stroke: 2.2 }), playing ? t('pause') : pos > 0 ? t('goOn') : t('play')),
            h('span', { className: 'lp-muted' }, pos > 0 && dur ? t('left', { t: fmtDur(dur - pos, t) }) : fmtDur(dur, t)))));
    }

    function ShowTile(props) {
      const { r, t, onSubscribe, busy } = props;
      return h('div', { className: 'pc-tile' },
        h(Cover, { src: r.image, title: r.title, size: 120 }),
        h('div', { className: 'pc-tile-title', title: r.title }, r.title),
        h('div', { className: 'pc-tile-sub' }, r.author || r.genre || ''),
        r.subscribed ? h('span', { className: 'lp-pill tone-success' }, h(Icon, { name: 'check', size: 11 }), t('subscribed'))
          : h('button', { type: 'button', className: 'lp-ghost pc-tile-btn', disabled: busy, onClick: () => onSubscribe(r) }, h(Icon, { name: 'plus', size: 13 }), t('subscribe')));
    }

    function ImportApple(props) {
      const { t, onChanged, onError } = props;
      const [job, setJob] = useState(null);
      const [open, setOpen] = useState(false);
      const timer = useRef(null);
      const stop = () => { if (timer.current) { clearInterval(timer.current); timer.current = null; } };
      const poll = useCallback(() => {
        stop();
        timer.current = setInterval(async () => {
          try {
            const r = await call({ action: 'import_status' });
            setJob(r.job);
            if (!r.job || !r.job.running) { stop(); onChanged(); }
          } catch (err) { stop(); onError(err.message); }
        }, 1000);
      }, [onChanged, onError]);
      useEffect(() => {
        call({ action: 'import_status' }).then((r) => { if (r.job) { setJob(r.job); if (r.job.running) poll(); } }).catch(() => {});
        return stop;
      }, []);
      const start = async () => {
        try { const r = await call({ action: 'import_apple' }); setJob(r.job); setOpen(false); if (r.job.running) poll(); else onChanged(); }
        catch (err) { onError(err.message); }
      };
      const running = !!(job && job.running);
      const failed = job && job.failed ? job.failed : [];
      let status = null;
      if (job && running) status = t('importing', { done: job.done, total: job.total });
      else if (job && !job.total) status = t('importNone');
      else if (job) status = t('importDone', { added: job.added, skipped: job.skipped, failed: failed.length });
      return h('div', { className: 'pc-import' },
        h('div', { className: 'pc-import-row' },
          h('button', { type: 'button', className: 'lp-primary', disabled: running, onClick: start },
            h(Icon, { name: running ? 'refresh' : 'plus', size: 14, className: running ? 'lp-spin' : '' }), t('importApple')),
          status ? h('span', { className: 'pc-import-status' }, status) : null,
          !running && failed.length ? h('button', { type: 'button', className: 'lp-ghost', onClick: () => setOpen(!open) }, t('importFailedList') + ' (' + failed.length + ')') : null),
        running && job.total ? h('div', { className: 'pc-import-bar' }, h('span', { style: { width: Math.round(100 * job.done / job.total) + '%' } })) : null,
        open && failed.length ? h('ul', { className: 'pc-import-fails' }, failed.map((f, i) => h('li', { key: i, title: f.feedUrl }, h('b', null, f.title), ' · ', f.error))) : null);
    }

    function Discover(props) {
      const { t, shows, onChanged, onError } = props;
      const [q, setQ] = useState('');
      const [results, setResults] = useState(null);
      const [top, setTop] = useState(null);
      const [busy, setBusy] = useState(false);
      const [feed, setFeed] = useState('');
      useEffect(() => { call({ action: 'top' }).then((r) => setTop(r.results)).catch((e) => onError(e.message)); }, []);
      const subscribedTitles = new Set(shows.map((s) => s.title));
      const mark = (list) => (list || []).map((r) => ({ ...r, subscribed: r.subscribed || subscribedTitles.has(r.title) }));
      const search = async (e) => {
        e.preventDefault();
        if (!q.trim()) { setResults(null); return; }
        setBusy(true);
        try { setResults((await call({ action: 'search', query: q.trim() })).results); } catch (err) { onError(err.message); } finally { setBusy(false); }
      };
      const sub = async (body) => {
        setBusy(true);
        try { await call({ action: 'subscribe', ...body }); onChanged(); if (results) setResults(results.map((r) => (r.itunesId === body.itunesId ? { ...r, subscribed: true } : r))); return true; }
        catch (err) { onError(err.message); return false; } finally { setBusy(false); }
      };
      const list = results ? mark(results) : mark(top);
      return h('div', null,
        h(ImportApple, { t, onChanged, onError }),
        h('form', { className: 'lp-bar pc-search', onSubmit: search },
          h('span', { className: 'lp-bar-icon' }, h(Icon, { name: 'search', size: 18 })),
          h('input', { className: 'lp-bar-input', value: q, onChange: (e) => setQ(e.target.value), placeholder: t('searchPh'), 'aria-label': t('searchPh') }),
          h('button', { type: 'submit', className: 'lp-primary', disabled: busy }, busy ? h(Icon, { name: 'refresh', size: 14, className: 'lp-spin' }) : null, t('search'))),
        h('form', { className: 'pc-feed', onSubmit: async (e) => { e.preventDefault(); if (feed.trim() && await sub({ feedUrl: feed.trim() })) setFeed(''); } },
          h(Icon, { name: 'rss', size: 14 }),
          h('input', { className: 'pc-feed-input', value: feed, onChange: (e) => setFeed(e.target.value), placeholder: t('feedPh'), 'aria-label': t('feedPh'), type: 'url' }),
          h('button', { type: 'submit', className: 'lp-ghost', disabled: busy || !feed.trim() }, t('addFeed'))),
        h('h2', { className: 'pc-h2' }, results ? t('results') : t('top')),
        list === null || (!results && !top) ? h('div', { className: 'pc-tiles' }, [0, 1, 2, 3, 4, 5].map((i) => h('div', { key: i, className: 'lp-skel', style: { height: 200, borderRadius: 16 } })))
          : !list.length ? h(Empty, { icon: 'search', text: t('noResults') })
            : h('div', { className: 'pc-tiles' }, list.map((r) => h(ShowTile, { key: r.itunesId || r.feedUrl, r, t, busy, onSubscribe: (x) => sub({ itunesId: x.itunesId }) }))));
    }

    /** One subscription: what it is, and everything it has published. */
    function ShowPage(props) {
      const { t, show, queued, onBack, onChanged, onError } = props;
      const [eps, setEps] = useKept('podcasts.show.' + show.id, null);
      const [sure, setSure] = useState(false);
      const load = useCallback(async () => { try { setEps((await call({ action: 'latest', showId: show.id, limit: 300 })).episodes); } catch (e) { onError(e.message); setEps((x) => x || []); } }, [show.id]);
      useEffect(() => { load(); }, [load]);
      const drop = async () => {
        if (!sure) { setSure(true); setTimeout(() => setSure(false), 4000); return; }
        try { await call({ action: 'unsubscribe', id: show.id }); onChanged(); onBack(); } catch (e) { onError(e.message); }
      };
      return h('div', null,
        h('button', { type: 'button', className: 'lp-more pc-back', onClick: onBack }, h(Icon, { name: 'left', size: 14 }), t('backToShows')),
        h('header', { className: 'pc-show-head' },
          h(Cover, { src: show.image, title: show.title, size: 132 }),
          h('div', { className: 'pc-f-body' },
            h('h2', { className: 'pc-f-title' }, show.title), h('div', { className: 'pc-f-show' }, show.author),
            h('p', { className: 'pc-show-desc' }, show.description),
            h('div', { className: 'pc-f-act' }, h('button', { type: 'button', className: 'lp-ghost' + (sure ? ' is-sure' : ''), onClick: drop }, sure ? t('unsubSure') : t('unsubscribe')), eps ? h('span', { className: 'lp-muted' }, t('epN', { n: eps.length })) : null, show.error ? h('span', { className: 'pc-bar-err' }, show.error) : null))),
        eps === null ? h(Skels, { n: 5 }) : h('ul', { className: 'pc-eps' }, eps.map((ep) => h(Episode, { key: ep.id, ep: { ...ep, queued: queued.has(ep.id) }, t, onChanged: () => { onChanged(); load(); }, onError }))));
    }
    const Skels = (props) => h('div', null, Array.from({ length: props.n }, (_, i) => h('div', { key: i, className: 'lp-skel', style: { height: 48, margin: '10px 0' } })));

    /** What to resume: the one playing, else the latest one left halfway, else the head of the queue, else the newest. */
    function pickFeature(queue, eps) {
      if (player.ep) return player.ep;
      const open = [...queue, ...eps.filter((e) => !queue.some((q) => q.id === e.id))].filter((e) => e.position > 0 && !e.played);
      open.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
      return open[0] || queue[0] || eps.find((e) => !e.played) || null;
    }
    function dayGroup(iso) {
      const days = iso ? dayDiff(todayStr(), ymd(new Date(iso))) : 99;
      return days <= 0 ? 'gToday' : days === 1 ? 'gYesterday' : days < 7 ? 'gWeek' : 'gEarlier';
    }

    function Panel(props) {
      const t = props.t || ((k) => k);
      const [tab, setTab] = useKept('podcasts.tab', 'listen');
      const [shows, setShows] = useKept('podcasts.shows', null);
      const [latest, setLatest] = useKept('podcasts.latest', null);
      const [queue, setQueue] = useKept('podcasts.queue', null);
      const [errors, setErrors] = useState([]);
      const [error, setError] = useState(null);
      const [showId, setShowId] = useKept('podcasts.showId', '');
      const [unplayed, setUnplayed] = useState(false);
      const [limit, setLimit] = useState(25);
      const [busy, setBusy] = useState(false);
      const alive = useRef(true);
      usePlayer();

      const load = useCallback(async (refresh) => {
        setBusy(true);
        const fail = (e) => { if (alive.current) setError(t('loadFailed', { error: e.message })); };
        // The queue and the library are local and answer at once; the feeds may take a while.
        await Promise.all([
          call({ action: 'queue' }).then((q) => { if (alive.current) setQueue(q.queue); }, fail),
          call({ action: 'shows' }).then((s) => { if (alive.current) setShows(s.shows); }, fail),
          call({ action: 'latest', limit: 150, refresh: !!refresh }).then((l) => { if (alive.current) { setLatest(l.episodes); setErrors(l.errors || []); setError(null); } }, fail),
        ]);
        if (alive.current) setBusy(false);
      }, [t]);
      useEffect(() => {
        alive.current = true;
        load(false);
        const id = setInterval(() => load(false), 10 * 60 * 1000);
        const onPlayer = () => { if (player.audio && player.audio.ended) load(false); };
        player.listeners.add(onPlayer);
        return () => { alive.current = false; clearInterval(id); player.listeners.delete(onPlayer); };
      }, [load]);

      const showsList = shows || [];
      const q = queue || [];
      const queued = new Set(q.map((x) => x.id));
      const onError = (m) => setError(t('saveFailed', { error: m }));
      const changed = () => load(false);
      const none = shows !== null && !showsList.length;
      const show = showsList.find((s) => s.id === showId);

      let body;
      if (tab === 'discover') body = h(Discover, { t, shows: showsList, onChanged: changed, onError });
      else if (none) body = h(Empty, { icon: 'headphones', text: t('emptyShows') }, h('button', { type: 'button', className: 'lp-primary', onClick: () => setTab('discover') }, t('tabDiscover')));
      else if (tab === 'shows') {
        body = shows === null ? h(Skels, { n: 6 })
          : show ? h(ShowPage, { key: show.id, t, show, queued, onBack: () => setShowId(''), onChanged: changed, onError })
            : h('div', { className: 'pc-tiles' }, [...showsList].sort((a, b) => String(b.latestAt || '').localeCompare(String(a.latestAt || ''))).map((s) => h('button', { key: s.id, type: 'button', className: 'pc-tile', onClick: () => setShowId(s.id) },
              h(Cover, { src: s.image, title: s.title, size: 120 }),
              h('span', { className: 'pc-tile-title', title: s.title }, s.title),
              h('span', { className: 'pc-tile-sub' + (s.error ? ' pc-bar-err' : ''), title: s.error || undefined }, s.latestAt ? ago(s.latestAt, t) : s.author))));
      } else {
        const feature = queue === null ? null : pickFeature(q, latest || []);
        const rest = q.filter((x) => !feature || x.id !== feature.id);
        const list = (latest || []).filter((e) => !unplayed || !e.played);
        const rows = [];
        let last = '';
        list.slice(0, limit).forEach((ep) => {
          const g = dayGroup(ep.publishedAt);
          if (g !== last) { rows.push(h('li', { key: g, className: 'pc-day' }, t(g))); last = g; }
          rows.push(h(Episode, { key: ep.id, ep: { ...ep, queued: queued.has(ep.id) }, t, onChanged: changed, onError, showShow: true }));
        });
        body = h('div', { className: 'pc-listen' },
          h('div', { className: 'pc-go' }, feature ? h(Feature, { t, ep: feature }) : h('div', { className: 'lp-skel', style: { height: 176, borderRadius: 14 } })),
          h('aside', { className: 'pc-side' },
            h('section', { className: 'pc-side-s' },
              h('h2', { className: 'lp-h2' }, t('upNext')),
              queue === null ? h(Skels, { n: 3 }) : rest.length ? h('ul', { className: 'pc-eps' }, rest.map((ep) => h(Episode, { key: ep.id, ep, t, compact: true, showShow: true, onChanged: changed, onError }))) : h('p', { className: 'lp-muted pc-none' }, t('emptyQueue'))),
            h(Picks, { t, queued, onChanged: changed, onError })),
          h('section', { className: 'pc-new' },
            h('h2', { className: 'lp-h2' }, t('latest'),
              h('span', { className: 'lp-head-x' },
                errors.length ? h('span', { className: 'lp-muted pc-errs', title: errors.map((x) => x.title + ': ' + x.error).join('\n') }, t('feedErrors', { n: errors.length })) : null,
                h('label', { className: 'pc-check' }, h('input', { type: 'checkbox', checked: unplayed, onChange: (e) => setUnplayed(e.target.checked) }), t('unplayedOnly')))),
            latest === null ? h(Skels, { n: 6 }) : h('ul', { className: 'pc-eps' }, rows),
            list.length > limit ? h('button', { type: 'button', className: 'lp-ghost pc-morebtn', onClick: () => setLimit(limit + 25) }, t('showMore', { n: Math.min(25, list.length - limit) })) : null));
      }

      return h('div', { className: 'lp-root pc-root' },
        h('style', null, KIT_CSS + CSS + ERR_CSS),
        h('div', { className: 'lp-inner' },
          h(Head, { title: t('title') },
            h(Tabs, { value: tab, onChange: (x) => { setTab(x); setShowId(''); }, items: [{ id: 'listen', label: t('tabListen') }, { id: 'shows', label: t('tabShows'), count: shows ? showsList.length : undefined }, { id: 'discover', label: t('tabDiscover') }] }),
            h('button', { type: 'button', className: 'lp-round', onClick: () => load(true), disabled: busy, title: t('refresh'), 'aria-label': t('refresh') }, h(Icon, { name: 'refresh', size: 16, className: busy ? 'lp-spin' : undefined }))),
          h(ErrorBar, { error, onRetry: () => load(true), retryLabel: t('retry'), onClose: () => setError(null) }),
          body),
        lifeReg().suite > 0 ? null : h(PlayerBar, { t })); // inside ElansStack the bar sits under every tab
    }

    function PodcastIcon(props) {
      const p = usePlayer();
      const playing = p.audio && !p.audio.paused;
      return h('span', { style: { position: 'relative', display: 'inline-flex' } },
        h(Icon, { name: 'headphones', size: props.size || 18, stroke: props.active ? 2 : 1.6 }),
        playing ? h('span', { style: { position: 'absolute', right: -2, top: -2, width: 7, height: 7, borderRadius: '50%', background: 'var(' + BRAND + ')', boxShadow: '0 0 0 2px var(--dsw-specific-sidebar-fill)' } }) : null);
    }

    const CSS = [
      '.pc-root{position:relative;display:flex;flex-direction:column}',
      '.pc-root > .lp-inner{flex:1;width:100%}',
      '.pc-listen{display:grid;grid-template-columns:minmax(0,1fr) 340px;grid-template-areas:"go side" "new side";grid-template-rows:auto 1fr;gap:30px 44px}',
      '.pc-go{grid-area:go}', '.pc-side{grid-area:side;display:flex;flex-direction:column;gap:28px;min-width:0}', '.pc-new{grid-area:new;min-width:0}',
      '@media (max-width:980px){.pc-listen{grid-template-columns:minmax(0,1fr);grid-template-areas:"go" "side" "new";grid-template-rows:auto}}',
      '.pc-feature,.pc-show-head{display:flex;align-items:center;gap:24px}',
      '.pc-feature .pc-cover{border-radius:14px!important;font-size:56px}',
      '.pc-f-body{flex:1;min-width:0}',
      '.pc-f-show{font-size:13px;line-height:20px;color:' + FG2 + '}',
      '.pc-f-title{margin:2px 0 14px;font-size:22px;line-height:31px;font-weight:650;letter-spacing:-.01em;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;text-wrap:pretty}',
      '.pc-f-bar{max-width:420px;margin-bottom:14px}',
      '.pc-f-act{display:flex;align-items:center;gap:14px;flex-wrap:wrap;font-variant-numeric:tabular-nums}',
      '.pc-f-play{height:38px;padding:0 20px 0 16px;border-radius:999px}', '.pc-f-play svg{fill:currentColor}',
      '@media (max-width:620px){.pc-feature,.pc-show-head{align-items:flex-start;gap:16px}.pc-feature .pc-cover,.pc-show-head .pc-cover{width:104px!important;height:104px!important}.pc-f-title{font-size:17px;line-height:24px;margin-bottom:10px}}',
      '.pc-eps{list-style:none;margin:0;padding:0}',
      '.pc-day{padding:14px 0 4px;font-size:12.5px;color:' + FG2 + '}', '.pc-day:first-child{padding-top:0}',
      '.pc-ep-row{display:flex;align-items:center;gap:14px;margin:0 -10px;padding:9px 10px;border-radius:10px}',
      '.pc-ep-row:hover{' + GLASS_SOFT + '}',
      '.pc-ep-art{position:relative;flex:none;padding:0;border:0;border-radius:10px;background:transparent;cursor:pointer;display:inline-flex}',
      '.pc-ep-go{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;border-radius:10px;background:rgba(0,0,0,.45);color:#fff;opacity:0;transition:opacity .12s}', '.pc-ep-go svg{fill:currentColor}',
      '.pc-ep-row:hover .pc-ep-go,.pc-ep-art:focus-visible .pc-ep-go,.pc-ep-art.is-playing .pc-ep-go,.pc-ep.is-current .pc-ep-go{opacity:1}',
      '.pc-ep-body{flex:1;min-width:0}',
      '.pc-ep-title{width:100%;padding:0;border:0;background:transparent;color:' + FG + ';text-align:left;font-size:14px;line-height:21px;font-weight:550;cursor:pointer;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
      '.pc-ep.is-compact .pc-ep-title{font-size:13px;line-height:19px}',
      '.pc-ep.is-played .pc-ep-title{color:' + FG2 + ';font-weight:450}',
      '.pc-ep-meta{display:flex;gap:12px;font-size:12px;line-height:18px;color:' + FG2 + ';white-space:nowrap;overflow:hidden}', '.pc-ep-meta span:first-child{overflow:hidden;text-overflow:ellipsis}', '.pc-ep-meta span + span{flex:none}',
      '.pc-ep-reason{font-size:12px;line-height:18px;color:' + FG2 + '}',
      '.pc-ep-progress{height:3px;margin-top:5px;max-width:260px}',
      '.pc-ep-actions{display:flex;flex:none;gap:2px}',
      '.pc-ep-actions .lp-round{opacity:0}',
      '.pc-ep:hover .pc-ep-actions .lp-round,.pc-ep-actions .lp-round:focus-visible,.pc-ep:not(.is-compact) .pc-ep-actions .lp-round.is-on{opacity:1}',
      '@media (hover:none){.pc-ep-actions .lp-round{opacity:1}}',
      '.pc-side .pc-ep-actions .lp-round:not(:hover):not(:focus-visible){background:transparent}',
      '.pc-notes{padding:4px 0 14px 62px;font-size:13px;line-height:21px;color:' + FG2 + ';max-height:300px;max-width:70ch;overflow:auto;overflow-wrap:anywhere}',
      '.pc-notes p{margin:0 0 4px}', '.pc-notes-link{display:inline-block;margin-top:6px}',
      '.pc-none{margin:0;line-height:20px}', '.pc-errs{font-size:12px;font-weight:400}', '.pc-morebtn{margin-top:10px}',
      '.pc-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(138px,1fr));gap:24px 20px}',
      '.pc-tile{display:flex;flex-direction:column;align-items:flex-start;min-width:0;padding:0;border:0;background:transparent;color:inherit;text-align:left}', 'button.pc-tile{cursor:pointer}',
      '.pc-tile .pc-cover{width:100%!important;height:auto!important;aspect-ratio:1;border-radius:12px!important;font-size:40px}', 'button.pc-tile:hover .pc-cover{filter:brightness(.92)}',
      '.pc-tile-title{width:100%;margin-top:9px;font-size:13.5px;line-height:19px;font-weight:550;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.pc-tile-sub{width:100%;font-size:12px;line-height:18px;color:' + FG2 + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-height:18px}', '.pc-tile-sub.pc-bar-err{color:var(' + ERR + ')}',
      '.pc-tile-btn,.pc-tile .lp-pill{margin-top:7px}', '.pc-tile-btn{height:28px;font-size:12.5px}',
      '.pc-back{margin:-6px 0 14px -6px}', '.pc-show-head{align-items:flex-start;margin-bottom:22px}', '.pc-show-head .pc-f-title{margin-bottom:0}',
      '.pc-show-desc{margin:8px 0 14px;max-width:70ch;font-size:13px;line-height:21px;color:' + FG2 + ';display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}',
      '.lp-ghost.is-sure{color:var(' + ERR + ')}',
      '.pc-search{margin-bottom:6px}', '.pc-h2{margin:0 0 14px;font-size:15px;font-weight:650}',
      '.pc-import{margin-bottom:14px}',
      '.pc-import-row{display:flex;align-items:center;flex-wrap:wrap;gap:10px}',
      '.pc-import-status{font-size:12.5px;color:' + FG2 + ';font-variant-numeric:tabular-nums}',
      '.pc-import-bar{height:3px;margin-top:10px;border-radius:2px;background:var(--lp-glass-edge);overflow:hidden}',
      '.pc-import-bar span{display:block;height:100%;background:var(' + BRAND + ');transition:width .3s}',
      '.pc-import-fails{list-style:none;margin:10px 0 0;padding:0;max-height:200px;overflow:auto;font-size:12px;color:' + FG2 + '}',
      '.pc-import-fails li{padding:3px 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.pc-import-fails b{color:' + FG + ';font-weight:550}',
      '.pc-feed{display:flex;align-items:center;gap:8px;padding:0 6px 0 14px;margin-bottom:22px;color:' + FG2 + '}',
      '.pc-feed-input{flex:1;min-width:0;height:30px;border:0;outline:0;background:transparent;color:' + FG + ';font-size:12.5px}',
      '.pc-feed-input::placeholder{color:' + FG2 + '}',
      '.pc-check{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;color:' + FG2 + ';cursor:pointer}',
      '.pc-check input{accent-color:var(' + BRAND + ')}',
    ].join('');
    /** The bar is also drawn by ElansStack under its other tabs, so its styles stand on their own. */
    const BAR_CSS = [
      '.pc-bar{flex:none;' + GLASS_VARS + ';display:grid;grid-template-columns:auto minmax(0,1.2fr) auto minmax(160px,1.6fr) auto auto;align-items:center;gap:14px;padding:8px 16px;background:var(--dsw-alias-bg-base);border-top:1px solid var(--lp-glass-edge);color:' + FG + ';font-size:13px;box-sizing:border-box}',
      '@media (max-width:820px){.pc-bar{grid-template-columns:auto minmax(0,1fr) auto auto;gap:10px;padding:8px 12px}.pc-bar-seek{display:none!important}.pc-speed{display:none!important}}',
      '.pc-bar button{font:inherit}', '.pc-bar :focus-visible{outline:2px solid var(' + BRAND + ');outline-offset:2px}',
      '.pc-bar .lp-round{display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;padding:0;border:0;border-radius:50%;background:transparent;color:' + FG2 + ';cursor:pointer}', '.pc-bar .lp-round:hover{' + GLASS_SOFT + ';color:' + FG + '}',
      '.pc-bar-info{min-width:0}',
      '.pc-bar-title{font-weight:550;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.pc-bar-show{font-size:12px;color:' + FG2 + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.pc-bar-ctrl{display:flex;align-items:center;gap:4px}',
      '.pc-play{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;padding:0;border:0;border-radius:50%;background:var(' + BRAND + ');color:' + ON_BRAND + ';cursor:pointer}', '.pc-play svg{fill:currentColor}',
      '.pc-speed{height:28px;padding:0 9px;border:0;border-radius:7px;background:transparent;color:' + FG2 + ';cursor:pointer;font-variant-numeric:tabular-nums}', '.pc-speed:hover{' + GLASS_SOFT + ';color:' + FG + '}',
      '.pc-bar-seek{display:flex;align-items:center;gap:10px;font-size:11px;color:' + FG2 + ';font-variant-numeric:tabular-nums}',
      '.pc-bar-seek input{flex:1;min-width:0;height:4px;-webkit-appearance:none;appearance:none;border-radius:999px;background:linear-gradient(to right,var(' + BRAND + ') var(--pc-pct),' + B2 + ' var(--pc-pct));cursor:pointer}',
      '.pc-bar-seek input::-webkit-slider-thumb{-webkit-appearance:none;width:12px;height:12px;border-radius:50%;background:var(' + BRAND + ');box-shadow:0 0 0 3px ' + tint(BRAND, 20) + '}',
      '.pc-bar-seek input::-moz-range-thumb{width:12px;height:12px;border:0;border-radius:50%;background:var(' + BRAND + ')}',
    ].join('');
    const ERR_CSS = '.pc-bar-err{color:var(' + ERR + ')}';

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'podcasts: dictionaries');
        const t = ctx.locale.bind(NS);
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL_ID, locale: NS }, Panel));
        lifeGroupRegister(ctx, {
          id: PANEL_ID, group: 'news', order: 20, label: () => t('panel'), icon: PodcastIcon, render: (p) => h(Panel, { ...p, t }), badge: { subscribe: (fn) => { player.listeners.add(fn); return () => player.listeners.delete(fn); }, tone: () => (player.audio && !player.audio.paused ? 'brand' : null) },
        }, () => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: PANEL_ID, order: 24, label: () => t('panel'), locale: NS,
        }, PodcastIcon)));
        // ElansStack's Today page plays episodes through this and keeps the bar under every tab.
        ctx.effect(() => {
          const api = {
            Bar: () => h(PlayerBar, { t }), Cover, play: (ep) => playEpisode(ep), subscribe: (fn) => { player.listeners.add(fn); return () => player.listeners.delete(fn); },
            get: () => ({ ep: player.ep, playing: !!(player.audio && player.ep && !player.audio.paused), position: player.ep && player.audio ? player.audio.currentTime : 0 }),
            pause: () => { if (player.audio && !player.audio.paused) player.audio.pause(); },
          };
          lifeReg().podcasts = api; lifeNotify();
          return () => { if (lifeReg().podcasts === api) delete lifeReg().podcasts; lifeNotify(); };
        }, 'podcasts: shared player');
        ctx.effect(() => () => {
          if (player.audio) { if (!player.audio.paused) saveProgress(); player.audio.pause(); player.audio.removeAttribute('src'); player.audio.load(); }
          player.audio = null; player.ep = null; player.listeners.clear();
        }, 'podcasts: stop audio on unload');
      },
    };
  },
});
