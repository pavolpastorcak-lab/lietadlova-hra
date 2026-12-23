// Kontrola kufrov röntgenom (D4), čisté: druhy úloh, obsah kufra zo semienka, náročnosť podľa počtu kontrol
// a pravidlá pustenia. Polohy sú v jednotkách obrazovky (layout.screen), takže po návrate aj v inom okne rovnaké.
// Čísla: data/hall/xray.json, veci: data/hall/items.json. Overuje tests/xray.test.mjs.
import { rng } from './hallPeople.js';
import { shapeOf, extent, visible } from './xrayShapes.js';

export const BAGS = 3;
export const GRID = [3, 3];   // záložné rozloženie bez prekrytia

/** items.json → Map id → { def, shape }. */
export function library(items) {
  return new Map(items.items.map((def) => [def.id, { def, shape: shapeOf(def, items.palette) }]));
}

export const levelFor = (cfg, checks) => cfg.levels.reduce((row, l) => (checks >= l.from ? l : row), cfg.levels[0]);

const mix = (seed, salt) => rng((Math.imul((seed >>> 0) ^ Math.imul(salt, 0x9e3779b1), 0x85ebca6b) ^ salt) >>> 0);

function shuffle(list, rand) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
const between = ([a, b], rand) => a + Math.floor(rand() * (b - a + 1));

/** Druhy troch kufrov letu: prvý vždy 'bad', hľadanie najviac raz, dve 'ok' nikdy po sebe. */
export function kinds(cfg, seed, checks) {
  const row = levelFor(cfg, checks), rand = mix(seed, 1);
  const findAt = row.kinds.includes('find') && rand() < cfg.findChance ? (rand() < 0.5 ? 1 : 2) : -1;
  const out = ['bad'];
  for (let i = 1; i < BAGS; i++) {
    const ok = row.kinds.includes('ok') && rand() < cfg.okChance && out[i - 1] !== 'ok';
    out.push(i === findAt ? 'find' : ok ? 'ok' : 'bad');
  }
  return out;
}

/** Cestujúci (indexy), ktorých kufre idú na kontrolu. */
export const owners = (seed, n) => shuffle(Array.from({ length: n }, (_, i) => i), mix(seed, 2)).slice(0, BAGS);

// Ktoré veci: počet podľa úrovne, pri 'bad' zakázané, pri 'find' hľadaná povolená; od istej úrovne podobná dvojica.
function choose(cfg, lib, kind, row, rand) {
  const all = [...lib.values()].map((v) => v.def);
  const n = between(row.items, rand), bad = kind === 'bad' ? between(row.bad, rand) : 0;
  const fits = (pair) => {
    const b = pair.filter((id) => lib.get(id).def.bad).length;
    return b <= bad && pair.length - b <= n - bad;
  };
  const pair = row.similar ? shuffle(cfg.similar.filter(fits), rand)[0] || [] : [];
  const take = (isBad, count) => {
    const forced = pair.filter((id) => !!lib.get(id).def.bad === isBad);
    const rest = shuffle(all.filter((d) => !!d.bad === isBad && !forced.includes(d.id)).map((d) => d.id), rand);
    return [...forced, ...rest].slice(0, count);
  };
  const ids = [...take(true, bad), ...take(false, n - bad)];
  let target = null;
  if (kind === 'find') {
    const can = ids.filter((id) => lib.get(id).def.find);
    if (can.length) target = can[Math.floor(rand() * can.length)];
    else {
      target = shuffle(all.filter((d) => d.find), rand)[0].id;
      ids[ids.length - 1] = target;
    }
  }
  return { ids: shuffle(ids, rand), target };
}

const mustSee = (lib, target) => (o) => !!lib.get(o.id).def.bad || o.id === target;

/** Spĺňa rozloženie pravidlá úrovne? Zakázaná a hľadaná vec vidno aspoň row.see, ostatné aspoň row.others. */
export function fair(lib, items, target, row) {
  const list = items.map((o) => ({ ...o, shape: lib.get(o.id).shape }));
  const need = mustSee(lib, target);
  return items.every((o, i) => visible(list, i) >= (need(o) ? row.see : row.others));
}

function scatter(cfg, lib, ids, row, rand) {
  const S = cfg.layout.screen;
  return ids.map((id) => {
    const a = (rand() * 2 - 1) * cfg.tilt, e = extent(lib.get(id).shape, a);
    const place = (size, lo, hi) => {
      const room = Math.max(0, size - (hi - lo) - 8), used = room * row.spread;
      return 4 - lo + (room - used) / 2 + rand() * used;
    };
    return { id, x: place(S.w, e.x0, e.x1), y: place(S.h, e.y0, e.y1), a };
  });
}

/** Mriežka bez prekrytia: pravidlá spĺňa vždy (rozmery vecí stráži check). */
export function grid(cfg, lib, ids, rand) {
  const S = cfg.layout.screen, [cols, rows] = GRID, cw = S.w / cols, ch = S.h / rows;
  const cells = shuffle(Array.from({ length: cols * rows }, (_, i) => i), rand);
  return ids.map((id, i) => {
    const { box } = lib.get(id).shape;
    return { id, x: (cells[i] % cols + 0.5) * cw - (box.x0 + box.x1) / 2, y: (Math.floor(cells[i] / cols) + 0.5) * ch - (box.y0 + box.y1) / 2, a: 0 };
  });
}

