// Pohľad zhora pri stavaní (S3): kam postaviť kameru, ako blízko sú miesta a čo je pod prstom.
// Bez DOM a bez stavu; overuje tests/builds.test.mjs. Čísla: data/port/builds.json → view.
import * as THREE from '../three.js';

const v = new THREE.Vector3();
const STEPS = 30;

/** Pôdorys miesta na zemi. */
export function footprint(cfg, s) {
  const [w, d] = s.size ? cfg.sizes[s.size] : [s.w, s.d];
  return { x0: s.x - w / 2, x1: s.x + w / 2, z0: s.z - d / 2, z1: s.z + d / 2 };
}
const corners = (a) => [[a.x0, a.z0], [a.x1, a.z0], [a.x1, a.z1], [a.x0, a.z1]];

/** Kamera ako v camera.js: pozerá od juhu na bod (x, 0, z) zo vzdialenosti d (už s prepočtom na okno). */
export function camera(fov, W, H, { x, z, dist, pitch }) {
  const cam = new THREE.PerspectiveCamera(fov, W / H, 2, 1100);
  cam.position.set(x, Math.sin(pitch) * dist, z + Math.cos(pitch) * dist);
  cam.lookAt(x, 0, z);
  cam.updateMatrixWorld();
  return cam;
}

/** Bod sveta → CSS px. */
export function project(cam, W, H, x, y, z) {
  v.set(x, y, z).project(cam);
  return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H];
}

/** Štyri rohy pôdorysu na obrazovke. */
export const outline = (cam, W, H, box) => corners(box).map(([x, z]) => project(cam, W, H, x, 0, z));

/**
 * Najbližší pohľad { x, z, dist, pitch }, v ktorom sú všetky pôdorysy v okne a stredy miest vo voľnej ploche:
 * top a side = okraj od vrchu a bokov, bottom = koľko dole zaberá polica.
 */
export function frame(cfg, fov, W, H, bottom) {
  const { pitch, top, side, edge } = cfg.view, tan = Math.tan((fov * Math.PI) / 360);
  const feet = cfg.spots.flatMap((s) => corners(footprint(cfg, s)));
  const centres = cfg.spots.map((s) => [s.x, s.z]);
  const pose = { x: 0, z: 0, dist: 0, pitch };
  const fits = (dist) => {
    pose.dist = dist;
    // najprv sa stred obrazu posunie do stredu voľnej plochy
    for (let i = 0; i < STEPS; i++) {
      const cam = camera(fov, W, H, pose), at = feet.map(([x, z]) => project(cam, W, H, x, 0, z));
      const xs = at.map((a) => a[0]), ys = at.map((a) => a[1]), k = (2 * dist * tan) / H;
      pose.x += ((Math.min(...xs) + Math.max(...xs)) / 2 - W / 2) * k;
      pose.z += (((Math.min(...ys) + Math.max(...ys)) / 2 - (top + H - bottom) / 2) * k) / Math.sin(pitch);
    }
    const cam = camera(fov, W, H, pose);
    const inside = (list, sx, y0) => list.every(([x, z]) => {
      const [u, w] = project(cam, W, H, x, 0, z);
      return u >= sx && u <= W - sx && w >= y0 && w <= H - bottom;
    });
    return inside(feet, edge, top - side / 2) && inside(centres, side, top);
  };
  let lo = 50, hi = 800;
  for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (fits(mid)) hi = mid; else lo = mid; }
  fits(hi);
  return { ...pose };
}

/** Najmenší rozostup stredov [x, y] na obrazovke (pre jedno miesto nekonečno). */
export const closest = (list) => list.reduce((min, a, i) => list.slice(i + 1).reduce((m, b) => Math.min(m, Math.hypot(a[0] - b[0], a[1] - b[1])), min), Infinity);

const insidePoly = ([x, y], poly) => poly.reduce((odd, [x1, y1], i) => {
  const [x0, y0] = poly[(i + poly.length - 1) % poly.length];
  return (y1 > y) !== (y0 > y) && x < ((x0 - x1) * (y - y1)) / (y0 - y1) + x1 ? !odd : odd;
}, false);

/**
 * Čo platí pri ťuku počas stavania: vo vnútri krúžku (polomer ring) vždy jeho miesto; inak najbližšie z voľných
 * miest a postavených vecí do r px (veci aj celým pôdorysom).
 */
export const target = (point, free, things, ring, r) => pick(point, free, ring) || pick(point, [...free, ...things], r);

/** Čo je pod prstom: z položiek { at: stred, poly? } tá s najbližším stredom, ktorej kruh r alebo pôdorys ťuk zasiahol. */
export function pick(point, list, r) {
  let best = null, dist = Infinity;
  for (const item of list) {
    const d = Math.hypot(point[0] - item.at[0], point[1] - item.at[1]);
    if (d < dist && (d <= r || (item.poly && insidePoly(point, item.poly)))) { best = item; dist = d; }
  }
  return best;
}
