// Navádzanie na os dráhy, čisté (bez Three, testuje tests/landing.test.mjs). d = odchýlka od osi v jednotkách (+ = vpravo),
// s = šípka: −1 vľavo, 1 vpravo, 0 nič. Čísla v data/port/landing.json → steer, wind, tries, reward.

/** Sila vetra 0..2: mesto s vetrom v lete, dážď alebo sneh, ostatné. */
export const windLevel = (destination, weather) => (destination?.wind ? 2 : weather === 'rain' || weather === 'snow' ? 1 : 0);

/**
 * Dve šípky pre viac prstov naraz: platí posledná stlačená, krátky ťuk drží aspoň tapSec.
 * down(prst, strana), up(prst), clear(), step(dt) → s.
 */
export function createStick(tapSec) {
  let held = [], tail = null;
  return {
    down(id, side) { tail = null; held = [...held.filter((h) => h.id !== id), { id, side, t: 0 }]; },
    up(id) {
      const h = held.find((q) => q.id === id);
      if (!h) return;
      held = held.filter((q) => q !== h);
      if (!held.length && h.t < tapSec) tail = { side: h.side, left: tapSec - h.t };
    },
    clear() { held = []; tail = null; },
    get touched() { return held.length > 0 || !!tail; },
    step(dt) {
      for (const h of held) h.t += dt;
      if (held.length) return held.at(-1).side;
      if (!tail) return 0;
      const { side } = tail;
      if ((tail.left -= dt) <= 0) tail = null;
      return side;
    },
  };
}

/** Začiatok pokusu (0, 1, 2): strana náhodne, vietor potom vždy odsúva na ňu, od osi. */
export function startTry(cfg, n, rnd = Math.random) {
  const K = cfg.tries[Math.min(n, cfg.tries.length - 1)], side = rnd() < 0.5 ? -1 : 1;
  return { side, wave: rnd() * Math.PI * 2, d: side * (K.from + (K.to - K.from) * rnd()), vd: 0 };
}

/** Jeden krok odchýlky. o = { attempt, side, wave, d, vd, t }. */
export function drift(cfg, o, level, s, dt) {
  const S = cfg.steer, W = cfg.wind, K = cfg.tries[o.attempt];
  o.vd += (s * S.v - o.vd) * (1 - Math.exp(-dt / S.tau));
  let v = o.vd + o.side * W.levels[level] * K.wind * (1 + W.wave * Math.sin(o.t * W.waveSpeed + o.wave));
  v -= (K.pull + (Math.abs(o.d) <= K.tol ? K.hold : 0)) * o.d;   // 2. pokus: zelený pás drží, 3. pokus: ťahá vždy
  o.d = Math.max(-S.max, Math.min(S.max, o.d + v * dt));
}

export const inGreen = (cfg, o) => Math.abs(o.d) <= cfg.tries[o.attempt].tol;
/** Pri dráhe: dosadne? Posledný pokus vyjde vždy. */
export const lands = (cfg, o) => o.attempt >= cfg.tries.length - 1 || inGreen(cfg, o);

/** Pri dráhe: null = dosadne, inak čo chýbalo ('flaps' | 'gear' | 'center'). Chýbajúca časť má prednosť pred stredom. */
export const verdict = (cfg, o) => (o.attempt >= cfg.tries.length - 1 ? null : !o.out.flaps ? 'flaps' : !o.out.gear ? 'gear' : inGreen(cfg, o) ? null : 'center');

/** Úsmevy letu s odmenou; nad strop by save záznam výplaty zahodil. */
export const withBonus = (smiles, extra, max) => Math.min(max, (smiles || 0) + extra);

/** Úsmevy navyše: prvý pokus a presný stred. */
export function bonus(cfg, o) {
  const R = cfg.reward;
  if (o.attempt > 0) return { smiles: 0, perfect: false };
  const perfect = Math.abs(o.d) <= R.perfectAt;
  return { smiles: R.first + (perfect ? R.perfect : 0), perfect };
}
