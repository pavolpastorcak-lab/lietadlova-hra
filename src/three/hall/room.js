// Miestnosť haly: podlaha, zadná stena s oknami, pult odbavenia (x = 0), pás na kufre (x = bagsX) a kus ďalšej
// časti. Všetko pevné je jedna sieť (1 vykreslenie), ozdoby druhá (v úspornom stupni sa skryjú). Farby:
// data/port/palette.json (rovnaké ako letisko), rozmery: data/hall/hall.json. Geo.add bez `jitter`.
import * as THREE from '../three.js';
import { Geo } from '../geo.js';
import { xrayStation, xrayStripes } from './xrayRoom.js';

const WALL = { from: -44, to: 84, h: 24 };
const round = { smooth: true };

function floor(g, L, pal) {
  const z0 = L.wallZ, z1 = 34, tile = 3;
  g.rect(WALL.from, z0, WALL.to, z1, -0.02, pal.wall);
  for (let i = 0, x = WALL.from; x < WALL.to; i++, x += tile) {
    for (let j = i % 2, z = z0 + j * tile; z < 22; z += tile * 2) g.rect(x, z, x + tile, z + tile, 0, pal.wallShade);
  }
}

// Okno s bielym rámom, oblohou a plochou letiska.
function pane(g, pal, x, z, w, h) {
  g.box(w + 0.4, h + 0.4, 0.2, pal.trim, { x, y: 3.3 + h / 2, z: z + 0.1 });
  g.box(w, h, 0.22, pal.glass, { x, y: 3.3 + h / 2, z: z + 0.14 });
  g.box(w, h * 0.22, 0.24, pal.concrete, { x, y: 3.3 + h * 0.11, z: z + 0.15 });
  g.box(0.18, h, 0.26, pal.trim, { x, y: 3.3 + h / 2, z: z + 0.16 });
}

function wall(g, L, pal) {
  const z = L.wallZ - 0.5, w = WALL.to - WALL.from, mid = (WALL.from + WALL.to) / 2;
  g.box(w, WALL.h, 1, pal.wall, { x: mid, y: WALL.h / 2, z });
  g.box(w, 1.5, 0.2, pal.roof, { x: mid, y: 0.75, z: L.wallZ + 0.05 });
  g.box(w, 0.25, 0.24, pal.trim, { x: mid, y: 1.62, z: L.wallZ + 0.06 });
  g.box(w, 0.5, 0.3, pal.accent, { x: mid, y: 11.6, z: L.wallZ + 0.1 });
  for (let x = WALL.from + 6; x < WALL.to; x += 7.6) pane(g, pal, x, L.wallZ, 5.6, 6.6);
}

/** Okrúhla tabuľa s obrázkom (bez textu). */
function board(g, pal, x, y, z) {
  g.cyl(1.15, 1.15, 0.2, 24, pal.roof, { x, y, z, rx: Math.PI / 2 });
  g.cyl(0.95, 0.95, 0.24, 24, pal.trim, { x, y, z, rx: Math.PI / 2 });
}

/** Letenka s lietadielkom a odtrhávacím kupónom: nad pultom odbavenia. */
function ticketSign(g, pal, x, y, z) {
  board(g, pal, x, y, z);
  const turn = 0.22, c = Math.cos(turn), s = Math.sin(turn);
  const part = (w, h, dx, dy, color, lift = 0.2, d = 0.02) => g.box(w, h, d, color, { x: x + dx * c - dy * s, y: y + dx * s + dy * c, z: z + lift, rz: turn });
  part(1.42, 0.84, 0, 0, pal.accent, 0.14, 0.08);
  for (const dy of [-0.27, -0.09, 0.09, 0.27]) part(0.06, 0.1, 0.34, dy, pal.trim);
  // lietadielko zhora: nos vpravo, šípové krídla a chvost
  const half = [[0.42, 0], [0.34, 0.085], [0.1, 0.09], [-0.14, 0.37], [-0.27, 0.37], [-0.14, 0.09], [-0.32, 0.075], [-0.42, 0.21], [-0.5, 0.21], [-0.45, 0]];
  const outline = [...half, ...half.slice(1, -1).reverse().map(([a, b]) => [a, -b])].map(([a, b]) => new THREE.Vector2(a, b));
  g.add(new THREE.ShapeGeometry(new THREE.Shape(outline.reverse())), pal.trim, { x: x - 0.17 * c, y: y - 0.17 * s, z: z + 0.2, rz: turn });
}

/** Kufrík: nad pásom. */
function bagSign(g, pal, x, y, z) {
  board(g, pal, x, y, z);
  g.slab(1.05, 0.72, 0.16, 0.04, pal.accent, { x, y: y - 0.45, z: z + 0.12 });
  g.add(new THREE.TorusGeometry(0.24, 0.07, 6, 12, Math.PI), pal.dark, { x, y: y + 0.27, z: z + 0.14 });
  for (const s of [-1, 1]) g.box(0.12, 0.72, 0.04, pal.dark, { x: x + s * 0.28, y: y - 0.09, z: z + 0.22 });
}

