// Kaviareň, vyhliadková veža a radar (S4b), každá v troch podobách. Voľné stavby: stred v nule, čelo k +z.
import * as THREE from '../three.js';
import { Geo } from '../geo.js';
import { pad, flag, rimColor } from './parts.js';

// Veľká šálka: podľa nej sa kaviareň spozná aj na malej karte.
function cup(g, pal, x, y, z, s = 1) {
  g.cyl(1.1 * s, 1.5 * s, 2.2 * s, 10, pal.paint, { x, y: y + 1.1 * s, z });
  g.cyl(1.3 * s, 1.3 * s, 0.14, 10, pal.wood, { x, y: y + 2.2 * s, z });
  for (const [w, h, dx, dy] of [[0.9, 0.3, 1.7, 1.7], [0.3, 1.1, 2.1, 1.15], [0.9, 0.3, 1.6, 0.6]]) g.box(w * s, h * s, 0.4 * s, pal.paint, { x: x + dx * s, y: y + dy * s, z });
}

function umbrella(g, pal, color, x, z, y = 0) {
  g.box(0.18, 2.8, 0.18, pal.metal, { x, y: y + 1.4, z });
  g.cyl(2, 0.1, 0.9, 8, color, { x, y: y + 3.1, z });
  g.cyl(0.8, 0.8, 0.2, 6, pal.wood, { x, y: y + 1.1, z });
}

// Pruhovaná markíza nad predajným pultom.
function awning(g, pal, x, y, z, w) {
  for (let k = 0; k < 5; k++) g.box(w / 5, 0.22, 2.2, k % 2 ? pal.paint : pal.accentRed, { x: x - w / 2 + (k + 0.5) * w / 5, y, z, rx: 0.28 });
}

function cafe({ pal, tier }) {
  const g = new Geo();
  pad(g, pal, tier);
  if (tier === 1) {   // stánok a dva slnečníky
    g.slab(5.6, 1.6, 2.2, 0.2, pal.wood, { x: -2, z: -1.8 });
    for (const x of [-4.6, 0.6]) g.box(0.25, 3.6, 0.25, pal.metal, { x, y: 1.8, z: -2.6 });
    awning(g, pal, -2, 3.7, -1.8, 6);
    cup(g, pal, -2, 3.9, -2.6, 0.9);
    umbrella(g, pal, pal.accent, 4.4, -1, 0);
    umbrella(g, pal, pal.accentBlue, 2.2, 3, 0);
  } else if (tier === 2) {   // domček s terasou
    g.slab(9, 4.4, 5.4, 0.3, pal.wall, { x: -2.2, z: -2.4 });
    g.add(new THREE.CylinderGeometry(0.2, 7, 2.8, 4).rotateY(Math.PI / 4), pal.roof, { x: -2.2, y: 5.8, z: -2.4, s: [1, 1, 0.64] });
    g.box(1.6, 2.6, 0.2, pal.wood, { x: -5, y: 1.3, z: 0.32 });
    for (const x of [-2.2, 0.4]) g.box(1.8, 1.4, 0.2, pal.glass, { x, y: 2.3, z: 0.32, glow: 0.85 });
    awning(g, pal, -1, 3.7, 1.1, 6);
    cup(g, pal, -2.2, 6.4, -2.4, 1.1);
    umbrella(g, pal, pal.accent, 5, -1.6);
    umbrella(g, pal, pal.accentBlue, 4.2, 3);
  } else {   // poschodie, strešná terasa a svetielka
    g.slab(9.4, 4.2, 6, 0.3, pal.wall, { x: -2.2, z: -2.2 });
    g.slab(6, 4, 5, 0.3, pal.paintYellow, { x: -3.6, y: 4.2, z: -2.6 });
    g.slab(6.6, 0.6, 5.6, 0.2, pal.roof, { x: -3.6, y: 8.2, z: -2.6 });
    for (const x of [-4.4, -1.8, 0.8]) g.box(1.7, 1.5, 0.2, pal.glass, { x, y: 2.2, z: 0.82, glow: 0.85 });
    for (const x of [-5.2, -2]) g.box(1.7, 1.6, 0.2, pal.glass, { x, y: 6.4, z: -0.08, glow: 0.85 });
    for (const [w, d, x, z] of [[3.6, 0.2, 0.6, 0.7], [0.2, 4, 2.4, -1.2]]) g.box(w, 0.9, d, pal.metal, { x, y: 4.7, z });
    awning(g, pal, -1.8, 3.9, 1.6, 7);
    umbrella(g, pal, pal.accent, 0.6, -2, 4.2);
    umbrella(g, pal, pal.accentBlue, 5, 1.6);
    cup(g, pal, -3.6, 8.7, -2.6, 1.35);
    for (let k = 0; k < 8; k++) g.box(0.35, 0.35, 0.35, pal.lightWarm, { x: -6.6 + k * 1.3, y: 4.5 - (k % 2) * 0.3, z: 1.2, glow: 2 });
  }
  return [g.build()];
}

// Plošina so zábradlím v danej výške.
function deck(g, pal, y, w, color) {
  g.box(w, 0.4, w, color, { y });
  for (const s of [-1, 1]) {
    g.box(w, 0.25, 0.2, pal.paint, { y: y + 1.3, z: s * (w / 2 - 0.1) });
    g.box(0.2, 0.25, w, pal.paint, { y: y + 1.3, x: s * (w / 2 - 0.1) });
    for (const t of [-1, 1]) g.box(0.2, 1.3, 0.2, pal.paint, { x: s * (w / 2 - 0.1), y: y + 0.65, z: t * (w / 2 - 0.1) });
  }
}

