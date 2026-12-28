// Modely vozidiel uvoľňovania (C1): hračkárske autá ako na letisku. Každý dielik stojí v počiatku, predok je +z.
// Smer poznať z každej strany: vpredu čelné sklo a biele svetlá, vzadu rovná stena a červené; navrchu veľká šípka
// (na farebnej streche biela, na bielej tmavá).
import * as THREE from '../three.js';
import { Geo } from '../geo.js';

function triangle(points) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  return geo;
}

// Biela šípka s tmavým okrajom v rovine y, špička smeruje dopredu (+z). w = šírka hrotu, len = celá dĺžka.
export function arrow(g, w, len, y, z, col) {
  const flat = (m, color, at) => {
    const sw = w * 0.21 + m, hw = w / 2 + m * 1.4, z0 = z - len / 2 - m, zh = z + len * 0.02 - m, tip = z + len / 2 + m * 1.5;
    g.rect(-sw, z0, sw, zh, at, color);
    g.add(triangle([-hw, at, zh, 0, at, tip, hw, at, zh]), color);
  };
  flat(0.14, col.arrowEdge, y);
  flat(0, col.arrow, y + 0.015);
}

function wheels(g, x, zs, r, pal) {
  for (const z of zs) {
    for (const s of [-1, 1]) {
      g.cyl(r, r, 0.36, 8, pal.dark, { x: s * x, y: r, z, rz: Math.PI / 2 });
      g.add(new THREE.CircleGeometry(r * 0.5, 6), pal.hub, { x: s * (x + 0.2), y: r, z, ry: s * Math.PI / 2 });
    }
  }
}

// Dve teplé biele svetlá vpredu, dve červené vzadu; večer svietia (glow 2).
function lights(g, w, y, front, back, pal) {
  for (const s of [-1, 1]) {
    g.box(0.52, 0.34, 0.1, pal.lamp, { x: s * w, y, z: front, glow: 2 });
    g.box(0.46, 0.3, 0.1, pal.lightRed, { x: s * w, y, z: back, glow: 2 });
  }
}

// Šípka na bielej streche (dodávka, autobus, nákladné auto): celá tmavá.
const dark = (col) => ({ arrow: col.arrowEdge, arrowEdge: col.arrowEdge });

const under = (g, w, l, col) => g.rect(-w / 2 - 0.12, -l / 2 - 0.12, w / 2 + 0.12, l / 2 + 0.12, 0.045, col.shade);
const bumper = (g, w, y, z, pal) => g.box(w, 0.2, 0.14, pal.trim, { y, z });

