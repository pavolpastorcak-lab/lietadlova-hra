// Terminál, veža, hangár. Každá budova je samostatná sieť okolo svojho stredu, aby vedela nadskočiť.
import * as THREE from './three.js';
import { Geo } from './geo.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const GLOW = 0.85;

/** Oblúková strecha: prierez v rovine YZ potiahnutý pozdĺž X. pts = [[z, y], ...] horná hrana spredu dozadu. */
function vault(g, w, pts, t, color, o = {}) {
  const ring = (x) => [
    ...pts.map(([z, y]) => V(x, y + t, z)),
    ...pts.slice().reverse().map(([z, y]) => V(x, y, z)),
  ];
  return g.loft([ring(-w / 2), ring(w / 2)], color, { capStart: false, capEnd: false, flip: true, ...o });
}

function windows(g, x0, x1, n, y, h, z, dz, pal, o = {}) {
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    g.box(w - (o.gap ?? 0.35), h, 0.16, pal.glass, { x: x0 + w * (i + 0.5), y: y + h / 2, z: z + dz * 0.06, glow: GLOW });
  }
}

/** Malý znak lietadla z obdĺžnikov (namiesto nápisu). */
function planeIcon(g, x, y, z, s, color, ry = 0) {
  g.at(x, y, z, ry, () => {
    const o = { glow: 2 };
    g.box(0.5 * s, 3.2 * s, 0.2, color, o);
    g.box(3.1 * s, 0.62 * s, 0.2, color, { y: 0.15 * s, ...o });
    g.box(1.3 * s, 0.4 * s, 0.2, color, { y: -1.25 * s, ...o });
    g.cyl(0.25 * s, 0.25 * s, 0.2, 10, color, { y: 1.6 * s, rx: Math.PI / 2, ...o });
  });
}

export function terminal(L, pal) {
  const g = new Geo();
  const { width: W, depth: D } = L.terminal;
  const f = D / 2;
  // Podnož a dve krídla
  g.slab(W + 1.6, 0.35, D + 1.6, 0.12, pal.concrete);
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 8);
    g.slab(16, 5.6, D - 2, 0.35, pal.wall, { x, y: 0.3 });
    g.slab(16.6, 0.55, D - 1.4, 0.2, pal.roof, { x, y: 5.8 });
    windows(g, x - 7.2, x + 7.2, 6, 1.1, 3.3, f - 1, 1, pal);
    windows(g, x - 7.2, x + 7.2, 6, 1.5, 2.6, -f + 1, -1, pal);
    g.box(16.1, 0.5, 0.3, pal.accent, { x, y: 5.15, z: f - 0.95 });
    for (const k of [-1, 1]) { // klimatizácie na streche
      g.slab(2.4, 1, 1.8, 0.15, pal.metal, { x: x + k * 3.6, y: 6.3, z: -1 });
      g.cyl(0.6, 0.6, 0.12, 10, pal.metalDark, { x: x + k * 3.6, y: 7.36, z: -1 });
    }
  }
  // Stredná hala s oblúkovou strechou
  const hw = W - 28;
  g.box(hw, 7.2, D - 0.6, pal.wall, { y: 3.9 });
  windows(g, -hw / 2 + 0.6, hw / 2 - 0.6, 9, 0.9, 5.9, f - 0.2, 1, pal, { gap: 0.28 });
  windows(g, -hw / 2 + 0.6, hw / 2 - 0.6, 9, 3.6, 3.2, -f + 0.2, -1, pal, { gap: 0.28 });
  g.box(hw + 0.2, 0.3, 0.34, pal.trim, { y: 3.4, z: f - 0.15 });
  const arc = [];
  for (let i = 0; i <= 10; i++) {
    const a = i / 10;
    arc.push([(0.5 - a) * (D + 5), 7 + Math.sin(a * Math.PI) * 3.1]);
  }
  vault(g, hw + 2.4, arc, 0.5, (i, j) => (j % 11 === 10 || j > 10 ? pal.trim : (j & 1 ? pal.roof : pal.roofLight)));
  for (const s of [-1, 1]) { // štíty oblúka
    const sh = [V(0, 7, f - 0.3), ...arc.slice(1, -1).filter(([z]) => Math.abs(z) < f - 0.2).map(([z, y]) => V(0, y + 0.05, z)), V(0, 7, -f + 0.3)];
    g.loft([sh.map((q) => V(s * (hw / 2), q.y, q.z)), sh.map((q) => V(s * (hw / 2) - s * 0.3, q.y, q.z))], pal.glass, { flip: s < 0, capStart: true, glow: GLOW });
    for (let i = -1; i <= 1; i++) g.box(0.3, 3.2 - Math.abs(i), 0.25, pal.trim, { x: s * (hw / 2 + 0.05), y: 8.4 - Math.abs(i) * 0.4, z: i * 3.4 });
  }
  planeIcon(g, 0, 11.7, 1.2, 1.05, pal.accent, 0);
  g.box(0.4, 2.2, 0.4, pal.metalDark, { x: -1.1, y: 10.2, z: 1.0 });
  g.box(0.4, 2.2, 0.4, pal.metalDark, { x: 1.1, y: 10.2, z: 1.0 });
  // Brány na strane lietadiel, každá inou farbou
  [pal.accentRed, pal.accentBlue, pal.paintYellow].forEach((c, i) => {
    const x = -20 + i * 20;
    g.box(3, 2.7, 1, c, { x, y: 1.7, z: f - 0.6 + (i === 1 ? 0.7 : 0) });
    g.box(1.9, 2.1, 0.3, pal.glassDark, { x, y: 1.4, z: f + (i === 1 ? 0.65 : -0.05) });
    g.box(3.5, 0.35, 1.9, pal.trim, { x, y: 3.2, z: f + (i === 1 ? 0.6 : -0.1) });
  });
  // Vchod zo strany mesta so strieškou
  g.box(12, 0.4, 4.2, pal.accent, { y: 3.4, z: -f - 1.6 });
  for (const x of [-5.4, 5.4]) g.cyl(0.18, 0.18, 3.2, 8, pal.metal, { x, y: 1.8, z: -f - 3.2 });
  g.box(5, 2.7, 0.3, pal.glassDark, { y: 1.65, z: -f - 0.1 });
  return g.build();
}

