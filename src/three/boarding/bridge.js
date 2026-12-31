// Tvary nástupného rukáva (K1). Chodba od terminálu a rotunda sú tie isté ako pri stojacom moste (fixedGeo) a
// koruna podoby tiež (bridgeCrown), aby to bola na pohľad tá istá stavba. Pridaná je zelená brána na rotunde a
// pohyblivé rameno s kabínou: zadná stena s oknami, predná strana (ku kamere) otvorená so stĺpikmi.
// Poloha a rozmery: three/boarding/way.js. Všetko ide do materiálu sveta (farby vo vrcholoch).
import { Geo } from '../geo.js';
import { fixedGeo } from '../bridge.js';
import { merge } from '../build/layer.js';
import { bridgeCrown } from '../build/models.js';
import { HOME_OFF } from './math.js';
import { ROTUNDA, floorAt, poseOf } from './way.js';

const LIT = 0.35, OWN = 2;   // nočné prisvietenie; 2 = svieti vlastnou farbou
const PANEL = 0.6;           // spodný pás prednej steny

// Zelená brána s tmavým vnútrom: rovnaká farba ako brána pri schodoch, vystupuje z rotundy.
function portal(g, pal, gate) {
  const { w, h, color } = gate;
  g.at(gate.x, gate.y, gate.z, gate.ry, () => {
    for (const s of [-1, 1]) {
      g.box(0.6, h, 0.8, color, { x: s * (w / 2 - 0.3), y: h / 2, glow: OWN });
      g.box(0.2, h, 1.5, color, { x: s * (w / 2 - 0.1), y: h / 2, z: -0.7, glow: OWN });
    }
    g.box(w, 0.65, 0.85, color, { y: h - 0.32, glow: OWN });
    g.slab(w + 0.7, 0.3, 1.8, 0.08, pal.trim, { y: h, z: 0.2, glow: LIT });
    g.box(w - 1.1, h - 0.6, 0.1, pal.dark, { y: (h - 0.6) / 2, z: -0.05 });
    g.box(w + 0.3, 0.3, 1.5, pal.wallShade, { y: -0.17, z: -0.2, glow: LIT });
    g.box(w - 1.2, 0.06, 0.9, color, { y: 0.01, z: 0.15, glow: LIT });
  });
}

// Rad svetiel nad bránou (3. podoba).
function lights(g, pal, gate) {
  g.at(gate.x, gate.y, gate.z, gate.ry, () => {
    for (let k = -2; k <= 2; k++) g.box(0.38, 0.34, 0.38, pal.lamp, { x: k * 0.8, y: gate.h + 0.45, z: 0.9, glow: 2 });
  });
}

/** Nehybná časť rukáva: chodba od terminálu, rotunda, brána a koruna podoby. L = data/port/layout.json. */
export function baseGeo(way, L, pal) {
  const B = way.pivot, extra = new Geo();
  portal(extra, pal, way.gate);
  // Koruna ako na stojacom moste, kužeľ nižší, nech šípka nad bránou nezanikne. Lampy a rameno by stáli pri vlajke.
  if (way.tier > 1) bridgeCrown(extra, pal, L.bridge, way.tier, { cone: [2.3, 1.2], lamps: [], arm: 0 });
  if (way.tier > 2) lights(extra, pal, way.gate);
  const parts = [fixedGeo(L, pal).build().translate(B.x, 0, B.z), extra.build()];
  const all = merge(parts);
  parts.forEach((p) => p.dispose());
  return all;
}

// Jeden diel ramena od d0 po d1 (vzdialenosť od otočného bodu), podlaha stúpa alebo klesá. Počet tvarov je stály,
// aby sa sieť dala pri ťahaní prepisovať na mieste.
function segment(g, pal, way, len, d0, d1, w) {
  const H = way.dim.height, y0 = floorAt(way, len, d0), y1 = floorAt(way, len, d1);
  const pitch = Math.atan2(y1 - y0, d1 - d0), long = Math.hypot(d1 - d0, y1 - y0), z = (d0 + d1) / 2;
  const bar = (bw, bh, x, dy, color, glow = LIT, cut = 0) => g.box(bw, bh, long - cut, color, { x, y: (y0 + y1) / 2 + dy, z, rx: -pitch, glow });
  const front = -(w / 2 - 0.08), back = w / 2 - 0.08;
  bar(w, 0.25, 0, -0.125, pal.wallShade);
  bar(w + 0.14, 0.25, 0, H + 0.12, pal.roof);
  bar(0.16, H, back, H / 2, pal.wall);
  bar(0.2, 1.15, back, 1.75, pal.glass, 0.85, 0.5);
  bar(0.16, PANEL, front, PANEL / 2, pal.wall);
  bar(0.2, 0.24, front, 0.02, pal.accent);
  bar(0.16, 0.14, front, H - 0.07, pal.wall);
  for (const d of [d0 + 0.1, (d0 + d1) / 2, d1 - 0.1]) {
    g.box(0.16, H - PANEL, 0.16, pal.wall, { x: front, y: floorAt(way, len, d) + PANEL + (H - PANEL) / 2, z: d, glow: LIT });
  }
  g.box(w + 0.24, 0.24, 0.3, pal.metalDark, { y: y0 + H + 0.14, z: d0 + 0.15 });   // obruč na spoji
}

