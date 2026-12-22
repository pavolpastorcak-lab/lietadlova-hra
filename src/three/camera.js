// Kamera sa pozerá na cieľ na letisku a nikdy nejde pod zem ani do budovy.
// Prst „chytí" bod na zemi: kamera sa posúva tak, aby ten bod ostal pod ním (posun aj priblíženie dvoma prstami).
import * as THREE from './three.js';
import { clamp, damp, lerp } from './util.js';

const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
const fwd = new THREE.Vector3(); const hit = { x: 0, z: 0 };

export class Rig {
  constructor(L, floorAt) {
    this.c = L.camera;
    this.floorAt = floorAt;
    this.cam = new THREE.PerspectiveCamera(this.c.fov, 1, 2, 1100);
    const h = this.c.home;
    this.goal = { x: h.x, y: h.y, z: h.z, dist: h.dist, yaw: h.yaw, pitch: h.pitch };
    this.now = { ...this.goal };
    this.vel = [0, 0]; this.fit = 1; this.push = 0; // vel = rýchlosť posunu na dobehnutie
    this.grip = { on: false, pan: false, sx: 0, sy: 0, wx: 0, wz: 0, lift: 0 }; // prst (sx, sy) drží bod zeme (wx, wz)
    this.dip = Math.tan(this.c.pan.minDip);
    this.yawK = 14;
    this.focused = false; this.sink = false;
    this.follow = null;
  }

  /** Hneď celé letisko, bez dobiehania (pri návrate zo scény). */
  reset() {
    const h = this.c.home;
    Object.assign(this.goal, { x: h.x, y: h.y, z: h.z, dist: h.dist, yaw: h.yaw, pitch: h.pitch });
    Object.assign(this.now, this.goal);
    this.vel[0] = this.vel[1] = 0; this.push = 0; this.grip.on = false;
    this.follow = null; this.focused = false; this.sink = false; this.yawK = 14;
  }

  resize(aspect) {
    this.cam.aspect = aspect;
    this.fit = clamp(1.55 / aspect, 0.92, 1.7); // na úzkom displeji ustúpi ďalej
    this.cam.updateProjectionMatrix();
  }

