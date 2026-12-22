// Kamera krúži okolo cieľa. Nikdy nejde pod zem ani do budovy a cieľ ostáva na letisku.
import * as THREE from './three.js';
import { clamp, damp } from './util.js';

export class Rig {
  constructor(L, floorAt) {
    this.c = L.camera;
    this.floorAt = floorAt;
    this.cam = new THREE.PerspectiveCamera(this.c.fov, 1, 2, 1100);
    const h = this.c.home;
    this.goal = { x: h.x, y: h.y, z: h.z, dist: h.dist, yaw: h.yaw, pitch: h.pitch };
    this.now = { ...this.goal };
    this.moved = [0, 0]; this.vel = [0, 0]; this.fit = 1; // otočenie od poslednej snímky a rýchlosť na dobiehanie
    this.focused = false;
    this.follow = null;
  }

  resize(aspect) {
    this.cam.aspect = aspect;
    this.fit = clamp(1.55 / aspect, 0.92, 1.7); // na úzkom displeji ustúpi ďalej
    this.cam.updateProjectionMatrix();
  }

  /** Otočenie jedným prstom (v pixeloch). */
  rotate(dx, dy, height) {
    const k = 2.6 / height;
    const a = -dx * k; const b = dy * k * 0.7;
    this.goal.yaw += a; this.goal.pitch += b;
    this.moved[0] += a; this.moved[1] += b;
  }

  zoom(factor) {
    const g = this.goal;
    const before = g.dist;
    g.dist = clamp(g.dist * factor, this.c.minDist, this.c.maxDist);
    if (g.dist > before) { // pri vzďaľovaní sa cieľ vracia do stredu letiska
      const t = clamp((g.dist - before) / Math.max(20, this.c.home.dist - before), 0, 1);
      for (const k of ['x', 'y', 'z']) g[k] += (this.c.home[k] - g[k]) * t;
      if (this.follow) this.follow.user = true;
    }
    if (g.dist > this.c.home.dist * 0.9) this.focused = false;
  }

  focus(p) {
    this.follow = null; this.focused = true;
    const g = this.goal;
    Object.assign(g, { x: p.x, y: p.y ?? 3, z: p.z, dist: p.dist });
    if (p.pitch) g.pitch = p.pitch;
    if (p.yaw !== undefined) { // najkratšou cestou
      const d = ((p.yaw - g.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      g.yaw += d;
    }
  }

  /** Sleduje lietadlo; jeden prst stále otáča, ťuk do trávy sledovanie skončí. */
  followPlane(hero) { this.follow = { target: () => hero.view() }; this.focused = true; }

  home() {
    const h = this.c.home;
    this.focus({ x: h.x, y: h.y, z: h.z, dist: h.dist, pitch: h.pitch });
    this.focused = false;
  }

  update(dt, dragging) {
    const g = this.goal; const n = this.now;
    const { vel, moved } = this;
    for (const i of [0, 1]) {
      if (dragging) vel[i] = clamp(damp(vel[i], moved[i] / Math.max(dt, 0.001), 18, dt), -2.2, 2.2);
      else vel[i] *= Math.exp(-5 * dt); // jemné dobiehanie po pustení prsta
      moved[i] = 0;
    }
    if (!dragging) { g.yaw += vel[0] * dt; g.pitch += vel[1] * dt; }
    if (this.follow) {
      const f = this.follow.target();
      g.x = f.x; g.y = f.y; g.z = f.z;
      if (!this.follow.user) g.dist = f.dist;
    }
    // Zblízka netreba pozerať celkom od zeme
    const minP = this.c.minPitch + 0.1 * clamp(1 - g.dist / 60, 0, 1);
    g.pitch = clamp(g.pitch, minP, this.c.maxPitch);
    for (const k of ['x', 'y', 'z']) n[k] = damp(n[k], g[k], this.follow ? 2.6 : 4, dt);
    n.dist = damp(n.dist, g.dist, this.follow ? 1.6 : 4, dt);
    n.yaw = damp(n.yaw, g.yaw, 14, dt);
    n.pitch = damp(n.pitch, g.pitch, 10, dt);
    const d = n.dist * this.fit; const cp = Math.cos(n.pitch);
    const p = this.cam.position;
    p.set(n.x + Math.sin(n.yaw) * cp * d, n.y + Math.sin(n.pitch) * d, n.z + Math.cos(n.yaw) * cp * d);
    const floor = this.floorAt(p.x, p.z);
    this.push = damp(this.push || 0, Math.max(0, floor - p.y), 9, dt);
    p.y = Math.max(p.y + this.push, floor * 0.98);
    this.cam.lookAt(n.x, n.y, n.z);
  }
}