function counter(g, L, pal) {
  const C = L.counter;
  g.box(C.w, C.h - 0.18, C.d, pal.wall, { y: (C.h - 0.18) / 2, z: C.z });
  g.box(C.w + 0.4, 0.18, C.d + 0.3, pal.roofLight, { y: C.h - 0.09, z: C.z });
  g.box(C.w, 0.4, 0.06, pal.accent, { y: C.h * 0.55, z: C.z + C.d / 2 + 0.02 });
  for (let x = -C.w / 2; x <= C.w / 2; x += C.w / 4) g.box(0.16, C.h, C.d + 0.08, pal.roof, { x, y: C.h / 2, z: C.z });
  for (const x of [-C.w * 0.375, -C.w / 8, C.w / 8, C.w * 0.375]) {
    g.box(0.16, 0.35, 0.16, pal.metalDark, { x, y: C.h + 0.18, z: C.z });
    g.box(1.25, 0.8, 0.12, pal.dark, { x, y: C.h + 0.72, z: C.z, ry: 0.12 });
    g.box(1.08, 0.64, 0.04, pal.glass, { x, y: C.h + 0.72, z: C.z + 0.08, ry: 0.12 });
  }
  ticketSign(g, pal, 0, 3.9, L.wallZ + 0.35);
  for (const s of [-1, 1]) g.box(0.14, 2.4, 0.14, pal.metal, { x: s * 0.55, y: 2.9, z: L.wallZ + 0.3 });
}

// Prechod do ďalšej časti haly.
function arch(g, L, pal, x) {
  const z = L.wallZ + 0.45;
  g.box(4.6, 5.2, 0.4, pal.roof, { x, y: 2.6, z });
  g.box(3.6, 4.6, 0.44, pal.glassDark, { x, y: 2.3, z: z + 0.02 });
  g.box(4.9, 0.6, 0.6, pal.accent, { x, y: 5.4, z });
  // šípka „ďalej" na tabuli nad priechodom
  g.box(2.4, 0.9, 0.12, pal.trim, { x, y: 6.2, z });
  g.box(1.3, 0.16, 0.1, pal.accent, { x: x - 0.1, y: 6.2, z: z + 0.1 });
  for (const s of [-1, 1]) g.box(0.6, 0.16, 0.1, pal.accent, { x: x + 0.42, y: 6.2 + s * 0.19, z: z + 0.1, rz: -s * 0.7 });
}

export function beltSpan(L) {
  return { x0: L.bagsX + L.belt.from, x1: L.bagsX + L.belt.to };
}

// Pás so stojanmi a tunel, v ktorom kufre zmiznú.
function belt(g, L, pal) {
  const B = L.belt, { x0, x1 } = beltSpan(L), mid = (x0 + x1) / 2, len = x1 - x0;
  g.box(len, 0.16, B.depth, pal.metalDark, { x: mid, y: B.y - 0.1, z: B.z });
  for (const s of [-1, 1]) g.box(len, 0.28, 0.16, pal.metal, { x: mid, y: B.y - 0.06, z: B.z + s * (B.depth / 2 + 0.06) });
  for (let x = x0 + 0.4; x < x1; x += 3) g.box(0.3, B.y - 0.2, B.depth - 0.4, pal.metalDark, { x, y: (B.y - 0.2) / 2, z: B.z });
  g.cyl(0.22, 0.22, B.depth + 0.3, 12, pal.dark, { x: x0, y: B.y - 0.16, z: B.z, rx: Math.PI / 2 });
  // Búdka: plné steny, ústie zľava je tmavé od podlahy po strechu, takže kufor zmizne dnu.
  const t = x1 + 1.7;
  g.box(3.4, 0.5, B.depth + 0.7, pal.roof, { x: t, y: 3.55, z: B.z });
  g.box(3.4, 3.4, 0.35, pal.roof, { x: t, y: 1.7, z: B.z - B.depth / 2 - 0.25 });
  g.box(0.5, 3.4, B.depth + 0.7, pal.roof, { x: t + 1.55, y: 1.7, z: B.z });
  g.box(3.4, 3.4, 0.3, pal.roof, { x: t, y: 1.7, z: B.z + B.depth / 2 + 0.25 });
  g.box(0.1, 3.3, B.depth + 0.1, pal.dark, { x: x1 + 0.35, y: 1.65, z: B.z });
  g.box(3.3, 0.04, B.depth + 0.6, pal.dark, { x: t, y: 0.02, z: B.z });
  g.box(3.42, 0.35, B.depth + 0.74, pal.accent, { x: t, y: 3.2, z: B.z });
  for (let z = -1; z <= 1; z += 0.5) g.box(0.08, 0.8, 0.42, pal.metalDark, { x: x1 + 0.1, y: 3, z: B.z + z });
  bagSign(g, pal, L.bagsX, 4.6, L.wallZ + 0.35);
  g.box(1.2, 0.5, 1.2, pal.metal, { x: x0 - 1.3, y: 0.25, z: B.z });
  g.box(0.3, 1.6, 0.3, pal.metalDark, { x: x0 - 1.3, y: 1.2, z: B.z });
  g.box(1.1, 0.7, 0.3, pal.dark, { x: x0 - 1.3, y: 2.2, z: B.z });
}

