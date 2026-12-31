// Cudzie lietadlo na druhej dráhe (K3): zjednodušený model s vlastnými svetlami v jednej sieti (= jedno
// vykreslenie, bez tieňa) a jeho dráha letu. Kedy letí, rozhoduje scenes/port/foreign.js. Čísla: data/port/game.json.
import * as THREE from './three.js';
import { Geo } from './geo.js';
import { glossMat } from './material.js';
import { bodySurface, makePlaneParts, patch } from './plane.js';
import { merge } from './build/layer.js';

const GROUND = 0.12;    // kolesá tesne nad asfaltom
const PITCH = 0.22;     // nos pri stúpaní (rad)
const SHRINK = 0.75;    // od tejto časti stúpania sa zmenšuje: odletí do diaľky

/** Okienka a sklo kabíny (v noci svietia), polohové svetlá (svietia vlastnou farbou) a tri nohy podvozku. */
function extras(P, pal, k) {
  const g = new Geo(); const surf = bodySurface(P);
  const { t0, t1 } = P.cockpit;
  for (const s of [-1, 1]) {
    const side = (a, b) => () => (s > 0 ? [a, b] : [-b, -a]);
    for (let i = 0; i < 7; i++) {
      const t = 0.27 + i * 0.065;
      patch(g, surf, t, t + 0.032, side(1.12, 1.42), 0.08, pal.glassDark, { nt: 1, na: 1, glow: 0.95 });
    }
    patch(g, surf, t0, t1 + 0.02, side(0.12, 0.95), 0.08, pal.glassDark, { nt: 1, na: 1, glow: 0.5 });
  }
  const [red, green, tail] = k.lights;
  for (const [l, size] of [[red, 0.8], [green, 0.8], [tail, 0.9]]) g.box(size, size, size, l.color, { x: l.x, y: l.y, z: l.z, glow: 2 });
  const leg = (x, z) => g.box(0.45, P.gear + 0.5, 0.8, pal.dark, { x, y: (P.gear + 0.5) / 2, z });
  leg(0, k.noseZ - P.length * 0.13);
  for (const s of [-1, 1]) leg(s * (P.radius * 1.15 + 0.4), -0.8);
  return g.build();
}

/** model = záznam z data/port/models.json. Sieť hľadí nosom na východ; userData.triangles pre poistku rozpočtu. */
export function build(model, pal, livery) {
  const P = { ...model, livery };
  const k = makePlaneParts(P, pal, true);
  const parts = [k.geo, ...k.props.map((p) => p.geo.translate(p.pos.x, p.pos.y, p.pos.z)), extras(P, pal, k)];
  const g = merge(parts);
  parts.forEach((q) => q.dispose());
  const mesh = new THREE.Mesh(g, glossMat);
  mesh.rotation.order = 'YXZ';
  mesh.userData.triangles = g.attributes.position.count / 3;
  return mesh;
}

/** Kde je lietadlo t sekúnd po štarte: rozjazd so zrýchlením, potom stúpanie. { x, y, pitch, scale, done } */
export function flight(c, t) {
  if (t < c.rollSec) {
    const u = Math.max(0, t) / c.rollSec;
    return { x: c.x + (c.liftX - c.x) * u * u, y: 0, pitch: 0, scale: 1, done: false };
  }
  const s = Math.min(t - c.rollSec, c.climbSec), u = s / c.climbSec;
  const v = (2 * (c.liftX - c.x)) / c.rollSec;                          // rýchlosť pri odlepení
  const a = (2 * (c.endX - c.liftX - v * c.climbSec)) / c.climbSec ** 2;
  return {
    x: c.liftX + v * s + (a * s * s) / 2, y: c.height * u ** 1.5, pitch: PITCH * Math.min(1, s / 0.8),
    scale: u > SHRINK ? Math.max(0.02, (1 - u) / (1 - SHRINK)) : 1, done: t >= c.rollSec + c.climbSec,
  };
}

/** Postaví sieť na miesto z flight(); z = os druhej dráhy. */
export function place(mesh, p, z) {
  mesh.position.set(p.x, GROUND + p.y, z);
  mesh.rotation.set(-p.pitch, Math.PI / 2, 0);
  mesh.scale.setScalar(p.scale);
}

const at = new THREE.Vector3();
/** Je bod v zábere kamery? (Pri otočení, posune či priblížení lietadlo počká, kým ho bude vidno.) */
export function inView(cam, point) {
  at.copy(point).project(cam);
  return at.z < 1 && Math.abs(at.x) < 0.95 && Math.abs(at.y) < 0.95;
}