export function tower(L, pal) {
  const g = new Geo();
  g.slab(10, 4.2, 8, 0.3, pal.wall);
  g.slab(10.6, 0.5, 8.6, 0.2, pal.roof, { y: 4.1 });
  windows(g, -4.2, 4.2, 4, 1.3, 1.7, 4, 1, pal);
  windows(g, -4.2, 4.2, 4, 1.3, 1.7, -4, -1, pal);
  const o = { ry: Math.PI / 8 };
  g.cyl(2.5, 1.9, 13, 8, pal.wall, { y: 10.8, ...o });
  g.cyl(2.32, 2.2, 1.7, 8, pal.accent, { y: 8.6, ...o });
  g.cyl(2.12, 2.0, 1.7, 8, pal.accent, { y: 13, ...o });
  for (let i = 0; i < 3; i++) g.box(0.8, 1.1, 0.2, pal.glass, { y: 6.4 + i * 4.4, z: 2.2 - i * 0.14, glow: GLOW });
  g.cyl(2, 3.9, 1.8, 8, pal.trim, { y: 18.1, ...o });
  g.cyl(4.3, 4.3, 0.35, 8, pal.roof, { y: 19.1, ...o });
  g.cyl(3.4, 4.2, 2.7, 8, pal.glass, { y: 20.6, ...o, glow: 0.7 });
  for (let i = 0; i < 8; i++) { // stĺpiky medzi oknami
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    g.at(0, 20.6, 0, a, () => g.box(0.22, 2.9, 0.22, pal.trim, { z: 3.84, rx: 0.29 }));
  }
  g.cyl(4.7, 4.4, 0.6, 8, pal.accentRed, { y: 22.2, ...o });
  g.cyl(4.0, 1.4, 0.8, 8, pal.trim, { y: 22.9, ...o });
  g.cyl(0.12, 0.07, 4.2, 6, pal.metal, { x: 0.9, y: 25.2 });
  g.ball(0.3, 1, pal.lightRed, { x: 0.9, y: 27.3, glow: 2 });
  return g.build();
}

/** Otáčavý radar na veži. */
export function radar(pal) {
  const g = new Geo();
  g.cyl(0.25, 0.2, 1.1, 8, pal.metalDark, { y: 0.5 });
  for (let i = -2; i <= 2; i++) g.box(0.95, 1.1, 0.14, pal.accentRed, { x: i * 0.9, y: 1.35, z: i * i * 0.13, ry: -i * 0.24 });
  g.box(0.2, 0.2, 1.3, pal.metal, { y: 1.2, z: 0.6 });
  return g.build();
}

