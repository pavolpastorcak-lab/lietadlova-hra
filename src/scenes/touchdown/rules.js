// Pravidlá brzdenia a stojísk, spoločné pre 2D (scenes/Touchdown.js) aj 3D (scenes/Touchdown3d.js). Čisté, čísla
// v airport.json → landing. Zhodu s pristátím vo v72 stráži tests/landing.test.mjs. Páka: 1 = hore, 0 = dole (brzdí).

/** Rýchlosť (1..0) plynulo dobieha polohu páky, nikdy skokom. dt v sekundách. */
export const brakeSpeed = (speed, lever, dt, cfg) => speed + (lever - speed) * (1 - Math.exp(-dt / cfg.brakeTauSec));

/** Výška zvuku motora (audio loop setRate). */
export const engineRate = (speed) => 0.7 + speed * 0.9;

/** Páka celkom dole a lietadlo takmer stojí = koniec brzdenia. */
export const stops = (lever, speed, cfg) => lever <= 0.02 && speed <= cfg.stopSpeed;

/** Čísla stojísk bez opakovania a ktoré z nich je správne: { nums, target }. rnd() vracia 0..1. */
export function pickStands(cfg, rnd = Math.random) {
  const [lo, hi] = cfg.numberRange, between = (a, b) => Math.floor(rnd() * (b - a + 1)) + a;
  const nums = [];
  while (nums.length < cfg.standCount) {
    const n = between(lo, hi);
    if (!nums.includes(n)) nums.push(n);
  }
  return { nums, target: between(0, nums.length - 1) };
}

/**
 * 3D stojiská: na jednom stojí cudzie lietadlo (busy, bez čísla), na ostatných sú čísla. recent = posledné správne
 * miesta; to isté trikrát po sebe nepadne. Vráti { nums, target, busy }.
 */
export function pickBusyStands(cfg, recent = [], rnd = Math.random) {
  const places = [...Array(cfg.standCount).keys()], pick = (list) => list[Math.floor(rnd() * list.length)];
  const [a, b] = recent.slice(-2), ban = recent.length > 1 && a === b ? a : -1;
  const target = pick(places.filter((i) => i !== ban)), busy = pick(places.filter((i) => i !== target));
  const [lo, hi] = cfg.numberRange, free = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  const nums = places.map((i) => (i === busy ? null : free.splice(Math.floor(rnd() * free.length), 1)[0]));
  return { nums, target, busy };
}
