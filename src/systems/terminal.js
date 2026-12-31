// Väčší terminál (K2), pravidlá bez DOM. cfg = data/port/builds.json → terminal.stages: { badge, price, bonus, shape }.
// save.terminal = koľko stupňov je postavených. Stupeň odomkne úroveň pilota (badge = číslo na odznaku, v save je
// pilot.level o 1 menšie) a kúpi sa za mince; terminál sa nedá presunúť ani odložiť. Overuje tests/terminal.test.mjs.
import { cleanPilot } from './pilotData.js';

const stages = (cfg) => cfg?.terminal?.stages || [];

/** Koľko stupňov stojí (orezané na to, čo je v dátach). */
export const built = (s, cfg) => Math.min(stages(cfg).length, Math.max(0, Math.floor(Number(s?.terminal) || 0)));

/** Tvar postaveného terminálu pre three/terminal.js; undefined = základný. */
export const shapeOf = (s, cfg) => stages(cfg)[built(s, cfg) - 1]?.shape;

/** Ďalší stupeň: { stage (od 1), badge, price, open (úroveň stačí), shape }; null = všetko postavené alebo bez dát. */
export function next(s, cfg) {
  const i = built(s, cfg), def = stages(cfg)[i];
  if (!def) return null;
  return { stage: i + 1, badge: def.badge, price: def.price, shape: def.shape, open: cleanPilot(s?.pilot).level + 1 >= def.badge };
}

/** Dá sa práve kúpiť (odomknutý a dosť mincí)? */
export function ready(s, cfg) {
  const n = next(s, cfg);
  return !!n && n.open && s.coins >= n.price;
}

/** Postaví ďalší stupeň. false (a nič sa nezmení), keď nie je čo, je zamknutý alebo chýbajú mince. Zapisuje volajúci. */
export function buy(s, cfg) {
  if (!ready(s, cfg)) return false;
  const n = next(s, cfg);
  s.coins -= n.price;
  s.terminal = n.stage;
  return true;
}

/** Mince navyše do výplaty za postavené stupne. */
export const bonus = (s, cfg) => stages(cfg).slice(0, built(s, cfg)).reduce((sum, d) => sum + (d.bonus >= 0 ? d.bonus : 0), 0);
