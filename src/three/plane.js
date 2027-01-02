// Generátor lietadiel: jeden kód, tvar a náter určujú parametre z data/planes.json.
// Lietadlo smeruje do +Z, bod 0,0,0 je na zemi pod hlavným podvozkom.
import * as THREE from './three.js';
import { Geo } from './geo.js';
import { lerp, clamp } from './util.js';
import { floatBody, floatWheels } from './floats.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** Tvar trupu: polomer a výška stredu pre t = 0 (nos) .. 1 (chvost). */
function bodyShape(P) {
  const R = P.radius;
  const cy = P.gear + R * P.squash;
  const z0 = P.length * (P.wing.at + 0.07);
  return (t) => {
    let r = 1; let dy = 0;
    if (t < P.nose) {
      const u = 1 - t / P.nose;
      r = lerp(P.noseR, 1, Math.sqrt(1 - u * u));
      dy = -P.noseDrop * R * u * u;
    } else if (t > P.tail) {
      const u = (t - P.tail) / (1 - P.tail);
      r = lerp(1, P.tailR, u ** 1.55);
      dy = (1 - r) * R * P.squash * 0.72;
    }
    return { r: r * R, y: cy + dy, z: z0 - t * P.length };
  };
}

/** Bod na povrchu trupu: angle 0 = hore, kladný = ľavá strana (+X). */
function surface(P, shape) {
  return (t, angle, off = 0) => {
    const s = shape(t);
    const r = s.r + off;
    return V(Math.sin(angle) * r, s.y + Math.cos(angle) * r * P.squash, s.z);
  };
}

/** Jemnosť modelu: plná pre lietadlá hráča, nízka pre lietadlo v diaľke (bez okien, dverí a podvozku). */
const DETAIL = {
  full: { S: 28, nose: 9, mid: 5, tail: 11, lathe: 18, blades: 9 },
  low: { S: 10, nose: 3, mid: 2, tail: 3, lathe: 7, blades: 0 },
};

function body(g, P, shape, D) {
  const S = D.S; const ts = [];
  for (let i = 0; i <= D.nose; i++) ts.push(P.nose * (1 - Math.cos((i / D.nose) * Math.PI / 2)));
  const mid = D.mid;
  for (let i = 1; i < mid; i++) ts.push(lerp(P.nose, P.tail, i / mid));
  for (let i = 0; i <= D.tail; i++) ts.push(lerp(P.tail, 1, i / D.tail));
  const rings = ts.map((t) => {
    const s = shape(t);
    return Array.from({ length: S }, (_, j) => {
      const a = (j / S) * Math.PI * 2;
      return V(Math.sin(a) * s.r, s.y + Math.cos(a) * s.r * P.squash, s.z);
    });
  });
  const c = P.livery;
  g.loft(rings, (i, j) => {
    let a = ((j + 0.5) / S) * Math.PI * 2;
    if (a > Math.PI) a = Math.PI * 2 - a;
    const t = (ts[i] + (ts[i + 1] ?? 1)) / 2;
    if (t + (1 - a / Math.PI) * 0.1 > P.tailSwoosh + 0.05) return c.tail;
    if (a > P.beltAngle) return c.belly;
    if (a > P.beltAngle - 0.23) return c.stripe;
    return c.body;
  }, { smooth: true, capStart: true, capEnd: true });
}

/** Kúsok povrchu trupu (okná kabíny, dvere). ang(u) vráti [od, do] pre u 0..1 pozdĺž t. */
export function patch(g, surf, t0, t1, ang, off, color, o = {}) {
  const nt = o.nt || 3; const na = o.na || 4; const p = [];
  for (let i = 0; i < nt; i++) {
    for (let j = 0; j < na; j++) {
      const q = (a, b) => {
        const u = a / nt; const [a0, a1] = ang(u);
        return surf(lerp(t0, t1, u), lerp(a0, a1, b / na), off);
      };
      const A = q(i, j); const B = q(i, j + 1); const C = q(i + 1, j); const D = q(i + 1, j + 1);
      p.push(A, B, C, B, D, C);
    }
  }
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(p.flatMap((k) => [k.x, k.y, k.z]), 3));
  g.add(b, color, o);
}

