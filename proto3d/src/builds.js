// Tri stavebné miesta: priesvitný náhľad, kladivko a po ťuknutí radostná stavba. Bez mincí a bez ukladania.
import * as THREE from './three.js';
import { Geo } from './geo.js';
import { worldMat, ghostMat, Lights } from './material.js';
import { Bridge } from './bridge.js';
import { Lot } from './parking.js';
import { lot, lotSpots } from './ground.js';
import { carGeo } from './cars.js';
import { elastic, easeOutBack } from './util.js';

const v = new THREE.Vector3();

// Značka je ikona, nie predmet: bez tieňovania, aby svietila rovnako z každej strany.
const signMat = new THREE.MeshBasicMaterial({ vertexColors: true });

function markerGeo(pal) {
  const g = new Geo(); const lit = { glow: 0.5 };
  g.cyl(2.7, 2.7, 0.6, 28, pal.trim, { rx: Math.PI / 2, glow: 0.3 });
  g.cyl(2.3, 2.3, 0.8, 28, pal.buildDisc, { rx: Math.PI / 2, glow: 2 });
  for (const s of [1, -1]) g.at(0, 0, s * 0.62, s > 0 ? 0 : Math.PI, () => { // kladivko z oboch strán
    const c = Math.cos(0.7); const n = Math.sin(0.7);
    g.box(0.46, 2.9, 0.3, pal.wood, { rz: -0.7, x: -0.1, y: -0.2, ...lit });
    g.box(2, 0.86, 0.5, pal.hammer, { rz: -0.7, x: -0.1 + n * 1.25, y: -0.2 + c * 1.25, ...lit });
  });
  return g.build();
}

/** Čiarkovaný obrys miesta na zemi. */
function outlineGeo(b, pal) {
  const g = new Geo(); const t = 0.45; const y = 0.22; const o = { glow: 2 };
  const n = (len) => Math.max(2, Math.round(len / 4));
  for (const s of [-1, 1]) {
    for (let i = 0, k = n(b.w); i < k; i++) { const x = -b.w / 2 + (i + 0.2) * b.w / k; g.rect(x, s * b.d / 2 - t / 2, x + b.w / k * 0.6, s * b.d / 2 + t / 2, y, pal.paint, o); }
    for (let i = 0, k = n(b.d); i < k; i++) { const z = -b.d / 2 + (i + 0.2) * b.d / k; g.rect(s * b.w / 2 - t / 2, z, s * b.w / 2 + t / 2, z + b.d / k * 0.6, y, pal.paint, o); }
  }
  return g.build();
}

function approachGeo(i, pal) {
  const g = new Geo(); const wide = i % 2 ? 4.4 : 6.4; const h = 1 + i * 0.12;
  for (const z of [-wide / 3, wide / 3]) g.box(0.18, h, 0.18, pal.metal, { y: h / 2, z });
  g.box(0.3, 0.25, wide + 0.6, pal.paintRed, { y: h });
  for (let k = -2; k <= 2; k++) g.cyl(0.26, 0.32, 0.4, 8, pal.trim, { y: h + 0.3, z: k * wide / 4 });
  return g;
}

export class Builds {
  constructor(w) {
    this.w = w; const { layout: L, pal, scene } = w;
    const marker = markerGeo(pal); this.sites = [];
    for (const b of L.builds) {
      const m = new THREE.Mesh(marker, signMat); const o = new THREE.Mesh(outlineGeo(b, pal), worldMat);
      o.position.set(b.x, 0, b.z); scene.add(m, o);
      const ghost = this.ghost(b); scene.add(ghost);
      this.sites.push({ ...b, m, o, ghost, done: false, phase: this.sites.length * 1.3 });
    }
  }

  ghost(b) {
    const { layout: L, pal } = this.w;
    ghostMat.color.set(pal.ghost); ghostMat.emissive.set(pal.ghost); ghostMat.emissiveIntensity = 0.35;
    if (b.id === 'bridge') {
      const g = new Bridge(this.w, ghostMat, false);
      g.set(g.poseFor(this.w.hero.doorWorld(this.w.hero.planes[1])));
      return g.root;
    }
    const g = new Geo();
    if (b.id === 'lot2') lotSpots(L.lots[1]).forEach((s, i) => { if (i % 2 === 0) g.at(s.x, 0.1, s.z, s.ry, () => { const c = carGeo('small', pal); append(g, c, pal); }); });
    else this.bars().forEach(([x, z], i) => g.at(x, 0, z, 0, () => append(g, approachGeo(i, pal), pal)));
    return new THREE.Mesh(g.build(), ghostMat);
  }

