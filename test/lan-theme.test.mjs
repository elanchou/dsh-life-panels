// The LAN page has no DSH theme behind it: every colour a panel uses must be defined there, or its text disappears.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, root), 'utf8');
const names = (s, re) => new Set([...s.matchAll(re)].map((m) => m[1]));

test('the LAN page defines every theme colour the panels use', () => {
  const css = read('plugins/lan-host/web/shell.css');
  const defined = names(css, /(--dsw-[a-z0-9-]+)\s*:/g);
  const missing = [];
  for (const p of fs.readdirSync(new URL('plugins/', root))) {
    const file = 'plugins/' + p + '/client.js';
    if (!fs.existsSync(new URL(file, root))) continue;
    for (const n of names(read(file), /(--dsw-[a-z0-9]+(?:-[a-z0-9]+)*)/g)) if (!defined.has(n)) missing.push(p + ' ' + n);
  }
  assert.deepEqual(missing, []);
});

test('text on a brand-coloured button contrasts with it in both themes', () => {
  const [light, dark] = read('plugins/lan-host/web/shell.css').split('@media (prefers-color-scheme:dark)');
  const lum = (s, n) => { const [r, g, b] = new RegExp(n + ':rgb\\((\\d+),(\\d+),(\\d+)\\)').exec(s).slice(1).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  for (const s of [light, dark]) {
    const [a, b] = [lum(s, '--dsw-alias-brand-primary'), lum(s, '--dsw-alias-label-primary-inverted')].sort((x, y) => y - x);
    assert.ok((a + 0.05) / (b + 0.05) >= 4.5);
  }
});
