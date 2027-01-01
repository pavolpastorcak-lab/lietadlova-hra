// Zvieratá v krajine (N5, Keňa): pokojné žirafy v sieti vecí letiska, žiadne vykreslenia navyše a žiadny pohyb.
// data/port/places.json → animals [{x, z, ry, s, graze}] (graze = pasie sa, krk dole). Stoja mimo dráhy a stavieb.
import * as THREE from './three.js';
import { heightAt } from './terrain.js';

const COAT = '#ffd270', SPOT = '#96501f', SOFT = '#f8e2b4', DARK = '#4a3222', EARTH = '#c9774a';
const R = 7;   // polovica plošiny pod zvieraťom
const valid = (list) => (list || []).filter((p) => Number.isFinite(p?.x) && Number.isFinite(p?.z));

/** Obdĺžniky rovného terénu pod zvieratami (tam nerastú stromy). */
export const animalFlats = (list) => valid(list).map((p) => {
  const r = R * (p.s ?? 1);
  return { x0: p.x - r, x1: p.x + r, z0: p.z - r, z1: p.z + r };
});

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Zrezaný kužeľ z bodu a (polomer ra) do bodu b (rb). */
function limb(g, a, b, ra, rb, sides, color) {
  const dir = b.clone().sub(a), geo = new THREE.CylinderGeometry(rb, ra, dir.length(), sides, 1);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.normalize()));
  geo.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  g.add(geo, color);
}
/** Plochá škvrna s normálou n (šesťuholník tesne nad povrchom). */
function spot(g, at, n, r) {
  const geo = new THREE.CircleGeometry(r, 6);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n.normalize()));
  geo.translate(at.x, at.y, at.z);
  g.add(geo, SPOT);
}

const BODY = { y: 5.3, a: 2, b: 1.25, c: 1.05 };
const SPOTS = [[-1.3, 0.1, 0.4], [-0.55, 0.45, 0.46], [-0.35, -0.4, 0.38], [0.45, 0.1, 0.5], [1.2, 0.4, 0.34], [1.15, -0.4, 0.3], [-1.15, -0.55, 0.26]];

/** Jedna žirafa pozerajúca v smere +x, nohy na y = 0. Vrchy nôh sa zbiehajú dovnútra a sú skryté v tele. */
export function giraffe(g, graze = false) {
  for (const x of [-1.2, 1.2]) for (const s of [-1, 1]) {
    const foot = V(x * 1.06, 0, s * 0.72);
    limb(g, foot, V(x * 0.85, 5.2, s * 0.38), 0.24, 0.48, 6, COAT);
    limb(g, foot, V(foot.x, 0.55, s * 0.7), 0.36, 0.28, 6, DARK);
  }
  g.ball(1, 1, COAT, { y: BODY.y, s: [BODY.a, BODY.b, BODY.c] });
  for (const s of [-1, 1]) for (const [x, y, r] of SPOTS) {
    const z = s * BODY.c * Math.sqrt(Math.max(0.05, 1 - (x / BODY.a) ** 2 - (y / BODY.b) ** 2));
    const n = V(x / BODY.a ** 2, y / BODY.b ** 2, z / BODY.c ** 2);
    spot(g, V(x, BODY.y + y, z).addScaledVector(n.clone().normalize(), 0.06), n, r);
  }
  // Krk od pliec k hlave: hore, alebo dole k tráve
  const root = V(1.35, 5.6, 0), head = graze ? V(5, 2.1, 0) : V(3.2, 10.4, 0);
  limb(g, root, head, 0.74, 0.38, 7, COAT);
  const along = head.clone().sub(root).normalize(), side = V(-along.y, along.x, 0);
  for (const t of [0.22, 0.45, 0.68]) for (const s of [-1, 1]) {
    const radius = 0.74 - 0.36 * t;
    spot(g, root.clone().lerp(head, t).add(V(0, 0, s * (radius + 0.02))).addScaledVector(side, 0.08 * s), V(0, 0, s), radius * 0.62);
  }
  limb(g, root.clone().addScaledVector(side, 0.55), head.clone().addScaledVector(side, 0.34), 0.16, 0.12, 4, SPOT);   // hriva
  g.at(head.x, head.y, 0, 0, () => {
    g.ball(1, 1, COAT, { x: 0.35, y: 0.1, s: [0.9, 0.56, 0.52] });
    g.ball(1, 0, SOFT, { x: 1.05, y: -0.08, s: [0.46, 0.34, 0.38] });
    for (const s of [-1, 1]) {
      limb(g, V(0.05, 0.45, s * 0.2), V(-0.1, 1.25, s * 0.28), 0.11, 0.09, 4, COAT);   // rožky
      g.ball(0.2, 0, DARK, { x: -0.1, y: 1.32, z: s * 0.28 });
      g.ball(1, 0, SPOT, { x: -0.3, y: 0.42, z: s * 0.68, rx: -s * 0.5, s: [0.2, 0.2, 0.42] });   // uši
      g.ball(0.13, 0, DARK, { x: 0.65, y: 0.25, z: s * 0.47 });   // oči
    }
  });
  limb(g, V(-1.85, 5.6, 0), V(-2.5, 3.4, 0), 0.14, 0.09, 4, COAT);
  g.ball(0.34, 0, DARK, { x: -2.53, y: 3.15, s: [0.8, 1.3, 0.8] });
}

/** Pridá zvieratá do siete g, pod nimi fľak červenej zeme. */
export function addAnimals(g, list) {
  for (const p of valid(list)) {
    const y = heightAt(p.x, p.z), s = p.s ?? 1;
    g.disc(p.x + Math.cos(p.ry || 0), p.z, R * 0.85 * s, y + 0.09, EARTH, 12);
    g.at(p.x, y, p.z, p.ry || 0, () => {
      const base = g.base.clone();
      g.base.multiply(new THREE.Matrix4().makeScale(s, s, s));
      giraffe(g, !!p.graze);
      g.base.copy(base);
    });
  }
}