  bars() { const a = this.w.layout.approach; return Array.from({ length: a.count }, (_, i) => [a.x0 - (i + 1) * a.step, a.z]); }

  /** Oblasť pre ťuk: celé miesto aj s kladivkom nad ním. */
  box(s) { return new THREE.Box3(v.set(s.x - s.w / 2, 0, s.z - s.d / 2).clone(), new THREE.Vector3(s.x + s.w / 2, 3, s.z + s.d / 2)); }

  build(s) {
    if (s.done) return;
    s.done = true; const { anims, fx, scene } = this.w;
    anims.add(0.25, (u) => { s.m.scale.setScalar(1 + u * 0.4); }, () => {
      scene.remove(s.m, s.o, s.ghost);
      fx.puff(v.set(s.x, 0.6, s.z), 22, 2.1);
      this[s.id](s);
      this.party(s);
    });
  }

  party(s) {
    for (let i = 0; i < 3; i++) this.w.anims.add(0.01, () => {}, () => this.w.fx.confetti(v.set(s.x + (i - 1) * s.w * 0.3, 3, s.z), 26, 1.15), 0.75 + i * 0.22);
  }

  /** Kusy vyrastú zo zeme jeden po druhom. */
  rise(list, step, dur = 0.8) {
    list.forEach((m, i) => { m.scale.set(0.001, 0.001, 0.001); this.w.anims.add(dur, (u) => m.scale.set(Math.min(1, u * 3), Math.max(0.001, elastic(u)), Math.min(1, u * 3)), null, i * step); });
    this.w.anims.add(0.01, () => {}, () => this.w.shadows(), list.length * step + dur);
  }

  bridge() {
    const b = this.w.bridge = new Bridge(this.w);
    this.rise([b.base, b.arm], 0.35);
    this.w.anims.add(0.01, () => {}, () => { if (this.w.hero.state === 'stand') b.dock(); }, 1.3);
  }

  lot2() {
    const { layout: L, pal, scene } = this.w; const spec = L.lots[1];
    const g = new Geo(); lot(g, spec, pal);
    const m = new THREE.Mesh(g.build(), worldMat); m.receiveShadow = true;
    const c = new THREE.Vector3((spec.x0 + spec.x1) / 2, 0, (spec.z0 + spec.z1) / 2);
    m.geometry.translate(-c.x, 0, -c.z); m.position.copy(c); scene.add(m);
    this.w.anims.add(0.6, (u) => { const k = Math.max(0.001, easeOutBack(u)); m.scale.set(k, 1, k); });
    const n = new Lot(this.w, spec); this.w.lots.push(n); n.fill(true);
  }

  approach() {
    const { pal, scene } = this.w; const lights = []; const n = this.bars().length;
    const bars = this.bars().map(([x, z], i) => {
      const m = new THREE.Mesh(approachGeo(i, pal).build(), worldMat); m.castShadow = true; m.position.set(x, 0, z); scene.add(m);
      const wide = i % 2 ? 4.4 : 6.4;
      for (let k = -2; k <= 2; k++) lights.push({ x, y: 1.4 + i * 0.12, z: z + k * wide / 4, color: k ? pal.lightWarm : pal.lightWhite, size: k ? 3 : 4.6, day: 0.75, blink: 0.8, phase: i / n });
      return m;
    });
    this.rise(bars, 0.16);
    const L = new Lights(lights); L.grow.value = 0; scene.add(L.mesh);
    this.w.anims.add(0.8, (u) => { L.grow.value = u; }, null, bars.length * 0.16);
  }

  update(time, cam) {
    ghostMat.opacity = 0.34 + 0.1 * Math.sin(time * 2.4);
    for (const s of this.sites) {
      if (s.done) continue;
      s.m.position.set(s.markerX ?? s.x, 9 + Math.sin(time * 2.2 + s.phase) * 0.7, s.z);
      s.m.rotation.y = Math.atan2(cam.position.x - s.x, cam.position.z - s.z) + Math.sin(time * 1.4 + s.phase) * 0.3; // stále otočené k hráčovi
    }
  }
}

function append(g, other, pal) { // pridá hotovú skladačku do inej (len pre náhľady)
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(other.p, 3));
  g.add(b, pal.trim);
}
