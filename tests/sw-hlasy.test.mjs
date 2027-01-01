// node tests/sw-hlasy.test.mjs   (SW_FILE=cesta → skúsi iný sw.js, napr. ten spred opravy)
// Hlasové mp3 v sw.js s falošnými self, caches a fetch: výpadok pri inštalácii nesmie nechať novú verziu
// s neúplnými zvukmi, kým beží stará; prvá inštalácia prejde; neúplnú cache doplní správa zo stránky.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createContext, runInContext } from 'node:vm';
import { PARTS } from '../src/systems/voiceData.js';

const code = readFileSync(process.env.SW_FILE || join(dirname(fileURLToPath(import.meta.url)), '..', 'sw.js'), 'utf8');
const CURRENT = `lietadla-${code.match(/const CACHE_VERSION = '([^']+)'/)[1]}`;
const BASE = 'https://hra.test/lietadla/';
const full = (path) => new URL(path, BASE).href;
const FILES = Array.from({ length: 20 }, (_, i) => `voice/sk/h${String(i).padStart(2, '0')}.mp3`);
const VOICES = Object.fromEntries(FILES.map((file, i) => [`h${i}`, { file }]));
const url = (i) => full(`./assets/audio/${FILES[i]}`);
// Zoznam je rozdelený do častí data/voice/*.json: každá dostane svoj diel.
const listAt = (address) => {
  const i = PARTS.indexOf(/data\/voice\/(\w+)\.json$/.exec(address)?.[1]);
  return i < 0 ? VOICES : Object.fromEntries(Object.entries(VOICES).filter((_, n) => n % PARTS.length === i));
};

// Jeden „prehliadač“: cache, sieť a načítaný worker. net(adresa, koľkýkrát) → 'net' (výpadok) alebo HTTP stav.
function browser({ active = true } = {}) {
  const stores = new Map([['lietadla-stara', new Map([[url(0), 'starý hlas']])]]);
  const state = { net: () => 200, asked: [], opened: 0, skipped: 0 };
  const response = (address, status) => ({ status, ok: status >= 200 && status < 300, address, json: async () => listAt(address) });

  async function fetch(request) {
    const address = typeof request === 'string' ? full(request) : request.url;
    const voice = address.includes('/assets/audio/voice/');
    if (voice) state.asked.push(address);
    const result = voice ? state.net(address, state.asked.filter((a) => a === address).length) : 200;
    if (result === 'net') throw new TypeError('bez siete');
    return response(address, result);
  }
  const cache = (store) => ({
    async addAll(requests) { for (const r of requests) store.set(r.url, await fetch(r)); },
    async add(r) { const got = await fetch(r); if (!got.ok) throw new TypeError(`${got.status}`); store.set(r.url, got); },
    async match(address) { return store.get(full(address)); },
    async put(address, value) { store.set(full(address), value); },
    async keys() { return [...store.keys()].map((u) => ({ url: u })); },
  });
  const listeners = {};
  runInContext(code, createContext({
    URL, Response, fetch,
    Request: class { constructor(address) { this.url = full(address); } },
    caches: {
      async open(name) { state.opened++; if (!stores.has(name)) stores.set(name, new Map()); return cache(stores.get(name)); },
      async has(name) { return stores.has(name); },
      async keys() { return [...stores.keys()]; },
      async delete(name) { return stores.delete(name); },
    },
    self: {
      location: { href: full('./sw.js') },
      registration: { active: active ? {} : null },
      clients: { async claim() {} },
      async skipWaiting() { state.skipped++; },
      addEventListener: (type, fn) => { listeners[type] = fn; },
    },
  }));

  const event = async (type, extra) => {
    let done;
    listeners[type]?.({ ...extra, waitUntil: (p) => { done = p; } });
    await done;
  };
  state.stores = stores;
  state.install = () => event('install');
  state.message = (data = 'doplnit-hlasy') => event('message', { data });
  state.stored = () => FILES.filter((_, i) => stores.get(CURRENT)?.has(url(i))).length;
  state.times = (i) => state.asked.filter((a) => a === url(i)).length;
  return state;
}

