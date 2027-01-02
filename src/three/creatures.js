// Priateľský tvor na jazere (W3: Nessie; W4 hroch, W5 veľryba a tuleň cez to isté). Dáta:
// data/port/water.json → water.creature {kind, x, z, everySec, upSec}. Raz za `everySec` sekúnd pomaly vystúpi,
// poobzerá sa a potopí, prvý raz firstSec po príchode. Bez zvuku. Len na letisku (nie počas pristátia, kvízu,
// výplaty, nástupu, vzletu a prestávky). Spoločné pravidlo všetkých zvieratiek: water.json → creature
// {night, firstSec} (night false = v noci spí). V noci im svietia oči a jemne obrys. Vlastná sieť: +1 vykreslenie, len kým je vynorené.
import * as THREE from './three.js';
import { Geo } from './geo.js';
import { creatureMat } from './material.js';
import { smooth } from './util.js';

const FADE = 2.5;    // sekundy na vynorenie a na potopenie

/** 0 = pod vodou, 1 = celkom hore. */
export const risen = (time, c) => {
  const p = time % c.everySec;
  return smooth(0, FADE, p) * (1 - smooth(c.upSec - FADE, c.upSec, p));
};

const SKIN = '#4fa852', BELLY = '#e9d878', DARK = '#2f7a3d';
const OUTLINE = 0.55, EYE = 0.8;   // glow (material.js): v noci telo jemne svieti vlastnou farbou, oči teplo, nie ako lampy

// Nessie z profilu: hlava smeruje do +x, y = 0 je hladina.
function nessie(g) {
  const ball = (x, y, z, r, color, s, glow = OUTLINE) => g.ball(r, 1, color, { x, y, z, s, glow, smooth: true });
  for (const [x, y, r] of [[3.4, 0.4, 1.85], [3.9, 1.9, 1.55], [4.4, 3.3, 1.35], [4.7, 4.7, 1.22], [4.8, 6.1, 1.15], [4.75, 7.4, 1.15]]) {
    ball(x, y, 0, r, SKIN);
    ball(x + r * 0.42, y - 0.15, 0, r * 0.78, BELLY);
  }
  g.at(4.9, 8.8, 0, -0.95, () => {   // hlava pootočená k divákovi
    ball(0.6, 0, 0, 1.75, SKIN, [1.2, 0.95, 1]);
    ball(2, -0.35, 0, 1.05, SKIN, [1.2, 0.85, 1]);
    for (const s of [-1, 1]) {
      ball(1.35, 0.75, s * 1.2, 0.55, '#ffffff', undefined, EYE);
      ball(1.62, 0.78, s * 1.52, 0.3, '#1f2a33', undefined, 0);
      ball(2.5, -0.2, s * 0.82, 0.16, DARK);   // nozdra
      for (const [x, y] of [[1.6, -0.75], [2.05, -0.98], [2.55, -0.95], [2.95, -0.7]]) ball(x, y, s * (x > 2.4 ? 0.7 : 0.95), 0.17, '#a8352f');   // úsmev
      g.cyl(0.16, 0.12, 1, 5, DARK, { x: 0.1, y: 1.85, z: s * 0.6, rx: s * 0.25 });
      ball(0.1, 2.4, s * 0.74, 0.3, BELLY);   // rožky s guličkou
    }
  });
  for (const [x, r] of [[-1.4, 2.5], [-6.2, 1.7]]) g.add(new THREE.TorusGeometry(r, r * 0.46, 7, 10, Math.PI), SKIN, { x, y: -0.15, glow: OUTLINE, smooth: true });
  for (const [x, y] of [[-1.4, 3.75], [-6.2, 2.55], [3.2, 5.4], [3.45, 3.7]]) g.cyl(0.55, 0.04, 1, 4, DARK, { x, y, rz: x > 0 ? 0.9 : 0 });
  g.cyl(0.9, 0.1, 2.6, 6, SKIN, { x: -9.4, y: 0.3, rz: 1.25 });
}

