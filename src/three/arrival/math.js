// 3D vlajky a výplata po pristátí (H2): čistá geometria bez kreslenia. Rad vlajok a kôpky mincí stoja pred lietadlom na
// domácom stojisku (medzi ním a kamerou), záber sa vyberie pre veľkosť okna. Čísla: data/port/arrival.json.
// Kreslí stage.js, flags.js a coins.js, overuje tests/arrival.test.mjs.
import { GROUND, MIN_HIT, basis, frameShot, hitBox, project } from '../boarding/math.js';
import { frameOf } from '../hall/math.js';

export { GROUND, project };

export function check(cfg) {
  const need = (ok, what) => { if (!ok) throw new Error(`data/port/arrival.json: chýba alebo je zlé "${what}"`); };
  const nums = (o, name, keys) => keys.forEach((k) => need(Number.isFinite(o?.[k]), `${name}.${k}`));
  nums(cfg, 'arrival', ['front']);
  nums(cfg.camera, 'camera', ['yaw', 'pitch']);
  nums(cfg.camera.safe, 'camera.safe', ['top', 'side', 'bottom']);
  nums(cfg.flags, 'flags', ['width', 'height', 'mast', 'gap', 'singleScale', 'hitW', 'wave', 'ripple', 'shade', 'shakeSec', 'shake', 'lowerSec', 'lowered', 'rightSec', 'pulse', 'beatSec', 'confetti', 'confettiPower']);
  need(typeof cfg.flags.greyTint === 'string' && typeof cfg.flags.edge === 'string', 'flags.greyTint');
  need(cfg.flags.mast > cfg.flags.height + 0.6, 'flags.mast');
  Object.entries(cfg.planes || {}).forEach(([id, p]) => {
    nums(p, `planes.${id}`, ['front', 'mast']);
    need(p.top === undefined || Number.isFinite(p.top), `planes.${id}.top`);
    need(p.mast > cfg.flags.height + 0.6, `planes.${id}.mast`);
    if (p.one) nums(p.one, `planes.${id}.one`, ['front', 'mast', 'scale']);
  });
  nums(cfg.winner, 'winner', ['x', 'y', 'height', 'depth']);
  nums(cfg.coins, 'coins', ['radius', 'spread', 'column', 'row', 'stagger', 'hitW', 'hitH', 'pulse', 'numberRoom', 'arc', 'depth', 'endScale']);
  ['edge', 'rimDark', 'rimLight', 'face', 'ring', 'star', 'starSide'].forEach((c) => need(typeof cfg.coins.colors?.[c] === 'string', `coins.colors.${c}`));
  nums(cfg.text, 'text', ['number', 'strokeW', 'numberGap']);
  nums(cfg.budget, 'budget', ['calls', 'reserve', 'triangles']);
  need(Array.isArray(cfg.budget.hide), 'budget.hide');
}

const dirs = (yaw) => ({ right: [Math.cos(yaw), -Math.sin(yaw)], back: [Math.sin(yaw), Math.cos(yaw)] });

/** Obrys lietadla na domácom stojisku (nos na sever, chvost ku kamere): nos, chvost hore a konce krídel. */
export function planePoints(P, stand) {
  const cy = P.gear + P.radius * P.squash, { x, noseZ } = stand, wz = noseZ + P.length * P.wing.at + 2;
  return [[x, cy, noseZ], [x, cy + P.radius + P.fin.height, noseZ + P.length], [x - P.wing.span / 2, cy, wz], [x + P.wing.span / 2, cy, wz]];
}

/** Stred radu pred lietadlom [x, z]. */
export function rowOf(P, stand, cfg) {
  const { back } = dirs(cfg.camera.yaw);
  const front = Math.abs(back[0]) * P.wing.span / 2 + Math.abs(back[1]) * P.length / 2 + cfg.front;
  return [stand.x + back[0] * front, stand.noseZ + P.length / 2 + back[1] * front];
}

/** Bod radu posunutý o s doprava (ako na obrazovke). */
export function along(row, cfg, s) {
  const { right } = dirs(cfg.camera.yaw);
  return [row[0] + right[0] * s, row[1] + right[1] * s];
}

