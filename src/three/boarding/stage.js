// Tvary nástupu vonku (D5): pojazdné schody, nová brána so stožiarom vlajky, šípka a dvere lietadla.
// Všetko ide do materiálu sveta (farby vo vrcholoch), glow = večer prisvietené.
import * as THREE from '../three.js';
import { Geo } from '../geo.js';
import { patch } from '../plane.js';
import { GROUND } from './math.js';

const LIT = 0.35;   // teplé nočné prisvietenie, aby schody a bránu bolo vidno

/** Schody: počiatok je pod horným koncom plošiny, stúpajú k +x. st = math.stairsOf. */
export function stairsGeo(st, pal) {
  const g = new Geo();
  const { run, landing, width, rail, sill } = st;
  const rise = sill - GROUND, angle = Math.atan2(rise, run), slope = Math.hypot(run, rise);
  const low = -(landing + run), mid = -landing - run / 2, half = (GROUND + sill) / 2, o = { glow: LIT };
  const steps = Math.max(5, Math.round(rise / 0.3));
  for (let i = 0; i < steps; i++) {
    const y = GROUND + (rise * (i + 1)) / steps;
    g.box(run / steps + 0.02, 0.12, width - 0.2, pal.trim, { x: low + (run * (i + 0.5)) / steps, y: y - 0.06, ...o });
  }
  g.box(landing, 0.2, width, pal.paintYellow, { x: -landing / 2, y: sill - 0.1, ...o });
  for (const s of [-1, 1]) {
    const z = s * (width / 2 - 0.07);
    g.box(slope, 0.46, 0.14, pal.paintYellow, { x: mid, y: half - 0.22, z, rz: angle, ...o });   // bočnica
    g.box(slope + 0.1, 0.13, 0.13, pal.accentRed, { x: mid, y: half + rail, z, rz: angle, ...o });   // madlo
    g.box(landing, 0.13, 0.13, pal.accentRed, { x: -landing / 2, y: sill + rail, z, ...o });
    for (const [x, y] of [[low + 0.08, GROUND], [mid, half], [-landing, sill], [-0.06, sill]]) g.box(0.1, rail, 0.1, pal.metalDark, { x, y: y + rail / 2, z, ...o });
  }
  const base = landing + run * 0.4;
  g.slab(base, 0.34, width - 0.3, 0.08, pal.metal, { x: -base / 2, y: 0.34, ...o });
  for (const x of [-0.25, -landing]) g.box(0.2, sill - 0.75, width - 0.6, pal.paintYellow, { x, y: 0.68 + (sill - 0.75) / 2, ...o });
  for (const x of [-0.4, -base + 0.4, low + 0.25]) {
    for (const s of [-1, 1]) g.cyl(0.3, 0.3, 0.24, 10, pal.dark, { x, y: 0.42, z: s * (width / 2 - 0.05), rx: Math.PI / 2 });
  }
  return g.build();
}

/** Lávka na móle (W2a): dosky zo stredu móla hore k dverám a lano ako zábradlie. Počiatok ako pri schodoch. */
export function gangGeo(st, pal, water) {
  const g = new Geo(), o = { glow: LIT };
  const { run, landing, width, rail, sill } = st;
  const rise = sill - GROUND, angle = Math.atan2(rise, run), slope = Math.hypot(run, rise), mid = -landing - run / 2, half = (GROUND + sill) / 2;
  const planks = Math.round(slope / 0.5);
  for (let i = 0; i < planks; i++) {
    const k = (i + 0.5) / planks;
    g.box(slope / planks - 0.06, 0.14, width, i & 1 ? water.wood : pal.paintYellow, { x: -landing - run * (1 - k), y: GROUND + rise * k, rz: angle, ...o });
  }
  g.box(landing, 0.16, width, pal.paintYellow, { x: -landing / 2, y: sill - 0.06, ...o });
  for (const s of [-1, 1]) {
    const z = s * (width / 2 - 0.07);
    g.box(slope + 0.1, 0.11, 0.11, pal.accentRed, { x: mid, y: half + rail, z, rz: angle, ...o });
    g.box(landing, 0.11, 0.11, pal.accentRed, { x: -landing / 2, y: sill + rail, z, ...o });
    for (const [x, y] of [[-landing - run + 0.1, GROUND], [mid, half], [-landing, sill], [-0.06, sill]]) g.box(0.12, rail, 0.12, water.woodDark, { x, y: y + rail / 2, z, ...o });
  }
  g.box(0.5, 0.18, width + 0.3, water.woodDark, { x: -landing - run + 0.25, y: GROUND + 0.06, ...o });   // prah na móle
  return g.build();
}

