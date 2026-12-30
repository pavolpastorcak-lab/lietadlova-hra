// Výpočty 3D letu bez Three: herné px ↔ svet, zábery kamery, premietanie a posun vecí na okraji obrazovky.
// Herná rovina je z = 0, 1 px = 0,1 jednotky, stred plochy (640, 400) = (0, 0, 0), letí sa na +x. Testy: tests/flight3d.test.mjs.
export const U = 0.1;
const W = 1280, H = 800, RAD = Math.PI / 180;

export const toWorld = (x, y) => ({ x: (x - W / 2) * U, y: (H / 2 - y) * U });
export const toPx = (x, y) => ({ x: W / 2 + x / U, y: H / 2 - y / U });

/** Okno v herných px: k = CSS px na herný px, halfW a halfH = polovica viditeľnej plochy (širšie okno ukáže viac). */
export function windowOf(w, h) {
  const k = Math.min(w / W, h / H);
  return { w, h, k, halfW: w / k / 2, halfH: h / k / 2 };
}

/** Zvislý zorný uhol, pri ktorom má herná rovina presne herné px. */
export const fovOf = (win, dist) => (2 * Math.atan((win.halfH * U) / dist)) / RAD;

// Záber = { x, y, z (cieľ), yaw, pitch (uhly okolo cieľa), dist, shift (posun obrazu v jednotkách hernej roviny) }.
// yaw 0 = zboku (kamera na +z), 90° = zozadu (kamera na −x). Prechod medzi zábermi = prechod medzi číslami.
/** Zboku: kolmo na hernú rovinu, aby bol prevod px presný; výška kamery určuje, ako veľmi vidno krajinu zhora. */
export const sideShot = ({ dist, height }) => ({ x: 0, y: height, z: 0, yaw: 0, pitch: 0, dist, shift: -height });
export function rearShot({ rear: r }, plane) {
  const p = toWorld(plane.x, plane.y);
  return { x: p.x + r.ahead, y: p.y + r.up, z: 0, yaw: r.yaw * RAD, pitch: r.pitch * RAD, dist: r.dist, shift: 0 };
}
export const mixShot = (a, b, t) => Object.fromEntries(Object.keys(a).map((k) => [k, a[k] + (b[k] - a[k]) * t]));

export function basis(s) {
  const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), cp = Math.cos(s.pitch), sp = Math.sin(s.pitch);
  return {
    pos: [s.x - sy * cp * s.dist, s.y + sp * s.dist, s.z + cy * cp * s.dist],
    fwd: [sy * cp, -sp, -cy * cp], right: [cy, 0, sy], up: [sy * sp, cp, -cy * sp],
  };
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Bod sveta → herné px na obrazovke. base = vzdialenosť, pre ktorú platí zorný uhol (camera.dist). */
export function project(shot, base, [x, y, z]) {
  const b = basis(shot), d = [x - b.pos[0], y - b.pos[1], z - b.pos[2]], depth = dot(d, b.fwd), f = base / depth / U;
  return { x: W / 2 + dot(d, b.right) * f, y: H / 2 - dot(d, b.up) * f + shot.shift / U, depth };
}

/** Opačne pre ľubovoľný záber: herné px na obrazovke → bod vo svete v rovine x = plane (lietadlo zozadu a jeho hviezdy). */
export function onPlane(shot, base, px, py, plane) {
  const b = basis(shot), a = ((px - W / 2) * U) / base, c = ((H / 2 + shot.shift / U - py) * U) / base;
  const dir = b.fwd.map((v, i) => v + b.right[i] * a + b.up[i] * c), t = (plane - b.pos[0]) / dir[0];
  return b.pos.map((v, i) => v + dir[i] * t);
}

/** Opačne pre záber zboku: herné px → bod v hĺbke z. */
export function unproject(shot, base, px, py, z) {
  const f = ((base - z) / base) * U;
  return { x: (px - W / 2) * f, y: shot.y - (py - H / 2 - shot.shift / U) * f, z };
}

// Okraje: pravidlá predmet vytvoria na x 1400 a zahodia na −200, čo je v širokom okne vidno. Obraz sa preto vpravo posunie
// ďalej za okraj a do x `from` sa plynulo zrovná s pravidlami; vľavo letí ďalej, kým nezmizne. size = { w, depth } v px.
const reach = (win, size) => win.halfW * (1 + (size.depth / 2) * (U / 120)) + size.w / 2;

// margin = rezerva: prvý krok vec posunie skôr, než sa prvýkrát nakreslí (aj pri 30 snímkach/s).
/** Sklon posunu pre toto okno a veľkosť predmetu (0 = netreba). */
export function edgeSlope(win, size, edge, spawnX) {
  const need = W / 2 + reach(win, size) + edge.margin - spawnX;
  return Math.max(0, need) / (spawnX - edge.from - edge.ramp / 2);
}

export function edgeShift(x, slope, edge) {
  const d = x - edge.from;
  if (d <= 0 || !slope) return 0;
  return slope * (d < edge.ramp ? (d * d) / (2 * edge.ramp) : d - edge.ramp / 2);
}

/** Je obraz so stredom x (px) celý mimo okna? */
export const outside = (x, win, size) => Math.abs(x - W / 2) >= reach(win, size);

/** Mraky pozadia v herných px: { x, y, w, h, u }; spodok je nad pásom, v ktorom lieta lietadlo. */
export function skyClouds(c, rnd) {
  return Array.from({ length: c.count }, (_, i) => {
    const w = c.w[0] + (c.w[1] - c.w[0]) * rnd(i * 3), h = c.h * (0.8 + 0.2 * rnd(i * 3 + 1));
    return { x: ((i + 0.6 * rnd(i * 3 + 2)) / c.count), y: c.bottom - h / 2 - 14 * rnd(i * 3 + 1), w, h };
  });
}