/** Úloha kufra č. bagNo: { kind, target, items: [{ id, x, y, a }] zdola nahor, fallback }. */
export function bagTask(cfg, lib, seed, bagNo, checks) {
  const row = levelFor(cfg, checks), kind = kinds(cfg, seed, checks)[bagNo], rand = mix(seed, 10 + bagNo);
  const { ids, target } = choose(cfg, lib, kind, row, rand);
  for (let t = 0; t < cfg.tries; t++) {
    const items = scatter(cfg, lib, ids, row, rand);
    if (fair(lib, items, target, row)) return { kind, target, items, fallback: false };
  }
  return { kind, target, items: grid(cfg, lib, ids, rand), fallback: true };
}

/** Celá vec ostane na obrazovke (pustená mimo sa vráti na jej okraj). */
export function clampPose(screen, shape, pose) {
  const e = extent(shape, pose.a);
  return {
    x: Math.min(screen.w - 4 - e.x1, Math.max(4 - e.x0, pose.x)),
    y: Math.min(screen.h - 4 - e.y1, Math.max(4 - e.y0, pose.y)),
  };
}

export const inRect = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

/**
 * Kam šla vec pustená na (x, y) v herných px. Výsledok: 'stay' (ostane na obrazovke, prípadne na okraji),
 * 'binned', 'given' alebo 'mistake' (vráti sa).
 */
export function dropResult(layout, { kind, target }, def, x, y) {
  if (inRect(layout.bin, x, y)) return def.bad ? 'binned' : 'mistake';
  if (kind === 'find' && (inRect(layout.owner, x, y) || inRect(layout.bubble, x, y))) return def.id === target ? 'given' : 'mistake';
  return 'stay';
}

/** Zelené tlačidlo: 'done', alebo 'mistake', kým je v kufri zakázaná vec. */
export const goResult = (lib, items) => (items.some((o) => !o.gone && lib.get(o.id).def.bad) ? 'mistake' : 'done');

/** Čo zakrúžkuje lampa: indexy vecí, alebo 'go' (zelené tlačidlo). */
export function helpTargets(lib, { kind, target }, items) {
  const marked = items.map((o, i) => i).filter((i) => !items[i].gone && (kind === 'find' ? items[i].id === target : lib.get(items[i].id).def.bad));
  return marked.length || kind === 'find' ? marked : ['go'];
}

/** Overí to, bez čoho by sa kontrola nedala zahrať. Vyhodí chybu s menom chýbajúcej veci. */
export function check(cfg, items) {
  const need = (ok, what) => { if (!ok) throw new Error(`data/hall (röntgen): chýba alebo je zlé "${what}"`); };
  const nums = (o, name, keys) => keys.forEach((k) => need(Number.isFinite(o?.[k]), `${name}.${k}`));
  const L = cfg?.layout;
  ['screen', 'bin', 'owner', 'bubble'].forEach((k) => nums(L?.[k], `layout.${k}`, ['x', 'y', 'w', 'h']));
  ['go', 'lamp'].forEach((k) => nums(L[k], `layout.${k}`, ['x', 'y', 'r']));
  nums(L.tunnel, 'layout.tunnel', ['x', 'y', 'w']);
  nums(L.belt, 'layout.belt', ['y', 'from', 'to']);
  need(L.wait?.length === BAGS - 1 && Number.isFinite(L.exit), 'layout.wait/exit');
  nums(cfg.camera, 'camera', ['x', 'z', 'pitch', 'fov', 'px', 'floor', 'beltY', 'tunnelTop', 'lift']);
  nums(cfg, 'xray', ['findChance', 'okChance', 'tilt', 'tries', 'pulseUntil', 'reach', 'rings']);
  nums(cfg.timing, 'timing', ['helpSec', 'helpMistakes', 'goSec', 'idleSec', 'rideMs', 'scanMs', 'backMs', 'shakeMs', 'binMs', 'doneMs']);
  need(items?.items?.length && items.palette, 'items');
  const lib = library(items);
  need(lib.size === items.items.length, 'items: dve veci s rovnakým id');
  const count = (test) => items.items.filter(test).length;
  for (const { shape } of lib.values()) {
    const { x0, x1, y0, y1 } = shape.box;
    need(x1 - x0 <= L.screen.w / GRID[0] - 4 && y1 - y0 <= L.screen.h / GRID[1] - 2 && shape.samples.length > 8, `items.${shape.id}: rozmery`);
  }
  need(cfg.levels?.length && cfg.levels[0].from === 0, 'levels');
  for (const row of cfg.levels) {
    nums(row, 'levels', ['from', 'see', 'others', 'spread']);
    need(row.items?.[0] >= 1 && row.items[1] >= row.items[0] && row.items[1] <= GRID[0] * GRID[1], 'levels.items');
    need(row.bad?.[0] >= 1 && row.bad[1] >= row.bad[0] && row.bad[1] <= count((d) => d.bad), 'levels.bad');
    need(count((d) => !d.bad) >= row.items[1], 'levels: málo povolených vecí');
    need(row.kinds?.includes('bad'), 'levels.kinds');
  }
  need(count((d) => d.find && !d.bad) > 0, 'items: nič na hľadanie');
  need(cfg.similar?.every((p) => p.length === 2 && p.every((id) => lib.has(id))), 'similar');
}