const HIDE = '#9d8aa8', SNOUT = '#c7a9bd', SHADE = '#6a587a', PINK = '#e79aa6';

// Hroch z profilu (rovnako do +x): najvyššie sú uši a oči, vynoria sa teda prvé. Papuľu má vždy zatvorenú.
export function hippo(g, outline = OUTLINE) {   // outline 0 = nehybné hrochy medzi stavbami (obyčajný materiál)
  const ball = (x, y, z, r, color, s, glow = outline) => g.ball(r, 1, color, { x, y, z, s, glow, smooth: true });
  ball(-3.6, 0, 0, 2.7, HIDE, [1.45, 0.72, 1.05]);   // chrbát
  ball(-0.4, 0.5, 0, 2, HIDE, [1.1, 0.9, 1]);
  ball(1.6, 1.4, 0, 1.85, HIDE, [1.15, 0.95, 1.05]);
  ball(3.7, 0.7, 0, 1.65, SNOUT, [1.1, 0.82, 1.28]);
  for (const s of [-1, 1]) {
    ball(2.2, 2.85, s * 0.95, 0.62, HIDE);
    ball(2.5, 3.02, s * 1.14, 0.38, '#ffffff', undefined, EYE);
    ball(2.76, 3.04, s * 1.27, 0.2, '#1f2a33', undefined, 0);
    ball(0.5, 3.45, s * 1.25, 0.55, HIDE, [0.75, 1.15, 0.85]);   // uško
    ball(0.72, 3.5, s * 1.38, 0.3, PINK, [0.6, 1.1, 0.8], EYE);
    ball(4.75, 1.85, s * 0.72, 0.42, SNOUT);
    ball(4.98, 2.08, s * 0.74, 0.16, SHADE, undefined, 0);   // nozdra
    for (const [x, y, z] of [[2.9, 0.75, 1.9], [3.45, 0.42, 2.08], [4.1, 0.35, 2.06], [4.7, 0.52, 1.82]]) ball(x, y, s * z, 0.17, SHADE, undefined, 0);   // úsmev
  }
}

const KINDS = { nessie: { draw: nessie, depth: 13 }, hippo: { draw: hippo, depth: 6.5 } };   // depth = o koľko je schované pod hladinou

/** Po prestavbe scenérie: c = water.creature miesta (alebo nič), level = výška hladiny. */
export function setCreature(w, c, level) {
  const kind = c && KINDS[c.kind];
  if (w.creature) w.creature.visible = false;
  if (!kind) { w.swim = null; return; }
  let mesh = w.creature;
  if (mesh?.userData.kind !== c.kind) {
    if (mesh) { w.scene.remove(mesh); mesh.geometry.dispose(); }
    const g = new Geo();
    kind.draw(g);
    mesh = w.creature = new THREE.Mesh(g.build(), creatureMat);
    mesh.userData.kind = c.kind;
    mesh.receiveShadow = true;
    mesh.visible = false;
    w.scene.add(mesh);
  }
  mesh.rotation.y = c.ry ?? 0.55;
  mesh.scale.setScalar(c.s ?? 1);
  let from = null;   // odkedy sa rátajú vynorenia; po každom návrate na letisko nanovo
  w.swim = (time) => {
    if (w.beforeRender) from = null; else from ??= time + (c.firstSec ?? 0);   // beforeRender = iná scéna berie letisko
    const awake = from !== null && time >= from && (c.night || w.night < 0.35);
    const up = awake ? risen(time - from, c) : 0;
    mesh.visible = up > 0.01;
    if (!mesh.visible) return;
    mesh.position.set(c.x, level - kind.depth * (c.s ?? 1) * (1 - up) + Math.sin(time * 1.7) * 0.18, c.z);
    mesh.rotation.y = (c.ry ?? 0.55) + Math.sin(time * 0.8) * 0.12;   // pomaly sa obzerá
  };
}