  /** Bod na zemi pod pixelom. Pri pohľade k horizontu sa lúč sklopí, aby malý pohyb prsta neodhodil obraz ďaleko. */
  groundAt(x, y, out) {
    ndc.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2);
    ray.setFromCamera(ndc, this.cam);
    const { origin: o, direction: d } = ray.ray;
    const t = -o.y / Math.min(d.y, -Math.hypot(d.x, d.z) * this.dip);
    out.x = o.x + d.x * t; out.z = o.z + d.z * t;
    return out;
  }

  /** Výška na obrazovke, nad ktorou sa lúč už sklápa. */
  horizonY() {
    this.cam.getWorldDirection(fwd);
    return (1 - Math.tan(Math.asin(-fwd.y) - this.c.pan.minDip) / Math.tan(this.cam.fov * Math.PI / 360)) / 2 * innerHeight;
  }

  /** Dotyk zastaví dobiehanie. */
  halt() { this.vel[0] = this.vel[1] = 0; }

  /** Prsty chytili zem. pan = posun jedným prstom (skončí sledovanie a po pustení jemne dobehne). */
  grab(x, y, pan) {
    const g = this.goal; const n = this.now; const grip = this.grip;
    this.halt(); this.yawK = 14;
    if (pan) this.follow = null;
    g.dist = n.dist;
    if (this.follow) { this.follow.user = true; return; } // pri sledovaní dva prsty len približujú a otáčajú
    // Kým prst drží, hýbe sa len to, čo robí prst. K zemi (po lietadle vo vzduchu) sa cieľ vráti až po pustení.
    g.x = n.x; g.y = n.y; g.z = n.z; g.pitch = n.pitch; this.focused = true; this.sink = true;
    this.cam.updateMatrixWorld();
    grip.lift = Math.max(0, this.horizonY() - y); // dotyk pri horizonte ťahá tak, akoby začal o kus nižšie
    grip.sx = x; grip.sy = y; grip.pan = pan; grip.on = true;
    this.groundAt(x, y + grip.lift, hit); grip.wx = hit.x; grip.wz = hit.z;
  }

  move(x, y) { this.grip.sx = x; this.grip.sy = y; }

  /** Pustenie. Posledný pohyb mohol prísť v tej istej snímke ako zdvihnutie, preto sa ešte dorovná. */
  release() {
    if (this.grip.on) { this.place(0); this.pin(0); }
    this.grip.on = false;
  }

  /** Dva prsty: priblíženie, pootočenie (radiány po smere hodín) a nový stred medzi prstami. */
  pinch(factor, angle, x, y) {
    this.zoom(factor);
    this.goal.yaw += angle; this.now.yaw += angle;
    this.move(x, y);
  }

  /** Sklon ide s priblížením: zblízka nižšie, zďaleka vyššie. Mení sa o rozdiel, nastavený pohľad na stavbu neskočí. */
  zoom(factor) {
    const g = this.goal; const before = g.dist;
    g.dist = this.now.dist = clamp(before * factor, this.c.minDist, this.c.maxDist);
    g.pitch = clamp(g.pitch + this.pitchFor(g.dist) - this.pitchFor(before), this.c.minPitch, this.c.maxPitch);
  }

  pitchFor(dist) {
    const t = this.c.pitchByDist; let i = 1;
    while (i < t.length - 1 && dist > t[i][0]) i++;
    const [d0, p0] = t[i - 1]; const [d1, p1] = t[i];
    return lerp(p0, p1, clamp((dist - d0) / (d1 - d0), 0, 1));
  }

  /** Koliesko myši (skúšanie na počítači): priblíženie k miestu pod kurzorom. */
  wheel(factor, x, y) {
    if (this.grip.on) return;
    this.grab(x, y, false); this.zoom(factor); this.release();
  }

  /** Tlačidlo: pootočenie o krok. Rýchle ťuky sa sčítajú. */
  turn() { this.goal.yaw += this.c.turnStep * Math.PI / 180; this.yawK = 6; }

  focus(p) {
    this.follow = null; this.focused = true; this.sink = false; this.halt(); this.grip.on = false;
    const g = this.goal;
    Object.assign(g, { x: p.x, y: p.y ?? 3, z: p.z, dist: p.dist });
    if (p.pitch) g.pitch = p.pitch;
    if (p.yaw !== undefined) { // najkratšou cestou
      const d = ((p.yaw - g.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      g.yaw += d;
    }
  }

  /** Sleduje lietadlo; posun prstom alebo ťuk do trávy sledovanie skončí. */
  followPlane(hero) { this.follow = { target: () => hero.view() }; this.focused = true; this.halt(); }

  home() {
    const h = this.c.home;
    this.focus({ x: h.x, y: h.y, z: h.z, dist: h.dist, pitch: h.pitch });
    this.focused = false;
  }

  update(dt) {
    const g = this.goal; const n = this.now;
    if (!this.grip.on && !this.follow) this.glide(dt);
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
    n.yaw = damp(n.yaw, g.yaw, this.yawK, dt);
    n.pitch = damp(n.pitch, g.pitch, 10, dt);
    this.place(dt);
    if (this.grip.on) this.pin(dt);
  }

  place(dt) {
    const n = this.now;
    const d = n.dist * this.fit; const cp = Math.cos(n.pitch);
    const p = this.cam.position;
    p.set(n.x + Math.sin(n.yaw) * cp * d, n.y + Math.sin(n.pitch) * d, n.z + Math.cos(n.yaw) * cp * d);
    const floor = this.floorAt(p.x, p.z);
    this.push = damp(this.push, Math.max(0, floor - p.y), 9, dt);
    p.y = Math.max(p.y + this.push, floor * 0.98);
    this.cam.lookAt(n.x, n.y, n.z);
  }

  /** Posunie kameru aj cieľ tak, aby chytený bod zeme ostal pod prstom. */
  pin(dt) {
    const { grip, goal: g, now: n, vel } = this; const b = this.c.pan;
    this.cam.updateMatrixWorld();
    this.groundAt(grip.sx, grip.sy + grip.lift, hit);
    const dx = soft(n.x, grip.wx - hit.x, b.x0, b.x1, b.soft);
    const dz = soft(n.z, grip.wz - hit.z, b.z0, b.z1, b.soft);
    grip.wx = hit.x + dx; grip.wz = hit.z + dz; // na okraji sa chytený bod šmýka, cestou späť ide hneď 1 : 1
    g.x = n.x += dx; g.z = n.z += dz;
    this.cam.position.x += dx; this.cam.position.z += dz;
    if (!grip.pan || dt <= 0) return;
    const max = n.dist; // najvyššia rýchlosť dobehnutia (m/s), zblízka menšia
    vel[0] = damp(vel[0], clamp(dx / dt, -max, max), 18, dt);
    vel[1] = damp(vel[1], clamp(dz / dt, -max, max), 18, dt);
  }

  /** Po pustení: jemné dobehnutie. Cieľ mimo letiska (po sledovaní lietadla) sa sám pomaly vráti. */
  glide(dt) {
    const { goal: g, now: n, vel } = this; const b = this.c.pan;
    const fade = Math.exp(-b.glide * dt);
    vel[0] *= fade; vel[1] *= fade;
    const dx = soft(g.x, vel[0] * dt, b.x0, b.x1, b.soft);
    const dz = soft(g.z, vel[1] * dt, b.z0, b.z1, b.soft);
    g.x += dx; n.x += dx; g.z += dz; n.z += dz;
    g.x = damp(g.x, clamp(g.x, b.x0, b.x1), 2, dt);
    g.z = damp(g.z, clamp(g.z, b.z0, b.z1), 2, dt);
    if (this.sink) g.y = damp(g.y, this.c.home.y, 1.5, dt); // len po posune, nie pri pohľade na stavbu
  }
}

/** O koľko sa dá posunúť po jednej osi: vnútri 1 : 1, pri okraji čoraz menej, za okraj nikdy. Späť dnu vždy voľne. */
function soft(x, d, lo, hi, zone) {
  if (d < 0) return -soft(-x, -d, -hi, -lo, zone);
  const from = Math.max(x, hi - zone);
  if (x + d <= from) return d;
  if (from >= hi) return 0;
  return hi - (hi - from) * Math.exp(-(x + d - from) / zone) - x;
}
