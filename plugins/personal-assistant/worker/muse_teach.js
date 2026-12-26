// Setup only: remembers which buttons start and end a call on the page, by watching the user press them once.
(() => {
  if (window !== window.top) return;
  const TEXT = {
    open: ['打开能打电话的页面并登录，准备好后点右边的按钮', '开始记录'],
    start: ['第 1 步：点一下页面上的拨号按钮'],
    end: ['第 2 步：等通话接通，然后点一下挂断按钮'],
    done: ['记住了，这个窗口会自动关闭'],
  };
  let step = 'open';
  const host = document.createElement('div');
  const root = host.attachShadow({ mode: 'open' });
  const bar = document.createElement('div');
  bar.style.cssText = 'position:fixed;z-index:2147483647;left:50%;top:12px;transform:translateX(-50%);pointer-events:none;display:flex;gap:12px;align-items:center;padding:10px 16px;border-radius:12px;background:#15171c;color:#fff;font:14px/20px -apple-system,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.35)';
  root.append(bar);
  const button = (label, onclick) => { const b = document.createElement('button'); b.textContent = label; b.style.cssText = 'pointer-events:auto;border:0;border-radius:8px;padding:6px 12px;background:#fff;color:#15171c;font:inherit;cursor:pointer'; b.onclick = onclick; return b; };
  function draw() {
    bar.replaceChildren(Object.assign(document.createElement('span'), { textContent: TEXT[step][0] }));
    if (step === 'open') bar.append(button(TEXT.open[1], () => go('start')));
    else if (step !== 'done') bar.append(button('重来', () => go('open')));
  }
  function go(next) { step = next; void window.lucyTeach({ step: 'at', at: next }); draw(); }

  const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  // A name with digits in it is likely a timer or a counter, so it cannot be used to find the button again.
  const steady = (s) => { const v = clean(s); return v && v.length <= 60 && !/\d/.test(v) ? v : ''; };
  function cssPath(el) {
    const parts = [];
    for (let n = el; n && n.nodeType === 1 && parts.length < 10; n = n.parentElement) {
      if (n.id && !/\d/.test(n.id)) { parts.unshift('#' + CSS.escape(n.id)); break; }
      const same = n.parentElement ? [...n.parentElement.children].filter((x) => x.localName === n.localName) : [n];
      parts.unshift(n.localName + (same.length > 1 ? ':nth-of-type(' + (same.indexOf(n) + 1) + ')' : ''));
    }
    return parts.join(' > ');
  }
  window.addEventListener('click', (event) => {
    const path = event.composedPath();
    if (!event.isTrusted || path.includes(host) || (step !== 'start' && step !== 'end')) return;
    const elements = path.filter((n) => n.nodeType === 1);
    const el = elements.find((n) => n.matches('button,[role=button],[role=switch],a,input[type=button]')) || elements[0];
    const hint = { testid: clean(el.getAttribute('data-testid')), label: steady(el.getAttribute('aria-label')), text: steady(el.innerText), css: cssPath(el) };
    void window.lucyTeach({ step, hint, url: location.href });
    step = step === 'start' ? 'end' : 'done'; draw();
  }, true);

  const show = () => { if (document.body && !host.isConnected) document.body.append(host); };
  // The step survives a page load, and the bar survives a page that redraws itself.
  void window.lucyTeach({ step: 'where' }).then((at) => { if (at) step = at; draw(); });
  setInterval(show, 400);
})();
