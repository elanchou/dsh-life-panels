import fs from 'node:fs';

/**
 * A tiny stand-in for React (none is installed here): elements are plain objects, hooks live in per-instance slots and
 * effects run after each pass. Enough to render a client bundle and press its buttons; it does not check layout.
 */
export function miniReact() {
  let current = null;
  let dirty = false;
  const errors = [];
  const instances = new Map();
  const h = (type, props, ...children) => ({ type, props: props || {}, children: children.flat(Infinity) });
  const slot = (init) => { const c = current; const i = c.i++; if (!(i in c.slots)) c.slots[i] = init(); return [c, i]; };
  const useEffect = (f, deps) => {
    const [c, i] = slot(() => ({}));
    const prev = c.slots[i];
    if (prev.deps && deps && deps.length === prev.deps.length && deps.every((d, k) => Object.is(d, prev.deps[k]))) return;
    const next = c.slots[i] = { deps, off: null };
    c.effects.push(() => { try { if (typeof prev.off === 'function') prev.off(); next.off = f(); } catch (e) { errors.push(e); } });
  };
  class Component {
    constructor(props) { this.props = props; this.state = {}; }
    setState(v) { this.state = { ...this.state, ...(typeof v === 'function' ? v(this.state) : v) }; dirty = true; }
  }
  Component.prototype.isReactComponent = {};
  const React = {
    createElement: h, Fragment: (p) => p.children, useEffect, Component,
    useState(init) {
      const [c, i] = slot(() => (typeof init === 'function' ? init() : init));
      return [c.slots[i], (v) => { const n = typeof v === 'function' ? v(c.slots[i]) : v; if (n !== c.slots[i]) { c.slots[i] = n; dirty = true; } }];
    },
    useRef(init) { const [c, i] = slot(() => ({ current: init })); return c.slots[i]; },
    useMemo(f) { return f(); },
    useCallback(f, deps) {
      const [c, i] = slot(() => ({}));
      const p = c.slots[i];
      if (!(p.deps && deps && deps.every((d, k) => Object.is(d, p.deps[k])))) c.slots[i] = { f, deps };
      return c.slots[i].f;
    },
  };
  function expand(node, key) {
    if (node === null || node === undefined || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map((n, i) => expand(n, key + '/' + i));
    if (typeof node.type === 'function') {
      const k = key + ':' + (node.props.key ?? '') + ':' + (node.type.name || 'anon');
      if (!instances.has(k)) instances.set(k, { slots: {}, effects: [], i: 0 });
      const inst = instances.get(k);
      if (node.type.prototype && node.type.prototype.isReactComponent) {
        const C = node.type; const props = { ...node.props, children: node.children };
        const obj = inst.obj || (inst.obj = new C(props));
        obj.props = props;
        // Like React: a class with getDerivedStateFromError catches what its subtree throws while rendering.
        if (!C.getDerivedStateFromError) return expand(obj.render(), k);
        try { return expand(obj.render(), k); } catch (e) { obj.state = { ...obj.state, ...C.getDerivedStateFromError(e) }; return expand(obj.render(), k); }
      }
      inst.i = 0; current = inst;
      return expand(node.type({ ...node.props, children: node.children }), k);
    }
    return { ...node, children: node.children.map((c, i) => expand(c, key + '/' + (c && c.props && c.props.key !== undefined ? c.props.key : i))) };
  }
  async function settle(root, passes = 10) {
    for (let p = 0; p < passes; p++) {
      dirty = false;
      expand(root, 'root');
      for (const inst of instances.values()) inst.effects.splice(0).forEach((f) => f());
      await new Promise((r) => setTimeout(r, 12));
      if (!dirty && p > 1) break;
    }
    return expand(root, 'root');
  }
  return { React, h, errors, settle };
}
export const text = (n) => (n === null || n === undefined || typeof n === 'boolean' ? '' : typeof n !== 'object' ? String(n) : Array.isArray(n) ? n.map(text).join(' ') : n.type === 'style' ? '' : text(n.children));
export function find(tree, pred, out = []) {
  if (!tree || typeof tree !== 'object') return out;
  if (Array.isArray(tree)) { tree.forEach((t) => find(t, pred, out)); return out; }
  if (pred(tree)) out.push(tree);
  return find(tree.children, pred, out);
}

/** Load plugins/<name>/client.js against a stand-in host context. Every text must exist in both languages. */
export function loadClient(name, React, errors, opened = []) {
  let def = null;
  globalThis.__ModuleLoader__ = { load(d) { def = d; } };
  new Function(fs.readFileSync(new URL('../../plugins/' + name + '/client.js', import.meta.url), 'utf8'))();
  const dicts = {}; const slots = {};
  const common = { dateLocale: 'zh-CN', justNow: '刚刚', minutesAgo: '{n} 分钟前', hoursAgo: '{n} 小时前', daysAgo: '{n} 天前' };
  const t = (k, vars) => {
    const s = dicts.zh[k] ?? common[k];
    if (s === undefined) errors.push(new Error('missing zh key: ' + k));
    if ((dicts.en[k] ?? common[k]) === undefined) errors.push(new Error('missing en key: ' + k));
    return String(s ?? k).replace(/\{(\w+)\}/g, (_, v) => (vars && vars[v] !== undefined ? vars[v] : '{' + v + '}'));
  };
  const cleanups = [];
  def.factory(() => React).apply({
    effect: (f) => { cleanups.push(f()); }, get: () => ({ selectPanel: (id) => opened.push(id) }),
    locale: { register: (_ns, d) => { Object.assign(dicts, d); return () => {}; }, bind: () => t },
    slots: { inject: (_n, f) => { f(); return () => {}; }, register: (o, c) => { slots[o.name + ':' + (o.key || o.id)] = c; return () => {}; } },
  });
  return { slots, t, dicts, dispose: () => cleanups.forEach((f) => { if (typeof f === 'function') f(); }) };
}
