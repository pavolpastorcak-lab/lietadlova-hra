// Kamera a prevody stanice kontroly (D4), bez Three. Rozloženie je v herných px (data/hall/xray.json → layout);
// kamera má pevné miesto a mení len zorný uhol, takže hracia plocha 1280×800 vyzerá v každom okne rovnako.
// Preto sa svet a herné px prevádzajú priamo (dotyk, kreslenie, robot aj test berú čísla odtiaľto).
import { frameOf, onPlane, project } from './math.js';

/** Kamera stanice pre okno w×h; cfg = xray.json → camera. Tvar rovnaký ako math.fit. */
export function stationCam(cfg, w = 1280, h = 800) {
  const half = Math.tan((cfg.fov * Math.PI) / 360), dist = 400 / half / cfg.px;
  const fov = (Math.atan(half * (h / (800 * frameOf(w, h).k))) * 360) / Math.PI;
  return { tx: cfg.x, ty: ((cfg.floor - 400) / cfg.px) * Math.cos(cfg.pitch), tz: cfg.z, dist, pitch: cfg.pitch, fov };
}

/** Bod v rovine obrazu `lift` jednotiek pred obrazovkou, ktorý hráč vidí na (gx, gy). */
export function planePoint(cfg, gx, gy, lift = 0) {
  const c = stationCam(cfg), s = Math.sin(cfg.pitch), k = Math.cos(cfg.pitch), near = (c.dist - lift) / c.dist;
  const X = ((gx - 640) / cfg.px) * near, Y = ((400 - gy) / cfg.px) * near;
  return [c.tx + X, c.ty + lift * s + Y * k, c.tz + lift * k - Y * s];
}

/** Koľko jednotiek sveta je 1 herný px v tej rovine. */
export const unit = (cfg, lift = 0) => (stationCam(cfg).dist - lift) / stationCam(cfg).dist / cfg.px;

/** Lúč cez (gx, gy) na vodorovnej rovine vo výške Y → { x, z, unit } (unit = jednotiek na herný px v tom bode). */
export function onFloor(cfg, gx, gy, Y = 0) {
  const c = stationCam(cfg), p = onPlane(c, gx, gy, 1280, 800, Y);
  const s = Math.sin(c.pitch), k = Math.cos(c.pitch);
  const depth = -s * (Y - c.ty - c.dist * s) - k * (p.z - c.tz - c.dist * k);
  return { x: p.x, z: p.z, unit: depth / c.dist / cfg.px };
}

/** Body obrysu koša { x, z, r, h } (podstava, veko a lem) v herných px pri okne 1280×800. */
export function binOutline(cfg, { x, z, r, h }) {
  const view = stationCam(cfg), rim = Math.max(r, r * 0.98 + 0.1);
  return [[r * 0.96, 0], [rim, h - 0.15], [rim, h + 0.25]].flatMap(([R, y]) => Array.from({ length: 24 }, (_, i) => {
    const a = (i * Math.PI) / 12;
    return project(view, [x + R * Math.cos(a), y, z + R * Math.sin(a)], 1280, 800);
  }));
}

/**
 * Kôš vo svete tak, aby to, čo z neho vidno, presne vyplnilo layout.bin (tam sa púšťajú veci). Perspektíva ho pri
 * okraji obrazu rozťahuje, preto sa rozmery dopočítajú z obrysu, nie len z bodu na podlahe.
 */
export function binSpot(X) {
  const C = X.camera, B = X.layout.bin, p = onFloor(C, B.x + B.w / 2, B.y + B.h, 0);
  const spot = { x: p.x, z: p.z, r: (B.w / 2) * p.unit, h: (B.h * p.unit) / Math.cos(C.pitch) };
  for (let i = 0; i < 12; i++) {
    const pts = binOutline(C, spot), xs = pts.map((q) => q.x), ys = pts.map((q) => q.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    spot.r *= B.w / (x1 - x0);
    spot.h += (B.h - (y1 - y0)) * p.unit;
    spot.x += (B.x + B.w / 2 - (x0 + x1) / 2) * p.unit;
    spot.z += ((B.y + B.h - y1) * p.unit) / Math.sin(C.pitch) / 2;
  }
  return spot;
}

/** Bod pásu (stred kufra) pod herným x; výška a hĺbka pásu vychádzajú z layout.belt.y. */
export const beltPoint = (cfg, layout, gx) => {
  const z = onFloor(cfg, 640, layout.belt.y, cfg.beltY).z;
  return { x: cfg.x + (gx - 640) * onFloor(cfg, 640, layout.belt.y, cfg.beltY).unit, y: cfg.beltY, z };
};
