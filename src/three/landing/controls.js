// Riadenie v dolnej časti obrazu pri 3D pristátí: knipel (Vrábček) alebo barany (Lastovička, Albatros). Ktoré lietadlo má čo,
// hovorí `control` v data/port/models.json; rozmery a farby data/port/landing.json → controls. Vždy jedna sieť = jedno
// vykreslenie. Vlastné farby svietia aj v noci (glow 2). Miesto na obraze mu dáva stage.js.
import * as THREE from '../three.js';
import { Geo } from '../geo.js';
import { worldMat } from '../material.js';

const O = { glow: 2 };
const KINDS = { stick, wheel, wheelBig: (g, c) => wheel(g, c, true) };

/** Platný typ riadenia; chýbajúci alebo neznámy = knipel. */
export const controlKind = (P) => (Object.hasOwn(KINDS, P?.control) ? P.control : 'stick');

/** cfg = landing.json → controls. userData.turn(k): k = −1 vľavo … 1 vpravo, volá sa po natočení siete ku kamere. */
export function control(kind, cfg) {
  const g = new Geo(), size = cfg[kind], from = KINDS[kind](g, cfg.colors);   // from = odkiaľ začína točiaca sa časť
  const m = new THREE.Mesh(g.build(), worldMat);
  m.receiveShadow = false;
  m.frustumCulled = false;
  m.userData.turn = from === undefined ? (k) => m.rotateZ(-size.tilt * k) : spinner(m.geometry, from, size.tilt);
  return m;
}

// Riadidlo sa točí okolo svojho stredu (0, 0) prepisom vrcholov, stĺpik v tej istej sieti stojí.
function spinner(geometry, from, tilt) {
  const list = ['position', 'normal'].map((n) => { const a = geometry.attributes[n]; a.setUsage(THREE.DynamicDrawUsage); return { a, base: a.array.slice() }; });
  let last = 0;
  return (k) => {
    const angle = -tilt * k;
    if (Math.abs(angle - last) < 1e-4) return;
    last = angle;
    const c = Math.cos(angle), s = Math.sin(angle);
    for (const { a, base } of list) {
      for (let i = from; i < base.length; i += 3) { a.array[i] = base[i] * c - base[i + 1] * s; a.array[i + 1] = base[i] * s + base[i + 1] * c; }
      a.needsUpdate = true;
    }
  };
}

/** Knipel: kupola, manžeta, páka s rukoväťou. Šírka základne = 1, počiatok je dole. */
function stick(g, c) {
  const k = 0.4;
  g.cyl(1.25 * k, 1.05 * k, 0.35 * k, 20, c.base, { y: 0.18 * k, ...O });
  g.ball(0.78 * k, 2, c.dome, { y: 0.42 * k, s: [1, 0.7, 1], ...O });
  for (let i = 0; i < 4; i++) g.cyl((0.52 - i * 0.08) * k, (0.46 - i * 0.08) * k, 0.16 * k, 14, i & 1 ? c.base : c.boot, { y: (0.95 + i * 0.15) * k, ...O });
  g.cyl(0.16 * k, 0.14 * k, 1.5 * k, 10, c.stalk, { y: 2 * k, ...O });
  g.cyl(0.32 * k, 0.4 * k, 1.15 * k, 12, c.grip, { y: 3.1 * k, ...O });
  g.ball(0.41 * k, 2, c.top, { y: 3.7 * k, ...O });
  g.cyl(0.14 * k, 0.14 * k, 0.16 * k, 10, c.button, { y: 3.78 * k, z: 0.32 * k, rx: 0.9, ...O });
}

// Rúrka z bodu do bodu v rovine riadidla, na konci guľa (oblý ohyb).
function tube(g, [x0, y0], [x1, y1], r, color, r1 = r) {
  g.cyl(r, r1, Math.hypot(x1 - x0, y1 - y0), 12, color, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, rz: Math.atan2(x0 - x1, y1 - y0), ...O });
  g.ball(r1, 1, color, { x: x1, y: y1, ...O });
}
const knob = (g, x, y, z, r, color) => g.cyl(r, r * 0.85, 0.03, 12, color, { x, y, z, rx: Math.PI / 2, ...O });

/** Barany: stĺpik a riadidlo v tvare U s dvoma rukoväťami. Šírka riadidla = 1, počiatok je jeho stred. Vráti začiatok riadidla. */
function wheel(g, c, big = false) {
  const t = big ? 0.043 : 0.038;
  g.cyl(0.17, 0.14, 0.07, 20, c.base, { y: -0.42, z: -0.09, ...O });
  g.ball(0.1, 2, c.dome, { y: -0.39, z: -0.09, s: [1, 0.6, 1], ...O });
  g.cyl(0.044, 0.036, 0.38, 12, c.stalk, { y: -0.18, z: -0.09, ...O });
  g.cyl(0.075, 0.075, 0.12, 14, c.boot, { z: -0.07, rx: Math.PI / 2, ...O });

  const from = g.p.length;
  for (const m of [-1, 1]) {
    tube(g, [0, -0.02], [m * 0.3, -0.05], t, c.bar);
    tube(g, [m * 0.3, -0.05], [m * 0.415, 0.02], t, c.bar);
    tube(g, [m * 0.415, 0.02], [m * 0.44, 0.09], t, c.bar);
    tube(g, [m * 0.44, 0.09], [m * 0.425, 0.31], t * 1.45, c.grip, t * 1.3);
    g.ball(t * 1.5, 2, c.top, { x: m * 0.423, y: 0.325, ...O });
    knob(g, m * 0.423, 0.33, t * 1.4, t * 0.6, c.button);
    if (big) knob(g, m * 0.436, 0.23, t * 1.4, t * 0.45, c.stalk);
  }
  if (!big) {
    g.cyl(0.095, 0.082, 0.09, 20, c.base, { z: 0.02, rx: Math.PI / 2, ...O });
    knob(g, 0, 0, 0.075, 0.045, c.top);
    return from;
  }
  // Albatros: široký stred so svetlým lemom, displejom a radom tlačidiel.
  g.box(0.3, 0.15, 0.07, c.stalk, { ...O });
  g.box(0.27, 0.12, 0.05, c.base, { z: 0.025, ...O });
  g.box(0.12, 0.05, 0.02, c.screen, { y: 0.025, z: 0.055, ...O });
  [c.button, c.light, c.top].forEach((q, i) => knob(g, (i - 1) * 0.07, -0.03, 0.055, 0.019, q));
  for (const m of [-1, 1]) knob(g, m * 0.1, 0.025, 0.055, 0.018, m < 0 ? c.light : c.top);
  return from;
}