const SHAPES = {
  car(g, { l, w }, body, pal, col) {
    under(g, w, l, col);
    g.slab(w, 0.85, l, 0.3, body, { y: 0.32 });
    g.slab(w - 0.3, 0.72, l * 0.56, 0.3, pal.glassDark, { y: 1.15, z: -0.24 });
    g.box(w - 0.34, 0.66, 0.16, body, { y: 1.5, z: -0.24 - l * 0.28 + 0.1 });   // vzadu bez okna
    g.slab(w - 0.22, 0.26, l * 0.54, 0.12, body, { y: 1.86, z: -0.3 });
    bumper(g, w - 0.5, 0.45, l / 2 + 0.02, pal);
    wheels(g, w / 2 - 0.14, [-l * 0.3, l * 0.3], 0.46, pal);
    lights(g, w / 2 - 0.46, 0.84, l / 2 + 0.02, -l / 2 - 0.02, pal);
    arrow(g, w - 0.62, l * 0.53, 2.14, -0.22, col);
  },
  van(g, { l, w }, body, pal, col) {
    under(g, w, l, col);
    g.slab(w, 1.95, l - 0.5, 0.28, body, { y: 0.34, z: -0.25 });
    g.slab(w, 0.9, 0.62, 0.2, body, { y: 0.34, z: l / 2 - 0.31 });             // kapota
    g.box(w - 0.36, 0.78, 0.12, pal.glassDark, { y: 1.7, z: l / 2 - 0.49, rx: -0.28 });
    g.box(w + 0.03, 0.62, 0.85, pal.glassDark, { y: 1.72, z: l / 2 - 1.15 });
    g.slab(w - 0.1, 0.18, l - 0.8, 0.08, pal.trim, { y: 2.28, z: -0.3 });
    bumper(g, w - 0.5, 0.45, l / 2 + 0.02, pal);
    wheels(g, w / 2 - 0.14, [-l * 0.3, l * 0.31], 0.47, pal);
    lights(g, w / 2 - 0.46, 0.86, l / 2 + 0.02, -l / 2 - 0.02, pal);
    arrow(g, w - 0.56, l * 0.55, 2.48, -0.3, dark(col));
  },
  bus(g, { l, w }, body, pal, col) {
    under(g, w, l, col);
    g.slab(w, 2.1, l, 0.34, body, { y: 0.36 });
    const n = Math.max(3, Math.round((l - 1.6) / 1.25)), step = (l - 1.5) / n;
    for (let i = 0; i < n; i++) g.box(w + 0.04, 0.72, step - 0.28, pal.glass, { y: 1.72, z: -l / 2 + 0.6 + step * (i + 0.5), glow: 0.8 });
    g.box(w - 0.36, 1.05, 0.08, pal.glassDark, { y: 1.68, z: l / 2 + 0.01 });
    g.slab(w - 0.16, 0.16, l - 0.5, 0.08, pal.trim, { y: 2.46 });
    bumper(g, w - 0.4, 0.45, l / 2 + 0.03, pal);
    wheels(g, w / 2 - 0.14, [-l / 2 + 1.1, l / 2 - 1.1], 0.5, pal);
    lights(g, w / 2 - 0.46, 0.82, l / 2 + 0.05, -l / 2 - 0.02, pal);
    arrow(g, w - 0.6, Math.min(3.6, l * 0.6), 2.66, l * 0.08, dark(col));
  },
  truck(g, { l, w }, body, pal, col) {
    under(g, w, l, col);
    const cab = 2.05, cargo = l - cab - 0.22;
    g.box(w - 0.8, 0.3, l - 0.4, pal.dark, { y: 0.55 });
    g.slab(w - 0.1, 1.75, cab, 0.34, body, { y: 0.45, z: l / 2 - cab / 2 });
    g.box(w - 0.44, 0.72, 0.08, pal.glassDark, { y: 1.68, z: l / 2 + 0.01 });
    g.box(w - 0.06, 0.62, 0.9, pal.glassDark, { y: 1.68, z: l / 2 - 0.85 });
    g.slab(w, 1.85, cargo, 0.12, pal.trim, { y: 0.66, z: -l / 2 + cargo / 2 });
    g.box(w + 0.03, 0.42, cargo - 0.05, body, { y: 1.3, z: -l / 2 + cargo / 2 });
    bumper(g, w - 0.4, 0.5, l / 2 + 0.03, pal);
    wheels(g, w / 2 - 0.14, cargo > 4 ? [-l / 2 + 0.8, -l / 2 + 1.9, l / 2 - 1] : [-l / 2 + 0.9, l / 2 - 1], 0.5, pal);
    lights(g, w / 2 - 0.46, 0.85, l / 2 + 0.05, -l / 2 - 0.02, pal);
    arrow(g, w - 0.6, Math.min(3.2, cargo * 0.75), 2.54, -l / 2 + cargo / 2, dark(col));
  },
  // Letiskový traktor: nízka kapota vpredu, sedadlo so strieškou a oranžovým majákom vzadu.
  tractor(g, { l, w }, body, pal, col) {
    under(g, w, l, col);
    g.slab(w, 0.62, l, 0.22, body, { y: 0.4, glow: 2 });
    g.slab(w - 0.3, 0.55, l * 0.4, 0.22, body, { y: 0.98, z: l * 0.27, glow: 2 });
    g.box(w - 0.7, 0.5, 0.45, pal.dark, { y: 1.24, z: -l * 0.34 });             // sedadlo
    for (const s of [-1, 1]) for (const z of [-l * 0.44, l * 0.02]) g.box(0.12, 1.05, 0.12, pal.dark, { x: s * (w / 2 - 0.2), y: 1.5, z });
    g.slab(w - 0.05, 0.16, l * 0.56, 0.07, body, { y: 1.98, z: -l * 0.21 });
    g.cyl(0.18, 0.13, 0.22, 8, '#ff9d1e', { x: w / 2 - 0.3, y: 2.25, z: -l * 0.44, glow: 2 });
    bumper(g, w - 0.3, 0.5, l / 2 + 0.03, pal);
    wheels(g, w / 2 - 0.1, [-l * 0.3, l * 0.32], 0.45, pal);
    lights(g, w / 2 - 0.42, 0.78, l / 2 + 0.03, -l / 2 - 0.02, pal);
    arrow(g, w - 0.55, l * 0.55, 2.17, -l * 0.17, col);
  },
};

// Vozík s kuframi: farebné bočnice vláčika, kufre rôznych farieb a malá šípka smerom k ťahaču.
function cart(g, { l, w }, body, pal, col, cases) {
  under(g, w, l, col);
  g.box(w, 0.22, l, pal.dark, { y: 0.72 });
  for (const s of [-1, 1]) g.box(0.14, 0.34, l, body, { x: s * (w / 2 - 0.07), y: 0.98, glow: 2 });   // večer svietia
  g.box(w - 0.1, 0.34, 0.14, body, { y: 0.98, z: -l / 2 + 0.07, glow: 2 });
  const luggage = [[-0.5, -0.82, 1.0, 0.78, 0.95], [0.55, -0.72, 0.85, 0.55, 1.1], [-0.05, 0.12, 1.55, 0.5, 0.68]];
  luggage.forEach(([x, z, bw, bh, bl], i) => {
    const c = cases[i % cases.length];
    g.slab(bw, bh, bl, 0.14, c, { x, y: 0.83, z });
    g.box(bw * 0.4, 0.14, 0.14, pal.dark, { x, y: 0.83 + bh + 0.06, z });
  });
  g.box(w - 0.5, 0.06, 0.82, body, { y: 0.87, z: l / 2 - 0.45 });
  arrow(g, 1.0, 0.78, 0.93, l / 2 - 0.46, col);
  wheels(g, w / 2 - 0.08, [-l * 0.28, l * 0.28], 0.36, pal);
}

/** Geometria dielika v počiatku. size = { l, w, h }, body = farba, cases = farby kufrov. */
export function partGeo(type, size, body, pal, col, cases) {
  const g = new Geo();
  if (type === 'cart') cart(g, size, body, pal, col, cases);
  else SHAPES[type](g, size, body, pal, col);
  return g;
}

/** Spojka medzi vozíkmi: tyč dĺžky 1 (naťahuje sa podľa vzdialenosti). */
export function linkGeo(color) {
  const g = new Geo();
  g.box(0.42, 0.24, 1, color, { y: 0.68 });   // svetlá, aby ju bolo na tmavej ploche vidno aj v zákrute
  return g;
}
