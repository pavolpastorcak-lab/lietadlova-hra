// Prestávka po X letoch: priebeh (kľúč lietadla.rest, v zálohe NIE je). Nastavenie je v settings.js.
// { version: 1, after, minutes, flights, last, rest: null | { start, seen, ms } }
//  after, minutes = nastavenie, pri ktorom sa počítalo: zmena (aj obnovou zálohy) počítadlo vynuluje.
//  flights = lety od poslednej prestávky, last = posledná aktivita (hra ju posúva, kým sa hrá);
//  keď sa aspoň `minutes` nehralo, lety sa vynulujú. rest = bežiaca prestávka, seen = naposledy videný čas.
// Vypnutá prestávka (after 0) nič nezapisuje a bežiacu zruší. Overuje tests/rest.test.mjs.
import * as save from './save.js';
import * as settings from './settings.js';

export const KEY = 'lietadla.rest';
const BEAT_WRITE_MS = 5000;

const num = Number.isFinite;

function stored() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    if (!v || !num(v.flights) || !num(v.last)) return null;
    const r = v.rest;
    const ok = r && num(r.start) && num(r.seen) && num(r.ms) && r.ms > 0;
    return { after: v.after, minutes: v.minutes, flights: Math.max(0, v.flights), last: v.last,
      rest: ok ? { start: r.start, seen: r.seen, ms: r.ms } : null };
  } catch { return null; }
}

function write(s) {
  if (save.writesLocked()) return;
  try { localStorage.setItem(KEY, JSON.stringify({ version: 1, ...s })); } catch (e) { console.warn('[rest] zápis zlyhal', e); }
}

// Stav prispôsobený nastaveniu a nečinnosti, alebo null pri vypnutej prestávke. `changed` = treba zapísať.
function current(now) {
  const cfg = settings.rest();
  let s = stored();
  if (!cfg.after) {
    if (s && !save.writesLocked()) { try { localStorage.removeItem(KEY); } catch (_) { /* nič */ } }
    return null;
  }
  let changed = false;
  if (!s || s.after !== cfg.after || s.minutes !== cfg.minutes) {
    s = { after: cfg.after, minutes: cfg.minutes, flights: 0, last: now, rest: null };
    changed = true;
  } else if (!s.rest && s.flights && now - s.last >= cfg.minutes * 60000) {
    s.flights = 0;
    changed = true;
  }
  if (s.rest) s.rest.ms = Math.min(s.rest.ms, cfg.minutes * 60000);
  return { s, changed };
}

// Koľko z bežiacej prestávky ostáva. Hodiny posunuté dozadu: začiatok sa posunie o rozdiel, takže
// uplynutý čas ostane a prestávka sa nepredĺži. Posun dopredu ju môže skončiť skôr, to nevadí.
function left(r, now) {
  if (now < r.seen) r.start -= r.seen - now;
  r.seen = now;
  if (r.start > now) r.start = now;
  return Math.max(0, r.ms - (now - r.start));
}

function finish(s, now) {
  s.rest = null;
  s.flights = 0;
  s.last = now;
  write(s);
}

// Na začiatku mapy: true = treba ukázať prestávku (beží, alebo práve začala).
export function check(now) {
  const c = current(now);
  if (!c) return false;
  const { s } = c;
  if (s.rest) {
    if (left(s.rest, now) > 0) { write(s); return true; }
    finish(s, now);
    return false;
  }
  const due = s.flights >= s.after;
  if (due) { s.rest = { start: now, seen: now, ms: s.minutes * 60000 }; s.flights = 0; }
  s.last = now;
  write(s);
  return due;
}

// Kým sa hrá: posúva čas poslednej aktivity (zapisuje najviac raz za 5 s).
export function beat(now) {
  const c = current(now);
  if (!c || c.s.rest) return;
  const { s, changed } = c;
  if (!changed && now >= s.last && now - s.last < BEAT_WRITE_MS) return;
  s.last = now;
  write(s);
}

// Dolietaný let.
export function flight(now) {
  const c = current(now);
  if (!c || c.s.rest) return;
  c.s.flights += 1;
  c.s.last = now;
  write(c.s);
}

// Zostávajúci čas bežiacej prestávky v ms (0 = skončila alebo žiadna). Priebežne obnovuje `seen`.
export function remaining(now) {
  const c = current(now);
  if (!c || !c.s.rest) return 0;
  const ms = left(c.s.rest, now);
  write(c.s);
  return ms;
}

// Koniec prestávky (ťuk po svitaní alebo rodič podržaním).
export function end(now) {
  const c = current(now);
  if (c) finish(c.s, now);
}