function cockpit(g, P, surf, pal) {
  const { t0, t1, side } = P.cockpit;
  const o = { glow: 0.35 };
  for (const s of [-1, 1]) {
    const f = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    patch(g, surf, t0, t1, (u) => f(0.06, lerp(0.75, 0.62, u)), 0.025, pal.glassDark, o); // čelné sklo
    patch(g, surf, lerp(t0, t1, 0.15), t1 + (t1 - t0) * 0.35, (u) => f(lerp(0.86, 0.74, u), lerp(1.22, 1.16, u)), 0.025, pal.glassDark, o); // bočné
    patch(g, surf, lerp(t0, t1, 0.35), lerp(t0, t1, 0.75), () => f(0.16, 0.3), 0.04, pal.glass, { nt: 1, na: 1 }); // odlesk
    if (side) patch(g, surf, t1 + 0.02, t1 + 0.12, () => f(0.8, 1.4), 0.03, pal.glassDark, { glow: 0.5, nt: 1 });
  }
}

function cabin(g, P, surf, pal) {
  for (const w of P.windows) {
    for (let i = 0; i < w.n; i++) {
      const t = lerp(w.t0, w.t1, w.n === 1 ? 0 : i / (w.n - 1));
      if (!P.gearFixed && [P.door, P.tail + 0.04].some((d) => Math.abs(d - t) < 1.05 / P.length)) continue; // miesto pre dvere
      for (const s of [-1, 1]) {
        const at = surf(t, s * w.angle, 0.03);
        const m = new THREE.Matrix4().lookAt(at, at.clone().sub(V(Math.sin(s * w.angle), Math.cos(w.angle) / P.squash, 0)), V(0, 1, 0));
        const hex = new THREE.CircleGeometry(w.r, 8);
        hex.scale(0.85, 1.2, 1);
        m.setPosition(at);
        g.add(hex, w.color || pal.glassDark, { matrix: m, glow: 0.95 });
      }
    }
  }
  if (P.gearFixed) return;
  for (const t of [P.door, P.tail + 0.04]) { // dvere s rámikom
    const d = 0.62 / P.length;
    for (const s of [-1, 1]) {
      const f = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
      patch(g, surf, t - d * 1.35, t + d * 1.35, () => f(1.02, 1.86), 0.02, P.livery.stripe, { nt: 1 });
      patch(g, surf, t - d, t + d, () => f(1.07, 1.8), 0.035, pal.planeTrim, { nt: 1 });
    }
  }
}

/** Krídlo alebo chvostová plocha. secs: { p: [x,y,z nábežná hrana], chord, thick, tilt }, tilt 0 = vodorovné, PI/2 = zvislé. */
function foil(g, secs, color, mirror) {
  const prof = [[0, 0], [0.12, 0.5], [0.4, 0.55], [1, 0.06], [1, -0.06], [0.4, -0.35], [0.12, -0.35]];
  const rings = secs.map((q) => prof.map(([c, h]) => {
    const t = h * q.thick;
    return V((q.p[0] - Math.sin(q.tilt || 0) * t) * mirror, q.p[1] + Math.cos(q.tilt || 0) * t, q.p[2] - c * q.chord);
  }));
  g.loft(rings, color, { capEnd: true, flip: mirror > 0 });
}

function wings(g, P, shape) {
  const w = P.wing; const c = P.livery; const mid = shape(0.45); const top = mid.y;
  const zRoot = P.length * 0.07 + w.root * 0.5;
  const half = w.span / 2;
  const sec = (u) => ({ p: [half * u, top + w.y + w.rise * u ** 1.4, zRoot - w.sweep * u], chord: lerp(w.root, w.tip, u ** 0.8), thick: lerp(w.thick, w.thick * 0.45, u) });
  const us = [0, 0.3, 0.62, 0.9, 1];
  for (const m of [1, -1]) {
    const secs = us.map(sec);
    if (w.winglet) {
      const e = sec(1); const k = w.winglet;
      secs.push({ p: [half + k * 0.28, e.p[1] + k * 0.35, e.p[2] - k * 0.35], chord: w.tip * 0.8, thick: 0.2, tilt: 0.9 });
      secs.push({ p: [half + k * 0.45, e.p[1] + k, e.p[2] - k * 0.8], chord: w.tip * 0.5, thick: 0.14, tilt: 1.3 });
    }
    foil(g, secs, (i) => (i >= 3 ? c.tip : c.wing), m);
    if (P.strut) {
      const a = V(P.radius * 0.8 * m, mid.y - 0.55, zRoot - w.root * 0.45); const b = V(half * 0.5 * m, top + w.y + 0.05, zRoot - w.root * 0.45);
      g.box(0.13, a.distanceTo(b), 0.3, c.wing, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: a.z, rz: -Math.atan2(b.x - a.x, b.y - a.y) });
    }
  }
  return { sec, zRoot, half };
}