export function roomGeometry(L, pal, X) {
  const g = new Geo();
  floor(g, L, pal);
  wall(g, L, pal);
  counter(g, L, pal);
  belt(g, L, pal);
  arch(g, L, pal, 12);   // medzi pultom a pásom, vidno ho z oboch staníc
  xrayStation(g, X, pal);
  return g.build();
}

function plant(g, pal, x, z) {
  g.cyl(0.45, 0.62, 0.9, 10, pal.accent, { x, y: 0.45, z });
  for (const [dx, y, r] of [[0, 1.7, 0.75], [-0.45, 1.3, 0.5], [0.45, 1.4, 0.55]]) g.ball(r, 1, pal.leafRound[0], { x: x + dx, y, z });
}

function bench(g, pal, x, z) {
  for (let i = -1; i <= 1; i++) {
    g.slab(1.05, 0.28, 0.95, 0.08, pal.accentBlue, { x: x + i * 1.15, y: 0.55, z });
    g.slab(1.05, 0.9, 0.22, 0.05, pal.accentBlue, { x: x + i * 1.15, y: 0.8, z: z - 0.45 });
  }
  for (const s of [-1, 1]) g.box(0.16, 0.55, 0.7, pal.metalDark, { x: x + s * 1.55, y: 0.28, z });
}

/** Ozdoby, bez ktorých hala funguje: kvety, lavičky, stĺpiky so šnúrou, hodiny. */
export function decorGeometry(L, pal) {
  const g = new Geo(), z = L.wallZ + 1.2, C = L.bagsX;
  for (const x of [-9.3, 8.6, C - 13.4, C + 15.4, -20]) plant(g, pal, x, z);
  for (const x of [-15, 18.5, C - 7, C + 4]) bench(g, pal, x, z);
  for (let x = -9; x <= 9; x += 3) {
    g.cyl(0.12, 0.12, 1.2, 8, pal.metal, { x, y: 0.6, z: L.counter.z - 1.5 });
    if (x < 9) g.box(3, 0.1, 0.08, pal.accentRed, { x: x + 1.5, y: 1.1, z: L.counter.z - 1.5 });
  }
  for (const x of [4.8, C - 7]) {
    g.cyl(0.9, 0.9, 0.2, 20, pal.dark, { x, y: 4, z: L.wallZ + 0.35, rx: Math.PI / 2 });
    g.cyl(0.75, 0.75, 0.24, 20, pal.trim, { x, y: 4, z: L.wallZ + 0.35, rx: Math.PI / 2 });
    g.box(0.1, 0.55, 0.05, pal.dark, { x, y: 4.23, z: L.wallZ + 0.5 });
    g.box(0.4, 0.1, 0.05, pal.dark, { x: x + 0.18, y: 4, z: L.wallZ + 0.5 });
  }
  return g.build();
}

/** Miesta vianočných stromčekov (jeden pri každej stanici). */
export const trees = (L) => [{ x: -8.6, z: L.wallZ + 2.3 }, { x: L.bagsX - 9.6, z: L.wallZ + 2 }];

export function treeGeometry(L, pal) {
  const g = new Geo();
  for (const { x, z } of trees(L)) {
    g.cyl(0.3, 0.3, 0.8, 8, pal.trunk, { x, y: 0.4, z });
    [[1.7, 2.2, 1.7], [1.35, 1.9, 2.9], [0.95, 1.6, 4]].forEach(([r, h, y], i) => g.cyl(r, 0.02, h, 12, pal.leaf[i % pal.leaf.length], { x, y, z }));
    g.add(new THREE.OctahedronGeometry(0.42), pal.coin, { x, y: 5.05, z });
  }
  return g.build();
}

/** Svetielka na stromčekoch: dve sady, striedajú sa (vždy sa kreslí len jedna). */
export function lightGeometry(L, colors, set, X) {
  const g = new Geo();
  for (const { x, z } of trees(L)) {
    for (let i = set; i < 18; i += 2) {
      const u = i / 18, y = 1.2 + u * 3.3, r = 1.55 * (1 - u * 0.75), a = i * 2.4;
      const front = Math.abs(Math.sin(a));
      g.ball(0.14, 0, colors[i % colors.length], { x: x + Math.cos(a) * r, y, z: z + front * r });
    }
  }
  return g.build();
}

/** Priečky na páse (samostatná sieť, posúva sa). */
export function stripeGeometry(L, pal, X) {
  const g = new Geo(), B = L.belt, { x0, x1 } = beltSpan(L);
  for (let x = x0 + 0.3; x < x1 - B.step; x += B.step) g.box(0.16, 0.03, B.depth - 0.15, pal.metal, { x, y: B.y, z: B.z });
  xrayStripes(g, X, pal, B.step);
  return g.build();
}
