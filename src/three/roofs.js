// Strechy haly terminálu (K2, K4). vault = dnešná oblúková presklená strecha; ROOFS = strechy veľkých cudzích letísk,
// meno berie data/port/places.json → cities.<id>.terminal.roof. Pôdorys ako dnešný oblúk, predná stena sa nehýbe.
import * as THREE from './three.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const GLOW = 0.85;

/** Oblúková strecha: prierez v rovine YZ potiahnutý pozdĺž X. pts = [[z, y], ...] horná hrana spredu dozadu. */
export function vault(g, w, pts, t, color, o = {}) {
  const ring = (x) => [
    ...pts.map(([z, y]) => V(x, y + t, z)),
    ...pts.slice().reverse().map(([z, y]) => V(x, y, z)),
  ];
  return g.loft([ring(-w / 2), ring(w / 2)], color, { capStart: false, capEnd: false, flip: true, ...o });
}

/** Štvoruholník; rohy a, b, c, d proti smeru hodinových ručičiek pri pohľade zvonka. */
function quad(g, a, b, c, d, color, o = {}) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, a, c, d].flatMap((v) => [v.x, v.y, v.z]), 3));
  return g.add(geo, color, o);
}

const ARCH = { rise: 4.2, t: 0.5, rib: 0.45, n: 8 };

// Londýn: jeden široký plytký oblúk s bielymi rebrami a presklenými štítmi.
function arch(g, pal, { hw, D, f, top }) {
  const { rise, t, rib, n } = ARCH, half = (D + 5) / 2, W = (hw + 2.4) / 2;
  const arc = Array.from({ length: n + 1 }, (_, i) => [(0.5 - i / n) * 2 * half, top + Math.sin((i / n) * Math.PI) * rise]);
  const yAt = (z) => { // výška spodku škrupiny v bode z (po priamych úsekoch, nech štít nemá škáru)
    const i = Math.max(0, Math.min(n - 1, Math.floor((half - z) / (2 * half) * n)));
    const [[z0, y0], [z1, y1]] = [arc[i], arc[i + 1]];
    return y0 + (y1 - y0) * (z0 - z) / (z0 - z1);
  };
  vault(g, W * 2, arc, t, pal.roof);
  for (let i = 0; i < n; i++) {
    const [z0, y0] = arc[i], [z1, y1] = arc[i + 1];
    // Biele hrany škrupiny na oboch koncoch (zakrývajú jej hrúbku).
    quad(g, V(W, y0, z0), V(W, y1, z1), V(W, y1 + t, z1), V(W, y0 + t, z0), pal.trim, { glow: 2 });
    quad(g, V(-W, y1, z1), V(-W, y0, z0), V(-W, y0 + t, z0), V(-W, y1 + t, z1), pal.trim, { glow: 2 });
    for (const x of [-hw / 4, 0, hw / 4]) { // rebrá: vrch a dva boky
      const a = x - 0.25, b = x + 0.25, p = y0 + t, q = y1 + t;
      quad(g, V(a, p + rib, z0), V(b, p + rib, z0), V(b, q + rib, z1), V(a, q + rib, z1), pal.trim);
      quad(g, V(b, p, z0), V(b, q, z1), V(b, q + rib, z1), V(b, p + rib, z0), pal.trim);
      quad(g, V(a, q, z1), V(a, p, z0), V(a, p + rib, z0), V(a, q + rib, z1), pal.trim);
    }
  }
  const zw = f - 0.35;
  const inner = arc.filter(([z]) => Math.abs(z) < zw);
  for (const s of [-1, 1]) { // presklené štíty po stranách
    const base = top + 0.5;   // od vrchu stien, inak by sklo blikalo cez bočnú stenu
    const shape = [[zw, base], [zw, yAt(zw)], ...inner, [-zw, yAt(-zw)], [-zw, base]];
    const ring = (x) => shape.map(([z, y]) => V(x, y, z));
    g.loft([ring(s * hw / 2), ring(s * (hw / 2 - 0.3))], pal.glass, { flip: s < 0, capStart: true, glow: GLOW });
  }
  // Presklený pás pod oblúkom vpredu a vzadu.
  const x = hw / 2, y0 = top + 0.4;
  quad(g, V(-x, y0, zw), V(x, y0, zw), V(x, yAt(zw), zw), V(-x, yAt(zw), zw), pal.glass, { glow: GLOW });
  quad(g, V(x, y0, -zw), V(-x, y0, -zw), V(-x, yAt(-zw), -zw), V(x, yAt(-zw), -zw), pal.glass, { glow: GLOW });
}

const MANSARD = { rise: 3.4, inset: 2.2 };

/** Vikier s oknom a strieškou; stojí na spodnej hrane strechy a pozerá k +z. */
function dormer(g, pal) {
  g.box(1.8, 2, 1.2, pal.trim, { y: 1.3, z: -0.6 });
  quad(g, V(-0.55, 0.7, 0.03), V(0.55, 0.7, 0.03), V(0.55, 1.9, 0.03), V(-0.55, 1.9, 0.03), pal.glass, { glow: GLOW });
  const gable = (z) => [V(-1.1, 2.3, z), V(1.1, 2.3, z), V(0, 3.2, z)];
  g.loft([gable(-1.4), gable(0.15)], pal.roof, { capStart: true, capEnd: true });
}

// Paríž: mansardová strecha so strmými bokmi, plochým vrchom a vikiermi.
function mansard(g, pal, { hw, D, top }) {
  const x = (hw + 2.4) / 2, z = (D + 2) / 2, { rise, inset } = MANSARD;
  const ring = (dx, dz, y) => [V(-dx, y, dz), V(dx, y, dz), V(dx, y, -dz), V(-dx, y, -dz)];
  g.loft([ring(x, z, top), ring(x - inset, z - inset, top + rise)], pal.roof, { capStart: true, capEnd: true });
  g.box(2 * x + 0.4, 0.35, 2 * z + 0.4, pal.trim, { y: top + 0.17 });
  g.box(2 * (x - inset) + 0.4, 0.35, 2 * (z - inset) + 0.4, pal.trim, { y: top + rise + 0.1 });
  for (let k = -3; k <= 3; k++) g.at(k * (hw - 4) / 6, top, z, 0, () => dormer(g, pal));
  for (const s of [-1, 1]) for (const k of [-1, 1]) g.at(s * x, top, k * 3.4, s * Math.PI / 2, () => dormer(g, pal));
}

/** top = o koľko je vrch strechy nad hornou hranou stien (dnešný oblúk má 3.6). */
export const ROOFS = {
  arch: { top: ARCH.rise + ARCH.t + ARCH.rib, draw: arch },
  mansard: { top: MANSARD.rise + 0.3, draw: mansard },
};
