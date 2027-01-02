// Prehľad hrania pre rodiča (kľúč lietadla.stats, je aj v zálohe). Overuje tests/stats.test.mjs.
// { version: 1, since: 'RRRR-MM-DD', days: { 'RRRR-MM-DD': { flights, sec } }, total: { flights, sec }, checks, roads }
// checks = dokončené kontroly kufrov röntgenom (náročnosť D4), roads = vyriešené uvoľňovania v 3D (náročnosť C1);
// chýbajúce alebo poškodené = 0, ostatné ostáva.
// Deň je podľa miestneho času, drží sa 60 dní (total ostáva). Poškodené = začne odznova.
// Čas sa ráta len pri viditeľnej stránke a mimo prestávky. Všetky funkcie berú `now` v ms; DOM a časovač
// sa zapnú až cez start(), takže modul ide aj v Node.
import * as save from './save.js';

export const KEY = 'lietadla.stats';
export const KEEP_DAYS = 60;
export const MAX_STEP_MS = 5000;    // uspatý tablet nesmie pripočítať hodiny
export const SAVE_EVERY_MS = 15000;
const VERSION = 1;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isCount = (v) => !!v && Number.isFinite(v.flights) && v.flights >= 0 && Number.isFinite(v.sec) && v.sec >= 0;
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Polnoc dňa `back` dní pred `now` (cez kalendár, nie po 24 h: zmena času deň nepreskočí).
function dayAt(now, back = 0) {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back);
}
export const dayKey = (now, back = 0) => keyOf(dayAt(now, back));

const fresh = (now) => ({ version: VERSION, since: dayKey(now), days: {}, total: { flights: 0, sec: 0 }, checks: 0, roads: 0 });
const whole = (v) => (Number.isInteger(v) && v >= 0 ? v : 0);

function read(now) {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    if (!isObj(v) || !isObj(v.days) || !isCount(v.total)) return fresh(now);
    const days = {};
    Object.entries(v.days).forEach(([k, d]) => { if (DAY.test(k) && isCount(d)) days[k] = { flights: d.flights, sec: d.sec }; });
    return { version: VERSION, since: DAY.test(v.since) ? v.since : dayKey(now), days, total: { flights: v.total.flights, sec: v.total.sec }, checks: whole(v.checks), roads: whole(v.roads) };
  } catch { return fresh(now); }
}

// Nezapísané prírastky: deň -> { ms, flights }.
let pending = {};
let last = null;            // čas posledného tiku, null = čas práve nebeží
let written = null;         // čas posledného zápisu (alebo začiatku merania)
let paused = false;         // prestávka
let hidden = false;         // stránka nie je vidieť

const slot = (now) => (pending[dayKey(now)] ||= { ms: 0, flights: 0 });

// Zapíše prírastky. Po obnove zálohy (zámok) sa zahodia, aby neprepísali obnovený prehľad.
export function flush(now) {
  written = now;
  const items = Object.entries(pending);
  if (!items.some(([, p]) => p.flights || p.ms >= 1000)) return;
  if (save.writesLocked()) { pending = {}; return; }
  const s = read(now);
  const rest = {};
  items.forEach(([k, p]) => {
    const sec = Math.floor(p.ms / 1000);
    const d = (s.days[k] ||= { flights: 0, sec: 0 });
    d.sec += sec; d.flights += p.flights;
    s.total.sec += sec; s.total.flights += p.flights;
    if (p.ms % 1000) rest[k] = { ms: p.ms % 1000, flights: 0 };   // zvyšok pod sekundu nestratiť
  });
  const oldest = dayKey(now, KEEP_DAYS - 1);
  Object.keys(s.days).forEach((k) => { if (k < oldest) delete s.days[k]; });
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
    pending = rest;
  } catch (e) { console.warn('[stats] zápis zlyhal', e); }
}

// Pravidelný tik. Vráti true, keď sa práve hrá (viditeľné a mimo prestávky).
export function tick(now) {
  if (paused || hidden) { last = null; return false; }
  if (last !== null) slot(now).ms += Math.min(MAX_STEP_MS, Math.max(0, now - last));
  last = now;
  if (written === null || now < written) written = now;
  else if (now - written >= SAVE_EVERY_MS) flush(now);
  return true;
}

// Jeden dolietaný let (volá sa raz pri vstupe do výplaty), zapíše sa hneď.
export function addFlight(now) {
  slot(now).flights += 1;
  flush(now);
}

// Dokončené kontroly kufrov (celá stanica). Počítadlá sa zapisujú priamo, nie cez flush (ten bez letu a času nepíše).
export const checks = (now) => read(now).checks;
export const addCheck = (now) => count(now, 'checks');

// Vyriešené uvoľňovania cesty v 3D (po vyriešení, nie pri odchode domov).
export const roads = (now) => read(now).roads;
export const addRoad = (now) => count(now, 'roads');

function count(now, what) {
  if (save.writesLocked()) return;
  const s = read(now);
  s[what] += 1;
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { console.warn('[stats] zápis zlyhal', e); }
}

// Prestávka: čas nebeží.
export function pause(on, now) {
  if (on) { tick(now); paused = true; last = null; return; }
  paused = false;
  last = hidden ? null : now;
}

// Skrytie a návrat stránky: skrytý čas sa neráta.
export function hide(now) {
  tick(now);
  flush(now);
  hidden = true;
  last = null;
}
export function show(now) {
  hidden = false;
  last = paused ? null : now;
}

// Zapne meranie v prehliadači. beat(now) sa volá, kým sa hrá (prestávka z toho vie, kedy sa nehralo).
let started = null;                       // čas, od ktorého sa ráta (robot podľa neho meria hranie)
export const startedAt = () => started;
export function start(beat) {
  if (started !== null) return;
  const now = Date.now();
  started = now;
  if (document.hidden) hidden = true; else last = now;
  written = now;
  const run = () => { const t = Date.now(); if (tick(t) && beat) beat(t); };
  setInterval(run, 1000);
  const off = () => { if (hidden) return; run(); hide(Date.now()); };
  document.addEventListener('visibilitychange', () => (document.hidden ? off() : show(Date.now())));
  window.addEventListener('pagehide', off);
  window.addEventListener('pageshow', () => { if (!document.hidden) show(Date.now()); });
}

// Čísla pre rodiča: dnes, posledných 7 dní (od najstaršieho), spolu. Volaj flush() predtým.
export function summary(now) {
  const s = read(now);
  const week = [6, 5, 4, 3, 2, 1, 0].map((back) => {
    const date = dayAt(now, back);
    return { date, ...(s.days[keyOf(date)] || { flights: 0, sec: 0 }) };
  });
  const sum = week.reduce((a, d) => ({ flights: a.flights + d.flights, sec: a.sec + d.sec }), { flights: 0, sec: 0 });
  return { since: s.since, today: week[6], week, sum, total: s.total };
}

// Navštívené miesta zo save: trasy s rekordom (`from-to`), kde lietadlo stojí a domov.
export function visited(state, destinations) {
  const seen = new Set(['bts', state.location, ...Object.keys(state.bestStars || {}).flatMap((k) => k.split('-'))]);
  const open = destinations.filter((d) => !d.closed);   // kam sa zatiaľ nedá letieť žiadnym lietadlom, sa neráta
  return { count: open.filter((d) => seen.has(d.id)).length, total: open.length };
}
