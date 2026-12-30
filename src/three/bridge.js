// Nástupný rukáv: otočí sa a vysunie k dverám podľa typu lietadla, pri odchode sa odtiahne.
import * as THREE from './three.js';
import { Geo } from './geo.js';
import { worldMat } from './material.js';
import { easeInOut, lerp } from './util.js';

export const FLOOR = 3.3; export const SEC = 6.4;

export function fixedGeo(L, pal) {
  const g = new Geo(); const wall = L.terminal.z + L.terminal.depth / 2; const d = L.bridge.z - wall;
  g.box(2.6, 2.7, d + 1, pal.wall, { y: FLOOR + 1.35, z: -d / 2 });
  g.box(2.66, 0.9, d + 0.4, pal.glass, { y: FLOOR + 1.6, z: -d / 2, glow: 0.85 });
  g.cyl(0.55, 0.55, FLOOR, 10, pal.metalDark, { y: FLOOR / 2 });
  g.cyl(1.2, 1, 0.4, 10, pal.concrete, { y: 0.3 });
  g.cyl(1.95, 1.95, 3, 14, pal.wall, { y: FLOOR + 1.4 });
  g.cyl(1.99, 1.99, 0.9, 14, pal.glass, { y: FLOOR + 1.7, glow: 0.85 });
  g.cyl(2.2, 1.6, 0.5, 14, pal.roof, { y: FLOOR + 3.1 });
  return g;
}
function tube(g, w, h, pal, color) {
  g.box(w, h, SEC, color, { z: SEC / 2 });
  g.box(w + 0.06, h * 0.34, SEC - 1, pal.glass, { y: h * 0.12, z: SEC / 2, glow: 0.85 });
  g.box(w + 0.1, 0.24, SEC, pal.roof, { y: h / 2, z: SEC / 2 });
}
export function innerGeo(pal) { const g = new Geo(); tube(g, 2, 2.2, pal, pal.wallShade); return g; }
export function outerGeo(pal) {
  const g = new Geo();
  tube(g, 2.5, 2.6, pal, pal.wall);
  g.box(2.56, 0.5, SEC, pal.accent, { y: -0.95, z: SEC / 2 });
  // Kabína pri dverách a pojazdná noha
  g.slab(3.2, 3, 2.8, 0.25, pal.wall, { x: 0.35, y: -1.45, z: SEC + 0.9 });
  g.slab(3.3, 0.35, 3, 0.12, pal.roof, { x: 0.35, y: 1.5, z: SEC + 0.9 });
  g.box(0.5, 2.5, 2.3, pal.dark, { x: 2.0, y: 0, z: SEC + 0.95 });
  g.box(1.4, 0.8, 0.1, pal.glass, { y: 0.3, z: SEC + 2.32, glow: 0.85 });
  for (const s of [-1, 1]) {
    g.box(0.24, FLOOR + 0.2, 0.24, pal.metal, { x: s * 0.95, y: -1.3 - FLOOR / 2, z: SEC - 1 });
    g.cyl(0.5, 0.5, 0.4, 10, pal.dark, { x: s * 0.95, y: -FLOOR - 0.95, z: SEC - 1, rz: Math.PI / 2 });
  }
  return g;
}

export class Bridge {
  constructor(w, mat = worldMat, cast = true) {
    this.w = w; const { layout: L, pal } = w;
    const m = (g) => { const k = new THREE.Mesh(g.build(), mat); k.castShadow = cast; k.receiveShadow = true; return k; };
    this.root = new THREE.Group(); this.root.position.set(L.bridge.x, 0, L.bridge.z);
    this.arm = new THREE.Group(); this.arm.position.y = FLOOR + 1.35; this.arm.rotation.order = 'YXZ';
    this.outer = m(outerGeo(pal));
    this.arm.add(m(innerGeo(pal)), this.outer);
    this.base = m(fixedGeo(L, pal));
    this.root.add(this.base, this.arm);
    w.scene.add(this.root);
    this.set({ yaw: L.bridge.parkAngle, pitch: 0, len: L.bridge.parkLength });
  }
  set(p) {
    this.now = p;
    this.arm.rotation.set(p.pitch, p.yaw, 0);
    this.outer.position.z = p.len - SEC - 1;
  }
  poseFor(door) {
    const { bridge: B } = this.w.layout;
    if (!door) return { yaw: B.parkAngle, pitch: 0, len: B.parkLength };
    const p = this.root.position; const dx = door.x - 2.1 - p.x; const dz = door.z - p.z; const flat = Math.hypot(dx, dz);
    return { yaw: Math.atan2(dx, dz), pitch: -Math.atan2(door.y - FLOOR - 1.5, flat), len: Math.max(B.parkLength, flat + 0.2) };
  }
  go(pose, sec = 1.3) {
    const a = this.now;
    this.w.anims.add(sec, (u) => { const k = easeInOut(u); this.set({ yaw: lerp(a.yaw, pose.yaw, k), pitch: lerp(a.pitch, pose.pitch, k), len: lerp(a.len, pose.len, k) }); }, () => this.w.shadows());
  }
  dock() { this.go(this.poseFor(this.w.hero.doorWorld())); }
  /** Odtiahne sa; vráti true, ak bol pri lietadle (lietadlo má chvíľu počkať). */
  undock() { const was = !!this.w.hero.doorWorld(); if (was) this.go(this.poseFor(null)); return was; }
}
