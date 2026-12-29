// Váženie kufrov (M2), čisté pravidlá bez Phaseru a Three: či sa v lete váži, čo je v kufri, aké je závažie,
// stav váhy a nápoveda. Všetko vychádza zo semienka letu, nič sa neukladá. Čísla: data/hall/weigh.json.
// Overuje tests/weigh.test.mjs. `out[i]` = vec i je vyložená v košíku.
import { rng } from './hallPeople.js';

export const MAX_ITEMS = 5;

/** V dvoch z troch letov (cfg.skip = 3). */
export const weighed = (cfg, seed) => (seed >>> 0) % cfg.skip !== 0;

const sumOf = (list) => list.reduce((a, b) => a + b, 0);
export const inCase = (weights, out) => sumOf(weights.filter((_, i) => !out[i]));
export const stateOf = (weights, target, out) => {
  const sum = inCase(weights, out);
  return sum === target ? 'ok' : sum > target ? 'heavy' : 'light';
};

/**
 * { owner, items: [{ id, w }], target } alebo null (v tomto lete sa neváži). people = počet cestujúcich.
 * Závažie = celý kufor bez 1 až 3 vecí a je ťažšie než najľahšia vec, takže sa dá vybrať aj priveľa.
 */
export function plan(cfg, seed, people) {
  if (!weighed(cfg, seed)) return null;
  const rand = rng((Math.imul((seed >>> 0) ^ 0x51ed270b, 0x2545f491) ^ 0x7e3a) >>> 0);
  const pick = (n) => Math.floor(rand() * n);
  const shuffle = (list) => {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) { const j = pick(i + 1); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  };
  const owner = pick(people);
  const ids = Object.keys(cfg.weights), [lo, hi] = cfg.count;
  for (let tries = 0; tries < 200; tries++) {
    const items = shuffle(ids).slice(0, lo + pick(hi - lo + 1)).map((id) => ({ id, w: cfg.weights[id] }));
    const weights = items.map((o) => o.w);
    if (new Set(weights).size < 2) continue;
    const removed = shuffle(weights).slice(0, 1 + pick(3));
    const target = sumOf(weights) - sumOf(removed);
    if (target > Math.min(...weights)) return { owner, items, target };
  }
  throw new Error('[váha] nevyšlo zadanie');
}

/** Ťuk na vec i → nové out, alebo null (posledná vec v kufri ostáva). */
export function toggle(out, i) {
  if (!out[i] && out.filter((o) => !o).length <= 1) return null;
  return out.map((o, k) => (k === i ? !o : o));
}

/** Ktorú vec ťuknúť, aby sa išlo k rovnováhe najkratšou cestou; -1 = už je. Najprv sa vracia, potom vyberá. */
export function hint(weights, target, out) {
  const n = weights.length;
  let best = null;
  for (let mask = 0; mask < (1 << n) - 1; mask++) {   // bez masky „všetko vonku"
    const goal = weights.map((_, i) => !!(mask & (1 << i)));
    if (inCase(weights, goal) !== target) continue;
    const diff = goal.map((g, i) => (g === !!out[i] ? -1 : i)).filter((i) => i >= 0);
    if (!best || diff.length < best.length) best = diff;
  }
  if (!best || !best.length) return -1;
  return best.find((i) => out[i]) ?? best[0];
}

/** Overí dáta; items = data/hall/items.json. Vyhodí chybu s menom chýbajúcej veci. */
export function check(cfg, items) {
  const need = (ok, what) => { if (!ok) throw new Error(`data/hall/weigh.json: chýba alebo je zlé "${what}"`); };
  const nums = (o, name, keys) => keys.forEach((k) => need(Number.isFinite(o?.[k]), `${name}.${k}`));
  const pair = (v, what) => need(Array.isArray(v) && v.length === 2 && v.every(Number.isFinite), what);
  nums(cfg, 'weigh', ['skip', 'lid']);
  need(cfg.skip >= 1, 'skip');
  pair(cfg.count, 'count');
  need(cfg.count[0] >= 4 && cfg.count[1] <= MAX_ITEMS && cfg.count[0] <= cfg.count[1], 'count');
  need(cfg.size?.length === 3 && cfg.size.every((v) => v > 0), 'size');
  const ids = Object.keys(cfg.weights || {});
  need(ids.length >= cfg.count[1], 'weights');
  ids.forEach((id) => need([1, 2, 3].includes(cfg.weights[id]) && items?.items.some((o) => o.id === id), `weights.${id}`));
  need(new Set(Object.values(cfg.weights)).size === 3, 'weights: váhy 1, 2 aj 3');
  nums(cfg.camera, 'camera', ['x', 'z', 'pitch', 'fov', 'px', 'floor']);
  const L = cfg.layout;
  pair(L?.pivot, 'layout.pivot');
  pair(L.lamp, 'layout.lamp');
  nums(L, 'layout', ['arm', 'tiltMin', 'tiltMax', 'tray']);
  nums(L.case, 'layout.case', ['x', 'y', 'dx', 'dy']);
  nums(L.basket, 'layout.basket', ['x', 'y', 'dx']);
  nums(L.weight, 'layout.weight', ['x']);
  nums(L.owner, 'layout.owner', ['x', 'y', 'h']);
  pair(L.case.slot, 'layout.case.slot');
  pair(L.basket.slot, 'layout.basket.slot');
  nums(cfg.timing, 'timing', ['puffMs', 'panMs', 'flyMs', 'arc', 'settleMs', 'closeMs', 'okMs', 'okMaxMs', 'idleSec']);
  ['post', 'beam', 'cap', 'tray', 'chain', 'inside', 'handle', 'clasp', 'basket', 'basketDark', 'weight', 'weightTop', 'lampOff', 'lampOn']
    .forEach((k) => need(typeof cfg.colors?.[k] === 'string', `colors.${k}`));
}