function stairs(g, pal, n, top) {
  for (let k = 0; k < n; k++) g.box(2, 0.3, 1.1, pal.wood, { x: 4.6, y: (k + 0.5) * top / n, z: 4.6 - k * 7 / n });
}

function lookout({ pal, tier }) {
  const g = new Geo();
  pad(g, pal, tier);
  if (tier === 1) {   // plošina na nohách s ďalekohľadom
    for (const x of [-2.4, 2.4]) for (const z of [-2.4, 2.4]) g.box(0.5, 4.4, 0.5, pal.wood, { x, y: 2.2, z });
    deck(g, pal, 4.4, 6.4, pal.wood);
    stairs(g, pal, 6, 4.4);
    g.box(0.25, 1.4, 0.25, pal.metalDark, { x: 1.4, y: 5.3, z: 2 });
    g.cyl(0.42, 0.3, 1.8, 8, pal.accentRed, { x: 1.4, y: 6.2, z: 2.2, rx: Math.PI / 2 - 0.2 });
  } else if (tier === 2) {   // veža s dvoma poschodiami
    g.slab(2.6, 10, 2.6, 0.3, pal.wall);
    deck(g, pal, 4.6, 6.8, pal.roof);
    deck(g, pal, 9.4, 5.6, pal.roof);
    g.cyl(3.4, 0.2, 2.4, 4, pal.accentRed, { y: 12.8, ry: Math.PI / 4 });
    for (const x of [-2.2, 2.2]) g.box(0.2, 2.2, 0.2, pal.metal, { x, y: 10.7, z: 0 });
    stairs(g, pal, 6, 4.6);
    flag(g, pal, pal.accent, 0, 0, 3, 14);
  } else {   // presklená kabína a zlaté strechy
    g.cyl(1.7, 1.2, 9, 8, pal.wall, { y: 4.5 });
    deck(g, pal, 5, 7, pal.roof);
    g.cyl(3.2, 3.8, 3, 8, pal.glass, { y: 10.6, glow: 0.85 });
    g.cyl(5.6, 2.6, 1.3, 8, rimColor(pal, 3), { y: 12.7 });
    g.cyl(3.8, 0.2, 2.2, 8, rimColor(pal, 3), { y: 14.5 });
    g.box(0.25, 2, 0.25, pal.metal, { y: 16.4 });
    g.ball(0.6, 0, rimColor(pal, 3), { y: 17.6 });
    stairs(g, pal, 6, 5);
    for (const x of [-6, -3.6]) flag(g, pal, x < -5 ? pal.accentRed : pal.accentBlue, x, 4, 5);
  }
  return [g.build()];
}

// Radar: biela guľa s červeným pásom (na veži letiska je len otáčavá anténa, tak sa nepletú).
function dome(g, pal, y, r, detail) {
  g.ball(r, detail, pal.paint, { y });
  g.cyl(r * 1.02, r * 1.02, r * 0.22, 10, pal.paintRed, { y });
}

function dish(g, pal, x, z, h) {
  g.box(0.3, h, 0.3, pal.metalDark, { x, y: h / 2, z });
  g.cyl(0.3, 1.8, 0.8, 12, pal.paint, { x, y: h + 0.4, z, rx: 0.9 });
}

function radar({ pal, tier }) {
  const g = new Geo();
  pad(g, pal, tier);
  g.slab(3.6, 2.4, 3, 0.25, pal.wallShade, { x: 5.6, z: 3 });
  g.box(1.2, 1.6, 0.2, pal.glassDark, { x: 5.6, y: 0.8, z: 4.52 });
  if (tier === 1) {   // guľa na zemi
    g.cyl(3, 2.6, 1, 10, pal.metalDark, { x: -1, y: 0.5 });
    g.at(-1, 0, 0, 0, () => dome(g, pal, 3.9, 3.3, 1));
  } else if (tier === 2) {   // veža s guľou
    for (const x of [-3, 1]) for (const z of [-2, 2]) g.box(0.45, 7, 0.45, pal.metal, { x, y: 3.5, z });
    g.box(5, 0.5, 5, pal.metalDark, { x: -1, y: 7.2 });
    for (let k = 0; k < 5; k++) g.box(1.4, 0.15, 0.3, pal.paintRed, { x: -1, y: 1 + k * 1.3, z: 2.1 });
    g.at(-1, 0, 0, 0, () => dome(g, pal, 10.4, 3.4, 1));
  } else {   // veľká guľa, dva taniere a svetlá
    g.cyl(2.8, 2, 8, 10, pal.wall, { x: -1, y: 4 });
    g.at(-1, 0, 0, 0, () => dome(g, pal, 12.4, 5, 2));
    dish(g, pal, -6, 3.4, 3.4);
    dish(g, pal, 2.6, 4, 2.4);
    g.box(0.25, 2, 0.25, pal.metal, { x: -1, y: 18.3 });
    g.box(0.8, 0.8, 0.8, pal.lightRed, { x: -1, y: 19.5, glow: 2 });
    for (const x of [-7.2, 7.2]) g.box(0.6, 0.8, 0.6, pal.lightRed, { x, y: 0.9, z: -5.2, glow: 2 });
  }
  return [g.build()];
}

export const NEW_MODELS = { cafe, lookout, radar };
