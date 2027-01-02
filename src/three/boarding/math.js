// Nástup vonku (D5): čistá geometria bez kreslenia: dvere, schody, cesta cestujúcich, chôdza v čase a záber kamery.
// Kreslí three/boarding/view.js, hrá scenes/Boarding.js, overuje tests/boarding.test.mjs. Čísla: data/port/boarding.json.
import { bodySurface } from '../plane.js';
import { frameOf } from '../hall/math.js';
import { clamp, lerp } from '../util.js';

export const GROUND = 0.12;   // betón stojiska (three/hero.js)
export const MIN_HIT = 96;    // ako systems/input.js, v herných px

export function check(cfg) {
  const need = (ok, what) => { if (!ok) throw new Error(`data/port/boarding.json: chýba alebo je zlé "${what}"`); };
  const nums = (o, name, keys) => keys.forEach((k) => need(Number.isFinite(o?.[k]), `${name}.${k}`));
  nums(cfg, 'boarding', ['figure', 'night']);
  nums(cfg.walk, 'walk', ['speed', 'stairSpeed', 'openSec', 'maxGap', 'enterLen', 'smileLen']);
  need(cfg.walk.speed > 0 && cfg.walk.stairSpeed > 0 && cfg.walk.limit?.length, 'walk.limit');
  nums(cfg.camera, 'camera', ['yaw', 'pitch']);
  nums(cfg.camera.safe, 'camera.safe', ['top', 'side', 'bottom']);
  nums(cfg.stairs, 'stairs', ['rise', 'landing', 'width', 'rail']);
  nums(cfg.gate, 'gate', ['x', 'z', 'w', 'h']);
  nums(cfg.flag, 'flag', ['x', 'z', 'mast', 'height']);
  nums(cfg.snap, 'snap', ['px', 'world']);
  nums(cfg.times, 'times', ['dockMs', 'doorSec', 'leaveSec', 'afterSec']);
  for (const id of ['vrabcek', 'lastovicka', 'albatros', 'kacica']) {
    const p = cfg.planes?.[id];
    need(p?.park?.length === 2 && Array.isArray(p.way) && p.zone?.dz?.length === 2, `planes.${id}`);
  }
}

/** P = model lietadla (data/port/models.json), stand = layout.stand, floor = výška, na ktorej lietadlo sedí (na vode
 *  je ponorené). Dvere vo svete: x, z, prah a horný okraj. */
export function doorOf(P, stand, cfg, floor = GROUND) {
  const surf = bodySurface(P);
  const t = cfg.planes[P.id].doorT ?? P.door;
  const home = { x: stand.x, z: stand.noseZ + P.length * (P.wing.at + 0.07) };
  const at = surf(t, 1.42);   // lietadlo stojí otočené o pol kruhu: jeho +X je na západ
  return { t, home, x: home.x - at.x, z: home.z - at.z, sill: floor + surf(t, 1.86).y, top: floor + surf(t, 1.05).y };
}

/** Schody pristavené k dverám: end = horný okraj plošiny, foot = päta; stúpajú na východ (+x). */
export function stairsOf(door, cfg) {
  const s = cfg.stairs, end = door.x - 0.05, run = s.rise * (door.sill - GROUND);
  return { end, z: door.z, run, landing: s.landing, width: s.width, rail: s.rail, sill: door.sill, foot: end - s.landing - run };
}

export const HOME_OFF = { dx: 0, dz: 0 };
export const parkOf = (P, cfg) => ({ dx: cfg.planes[P.id].park[0], dz: cfg.planes[P.id].park[1] });

/** Obrys schodov posunutých o off od dverí. */
export function stairsPoints(st, off = HOME_OFF) {
  const a = st.foot + off.dx, b = st.end - st.landing + off.dx, c = st.end + off.dx, top = st.sill + st.rail;
  return [-1, 1].flatMap((s) => {
    const z = st.z + off.dz + s * st.width / 2;
    return [[a, GROUND, z], [a, GROUND + st.rail, z], [b, top, z], [c, top, z], [c, GROUND, z]];
  });
}

/** Kam sa dajú schody dotiahnuť: nikdy za dvere (na východ) a bokom len tam, kde nie je krídlo ani motor. */
export const clampDrag = (off, zone) => ({ dx: clamp(off.dx, zone.dx, 0), dz: clamp(off.dz, zone.dz[0], zone.dz[1]) });

/** Cesta od brány dovnútra: body [x, y, z], od indexu foot sa ide po schodoch. */
export function pathOf(P, door, st, cfg) {
  const g = cfg.gate;
  const way = cfg.planes[P.id].way.map(([dx, dz]) => [door.x + dx, GROUND, door.z + dz]);
  const pts = [[g.x, GROUND, g.z - 1.1], [g.x, GROUND, g.z + 1.4], ...way, [st.foot - 1, GROUND, door.z],
    [st.foot, GROUND, door.z], [st.end - st.landing, st.sill, door.z], [door.x + 0.15, st.sill, door.z]];
  return { pts, foot: pts.length - 3, walk: cfg.planes[P.id].walk };   // walk = vlastné tempo lietadla (dlhšia cesta k dverám)
}

