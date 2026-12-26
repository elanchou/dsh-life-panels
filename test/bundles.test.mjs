// Every client bundle must at least evaluate: one undefined name in a style string takes the whole panel away.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { miniReact } from './helpers/mini-react.mjs';

const dir = new URL('../plugins/', import.meta.url);
globalThis.window = globalThis;
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.document = { createElement: () => ({ style: {}, addEventListener() {} }), addEventListener() {} };
const { React } = miniReact();
for (const name of fs.readdirSync(dir).filter((n) => fs.existsSync(new URL(n + '/client.js', dir)))) {
  test('the ' + name + ' panel loads', () => {
    let def = null;
    globalThis.__ModuleLoader__ = { load(d) { def = d; } };
    new Function(fs.readFileSync(new URL(name + '/client.js', dir), 'utf8'))();
    assert.equal(typeof def.factory(() => React).apply, 'function');
  });
}
