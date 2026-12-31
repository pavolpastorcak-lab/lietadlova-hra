// Modely stavieb (S3, S4b): most, parkovisko, svetlá pred dráhou a hasičská stanica v troch podobách; kaviareň,
// vyhliadka a radar sú v modelsNew.js. Kreslia sa do spoločnej geometrie `things` (three/build/layer.js), preto bez
// vlastných materiálov a bez náhody (pole jitter sa nepoužíva). Pevné stavby sú v súradniciach letiska, voľná má
// stred v nule a čelo k +z. Stropy trojuholníkov: data/port/builds.json.
import * as THREE from '../three.js';
import { Geo } from '../geo.js';
import { fixedGeo, innerGeo, outerGeo, FLOOR, SEC } from '../bridge.js';
import { lot, lotSpots } from '../ground.js';
import { car, rim, rimColor, pad, flag } from './parts.js';
import { NEW_MODELS } from './modelsNew.js';

/** Miesta svetiel pred dráhou: pár svetiel na každej priečke (a = layout.approach). Výška a šírka podľa podoby. */
const bars = (a, tier = 1) => Array.from({ length: a.count }, (_, i) => ({
  i, x: a.x0 - (i + 1) * a.step, z: a.z,
  wide: tier === 3 ? 8 : i % 2 ? 4.4 : 6.4,
  h: [1 + i * 0.12, 3 + i * 0.16, 5.2][tier - 1],
}));

/** Body, ktoré v noci žiaria a blikajú smerom k dráhe (pridajú sa do svetiel letiska, žiadne vykreslenie navyše). */
export function lampsOf(id, L, pal, tier = 1) {
  if (id !== 'lights') return [];
  const row = tier === 1 ? [-2, -1, 0, 1, 2] : [-1, 0, 1], gap = tier === 1 ? 4 : 3;
  return bars(L.approach, tier).flatMap(({ i, x, z, wide, h }) => row.map((k) => ({
    x, y: h + 0.4, z: z + k * wide / gap, color: k ? pal.lightWarm : pal.lightWhite, size: k ? 3 : 4.6, day: 0.75, blink: 0.8, phase: i / L.approach.count,
  })));
}

// Druhé rameno mosta (podoba 3): jednoduchšie než prvé, smeruje od terminálu na západ.
function secondArm(g, pal, B, len) {
  g.at(B.x, FLOOR + 1.35, B.z, -1.45, () => {
    g.box(2.2, 2.4, len, pal.wall, { z: len / 2 });
    g.box(2.26, 0.8, len - 1, pal.glass, { y: 0.3, z: len / 2, glow: 0.85 });
    g.box(2.3, 0.3, len, rimColor(pal, 3), { y: 1.2, z: len / 2 });
    g.box(3, 3, 2.4, pal.wall, { z: len + 0.6 });
    g.box(3.1, 0.35, 2.6, rimColor(pal, 3), { y: 1.6, z: len + 0.6 });
    g.box(0.4, FLOOR, 0.4, pal.metal, { y: -1.2 - FLOOR / 2, z: len - 1 });
  });
}

/**
 * Koruna mosta podoby 2 a 3: špicatá strecha rotundy s vlajkou a lampy, v podobe 3 aj druhé rameno. Berie ju
 * stojaci most aj rukáv pri nástupe (three/boarding/bridge.js), ktorý má kužeľ nižší a lampy ani rameno nemá.
 */
export function bridgeCrown(g, pal, B, tier, { cone = [3.1, 3], lamps = [-2, 8], arm = 7 } = {}) {
  const [r, h] = cone;
  g.cyl(r, 0.12, h, 10, rimColor(pal, tier), { x: B.x, y: FLOOR + 3.3 + h / 2, z: B.z });
  flag(g, pal, pal.accentRed, B.x, B.z, 3.2, FLOOR + 3 + h);
  for (const dz of lamps) {
    g.box(0.3, 5, 0.3, pal.metalDark, { x: B.x - 7.6, y: 2.5, z: B.z + dz });
    g.box(1, 0.7, 1, pal.lamp, { x: B.x - 7.6, y: 5.2, z: B.z + dz, glow: 2 });
  }
  if (tier === 3) {
    if (arm) secondArm(g, pal, B, arm);
    flag(g, pal, pal.accentBlue, B.x - 2.4, B.z, 3, FLOOR + 3.3);
  }
}

// Lampy a parkovacia značka „P“.
function sign(g, pal, x, z, h) {
  g.box(0.3, h, 0.3, pal.metal, { x, y: h / 2, z });
  g.box(2.6, 2.6, 0.3, pal.accentBlue, { x, y: h + 1, z });
  g.box(0.4, 1.8, 0.36, pal.paint, { x: x - 0.55, y: h + 1, z });
  for (const [w, y] of [[1.2, 1.7], [1.2, 0.9]]) g.box(w, 0.4, 0.36, pal.paint, { x: x + 0.05, y: h + y, z });
  g.box(0.4, 1.2, 0.36, pal.paint, { x: x + 0.5, y: h + 1.3, z });
}