/** Najdlhší nástup pre n ľudí (s), medzi bodmi z dát priamo úmerne. */
export function limitFor(n, table) {
  const [first, last] = [table[0], table[table.length - 1]];
  if (n <= first[0]) return first[1];
  if (n >= last[0]) return last[1];
  const i = table.findIndex(([count]) => count >= n), [a, b] = [table[i - 1], table[i]];
  return lerp(a[1], b[1], (n - a[0]) / (b[0] - a[0]));
}

/** Časový plán: jeden prejde cestu za one sekúnd, ďalší štartujú po gap. total ≤ limit. */
export function walkPlan(path, n, base) {
  const walk = { ...base, ...path.walk };
  const segs = [];
  let length = 0, one = 0;
  for (let i = 0; i + 1 < path.pts.length; i++) {
    const a = path.pts[i], b = path.pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const speed = i >= path.foot ? walk.stairSpeed : walk.speed;
    segs.push({ a, b, len, speed, from: length, at: one });
    length += len;
    one += len / speed;
  }
  const limit = limitFor(n, walk.limit);
  const gap = n > 1 ? clamp((limit - walk.openSec - one) / (n - 1), 0, walk.maxGap) : 0;
  return { segs, length, one, gap, start: walk.openSec, total: walk.openSec + one + gap * (n - 1), limit };
}

/** Kde je po u sekundách chôdze: { x, y, z, yaw, done (prejdené), left (ostáva) }, null mimo cesty. */
export function poseAt(plan, u) {
  if (u < 0 || u >= plan.one) return null;
  const s = plan.segs.findLast((x) => x.at <= u) || plan.segs[0];
  const done = (u - s.at) * s.speed, f = done / s.len;
  return {
    x: lerp(s.a[0], s.b[0], f), y: lerp(s.a[1], s.b[1], f), z: lerp(s.a[2], s.b[2], f),
    yaw: Math.atan2(s.b[0] - s.a[0], s.b[2] - s.a[2]), done: s.from + done, left: plan.length - s.from - done,
  };
}

// Kamera ako three/camera.js: pozerá na cieľ (x, y, z) zo vzdialenosti dist pod uhlami yaw a pitch.
export function basis({ x, y, z, dist, yaw, pitch, fov }) {
  const cp = Math.cos(pitch), back = [Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp];
  const right = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const up = [-Math.sin(yaw) * Math.sin(pitch), cp, -Math.cos(yaw) * Math.sin(pitch)];
  return { pos: [x + back[0] * dist, y + back[1] * dist, z + back[2] * dist], back, right, up, tan: Math.tan((fov * Math.PI) / 360) };
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Bod sveta → pixely okna. */
export function project(shot, p, w, h) {
  const b = basis(shot), d = [p[0] - b.pos[0], p[1] - b.pos[1], p[2] - b.pos[2]];
  const f = h / 2 / b.tan / Math.max(0.1, -dot(d, b.back));
  return { x: w / 2 + dot(d, b.right) * f, y: h / 2 - dot(d, b.up) * f };
}

export function screenBox(shot, pts, w, h) {
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const p of pts) {
    const s = project(shot, p, w, h);
    box.x0 = Math.min(box.x0, s.x); box.x1 = Math.max(box.x1, s.x);
    box.y0 = Math.min(box.y0, s.y); box.y1 = Math.max(box.y1, s.y);
  }
  return box;
}

/** Plocha na dotyk v herných px (stred a rozmer), aspoň MIN_HIT. */
export function hitBox(shot, pts, w, h) {
  const b = screenBox(shot, pts, w, h), f = frameOf(w, h);
  return {
    x: ((b.x0 + b.x1) / 2 - f.x) / f.k, y: ((b.y0 + b.y1) / 2 - f.y) / f.k,
    w: Math.max(MIN_HIT, (b.x1 - b.x0) / f.k), h: Math.max(MIN_HIT, (b.y1 - b.y0) / f.k),
  };
}

export const inBox = (z, x, y) => Math.abs(x - z.x) <= z.w / 2 && Math.abs(y - z.y) <= z.h / 2;

export const gatePoints = (g) => [-1, 1].flatMap((s) => [[g.x + s * g.w / 2, GROUND, g.z], [g.x + s * g.w / 2, g.h, g.z]]);
export const gateTop = (g) => [g.x, g.h + 2, g.z];   // šípka nad bránou

