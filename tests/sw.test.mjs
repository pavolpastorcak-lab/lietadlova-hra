// node tests/sw.test.mjs
// Obsluha fetch v sw.js s falošnými self, caches a fetch: presné hľadanie (bez ignoreSearch) v cache aktuálnej verzie.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createContext, runInContext } from 'node:vm';

const code = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'sw.js'), 'utf8');
const CURRENT = `lietadla-${code.match(/const CACHE_VERSION = '([^']+)'/)[1]}`;
const BASE = 'https://hra.test/lietadla/';   // podpriečinok ako na GitHub Pages
const full = (path) => new URL(path, BASE).href;

// Stará cache je prvá v poradí: hľadanie cez všetky cache by vrátilo ju.
const stores = new Map([
  ['lietadla-stara', new Map([[full('./'), 'stará stránka'], [full('./data/voice/sk.json'), 'staré hlasy']])],
  [CURRENT, new Map([[full('./'), 'koreň'], [full('./index.html'), 'index'], [full('./data/voice/sk.json'), 'hlasy']])],
]);

let lookups = [], network = [], online = true, opened = 0;
const caches = {
  async match(request, options = {}) {
    const url = new URL(typeof request === 'string' ? request : request.url, BASE).href;
    lookups.push({ url, options });
    const names = options.cacheName ? [options.cacheName] : [...stores.keys()];
    for (const name of names) {
      const hit = stores.get(name)?.get(url);
      if (hit) return hit;
    }
    return undefined;
  },
  async open() { opened++; return {}; },
};
const listeners = {};
const context = createContext({
  URL, Request, Response, caches,
  self: { addEventListener: (type, fn) => { listeners[type] = fn; } },
  async fetch(request) {
    network.push(request);
    if (!online) throw new TypeError('bez siete');
    return 'zo siete';
  },
});
runInContext(code, context);

// Pošle workeru požiadavku; vráti jeho odpoveď (undefined = worker ju nechal tak).
async function ask(path, { mode = 'cors', method = 'GET' } = {}) {
  lookups = [];
  network = [];
  const request = { url: full(path), mode, method };
  let answer;
  listeners.fetch({ request, respondWith: (p) => { answer = p; } });
  return { request, response: await answer };
}

const exact = () => lookups.forEach((l) => {
  assert.equal(l.options.cacheName, CURRENT, 'hľadá sa len v cache aktuálnej verzie');
  assert.ok(!l.options.ignoreSearch, 'ignoreSearch je zakázané (pomalé)');
  assert.ok(!l.url.includes('?'), `adresa na hľadanie bez query: ${l.url}`);
});

// Zásah bez query aj s query.
for (const [path, want] of [
  ['./', 'koreň'], ['./?season=xmas&fps=1', 'koreň'], ['./index.html', 'index'], ['./index.html?fps=1', 'index'],
  ['./data/voice/sk.json', 'hlasy'], ['./data/voice/sk.json?x=1', 'hlasy'],
]) {
  const { response } = await ask(path);
  assert.equal(response, want, path);
  assert.equal(network.length, 0, `${path}: nejde na sieť`);
  exact();
}

// Chýbajúci súbor ide na sieť s pôvodnou požiadavkou (aj s query).
let { request, response } = await ask('./assets/nove.png?v=2');
assert.equal(response, 'zo siete');
assert.equal(network[0], request);
exact();

// Cudzia doména: rovnako, na sieť.
({ request, response } = await ask('https://inde.test/x.js?a=1'));
assert.equal(response, 'zo siete');
assert.equal(network[0], request);

online = false;
({ response } = await ask('./nikde?season=none', { mode: 'navigate' }));
assert.equal(response, 'index', 'navigácia bez siete dostane index.html');
exact();

({ response } = await ask('./assets/nove.png'));
assert.equal(response.type, 'error', 'iný súbor bez siete dostane chybu');
exact();

// Iné ako GET worker nechá tak.
({ response } = await ask('./', { method: 'POST' }));
assert.equal(response, undefined);
assert.equal(lookups.length + network.length, 0);

assert.equal(opened, 0, 'pri fetch sa nevolá caches.open (starý worker by obnovil zmazanú cache)');
console.log(`OK: sw.js hľadá presne v ${CURRENT}, query mu nevadí, bez siete dá index.html alebo chybu.`);
