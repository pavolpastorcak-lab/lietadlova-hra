// Nastavenia rodiča v localStorage (kľúč lietadla.settings, je aj v zálohe). Overuje tests/settings.test.mjs.
// { version: 1, volume: { voice: 0..1, sfx: 0..1 }, rest: { after, minutes } }; hlasitosť = poloha posuvníka,
// rest = prestávka po `after` letoch (0 = vypnutá) na `minutes` minút. Chýbajúce alebo poškodené = predvolené.
// Polia, ktoré tento modul nepozná, sa pri zápise zachovajú.
import * as save from './save.js';

export const KEY = 'lietadla.settings';
const VERSION = 1;

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const level = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1);

function stored() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    return isObj(v) ? v : {};
  } catch { return {}; }
}

export function volume() {
  const v = stored().volume;
  return { voice: level(v && v.voice), sfx: level(v && v.sfx) };
}

// Orezanie je voľnejšie než ponuka v data/parent.json (robot skúša 1 let a zlomok minúty).
export function rest() {
  const r = stored().rest;
  const after = r && Number.isInteger(r.after) && r.after > 0 ? Math.min(99, r.after) : 0;
  const minutes = r && Number.isFinite(r.minutes) && r.minutes > 0 ? Math.min(180, r.minutes) : 10;
  return { after, minutes };
}

// Zapíše jednu vetvu (volume / rest) a zvyšok zachová. Vráti false, keď sa nezapísalo
// (zámok po obnove zálohy, plná pamäť).
function write(name, value) {
  if (save.writesLocked()) return false;
  const all = stored();
  const next = { ...all, version: VERSION, [name]: { ...(isObj(all[name]) ? all[name] : {}), ...value } };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    return true;
  } catch (e) {
    console.warn('[settings] zápis zlyhal', e);
    return false;
  }
}

// kind = 'voice' | 'sfx'.
export const setVolume = (kind, value) => write('volume', { ...volume(), [kind]: level(value) });

// part = { after } alebo { minutes }.
export const setRest = (part) => write('rest', { ...rest(), ...part });