/** Stožiare pre n vlajok zľava doprava: { x, z, mast, w, h }. Jediná vlajka (Bratislava) je väčšia.
 *  Menšie lietadlá majú vlastný odstup, stožiar (a pre jedinú vlajku aj mierku), aby ich vlajky nezakryli (cfg.planes). */
export function flagSlots(P, stand, cfg, n) {
  const F = cfg.flags, plane = cfg.planes?.[P.id];
  const own = { front: cfg.front, mast: F.mast, scale: n === 1 ? F.singleScale : 1, ...(n === 1 ? plane?.one : plane) };
  const k = own.scale, w = F.width * k, row = rowOf(P, stand, { ...cfg, front: own.front });
  return Array.from({ length: n }, (_, i) => {
    const [x, z] = along(row, cfg, (i - (n - 1) / 2) * (w + F.gap) - w / 2);
    return { x, z, mast: own.mast * k, w, h: F.height * k };
  });
}

/** Rohy látky: ľavý horný, pravý horný, ľavý dolný, pravý dolný. width = šírka vlajky (švajčiarska je štvorcová). */
export function clothCorners(slot, cfg, width = slot.w) {
  const { right } = dirs(cfg.camera.yaw), top = slot.mast - 0.2;
  return [[0, 0], [width, 0], [0, slot.h], [width, slot.h]].map(([u, d]) => [slot.x + right[0] * u, top - d, slot.z + right[1] * u]);
}

/** Spustená zlá vlajka (k = 0..1): zíde po stožiari a zmenší sa okolo ľavého dolného rohu, aby nezašla pod názov. */
export function loweredCorners(slot, cfg, corners, k) {
  const drop = k * Math.max(0, slot.mast - 0.2 - slot.h - 0.45), size = 1 + (cfg.flags.lowered - 1) * k;
  const at = corners.map(([x, y, z]) => [x, y - drop, z]), foot = at[2];
  return at.map((p) => p.map((v, m) => foot[m] + (v - foot[m]) * size));
}

const slotPoints = (slot, cfg) => [...clothCorners(slot, cfg), [slot.x, GROUND, slot.z]];

/** Záber vlajok. planes.{id}.top posunie rad štyroch vlajok aj s lietadlom nižšie (jediná vlajka má pod sebou názov). */
export function flagShot(P, stand, cfg, slots, fov, w, h) {
  const top = slots.length > 1 ? cfg.planes?.[P.id]?.top : undefined;
  const camera = top ? { ...cfg.camera, safe: { ...cfg.camera.safe, top } } : cfg.camera;
  return frameShot([...planePoints(P, stand), ...slots.flatMap((s) => slotPoints(s, cfg))], { ...cfg, camera }, fov, w, h);
}

/** Plocha na ťuk vlajky v herných px: látka aj stožiar, aspoň hitW široká. */
export function flagZone(shot, slot, cfg, w, h) {
  const box = hitBox(shot, slotPoints(slot, cfg), w, h);
  return { ...box, w: Math.max(cfg.flags.hitW, box.w) };
}

/** Bod sveta na pixeli (herné px) v hĺbke depth pred kamerou. */
export function atScreen(shot, gx, gy, depth, w, h) {
  const f = frameOf(w, h), b = basis(shot);
  const u = ((f.x + gx * f.k - w / 2) / (h / 2)) * b.tan, v = ((h / 2 - f.y - gy * f.k) / (h / 2)) * b.tan;
  return [0, 1, 2].map((i) => b.pos[i] + (-b.back[i] + b.right[i] * u + b.up[i] * v) * depth);
}

/** Rohy správnej vlajky vpredu uprostred, otočenej ku kamere. aspect = šírka : výška; scale = pulz. */
export function winnerCorners(shot, cfg, aspect, w, h, scale = 1) {
  const W = cfg.winner, gh = W.height * scale, gw = gh * aspect, depth = shot.dist * W.depth;
  return [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, c]) => atScreen(shot, W.x + (a * gw) / 2, W.y + (c * gh) / 2, depth, w, h));
}