/** Brána na termináli (súradnice sveta) a malý stožiar vlajky (flag = null bez vlajky). gate = null: len stožiar. */
export function gateGeo(gate, flag, pal) {
  const g = new Geo(), o = { glow: LIT };
  if (gate) door(g, gate, pal);
  if (flag) {
    g.cyl(0.55, 0.42, 0.35, 8, pal.concrete, { x: flag.x, y: GROUND + 0.15, z: flag.z });
    g.cyl(0.17, 0.12, flag.mast, 8, pal.trim, { x: flag.x, y: flag.mast / 2, z: flag.z, ...o });
    g.ball(0.3, 0, pal.coin, { x: flag.x, y: flag.mast + 0.15, z: flag.z, ...o });
  }
  return g.build();
}

function door(g, gate, pal) {
  const { x, z, w, h, color } = gate, o = { glow: LIT }, own = { glow: 2 };   // 2 = večer svieti vlastnou farbou, nie do olivova
  for (const s of [-1, 1]) g.box(0.6, h, 0.75, color, { x: x + s * (w / 2 - 0.3), y: GROUND + h / 2, z, ...own });
  g.box(w, 0.7, 0.8, color, { x, y: GROUND + h - 0.35, z, ...own });
  g.slab(w + 0.8, 0.3, 1.9, 0.08, pal.trim, { x, y: GROUND + h, z: z + 0.45, ...o });
  g.box(w - 1.1, h - 0.6, 0.08, pal.dark, { x, y: GROUND + (h - 0.6) / 2, z: z - 0.2 });   // tmavý vnútrajšok pred sklom terminálu (z − 0,36)
  g.box(w - 1.2, 0.05, 2.4, color, { x, y: GROUND + 0.02, z: z + 1.3, ...o });   // koberec von z brány
}

/** Roleta brány: počiatok hore, visí dole (mierka y ju vyroluje). */
export function leafGeo(gate, pal) {
  const g = new Geo();
  const height = gate.h - 0.68, n = 6;
  for (let i = 0; i < n; i++) {
    g.box(gate.w - 1.15, height / n - 0.03, 0.14, i & 1 ? gate.color : pal.trim, { y: -(height * (i + 0.5)) / n, glow: i & 1 ? 2 : LIT });
  }
  g.box(0.9, 0.18, 0.1, pal.metalDark, { y: -height + 0.3, z: 0.1 });
  return g.build();
}

/** Šípka nadol nad bránou: „sem ťukni“ (farbu dáva materiál). */
export function beaconGeo() {
  const g = new Geo();
  g.cyl(0.02, 1.1, 1.2, 12, '#ffffff');
  g.box(0.8, 0.95, 0.5, '#ffffff', { y: 1.05 });
  return g.build();
}

/** Dvere lietadla v jeho súradniciach, stred v z = 0 (mesh sa posunie na z). open = tmavý otvor, inak zavreté. */
export function doorGeo(P, surf, t, open, pal) {
  const g = new Geo();
  const d = 0.62 / P.length, z = surf(t, 1.42).z;
  const part = (k, a0, a1, off, color) => patch(g, surf, t - d * k, t + d * k, () => [a0, a1], off, color);
  if (open) {
    if (P.gearFixed) part(1.35, 1.02, 1.86, 0.045, P.livery.stripe);   // otvorené dvere si nechajú rám
    part(0.98, 1.07, 1.8, 0.085, pal.dark);
  } else {
    part(1.35, 1.02, 1.86, 0.045, P.livery.stripe);
    part(1, 1.07, 1.8, 0.065, pal.planeTrim);
    part(0.45, 1.16, 1.4, 0.085, pal.glassDark);
  }
  return { geo: g.build().translate(0, 0, -z), z };
}

/** Plochý kruh na tieň pod postavou a pod schodmi (jedna inštancovaná sieť). */
export const discGeo = () => new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2);
