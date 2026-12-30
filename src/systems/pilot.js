// Pravidlá úrovne pilota (bez DOM): rastie za vyplatené lety, nie za mince. cfg = data/economy.json → pilot
//  { gaps: koľko letov treba na 1., 2., … postup (posledné číslo sa opakuje), decor: poradie ozdôb za postupy }.
// Ukladá sa počet postupov a lety od posledného, takže zmena prahov úroveň neuberie. Overuje tests/pilot.test.mjs.
import { cleanPilot, cleanDecor, sanePilot, saneDecor } from './pilotData.js';

const valid = (cfg) => Array.isArray(cfg?.gaps) && cfg.gaps.length > 0 && cfg.gaps.every((n) => Number.isInteger(n) && n > 0)
  && Array.isArray(cfg.decor) && cfg.decor.length > 0;

/** Koľko letov treba z úrovne `level` na ďalšiu. */
export const gap = (level, gaps) => gaps[Math.min(level, gaps.length - 1)];

/** Ozdoba za n-tý postup (od 1): pevné poradie dokola. */
export const decorAt = (n, list) => list[(n - 1) % list.length];

/** Zaráta let do save `s` (zapíše ho volajúci spolu s výplatou). Vráti { from: { level, step } pred letom, level, step,
 *  decor: [získané ozdoby] }. Nikdy nevyhodí chybu: s pokazenými dátami rastú len lety a po oprave sa úrovne doženú. */
export function flight(s, cfg) {
  if (!sanePilot(s.pilot)) s.pilot = cleanPilot(s.pilot);
  if (!saneDecor(s.decor)) s.decor = cleanDecor(s.decor);
  const p = s.pilot, from = { level: p.level, step: p.step }, got = [];
  p.step += 1;
  if (valid(cfg)) {
    while (p.step >= gap(p.level, cfg.gaps)) {
      p.step -= gap(p.level, cfg.gaps);
      p.level += 1;
      const kind = decorAt(p.level, cfg.decor);
      s.decor[kind] = (s.decor[kind] || 0) + 1;
      got.push(kind);
    }
  }
  return { from, level: p.level, step: p.step, decor: got };
}

/** Čo ukáže odznak pre stav { level, step }: { number (od 1), part (0–1 krúžku) }; null s pokazenými dátami. */
export function badge(pilot, cfg) {
  if (!valid(cfg)) return null;
  const { level, step } = cleanPilot(pilot);
  return { number: level + 1, part: Math.min(1, step / gap(level, cfg.gaps)) };
}
