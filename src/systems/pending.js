// Rozrobené odbavenie (D1c): kľúč lietadla.pending, v zálohe ani v hlavnom save NIE je.
// { version: 1, from, to, plane, capacity, done: [id staníc], smiles, route? }
//  route = celá trasa cesty so zastávkami [from, to, …, cieľ]; pri priamom lete chýba.
//  seed = semienko vzhľadu cestujúcich v 3D hale (D3), nepovinné.
//  capacity = počet cestujúcich, smiles = úsmevy len za hotové stanice (preto sa nedajú získať dvakrát).
// Neplatný záznam sa pri čítaní potichu zmaže. Overuje tests/pending.test.mjs.
import * as data from './data.js';
import * as save from './save.js';
import * as economy from './economy.js';
import * as routes from './routes.js';

export const KEY = 'lietadla.pending';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** Čistá kontrola. env = { here, plane, capacity, stations: [id], maxSmiles, open(to), legal(a, b) }. Vráti záznam alebo null. */
export function valid(raw, env) {
  if (!isObj(raw) || raw.version !== 1) return null;
  const { from, to, plane, capacity, done, smiles, route } = raw;
  if (from !== env.here || typeof to !== 'string' || to === from || !env.open(to)) return null;
  if (plane !== env.plane || capacity !== env.capacity) return null;
  if (!Array.isArray(done) || done.length > env.stations.length || done.some((id, i) => id !== env.stations[i])) return null;
  if (!Number.isInteger(smiles) || smiles < 0 || smiles > env.maxSmiles) return null;
  const rec = { version: 1, from, to, plane, capacity, done: [...done], smiles };
  const { seed } = raw;   // vzhľad cestujúcich v 3D hale; nezmyselná hodnota sa zahodí, záznam ostáva
  if (Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff) rec.seed = seed;
  if (route === undefined) return rec;
  if (!Array.isArray(route) || route.length < 3 || new Set(route).size !== route.length || route[0] !== from || route[1] !== to) return null;
  return route.slice(1).every((id, i) => env.leg(route, i)) ? { ...rec, route: [...route] } : null;
}

function current() {
  const plane = economy.activePlane();
  const capacity = plane.capacity[save.get().planes[plane.id].capacity].value;
  const ap = data.get('airport');
  return {
    here: save.get().location, plane: plane.id, capacity,
    stations: ap.stations.map((s) => s.id), maxSmiles: capacity + ap.security.bags,
    open: (to) => { const d = data.destination(to); return !!d && economy.pinState(d, plane) === 'open'; },
    leg: (way, i) => !!data.destination(way[i + 1]) && routes.legFuel(way, i, economy.planeRanges(plane), plane) !== null,
  };
}

/** Tá istá kontrola nad záznamom, ktorý neprišiel z úložiska (hala ho podáva letisku v argumentoch). */
export const check = (raw) => valid(raw, current());

// Platný záznam alebo null. Neplatný (aj poškodený) zmaže.
export function read() {
  let text = null;
  try { text = localStorage.getItem(KEY); } catch { return null; }
  if (text === null) return null;
  const env = current();
  let rec = null;
  try { rec = valid(JSON.parse(text), env); } catch { rec = null; }
  if (!rec) clear();
  return rec;
}

// Zlyhaný zápis odbavenie nezastaví: stav drží scéna, len sa po odchode obnoví staršia verzia.
export function write(rec) {
  if (save.writesLocked()) return;
  try { localStorage.setItem(KEY, JSON.stringify(rec)); } catch (e) { console.warn('[pending] zápis zlyhal', e); }
}

export function clear() {
  if (save.writesLocked()) return;
  try { localStorage.removeItem(KEY); } catch (e) { console.warn('[pending] mazanie zlyhalo', e); }
}

// Nový let: starý záznam ide preč aj vtedy, keď sa nový nepodarí zapísať.
export function start(from, to, route) {
  const env = current();
  const rec = { version: 1, from, to, plane: env.plane, capacity: env.capacity, done: [], smiles: 0, ...(route && { route }) };
  clear();
  write(rec);
  return rec;
}