function tail(g, P, shape) {
  const c = P.livery; const e = shape(0.9);
  const s = P.stab;
  for (const m of [1, -1]) {
    foil(g, [0, 0.8, 1].map((u) => ({
      p: [s.span / 2 * u, e.y + s.y * 0.4 + u * 0.35, e.z + s.root * 0.75 - s.sweep * u], chord: lerp(s.root, s.tip, u), thick: lerp(0.32, 0.16, u) * (P.radius ** 0.5),
    })), (i) => (i ? c.tip : c.wing), m);
  }
  const f = P.fin; const base = shape(0.88); const y0 = base.y + base.r * P.squash * 0.55;
  foil(g, [0, 0.18, 0.78, 1].map((u) => ({
    p: [0, y0 + f.height * u, base.z + f.root * 0.72 + (u === 0 ? f.root * 0.35 : 0) - f.sweep * u], chord: lerp(f.root, f.tip, u) + (u === 0 ? f.root * 0.35 : 0), thick: lerp(0.42, 0.22, u) * (P.radius ** 0.4), tilt: Math.PI / 2,
  })), (i) => (i === 2 ? c.tip : c.tail), 1);
  return { finTop: V(0, y0 + f.height, base.z - f.sweep + f.root * 0.4) };
}

function jet(g, e, x, y, z, c, pal, D) {
  const k = e.len; const r = e.r;
  const lathe = (pts, color) => g.add(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), D.lathe), color, { x, y, z, rx: Math.PI / 2, smooth: true });
  lathe([[r * 0.62, -k * 0.55], [r * 0.9, -k * 0.2], [r * 1.02, k * 0.2], [r, k * 0.42]], c.engine);
  lathe([[r, k * 0.42], [r * 0.96, k * 0.49], [r * 0.86, k * 0.5], [r * 0.82, k * 0.4]], pal.planeTrim);
  lathe([[r * 0.82, k * 0.4], [r * 0.8, k * 0.18], [0.01, k * 0.18]], pal.dark);
  lathe([[0.01, -k * 0.72], [r * 0.32, -k * 0.5], [r * 0.6, -k * 0.5], [r * 0.62, -k * 0.55]], pal.metalDark);
  g.add(new THREE.ConeGeometry(r * 0.28, r * 0.6, 10), pal.trim, { x, y, z: z + k * 0.27, rx: Math.PI / 2 });
  for (let i = 0; i < D.blades; i++) {
    const a = (i / D.blades) * Math.PI * 2;
    g.box(r * 0.12, r * 0.52, 0.05, pal.metal, { x: x - Math.sin(a) * r * 0.5, y: y + Math.cos(a) * r * 0.5, z: z + k * 0.2, rz: a, ry: 0 });
  }
}

function propeller(r, c, pal) {
  const g = new Geo();
  g.add(new THREE.ConeGeometry(r * 0.24, r * 0.5, 12), c.engine, { rx: Math.PI / 2, z: 0.2, smooth: true });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    g.box(r * 0.17, r * 0.92, 0.09, pal.dark, { x: -Math.sin(a) * r * 0.5, y: Math.cos(a) * r * 0.5, rz: a });
    g.box(r * 0.175, r * 0.14, 0.1, pal.paintYellow, { x: -Math.sin(a) * r * 0.94, y: Math.cos(a) * r * 0.94, rz: a });
  }
  return g.build();
}