// Kabína: podlaha vo výške prahu, miestne +z k dverám, otvorená strana -x (ku kamere). Pod ňou noha s kolesami.
function cabin(g, pal, way, q) {
  const { height: H, cabin: long, width } = way.dim, w = width + 0.3, half = long / 2, y = way.sill;
  // Pristavená kabína stojí šikmo k ramenu a chodba do nej vchádza cez zadnú stenu: tá sa skráti k dverám.
  const back = long - (long - 0.4) * Math.min(1, Math.abs(q.turn - q.yaw) / 0.8), mid = half - back / 2;
  g.at(q.x, 0, q.z, q.turn, () => {
    g.box(w, 0.25, long, pal.wallShade, { y: y - 0.125, glow: LIT });
    g.box(w + 0.2, 0.3, long + 0.1, pal.roof, { y: y + H + 0.14, glow: LIT });
    g.box(0.18, H, back, pal.wall, { x: w / 2 - 0.09, y: y + H / 2, z: mid, glow: LIT });
    g.box(0.22, 1.15, Math.max(0.1, back - 0.7), pal.glass, { x: w / 2 - 0.09, y: y + 1.75, z: mid, glow: 0.85 });
    g.box(0.18, PANEL, long, pal.wall, { x: -(w / 2 - 0.09), y: y + PANEL / 2, glow: LIT });
    g.box(0.22, 0.24, long, pal.accent, { x: -(w / 2 - 0.09), y: y + 0.02, glow: LIT });
    for (const s of [-1, 1]) g.box(0.2, H - PANEL, 0.2, pal.wall, { x: -(w / 2 - 0.1), y: y + PANEL + (H - PANEL) / 2, z: s * (half - 0.1), glow: LIT });
    // manžeta, ktorá sa pritlačí k trupu
    g.box(w + 0.1, 0.35, 0.35, pal.dark, { y: y + H - 0.12, z: half + 0.05 });
    g.box(0.3, H, 0.35, pal.dark, { x: w / 2 - 0.1, y: y + H / 2, z: half + 0.05 });
    g.box(0.12, H, 0.3, pal.dark, { x: -(w / 2 - 0.02), y: y + H / 2, z: half + 0.05 });
    const leg = y - 0.55;
    for (const s of [-1, 1]) {
      g.box(0.26, leg, 0.26, pal.metal, { x: s * 0.85, y: 0.55 + leg / 2 - 0.2, z: -0.3 });
      g.cyl(0.45, 0.45, 0.4, 10, pal.dark, { x: s * 0.85, y: 0.45, z: -0.3, rz: Math.PI / 2 });
    }
    g.box(1.9, 0.2, 0.26, pal.metalDark, { y: 0.55, z: -0.3 });
  });
}

/** Rameno a kabína pri posune off od dverí (jedna sieť). */
export function armGeo(way, off, pal) {
  const g = new Geo(), q = poseOf(way, off), half = way.dim.cabin / 2;
  const from = ROTUNDA - 0.1, to = q.len - half + 0.1, long = to - from;
  g.at(way.pivot.x, 0, way.pivot.z, q.yaw, () => {
    segment(g, pal, way, q.len, from, from + long * 0.6, way.dim.width - 0.2);
    segment(g, pal, way, q.len, from + long * 0.45, to, way.dim.width);
  });
  cabin(g, pal, way, q);
  return g;
}

/** Žltý obrys: kam kabínu dotiahnuť. */
export function ghostGeo(way, pal) {
  const g = new Geo();
  cabin(g, pal, way, poseOf(way, HOME_OFF));
  return g.build();
}

/** Farby rukáva: paleta miesta, v cudzine s farbami jeho terminálu (K4), aby sedel so stojacim. */
export const bridgePal = (place, base) => ({ ...(place?.pal || base), ...place?.terminal?.pal });

/** Všetky siete naraz ešte pred vstupom do záberu: chyba tu = schody, nie pokazená scéna. */
export const bridgeParts = (way, L, pal) => ({
  base: baseGeo(way, L, pal), arm: armGeo(way, way.park, pal).build(), ghost: ghostGeo(way, pal),
});