// Prístrešok nad radom parkovacích miest: pruhovaná strecha na stĺpikoch.
function canopy(g, pal, spec, z) {
  const x0 = spec.x0 + 2, w = spec.x1 - spec.x0 - 4, n = 5;
  for (let k = 0; k < n; k++) g.box(w / n, 0.4, 7.6, k % 2 ? pal.paint : pal.accentBlue, { x: x0 + (k + 0.5) * w / n, y: 4, z });
  for (const x of [x0 + 0.3, x0 + w - 0.3]) for (const d of [-3.4, 3.4]) g.box(0.35, 3.9, 0.35, pal.metal, { x, y: 1.95, z: z + d });
}

const MODELS = {
  bridge({ L, pal, tier }) {
    const B = L.bridge, arm = new THREE.Matrix4().makeRotationY(B.parkAngle).setPosition(B.x, FLOOR + 1.35, B.z);
    const outer = outerGeo(pal).build();
    outer.translate(0, 0, B.parkLength - SEC - 1);
    const list = [fixedGeo(L, pal).build().translate(B.x, 0, B.z), innerGeo(pal).build().applyMatrix4(arm), outer.applyMatrix4(arm)];
    if (tier === 1) return list;
    // podoba 2: vysoká špicatá strecha s vlajkou a dve lampy; podoba 3: druhé rameno, zlatá strecha a vlajky
    const g = new Geo();
    bridgeCrown(g, pal, B, tier);
    return [...list, g.build()];
  },
  lot2({ L, pal, look, tier }) {
    const spec = L.lots[1], ground = new Geo();
    lot(ground, spec, pal);
    rim(ground, spec.x0 - 0.7, spec.z0 - 0.7, spec.x1 + 0.7, spec.z1 + 0.7, rimColor(pal, tier));
    const spots = lotSpots(spec), mid = (spec.z0 + spec.z1) / 2;
    // podoba 2: strecha nad zadným radom (áut menej); podoba 3: zastrešené celé, autobus a vlajky
    if (tier > 1) canopy(ground, pal, spec, spec.z1 - 4.2);
    if (tier === 3) {
      canopy(ground, pal, spec, spec.z0 + 4.2);
      for (const x of [spec.x0 + 1, spec.x1 - 1]) flag(ground, pal, pal.accentRed, x, mid, 10);
    }
    sign(ground, pal, spec.x1 - 1.6, spec.z1 - 0.6, tier === 1 ? 3 : 5.4);
    const parked = look.parked.slice(0, [6, 4, 3][tier - 1]).map(([kind, i, color]) => {
      const s = spots[i];
      return car(kind, pal.cars[color % pal.cars.length], pal).rotateY(s.ry).translate(s.x, 0.1, s.z);
    });
    if (tier === 3) parked.push(car('bus', pal.cars[2], pal).rotateY(Math.PI / 2).translate((spec.x0 + spec.x1) / 2 - 3, 0.1, mid));
    return [ground.build(), ...parked];
  },
  lights({ L, pal, tier }) {
    const g = new Geo(), rainbow = [pal.accentRed, pal.accent, pal.paintYellow, pal.cars[3], pal.accentBlue, pal.cars[6]];
    for (const { i, x, z, wide, h } of bars(L.approach, tier)) {
      if (tier === 3) {   // farebné brány
        for (const s of [-1, 1]) g.box(0.6, h, 0.6, rainbow[i % 6], { x, y: h / 2, z: z + s * wide / 2 });
        g.box(0.8, 0.8, wide + 0.6, rainbow[i % 6], { x, y: h, z });
        g.box(0.5, 0.4, 0.7, pal.lightWarm, { x, y: h + 0.6, z, glow: 2 });
        continue;
      }
      g.box(tier === 1 ? 0.24 : 0.4, h, tier === 1 ? 0.24 : 0.4, tier === 1 ? pal.metal : pal.paint, { x, y: h / 2, z });
      g.box(0.3, tier === 1 ? 0.25 : 0.5, wide + 0.6, pal.paintRed, { x, y: h, z });
      for (const s of tier === 1 ? [-1, 1] : [-1, 0, 1]) g.box(0.5, 0.4, 0.6, pal.lightWarm, { x, y: h + 0.4, z: z + s * wide / 3, glow: 2 });
    }
    const end = L.approach.x0 - L.approach.count * L.approach.step - 3;   // koniec radu (ďalej od dráhy)
    // Dve brány: na začiatku radu (nižšia, lietadlo je tam už nízko) a na jeho konci.
    if (tier === 2) for (const [x, h] of [[L.approach.x0 - 3.4, 5], [end, 6]]) {
      for (const s of [-1, 1]) g.box(0.6, h, 0.6, pal.paintRed, { x, y: h / 2, z: L.approach.z + s * 4 });
      g.box(0.8, 0.8, 8.6, pal.paint, { x, y: h, z: L.approach.z });
    }
    if (tier === 3) for (const s of [-1, 1]) flag(g, pal, rimColor(pal, 3), end, L.approach.z + s * 4, 8);
    return [g.build()];
  },
  // Hasičská stanica: garáž, veža so sirénou a auto s rebríkom. Podoba 2 má tretie vráta a druhé auto,
  // podoba 3 vysokú vežu s vlajkou a striekajúcu vodu.
  fire({ pal, tier }) {
    const g = new Geo(), big = tier > 1, tall = tier === 3 ? 14 : 9;
    pad(g, pal, tier);
    g.slab(big ? 11 : 10.4, 4.6, 6.4, 0.3, pal.paintRed, { x: big ? -2.3 : -2.2, z: -2.2 });
    g.slab(big ? 11.4 : 11, 0.7, 7, 0.3, pal.roof, { x: big ? -2.3 : -2.2, y: 4.6, z: -2.2 });
    for (const x of big ? [-5.9, -2.4, 1.1] : [-4.7, 0.3]) {
      const w = big ? 3 : 4;
      g.box(w, 3.4, 0.2, pal.wall, { x, y: 1.7, z: 1.05 });
      g.box(w - 0.6, 0.7, 0.24, pal.glass, { x, y: 2.6, z: 1.06, glow: 0.8 });
      if (!big) for (const y of [0.7, 1.4]) g.box(3.8, 0.12, 0.24, pal.metalDark, { x, y, z: 1.06 });
    }
    if (big) {   // poschodie nad garážou
      g.box(7.4, 3, 5.4, pal.wall, { x: -3.6, y: 6.8, z: -2.4 });
      g.box(8, 0.6, 6, pal.paintRed, { x: -3.6, y: 8.6, z: -2.4 });
      for (const x of [-5.4, -1.8]) g.box(1.8, 1.3, 0.2, pal.glass, { x, y: 6.9, z: 0.34, glow: 0.85 });
    }
    g.slab(3.4, tall, 3.4, 0.3, pal.wall, { x: 5.6, z: -3.4 });
    g.cyl(2.7, 0.1, 2.2, 4, pal.paintRed, { x: 5.6, y: tall + 1.4, z: -3.4, ry: Math.PI / 4 });
    for (let k = 0; k < (tier === 3 ? 3 : 2); k++) g.box(1.4, 1.2, 0.2, pal.glass, { x: 5.6, y: 4.4 + k * 3.6, z: -1.65, glow: 0.85 });
    g.box(0.7, 0.6, 0.7, pal.lightRed, { x: 5.6, y: tall + 0.2, z: -1.9, glow: 2 });
    g.at(3.6, 0, 3.4, Math.PI / 2, () => {   // auto stojí bokom k hráčovi, nech je vidno rebrík
      g.slab(2.4, 1.7, 4.2, 0.25, pal.paintRed, { y: 0.6, z: -0.6 });
      g.slab(2.4, 2.2, 1.6, 0.3, pal.paint, { y: 0.6, z: 2.4 });
      g.box(2.44, 0.7, 1, pal.glassDark, { y: 2.1, z: 2.6 });
      for (const x of [-0.55, 0.55]) g.box(0.14, 0.14, 5, pal.metal, { x, y: 2.75, z: -0.3 });
      for (let k = 0; k < (big ? 4 : 6); k++) g.box(1.1, 0.1, 0.14, pal.metal, { y: 2.75, z: -2.4 + k * (big ? 1.4 : 0.85) });
      for (const z of [-2, 2.2]) for (const s of [-1, 1]) g.cyl(0.6, 0.6, 0.45, 8, pal.dark, { x: s * 1.15, y: 0.6, z, rz: Math.PI / 2 });
    });
    if (big) g.at(-4, 0, 3.6, Math.PI / 2, () => {   // druhé, menšie auto
      g.slab(2.2, 1.8, 4, 0.25, pal.paintRed, { y: 0.6 });
      g.box(2.24, 0.7, 1.2, pal.glassDark, { y: 2, z: 1.4 });
      for (const z of [-1.3, 1.3]) for (const s of [-1, 1]) g.cyl(0.55, 0.55, 0.45, 6, pal.dark, { x: s * 1.05, y: 0.6, z, rz: Math.PI / 2 });
    });
    if (tier === 3) {
      flag(g, pal, pal.accent, 5.6, -3.4, 3.4, tall + 2.2);
      for (let k = 0; k < 6; k++) {   // oblúk vody z rebríka
        const s = 0.9 + k * 0.22;
        g.box(s, s, s, k % 2 ? pal.water : pal.waterLight, { x: 2.6 - k * 1.7, y: 3.8 + 6 * Math.sin((k + 0.4) * 0.5), z: 4.6, rz: k * 0.6 });
      }
    }
    return [g.build()];
  },
  ...NEW_MODELS,
};

/** Geometrie stavby (zoznam), alebo null pre neznámu vec. ctx = { L: layout, pal, look: builds.json → look, tier }. */
export const buildingModel = (id, ctx) => MODELS[id]?.({ ...ctx, tier: ctx.tier || 1 }) || null;
