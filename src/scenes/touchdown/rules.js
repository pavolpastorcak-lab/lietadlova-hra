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
 * 3D stojiská: na jednom stojí cudzie lietadlo (busy), recent = posledné správne miesta; to isté trikrát po sebe
 * nepadne. Vráti { nums, target, busy } (od M1 sa z nich berie len target a busy, číslo vyberá pickNumber).
 */
export function pickBusyStands(cfg, recent = [], rnd = Math.random) {
  const places = [...Array(cfg.standCount).keys()], pick = (list) => list[Math.floor(rnd() * list.length)];
  const [a, b] = recent.slice(-2), ban = recent.length > 1 && a === b ? a : -1;
  const target = pick(places.filter((i) => i !== ban)), busy = pick(places.filter((i) => i !== target));
  const [lo, hi] = cfg.numberRange, free = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  const nums = places.map((i) => (i === busy ? null : free.splice(Math.floor(rnd() * free.length), 1)[0]));
  return { nums, target, busy };
}

/** Číslice čísla zľava doprava. */
export const digitsOf = (n) => [...String(n)].map(Number);

/** 3D stojisko: číslo z cfg.min až cfg.max (landing.json → number), asi každé štvrté jednociferné, recent = posledné čísla. */
export function pickNumber(cfg, recent = [], rnd = Math.random) {
  const one = rnd() < cfg.oneDigit, lo = one ? cfg.min : 10, hi = one ? 9 : cfg.max, ban = recent.slice(-cfg.remember);
  const pool = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter((n) => !ban.includes(n));
  return pool[Math.floor(rnd() * pool.length)];
}

const orders = (list) => (list.length < 2 ? [list] : list.flatMap((x, i) => orders(list.filter((_, j) => j !== i)).map((rest) => [x, ...rest])));

/**
 * Číslice v ponuke zľava doprava: správne a cfg.extra iných, navzájom rôznych. Nula nie je prvá zľava (pri jednocifernom
 * sa neponúka vôbec) a dve správne neležia hneď vedľa seba v správnom poradí.
 */
export function pickTiles(cfg, n, rnd = Math.random) {
  const want = digitsOf(n), free = [...Array(10).keys()].filter((d) => !want.includes(d) && (d > 0 || want.length > 1));
  const extra = Array.from({ length: cfg.extra }, () => free.splice(Math.floor(rnd() * free.length), 1)[0]);
  const ok = orders([...want, ...extra]).filter((t) => t[0] !== 0 && !(want.length > 1 && t.some((d, i) => d === want[0] && t[i + 1] === want[1])));
  return ok[Math.floor(rnd() * ok.length)];
}
