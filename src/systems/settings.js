// Nastavenia rodiča v localStorage (kľúč lietadla.settings, je aj v zálohe). Overuje tests/settings.test.mjs.
// { version: 1, volume: { voice: 0..1, sfx: 0..1 } }; hlasitosť = poloha posuvníka. Chýbajúce alebo
// poškodené = predvolené. Polia, ktoré tento modul nepozná, sa pri zápise zachovajú.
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

// kind = 'voice' | 'sfx'. Vráti false, keď sa nezapísalo (zámok po obnove zálohy, plná pamäť).
export function setVolume(kind, value) {
  if (save.writesLocked()) return false;
  const all = stored();
  const next = { ...all, version: VERSION, volume: { ...(isObj(all.volume) ? all.volume : {}), ...volume(), [kind]: level(value) } };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    return true;
  } catch (e) {
    console.warn('[settings] zápis zlyhal', e);
    return false;
  }
}