/** Miesta mincí jednej kôpky (side −1 = vľavo, 1 = vpravo), po tri v rade ako v ploche. */
export function pileCoins(P, stand, cfg, side, n) {
  const C = cfg.coins, row = rowOf(P, stand, cfg);
  return Array.from({ length: n }, (_, i) => {
    const s = side * C.spread + ((i % 3) - 1) * C.column + (Math.floor(i / 3) % 2) * C.stagger;   // v rade sa nedotýkajú
    const [x, z] = along(row, cfg, s);
    return [x, GROUND + C.radius + Math.floor(i / 3) * C.row, z];
  });
}

/** Najvyššia kôpka (8 mincí) na oboch stranách: podľa nej sa volí záber, aj keď je kôpka len jedna. */
const pileFrame = (P, stand, cfg) => [-1, 1].flatMap((side) => {
  const C = cfg.coins, row = rowOf(P, stand, cfg), top = GROUND + 2 * C.radius + 2 * C.row;
  return [-1, 1].flatMap((e) => {
    const [x, z] = along(row, cfg, side * C.spread + e * (C.column + C.radius) + (e > 0 ? C.stagger : 0));
    return [[x, GROUND, z], [x, top + C.numberRoom, z]];
  });
});

export const coinShot = (P, stand, cfg, fov, w, h) => frameShot([...planePoints(P, stand), ...pileFrame(P, stand, cfg)], cfg, fov, w, h);

/** Bod nad kôpkou, kde visí číslo. */
export function numberPoint(coins, cfg) {
  const mean = (i) => coins.reduce((sum, p) => sum + p[i], 0) / coins.length;
  return [mean(0), Math.max(...coins.map((p) => p[1])) + cfg.coins.radius + cfg.text.numberGap, mean(2)];
}

/** Obdĺžniky mincí na obrazovke v CSS px (kým ležia na kôpke). */
export function coinBoxes(shot, coins, cfg, w, h) {
  const r = cfg.coins.radius, { right } = dirs(cfg.camera.yaw);
  return coins.map(([x, y, z]) => {
    const p = [[x + right[0] * r, y, z + right[1] * r], [x - right[0] * r, y, z - right[1] * r], [x, y + r, z], [x, y - r, z]]
      .map((q) => project(shot, q, w, h));
    const xs = p.map((q) => q.x), ys = p.map((q) => q.y);
    return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  });
}

/** Ikona albumu vľavo dole: B = { size, margin }, coins = obdĺžniky mincí. Najväčšia veľkosť (najviac B.size), pri ktorej
 *  kruh nechá od mincí (kruhov vpísaných do obdĺžnikov) medzeru; keď sa nezmestí ani najmenšia, ostane najmenšia v rohu. */
export function dockSpot(B, coins, h, gap = 6) {
  const free = (size, margin) => {
    const r = size / 2, cx = margin + r, cy = h - margin - r;
    return coins.every((c) => Math.hypot((c.x0 + c.x1) / 2 - cx, (c.y0 + c.y1) / 2 - cy) >= r + Math.max(c.x1 - c.x0, c.y1 - c.y0) / 2 + gap);
  };
  for (const size of [B.size, 96, 84, 72, 64].filter((s) => s <= B.size))
    for (const margin of [B.margin, 8]) if (free(size, margin)) return { size, margin };
  return { size: Math.min(B.size, 64), margin: 8 };
}

/** Plocha na ťuk kôpky v herných px: mince aj číslo, aspoň hitW × hitH. */
export function pileZone(shot, coins, cfg, w, h) {
  const r = cfg.coins.radius, { right } = dirs(cfg.camera.yaw);
  const points = coins.flatMap(([x, y, z]) => [-1, 1].flatMap((e) => [[x + right[0] * e * r, y - r, z + right[1] * e * r], [x + right[0] * e * r, y + r, z + right[1] * e * r]]));
  const box = hitBox(shot, [...points, numberPoint(coins, cfg)], w, h);
  return { ...box, w: Math.max(cfg.coins.hitW, box.w, MIN_HIT), h: Math.max(cfg.coins.hitH, box.h, MIN_HIT) };
}