const oldWhole = (b) => assert.deepEqual([...b.stores.get('lietadla-stara')], [[url(0), 'starý hlas']], 'stará cache ostala celá');
const dieAfter = (n) => { let ok = 0; return () => (++ok > n ? 'net' : 200); };
const cases = {
  async 'výpadok pri hlasoch a stará verzia beží: inštalácia zlyhá, druhý pokus stiahne len zvyšok'() {
    const b = browser();
    b.net = dieAfter(10);
    await assert.rejects(b.install());
    assert.equal(b.skipped, 0, 'nová verzia neprevezme');
    assert.equal(b.stored(), 10, 'stiahnuté hlasy ostávajú');
    assert.ok(b.asked.length <= 22, `po zlyhanej dávke netreba skúšať ďalšie (${b.asked.length} požiadaviek)`);
    oldWhole(b);
    b.net = () => 200;
    b.asked.length = 0;
    await b.install();
    assert.equal(b.asked.length, 10, 'druhý pokus uložené preskočí');
    assert.equal(b.stored(), 20);
    assert.equal(b.skipped, 1);
  },
  async '5xx natrvalo: skúsi dvakrát a inštalácia zlyhá'() {
    const b = browser();
    b.net = (a) => (a === url(3) ? 503 : 200);
    await assert.rejects(b.install());
    assert.equal(b.times(3), 2);
    assert.ok(!b.stores.get(CURRENT).has(url(3)), 'chybová odpoveď sa neuloží');
    oldWhole(b);
  },
  async '5xx alebo výpadok len raz: druhý pokus o súbor stačí'() {
    for (const bad of [500, 'net']) {
      const b = browser();
      b.net = (a, n) => (a === url(3) && n === 1 ? bad : 200);
      await b.install();
      assert.equal(b.stored(), 20);
      assert.equal(b.skipped, 1);
    }
  },
  async 'iná chyba servera (403, 429) je tiež zlyhanie'() {
    for (const status of [403, 429]) {
      const b = browser();
      b.net = (a) => (a === url(3) ? status : 200);
      await assert.rejects(b.install());
      assert.ok(!b.stores.get(CURRENT).has(url(3)));
    }
  },
  async '404 sa preskočí a nič neblokuje'() {
    const b = browser();
    b.net = (a) => (a === url(3) ? 404 : 200);
    await b.install();
    assert.equal(b.times(3), 1, '404 sa neskúša znova');
    assert.equal(b.stored(), 19);
    assert.equal(b.skipped, 1);
    assert.ok(!b.stores.get(CURRENT).has(url(3)), 'stránka 404 sa neuloží');
  },
  async 'prvá inštalácia s výpadkom prejde s neúplnou sadou, správa ju doplní'() {
    const b = browser({ active: false });
    b.net = dieAfter(10);
    await b.install();
    assert.equal(b.skipped, 1, 'hra musí ísť');
    assert.equal(b.stored(), 10);
    b.net = () => 200;
    b.asked.length = 0;
    await b.message('niečo iné');
    assert.equal(b.asked.length, 0, 'inú správu si nevšíma');
    await b.message();
    assert.equal(b.asked.length, 10, 'len chýbajúce');
    assert.equal(b.stored(), 20);
    b.asked.length = 0;
    await b.message();
    assert.equal(b.asked.length, 0, 'úplná cache nejde na sieť');
  },
  async 'doplnenie bez siete ticho skončí po prvej dávke'() {
    const b = browser({ active: false });
    b.net = () => 'net';
    await b.install();
    b.asked.length = 0;
    await b.message();
    assert.equal(b.asked.length, 2);
  },
  async 'jeden trvalo chybný súbor doplnenie ostatných nezastaví'() {
    const b = browser({ active: false });
    b.net = dieAfter(0);
    await b.install();
    b.net = (a) => (a === url(3) ? 503 : 200);
    await b.message();
    assert.equal(b.stored(), 19);
  },
  async 'dve správy naraz nesťahujú dvakrát'() {
    const b = browser({ active: false });
    b.net = dieAfter(10);
    await b.install();
    b.net = () => 200;
    b.asked.length = 0;
    await Promise.all([b.message(), b.message()]);
    assert.equal(b.asked.length, 10);
  },
  async 'zmazaná cache sa doplnením nevytvorí'() {
    const b = browser({ active: false });
    b.net = dieAfter(10);
    await b.install();
    b.net = () => 200;
    b.stores.delete(CURRENT);
    b.asked.length = 0;
    b.opened = 0;
    await b.message();
    assert.equal(b.opened + b.asked.length, 0);
    assert.ok(!b.stores.has(CURRENT));
    // Zmaže sa počas doplňovania: po rozbehnutej dávke koniec.
    const c = browser({ active: false });
    c.net = dieAfter(10);
    await c.install();
    c.net = () => { c.stores.delete(CURRENT); return 200; };
    c.asked.length = 0;
    await c.message();
    assert.equal(c.asked.length, 2);
    assert.ok(!c.stores.has(CURRENT));
  },
};

let failed = 0;
for (const [name, run] of Object.entries(cases)) {
  try { await run(); } catch (e) { failed++; console.log(`CHYBA: ${name}: ${String(e.message).split('\n')[0]}`); }
}
if (failed) { console.log(`NEPREŠLO: ${failed} z ${Object.keys(cases).length}`); process.exit(1); }
console.log(`OK: sw.js a hlasy (${Object.keys(cases).length} prípadov) pre ${CURRENT}.`);
