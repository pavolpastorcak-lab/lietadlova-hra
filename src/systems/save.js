// Uloženie hry v localStorage so saveVersion a migráciami.
// Poškodený save sa nemaže: odloží sa do lietadla.save.bak a hra začne odznova.
import { cleanTrip, cleanDue, leaveWater } from './tripData.js';
import { cleanAlbum, keepOld } from './albumData.js';
import { cleanPilot, cleanDecor } from './pilotData.js';
import { cleanBuild } from './buildData.js';

export const KEY = 'lietadla.save';
const BAK = KEY + '.bak';
export const SAVE_VERSION = 12;

// migrations[n] prevedie save z verzie n na n+1.
// 1 → 2: poloha lietadla (`location`), lety idú z miesta pristátia.
// 2 → 3: motor (`engine` = 0) a nový rad doletu (900…2600): starý index 0/1/2 (1500/2000/2600) → 3/4/5.
// 3 → 4: palivo (`fuel` v km); null = `load` doplní plnú nádrž podľa doletu.
// 4 → 5: aktívne lietadlo (`activePlane`) a vlastnené lietadlá (`owned`).
// 5 → 6: rozletená cesta so zastávkami (`trip`) a odlietaný nevyplatený úsek (`due`), pozri trip.js.
// 6 → 7: album suvenírov (`album`), začína prázdny.
// 7 → 8: úroveň pilota (`pilot`) a získané ozdoby (`decor`), začínajú od nuly.
// 8 → 9: stavby na letisku (`build`), začínajú prázdne.
// 9 → 10: zapamätané stupne suvenírov (`album.kept`) podľa starých prahov, nové prahy tak nič nezoberú.
// 10 → 11: postavené stupne väčšieho terminálu (`terminal`), pozri terminal.js.
// 11 → 12: nič sa nemení. Pribudol hydroplán: staršia hra musí novšiu zálohu odmietnuť, inak by ho potichu zahodila.
const migrations = [null, (s) => ({ ...s, location: 'bts' }), (s) => {
  const planes = {};
  Object.entries(s.planes || {}).forEach(([id, p]) => {
    planes[id] = { ...p, engine: 0, range: (p.range || 0) + 3 };
  });
  return { ...s, planes };
}, (s) => ({ ...s, fuel: null }),
(s) => ({ ...s, activePlane: 'zelene', owned: ['zelene'] }), (s) => ({ ...s, trip: null, due: null }),
(s) => ({ ...s, album: { visits: {} } }), (s) => ({ ...s, pilot: { level: 0, step: 0 }, decor: {} }),
(s) => ({ ...s, build: cleanBuild() }), (s) => ({ ...s, album: keepOld(s.album) }), (s) => ({ ...s, terminal: 0 }), (s) => s];

let state = null;

// Predvolený save podľa dát (štart mincí, lietadlá, odomknuté destinácie).
function defaults(data) {
  const planes = {};
  data.planes.forEach((p) => { planes[p.id] = { capacity: 0, range: 0, engine: 0 }; });
  return {
    saveVersion: SAVE_VERSION,
    coins: data.economy.startCoins,
    planes,
    activePlane: data.planes[0].id,
    owned: [data.planes[0].id],
    unlocked: data.destinations.filter((d) => d.unlockCost === 0).map((d) => d.id),
    location: 'bts',
    fuel: maxFuel(data, planes, data.planes[0]),
    bestStars: {},   // kľúče `from-to`, nové páry vznikajú pri prvom rekorde
    trip: null,
    due: null,
    album: { visits: {}, kept: {} },
    pilot: { level: 0, step: 0 },
    decor: {},
    build: cleanBuild(),
    terminal: 0,
  };
}

// Plná nádrž = dolet daného lietadla na jeho stupni.
const maxFuel = (data, planes, p) => p.range[(planes[p.id] || {}).range | 0].value;

function migrate(s) {
  while (s.saveVersion < SAVE_VERSION) {
    const m = migrations[s.saveVersion];
    if (!m) throw new Error(`chýba migrácia z verzie ${s.saveVersion}`);
    s = m(s);
    s.saveVersion += 1;
  }
  return s;
}

// Save ľubovoľnej verzie → aktuálny tvar: predvolené hodnoty, migrácie, orezanie. Nič nezapisuje
// (používa ju load aj obnova zo zálohy). Mení vnorené objekty vstupu; na nečitateľnom vstupe vyhodí chybu.
export function normalize(s, data) {
  if (!s || typeof s.saveVersion !== 'number') throw new Error('chýba saveVersion');
  const def = defaults(data);
  const out = { ...def, ...migrate(s) };
  // Chýbajúci kľúč upgradu (alebo celé lietadlo) sa doplní na 0, stupne mimo dát sa orežú.
  data.planes.forEach((p) => {
    const sp = out.planes[p.id] = { ...def.planes[p.id], ...(out.planes[p.id] || {}) };
    ['capacity', 'range', 'engine'].forEach((k) => { sp[k] = Math.min(Math.max(0, sp[k] | 0), p[k].length - 1); });
  });
  const ids = data.planes.map((p) => p.id);
  if (!ids.includes(out.activePlane)) out.activePlane = ids[0];
  out.owned = (Array.isArray(out.owned) ? out.owned : []).filter((id) => ids.includes(id));
  if (!out.owned.includes(out.activePlane)) out.owned.push(out.activePlane);
  if (!data.destinations.some((d) => d.id === out.location)) out.location = 'bts';
  leaveWater(out, data);   // pred palivom (iné lietadlo = iná nádrž) a pred kontrolou cesty a úseku
  const mx = maxFuel(data, out.planes, data.planes.find((p) => p.id === out.activePlane));
  out.fuel = typeof out.fuel === 'number' ? Math.min(Math.max(0, out.fuel), mx) : mx;
  if (!out.bestStars || typeof out.bestStars !== 'object') out.bestStars = {};
  out.trip = cleanTrip(out.trip, out, data);   // pokazený záznam cesty sa zahodí, zvyšok postupu ostane
  out.due = cleanDue(out.due, out, data);
  out.album = cleanAlbum(out.album);
  out.pilot = cleanPilot(out.pilot);
  out.decor = cleanDecor(out.decor);
  out.build = cleanBuild(out.build);
  out.terminal = Math.max(0, Math.floor(Number(out.terminal) || 0));
  return out;
}

export function load(data) {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) { console.warn('[save] localStorage nedostupný', e); }

  if (raw) {
    try {
      state = normalize(JSON.parse(raw), data);
    } catch (e) {
      console.warn('[save] poškodený save, odkladám do .bak', e);
      try { localStorage.setItem(BAK, raw); } catch (_) { /* nič */ }
      state = defaults(data);
    }
  } else {
    state = defaults(data);
  }
  save();
  return state;
}

// Zámok zápisov: po obnove zo zálohy drží pamäť hry ešte starý postup a nesmie ním prepísať obnovený.
// Platí do obnovenia stránky. Musia ho rešpektovať aj zápisy lietadla.settings a lietadla.stats.
let locked = false;
export function lockWrites(on) { locked = !!on; }
export const writesLocked = () => locked;

export function save() {
  if (!state || locked) return;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.warn('[save] zápis zlyhal', e); }
}

export function addCoins(n) {
  state.coins += n;
  save();
}

// Uloží rekord hviezdičiek trasy, len ak je nový. Vráti true pri rekorde.
export function setBestStars(route, stars) {
  if (stars <= (state.bestStars[route] || 0)) return false;
  state.bestStars[route] = stars;
  save();
  return true;
}

export function get() {
  return state;
}
