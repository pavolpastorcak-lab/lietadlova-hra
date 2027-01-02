// Plaváky hydroplánu (data/port/models.json → floats): dva člnky so vzperami idú do siete trupu (majú tieň, vidno ich
// v lete aj v hangári), kolieska v plavákoch do siete podvozku namiesto troch nôh. Bod 0,0,0 je na zemi, nos je v +Z.
import * as THREE from './three.js';
import { Geo, flatTri } from './geo.js';

const SEG = 12;

/** Vzpera: kváder hrúbky w z bodu a do bodu b v rovine x/y (z ostáva). */
function beam(g, a, b, z, w, color) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  g.box(w, Math.hypot(dx, dy), w * 2, color, { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z, rz: -Math.atan2(dx, dy) });
}

/** F.hull = prierezy plaváka [z, polomer, výška stredu] od predku dozadu; belly = výška brucha trupu, farby z náteru P.livery. */
export function floatBody(g, P, pal) {
  const F = P.floats, c = P.livery, belly = P.gear + P.radius * P.squash * 0.3;
  for (const s of [-1, 1]) {
    const rings = F.hull.map(([z, r, y]) => Array.from({ length: SEG }, (_, j) => {
      const a = (j / SEG) * Math.PI * 2;
      return new THREE.Vector3(s * F.x + Math.sin(a) * r, y + Math.cos(a) * r * F.squash, z);
    }));
    // spodná tretina je kýl vo farbe pásu, zvyšok vo farbe krídla
    g.loft(rings, (i, j) => (j >= SEG * 0.34 && j < SEG * 0.66 ? c.stripe : c.wing), { smooth: true, capStart: true, capEnd: true });
    const deck = F.deck;
    for (const z of F.struts) beam(g, [s * F.x, deck], [s * P.radius * 0.62, belly], z, 0.17, pal.metalDark);
  }
  for (const z of F.struts) beam(g, [-F.x, F.deck - 0.08], [F.x, F.deck - 0.08], z, 0.13, pal.metalDark);
}

/** Spodok a vrch plaváka od počiatku lietadla. */
export const floatSpan = (F) => [Math.min(...F.hull.map(([, r, y]) => y - r * F.squash)), Math.max(...F.hull.map(([, r, y]) => y + r * F.squash))];

/** Polovičná šírka plaváka vo výške h na priereze z (medzi prierezmi sa mení rovno, hull ide od predku dozadu). */
function halfAt(F, z, h) {
  const H = F.hull, i = H.findIndex(([a], k) => k && z >= a - 1e-9);
  const [z0, r0, y0] = H[i - 1], [z1, r1, y1] = H[i], u = (z0 - z) / (z0 - z1);
  const r = r0 + (r1 - r0) * u, v = (h - y0 - (y1 - y0) * u) / (r * F.squash);
  return Math.abs(v) < 1 ? r * Math.sqrt(1 - v * v) : 0;
}

/** Pena tam, kde hladina (výška line od počiatku lietadla) pretína plaváky: tenký svetlý prúžok okolo nich. */
export function floatFoam(P, line, color) {
  const F = P.floats, g = new Geo(), y = line + 0.07, N = 24, W = 0.34, front = F.hull[0][0], back = F.hull.at(-1)[0];
  const cut = Array.from({ length: N + 1 }, (_, i) => front - ((front - back) * i) / N).map((z) => [z, halfAt(F, z, line)]).filter(([, h]) => h > 0);
  const zf = cut[0][0], zb = cut.at(-1)[0];
  for (const s of [-1, 1]) {
    const x = s * F.x, side = (m) => cut.map(([z, h]) => [[x + m * (h - 0.04), z], [x + m * (h + W), z]]);
    const loop = [[[x, zf], [x, zf + W * 1.4]], ...side(1), [[x, zb], [x, zb - W * 2]], ...side(-1).reverse()];   // [vnútorný, vonkajší] bod
    loop.forEach(([a, b], i) => {
      const [c, d] = loop[(i + 1) % loop.length];
      flatTri(g, a, b, d, y, color); flatTri(g, a, d, c, y, color);
    });
  }
  return g.build();
}

/** Kolieska vysunuté z plavákov (obojživelník): F.wheels = polohy z, F.wheel = polomer. */
export function floatWheels(P, pal) {
  const F = P.floats, r = F.wheel, g = new Geo();
  for (const s of [-1, 1]) {
    for (const z of F.wheels) {
      g.box(0.14, r * 1.6, 0.2, pal.metal, { x: s * F.x, y: r * 1.7, z });
      g.cyl(r, r, r * 0.65, 12, pal.dark, { x: s * F.x, y: r, z, rz: Math.PI / 2 });
      g.cyl(r * 0.5, r * 0.5, r * 0.72, 8, pal.hub, { x: s * F.x, y: r, z, rz: Math.PI / 2 });
    }
  }
  return g.build();
}
