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
