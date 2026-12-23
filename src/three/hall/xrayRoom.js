// Pevné diely stanice kontroly (D4): pás, tunel röntgenu, rám veľkej obrazovky a kôš. Súčasť jednej siete
// miestnosti (room.js), žiadne ďalšie vykreslenie. Miesta berie z rozloženia v herných px (xrayMath.js).
import * as THREE from '../three.js';
import { beltPoint, binSpot, planePoint, unit } from './xrayMath.js';

const FRAME = 14;   // okraj okolo obrazovky v herných px

/** Priemet rozloženia do sveta: pás, tunel a jeho výška. X = data/hall/xray.json. */
export function xraySpan(X) {
  const C = X.camera, L = X.layout, at = (gx) => beltPoint(C, L, gx);
  return {
    belt: { x0: at(L.belt.from).x, x1: at(L.belt.to).x, y: C.beltY, z: at(640).z, depth: 2 },
    tunnel: { x0: at(L.tunnel.x).x, x1: at(L.tunnel.x + L.tunnel.w).x, h: C.tunnelTop },
  };
}

function monitor(g, X, pal) {
  const C = X.camera, S = X.layout.screen, [x, y, z] = planePoint(C, S.x + S.w / 2, S.y + S.h / 2, -0.25);
  const u = unit(C, -0.25);
  g.box((S.w + 2 * FRAME) * u, (S.h + 2 * FRAME) * u, 0.3, pal.dark, { x, y, z, rx: -C.pitch });
  g.box((S.w + 2 * FRAME) * u + 0.3, (S.h + 2 * FRAME) * u + 0.3, 0.2, pal.metalDark, { x, y, z: z - 0.15, rx: -C.pitch });
}

function tunnel(g, pal, { belt: B, tunnel: T }) {
  const w = T.x1 - T.x0, mid = (T.x0 + T.x1) / 2, front = B.z + B.depth / 2 + 0.15, back = B.z - B.depth / 2 - 0.15;
  g.box(w, T.h, 0.2, pal.roof, { x: mid, y: T.h / 2, z: front });
  g.box(w, T.h, 0.2, pal.roof, { x: mid, y: T.h / 2, z: back });
  g.box(w, 0.3, front - back + 0.2, pal.roofLight, { x: mid, y: T.h - 0.15, z: (front + back) / 2 });
  for (const x of [T.x0 + 0.1, T.x1 - 0.1]) g.box(0.2, T.h, front - back, pal.roof, { x, y: T.h / 2, z: (front + back) / 2 });
  g.box(w + 0.04, 0.3, 0.06, pal.accent, { x: mid, y: T.h - 0.55, z: front + 0.12 });
  // gumové závesy pri oboch ústiach: za nimi kufor zmizne
  for (const [from, dir] of [[T.x0 + 0.06, 1], [T.x1 - 0.06, -1]]) {
    for (let i = 0; i < 4; i++) g.box(0.2, 2.2, 0.06, pal.dark, { x: from + dir * (0.12 + i * 0.24), y: B.y + 1.1, z: front + 0.13 });
    g.box(1.02, 0.14, 0.1, pal.metalDark, { x: from + dir * 0.48, y: B.y + 2.24, z: front + 0.14 });
  }
}

function belt(g, pal, { belt: B }) {
  const len = B.x1 - B.x0, mid = (B.x0 + B.x1) / 2;
  g.box(len, 0.16, B.depth, pal.metalDark, { x: mid, y: B.y - 0.1, z: B.z });
  for (const s of [-1, 1]) g.box(len, 0.26, 0.14, pal.metal, { x: mid, y: B.y - 0.08, z: B.z + s * (B.depth / 2 + 0.05) });
  for (let x = B.x0 + 0.5; x < B.x1; x += 2.8) g.box(0.28, B.y - 0.2, B.depth - 0.4, pal.metalDark, { x, y: (B.y - 0.2) / 2, z: B.z });
  for (const x of [B.x0, B.x1]) g.cyl(0.2, 0.2, B.depth + 0.25, 12, pal.dark, { x, y: B.y - 0.14, z: B.z, rx: Math.PI / 2 });
}

function bin(g, X, pal) {
  const { x, z, r, h } = binSpot(X);
  g.cyl(r * 0.8, r * 0.96, h, 18, pal.metal, { x, y: h / 2, z, smooth: true });
  g.cyl(r, r, 0.3, 18, pal.metalDark, { x, y: h, z });
  g.cyl(r * 0.84, r * 0.84, 0.32, 18, pal.dark, { x, y: h + 0.01, z });
  g.add(new THREE.TorusGeometry(r * 0.98, 0.1, 6, 20), pal.dark, { x, y: h + 0.15, z, rx: Math.PI / 2 });
  // šípka dole na prednej strane: sem veci padajú
  const front = z + r * 0.92, y = h * 0.52, a = r * 0.5;
  g.box(a * 0.5, a, 0.12, pal.paintYellow, { x, y: y + a * 0.45, z: front });
  for (const s of [-1, 1]) g.box(a * 0.95, a * 0.34, 0.12, pal.paintYellow, { x: x + s * a * 0.3, y: y - a * 0.1, z: front, rz: s * 0.75 });
}

export function xrayStation(g, X, pal) {
  const span = xraySpan(X);
  belt(g, pal, span);
  tunnel(g, pal, span);
  monitor(g, X, pal);
  bin(g, X, pal);
}

/** Priečky na páse kontroly, do siete posuvných priečok (room.js stripeGeometry). */
export function xrayStripes(g, X, pal, step) {
  const { belt: B } = xraySpan(X);
  for (let x = B.x0 + 0.3; x < B.x1 - step; x += step) g.box(0.14, 0.03, B.depth - 0.15, pal.metal, { x, y: B.y, z: B.z });
}
