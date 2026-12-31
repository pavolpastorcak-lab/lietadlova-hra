// Rukáv, ktorý stojí zasunutý na veľkých cudzích letiskách (K4): je to koniec siete terminálu, takže nestojí
// vykreslenie. Pri nástupe, uvoľňovaní a prestávke sa skryje (builds.json → scenes, three/build/layer.js).
import { terminal } from './terminal.js';
import { buildingModel } from './build/models.js';
import { merge } from './build/layer.js';

/** Sieť terminálu. place.terminal = jeho tvar, place.standing = podoba stojaceho rukáva 1–3 (0 = bez neho). */
export function terminalGeo(L, pal, place) {
  const shape = place?.terminal, own = terminal(L, pal, shape);
  if (!(place?.standing > 0) || !L.bridge) return own;
  try {
    const T = L.terminal, parts = buildingModel('bridge', { L, pal: { ...pal, ...shape?.pal }, tier: place.standing });
    for (const g of parts) g.translate(-T.x, 0, -T.z);   // modely sú vo svete, sieť terminálu v jeho bode
    const all = merge([own, ...parts]);
    all.userData.own = own.attributes.position.count;
    for (const g of [own, ...parts]) g.dispose();
    return all;
  } catch (error) {
    console.warn('[rukáv] stojaci sa nedá postaviť, letisko je bez neho', error);
    return own;
  }
}

/** Ukáže alebo skryje stojaci rukáv v sieti terminálu. Vráti true, keď sa niečo zmenilo. */
export function showStanding(mesh, on) {
  const geo = mesh?.geometry, own = geo?.userData.own;
  if (!own) return false;
  const count = on ? Infinity : own;
  if (geo.drawRange.count === count) return false;
  geo.setDrawRange(0, count);
  return true;
}
