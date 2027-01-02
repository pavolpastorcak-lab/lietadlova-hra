// Priateľský tvor na jazere (W3: Nessie; W4 hroch, W5 veľryba a tuleň cez to isté). Dáta:
// data/port/water.json → water.creature {kind, x, z, everySec, upSec}. Raz za `everySec` sekúnd pomaly vystúpi,
// poobzerá sa a potopí. Bez zvuku. Len na letisku a vo výplate (nie počas pristátia, nástupu, vzletu a prestávky),
// v noci spí. Vlastná sieť: +1 vykreslenie, len kým je vynorený.
import * as THREE from './three.js';
import { Geo } from './geo.js';
import { worldMat } from './material.js';
import { smooth } from './util.js';

const DEPTH = 13;    // o koľko je schovaný pod hladinou
const FADE = 2.5;    // sekundy na vynorenie a na potopenie

/** 0 = pod vodou, 1 = celkom hore. */
export const risen = (time, c) => {
  const p = time % c.everySec;
  return smooth(0, FADE, p) * (1 - smooth(c.upSec - FADE, c.upSec, p));
};

const SKIN = '#4fa852', BELLY = '#e9d878', DARK = '#2f7a3d';

// Nessie z profilu: hlava smeruje do +x, y = 0 je hladina.
function nessie(g) {
  const ball = (x, y, z, r, color, s) => g.ball(r, 1, color, { x, y, z, s, smooth: true });
  for (const [x, y, r] of [[3.4, 0.4, 1.85], [3.9, 1.9, 1.55], [4.4, 3.3, 1.35], [4.7, 4.7, 1.22], [4.8, 6.1, 1.15], [4.75, 7.4, 1.15]]) {
    ball(x, y, 0, r, SKIN);
    ball(x + r * 0.42, y - 0.15, 0, r * 0.78, BELLY);
  }
  g.at(4.9, 8.8, 0, -0.95, () => {   // hlava pootočená k divákovi
    ball(0.6, 0, 0, 1.75, SKIN, [1.2, 0.95, 1]);
    ball(2, -0.35, 0, 1.05, SKIN, [1.2, 0.85, 1]);
    for (const s of [-1, 1]) {
      ball(1.35, 0.75, s * 1.2, 0.55, '#ffffff');
      ball(1.62, 0.78, s * 1.52, 0.3, '#1f2a33');
      ball(2.5, -0.2, s * 0.82, 0.16, DARK);   // nozdra
      for (const [x, y] of [[1.6, -0.75], [2.05, -0.98], [2.55, -0.95], [2.95, -0.7]]) ball(x, y, s * (x > 2.4 ? 0.7 : 0.95), 0.17, '#a8352f');   // úsmev
      g.cyl(0.16, 0.12, 1, 5, DARK, { x: 0.1, y: 1.85, z: s * 0.6, rx: s * 0.25 });
      ball(0.1, 2.4, s * 0.74, 0.3, BELLY);   // rožky s guličkou
    }
  });
  for (const [x, r] of [[-1.4, 2.5], [-6.2, 1.7]]) g.add(new THREE.TorusGeometry(r, r * 0.46, 7, 10, Math.PI), SKIN, { x, y: -0.15, smooth: true });
  for (const [x, y] of [[-1.4, 3.75], [-6.2, 2.55], [3.2, 5.4], [3.45, 3.7]]) g.cyl(0.55, 0.04, 1, 4, DARK, { x, y, rz: x > 0 ? 0.9 : 0 });
  g.cyl(0.9, 0.1, 2.6, 6, SKIN, { x: -9.4, y: 0.3, rz: 1.25 });
}

const KINDS = { nessie };

/** Po prestavbe scenérie: c = water.creature miesta (alebo nič), level = výška hladiny. */
export function setCreature(w, c, level) {
  const draw = c && KINDS[c.kind];
  if (w.creature) w.creature.visible = false;
  if (!draw) { w.swim = null; return; }
  let mesh = w.creature;
  if (mesh?.userData.kind !== c.kind) {
    if (mesh) { w.scene.remove(mesh); mesh.geometry.dispose(); }
    const g = new Geo();
    draw(g);
    mesh = w.creature = new THREE.Mesh(g.build(), worldMat);
    mesh.userData.kind = c.kind;
    mesh.receiveShadow = true;
    mesh.visible = false;
    w.scene.add(mesh);
  }
  mesh.rotation.y = c.ry ?? 0.55;
  mesh.scale.setScalar(c.s ?? 1);
  w.swim = (time) => {
    const up = !w.beforeRender && w.night < 0.35 ? risen(time, c) : 0;
    mesh.visible = up > 0.01;
    if (!mesh.visible) return;
    mesh.position.set(c.x, level - DEPTH * (1 - up) + Math.sin(time * 1.7) * 0.18, c.z);
    mesh.rotation.y = (c.ry ?? 0.55) + Math.sin(time * 0.8) * 0.12;   // pomaly sa obzerá
  };
}