function gearGeo(P, pal, noseZ, mainX) {
  const g = new Geo(); const big = P.radius;
  const wheel = clamp(big * 0.27, 0.3, 0.62);
  const leg = (x, z, n, h) => {
    g.cyl(0.09 * big + 0.03, 0.09 * big + 0.03, h, 6, pal.metal, { x, y: h / 2 + wheel * 0.6, z });
    for (let i = 0; i < n; i++) {
      const dx = n === 1 ? 0 : (i - 0.5) * wheel * 1.3;
      g.cyl(wheel, wheel, wheel * 0.72, 12, pal.dark, { x: x + dx, y: wheel, z, rz: Math.PI / 2 });
      g.cyl(wheel * 0.5, wheel * 0.5, wheel * 0.78, 8, pal.hub, { x: x + dx, y: wheel, z, rz: Math.PI / 2 });
    }
  };
  leg(0, noseZ, P.gearFixed ? 1 : 2, P.gear + 0.2);
  for (const s of [-1, 1]) {
    leg(s * mainX, -0.3, P.gearFixed ? 1 : 2, P.gear + 0.6);
    if (big > 2) leg(s * mainX, -2.0, 2, P.gear + 0.6);
  }
  return g.build();
}

/** Povrch trupu modelu bez stavby siete: (t, uhol, odsadenie) → bod v súradniciach lietadla (nástup, scenes/Boarding). */
export const bodySurface = (P) => surface(P, bodyShape(P));

/**
 * Postaví lietadlo. Vráti { geo, gear, props, lights, door, noseZ, wing (rez krídla sec pre klapky), params }.
 * low = zjednodušená podoba do diaľky (three/foreign.js): gear je null, okná si doplní volajúci.
 */
export function makePlaneParts(P, pal, low = false) {
  const g = new Geo();
  const D = low ? DETAIL.low : DETAIL.full;
  const shape = bodyShape(P); const surf = surface(P, shape);
  body(g, P, shape, D);
  if (!low) {
    cockpit(g, P, surf, pal);
    cabin(g, P, surf, pal);
  }
  const W = wings(g, P, shape);
  if (P.floats) floatBody(g, P, pal);   // hydroplán: plaváky sú súčasť siete trupu
  const T = tail(g, P, shape);
  const props = [];
  for (const e of P.engines) {
    if (e.type === 'jet') {
      const u = e.at / W.half; const s = W.sec(u);
      for (const m of [1, -1]) {
        const y = s.p[1] - e.r * 1.12; const z = s.p[2] + e.len * 0.12;
        jet(g, e, e.at * m, y, z, P.livery, pal, D);
        g.box(0.24, e.r * 1.1, e.len * 0.75, P.livery.wing, { x: e.at * m, y: s.p[1] - e.r * 0.35, z: z - e.len * 0.32 });
      }
    } else {
      const s = shape(0);
      props.push({ geo: propeller(e.r, P.livery, pal), r: e.r, pos: V(0, s.y, s.z + 0.12) });
      g.cyl(P.radius * 0.6, P.radius * 0.42, 0.3, 16, pal.metalDark, { y: s.y, z: s.z + 0.02, rx: Math.PI / 2 });
    }
  }
  const noseGear = shape(P.gearFixed ? 0.16 : 0.13).z;
  const gear = low ? null : P.floats ? floatWheels(P, pal) : gearGeo(P, pal, noseGear, P.gearFixed ? P.radius * 1.15 : P.radius * 1.15 + 0.4);
  const tip = W.sec(1).p;
  const lights = [
    { x: tip[0], y: tip[1] + 0.2, z: tip[2] - 0.3, color: pal.lightRed, size: 2.2, day: 0.08 },
    { x: -tip[0], y: tip[1] + 0.2, z: tip[2] - 0.3, color: pal.lightGreen, size: 2.2, day: 0.08 },
    { x: 0, y: T.finTop.y + 0.2, z: T.finTop.z, color: pal.lightRed, size: 3, day: 0.7, blink: 0.9 },
    { x: 0, y: noseGear ? P.gear * 0.9 : 1, z: noseGear + 0.4, color: pal.lightWhite, size: 4, day: 0.1 },
  ];
  return { geo: g.build(), gear, props, lights, door: surf(P.door, 1.42), noseZ: shape(0).z, tailZ: shape(1).z, wing: W, params: P };
}