/** Vlajka na malom stožiari: látka sa otáča ku kamere, teda vedie po obrazovke doprava. */
export function flagPoints(f, yaw, aspect = 1.6) {
  const len = f.height * aspect, rx = Math.cos(yaw) * len, rz = -Math.sin(yaw) * len;
  return [[f.x, f.mast, f.z], [f.x + rx, f.mast, f.z + rz], [f.x, f.mast - f.height - 0.2, f.z], [f.x + rx, f.mast - f.height - 0.2, f.z + rz]];
}

/** Všetko, čo musí byť vidno: schody zaparkované aj pristavené, brána, vlajka a predok lietadla. */
export function shotPoints(P, door, st, cfg) {
  const cy = P.gear + P.radius * P.squash, z0 = P.length * (P.wing.at + 0.07);
  return [
    ...stairsPoints(st), ...stairsPoints(st, parkOf(P, cfg)), ...gatePoints(cfg.gate), gateTop(cfg.gate),
    ...flagPoints(cfg.flag, cfg.camera.yaw),
    [door.home.x, cy, door.home.z - z0], [door.home.x - P.radius, cy + P.radius * P.squash, door.z + 2 + P.length * 0.22],
  ];
}

/** Najbližší záber, v ktorom sa všetky body zmestia do voľnej plochy okna a sú v nej vystredené. */
export function frameShot(points, cfg, fov, w, h) {
  const { yaw, pitch, safe } = cfg.camera, f = frameOf(w, h);
  const area = { x0: safe.side * f.k, y0: f.y + safe.top * f.k, x1: w - safe.side * f.k, y1: h - safe.bottom * f.k };
  const mid = [0, 1, 2].map((i) => (Math.min(...points.map((p) => p[i])) + Math.max(...points.map((p) => p[i]))) / 2);
  const shot = { x: 0, y: 0, z: 0, dist: 0, yaw, pitch, fov };
  const place = (dist) => {
    Object.assign(shot, { x: mid[0], y: mid[1], z: mid[2], dist });
    for (let i = 0; i < 8; i++) {   // posun cieľa po rovine obrazu, kým obrys nesedí v strede plochy
      const box = screenBox(shot, points, w, h), b = basis(shot), per = (dist * b.tan) / (h / 2);
      const dx = (box.x0 + box.x1 - area.x0 - area.x1) / 2 * per, dy = (box.y0 + box.y1 - area.y0 - area.y1) / 2 * per;
      shot.x += b.right[0] * dx - b.up[0] * dy;
      shot.y -= b.up[1] * dy;
      shot.z += b.right[2] * dx - b.up[2] * dy;
    }
    const box = screenBox(shot, points, w, h);
    return box.x0 >= area.x0 - 0.5 && box.y0 >= area.y0 - 0.5 && box.x1 <= area.x1 + 0.5 && box.y1 <= area.y1 + 0.5;
  };
  let near = 8, far = 400;
  for (let i = 0; i < 24; i++) {
    const m = (near + far) / 2;
    if (place(m)) far = m; else near = m;
  }
  place(far);
  return { ...shot };
}

/** Bod vodorovnej roviny vo výške y (betón = 0) pod pixelom okna (sx, sy) → [x, z]. */
export function groundAt(shot, sx, sy, w, h, y = 0) {
  const b = basis(shot), u = ((sx - w / 2) / (h / 2)) * b.tan, v = ((h / 2 - sy) / (h / 2)) * b.tan;
  const dir = [0, 1, 2].map((i) => -b.back[i] + b.right[i] * u + b.up[i] * v);
  const t = (y - b.pos[1]) / Math.min(dir[1], -0.05);
  return [b.pos[0] + dir[0] * t, b.pos[2] + dir[2] * t];
}

/**
 * Cestujúci č. i po u sekundách od ťuku na bránu: kde stojí a ako vyzerá, null = ešte je v termináli alebo už v lietadle.
 * figure = mierka postavy, camYaw = natočenie kamery (vo dverách sa otočí za ňou a usmeje).
 */
export function actorAt(plan, i, u, walk, figure, camYaw) {
  const p = poseAt(plan, u - plan.start - i * plan.gap);
  if (!p) return null;
  const out = clamp(p.done / 1.2, 0, 1), inn = clamp(p.left / walk.enterLen, 0, 1);
  const size = figure * lerp(0.6, 1, out) * lerp(0.45, 1, inn);   // z brány vyrastie, do dverí sa zmenší
  const near = clamp((walk.smileLen - p.left) / 0.6, 0, 1);
  const turn = Math.atan2(Math.sin(camYaw - p.yaw), Math.cos(camYaw - p.yaw));
  const step = Math.sin(p.done * 3.4);
  return { x: p.x, y: p.y + Math.abs(step) * 0.09, z: p.z, floor: p.y, yaw: p.yaw + turn * 0.6 * near, roll: step * 0.06, size, smile: near > 0.3 };
}