export function hangar(L, pal) {
  const g = new Geo();
  const { width: W, depth: D, height: H } = L.hangar;
  const n = 12;
  const arc = [];
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * (i / n);
    arc.push([Math.cos(a) * W / 2, 2.4 + Math.sin(a) ** 0.85 * (H - 2.4)]);
  }
  const prof = [[W / 2, 0], ...arc, [-W / 2, 0]];
  const ring = (z, k, d) => [...prof.map(([x, y]) => V(x, y, z)), ...prof.slice().reverse().map(([x, y]) => V(x * k, Math.max(0, y - d), z))];
  const m = prof.length;
  g.loft([ring(-D / 2, 0.955, 0.6), ring(D / 2, 0.955, 0.6)], (i, j) => {
    if (j > m - 1) return pal.wallShade;
    return j === 0 || j >= m - 2 ? pal.wall : ((j >> 1) & 1 ? pal.accent : pal.hangarStripe);
  });
  // Predný biely lem oblúka a zadná stena
  const rim = (z) => [...prof.map(([x, y]) => V(x * 1.025, y * 1.02, z)), ...prof.slice().reverse().map(([x, y]) => V(x * 0.94, Math.max(0, y - 0.85), z))];
  const a = rim(D / 2 + 0.35); const b = rim(D / 2 - 0.5);
  g.loft([b, a], pal.trim);
  const cap = (r, dir) => {
    for (let i = 0; i < m - 1; i++) quad(g, r[i], r[i + 1], r[2 * m - 2 - i], r[2 * m - 1 - i], pal.trim, dir);
  };
  cap(a, 1);
  const back = prof.map(([x, y]) => V(x, y, -D / 2 + 0.1));
  g.loft([back, prof.map(([x, y]) => V(x * 0.96, y * 0.96, -D / 2 + 0.4))], (i) => (i ? pal.wallShade : pal.wall), { capStart: true, capEnd: true });
  // Podlaha, police, bedne a svetlá vo vnútri
  g.rect(-W / 2 + 0.8, -D / 2 + 0.5, W / 2 - 0.8, D / 2 + 0.6, 0.2, pal.concrete);
  g.rect(-0.25, -D / 2 + 2, 0.25, D / 2 + 0.6, 0.24, pal.paintYellow);
  for (const s of [-1, 1]) {
    // Odsunuté dvere po stranách
    for (let i = 0; i < 2; i++) {
      g.box(2.6, 5.6, 0.35, i ? pal.wall : pal.roof, { x: s * (W / 2 - 1.6 + i * 2.2), y: 3, z: D / 2 + 0.7 + i * 0.45 });
      g.box(1.5, 1.2, 0.1, pal.glass, { x: s * (W / 2 - 1.6 + i * 2.2), y: 4.3, z: D / 2 + 0.92 + i * 0.45, glow: GLOW });
    }
    g.box(1.4, 4, 9, pal.accentBlue, { x: s * (W / 2 - 2.6), y: 2.2, z: -2.5 });
    for (let k = 0; k < 3; k++) g.box(1.2, 0.9, 2, [pal.accentRed, pal.paintYellow, pal.wood][k], { x: s * (W / 2 - 3.2), y: 1.2 + k * 1.2, z: -4 + k * 1.6 });
    g.box(0.8, 0.3, D - 5, pal.lamp, { x: s * 5, y: H - 2.6, z: 0, glow: 2 });
  }
  g.slab(2.2, 1.9, 2.2, 0.15, pal.wood, { x: -8, y: 0.2, z: -5 });
  g.slab(1.7, 1.5, 1.7, 0.15, pal.paintYellow, { x: -5.6, y: 0.2, z: -6 });
  g.box(5.4, 5.4, 0.3, pal.trim, { y: 5.4, z: -D / 2 + 0.6 });
  planeIcon(g, 0, 5.4, -D / 2 + 0.85, 1.35, pal.accentBlue);
  return g.build();
}

function quad(g, a, b, c, d, color, dir) {
  const q = new THREE.BufferGeometry();
  const p = dir > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c];
  q.setAttribute('position', new THREE.Float32BufferAttribute(p.flatMap((k) => [k.x, k.y, k.z]), 3));
  g.add(q, color);
}
