// Drobné efekty 3D letu v pevnom počte: iskry pri hviezde, obláčik pri náraze, stopa za lietadlom a útržky mrakov
// v turbulencii (jedna sieť bodov) a čiary poryvu vetra (druhá). Časy a farby: data/port/flight.json → effects
// a turbulence.wisps, vietor data/sprites.json → fx.wind.
import * as THREE from '../three.js';
import { U, toWorld } from './math.js';

const pointMat = (u) => new THREE.ShaderMaterial({
  uniforms: { uScale: u.pointScale },
  vertexShader: `
    attribute vec4 tint; attribute float size; attribute float soft; uniform float uScale; varying vec4 vC; varying float vIn;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = size * uScale / -mv.z;
      vC = tint;
      vIn = 0.36 * (1.0 - soft);
    }`,
  fragmentShader: `
    varying vec4 vC; varying float vIn;
    void main() {
      float a = smoothstep(0.5, vIn, length(gl_PointCoord - 0.5)) * vC.a;
      if (a < 0.02) discard;
      gl_FragColor = vec4(vC.rgb, a);
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false,
});

export class Effects {
  constructor(scene, cfg, u, wind) {
    const c = this.cfg = cfg.effects;
    Object.assign(this, { list: [], trailT: 0, wispT: 0, wind, wisps: cfg.turbulence.wisps });
    const g = new THREE.BufferGeometry();
    const add = (name, size) => { const a = new THREE.BufferAttribute(new Float32Array(c.max * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.pos = add('position', 3); this.tint = add('tint', 4); this.size = add('size', 1);
    this.soft = add('soft', 1);   // 0 = ostrý krúžok, 1 = mäkký útržok
    this.points = new THREE.Points(g, pointMat(u));
    this.points.frustumCulled = false;
    this.points.renderOrder = 9;

    const n = wind ? wind.lines : 1, w = new THREE.BufferGeometry();
    this.wpos = new THREE.BufferAttribute(new Float32Array(n * 18), 3);
    w.setAttribute('position', this.wpos);
    this.lines = new THREE.Mesh(w, new THREE.MeshBasicMaterial({ color: wind ? Number(wind.color) : 0xffffff, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 8;
    this.streaks = Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random(), len: wind ? wind.len[0] + Math.random() * (wind.len[1] - wind.len[0]) : 0 }));
    this.colors = new Map();
    scene.add(this.points, this.lines);
  }

  reset() { this.list = []; this.trailT = this.wispT = 0; this.lines.visible = false; }

  color(hex) { return this.colors.get(hex) || this.colors.set(hex, new THREE.Color(hex)).get(hex); }

  emit(p) {
    if (this.list.length >= this.cfg.max) this.list.shift();
    this.list.push({ t: 0, vx: 0, vy: 0, a: 1, ...p, color: this.color(p.color) });
  }

  burst(c, x, y, color = c.color, ease = true) {
    for (let i = 0; i < c.count; i++) {
      const a = (i / c.count) * Math.PI * 2 + Math.random() * 0.4, k = c.dist * (0.65 + 0.35 * Math.random());
      this.emit({ x, y, z: 6, dx: Math.cos(a) * k, dy: Math.sin(a) * k, ms: c.ms, size: [c.size, ease ? c.size * 0.35 : c.size * 1.5], color, a: ease ? 1 : 0.8, hold: ease ? 4 : 1 });
    }
  }

  sparks(x, y) { const p = toWorld(x, y); this.burst(this.cfg.sparks, p.x, p.y); }
  puff(x, y, storm) { const p = toWorld(x, y), c = this.cfg.puff; this.burst(c, p.x, p.y, storm ? c.stormColor : c.color, false); }

  // Útržok mraku: šesť mäkkých bodov cez seba (splynú do potrhaného obláčika) prejde sprava doľava cez celý obraz,
  // za hernou rovinou, aby veci nezakryl.
  wisp(win) {
    const c = this.wisps, half = win.halfW * U * 1.15, y = (Math.random() * 2 - 1) * win.halfH * U * 0.8, k = 0.7 + 0.6 * Math.random();
    for (const [ox, oy, s] of [[-0.85, -0.08, 0.5], [-0.52, 0.03, 0.75], [-0.18, 0.14, 1], [0.14, -0.03, 0.95], [0.48, 0.07, 0.7], [0.8, -0.06, 0.45]]) {
      const size = c.size * k * s;
      this.emit({ x: half + (ox + 2) * c.size * k, y: y + oy * c.size, z: c.z, dx: -2 * half - 4 * c.size, dy: 0, ms: c.ms, size: [size, size], color: c.color, a: c.alpha, hold: 8, soft: 1, lin: true });
    }
  }

  /** plane = { x, y } vo svete; show = poryv { alpha, dir } alebo null; env = sila turbulencie 0..1 */
  update(dt, plane, show, win, env = 0) {
    const W = this.wisps;
    if (env <= W.from) this.wispT = W.everyMs;   // prvý útržok hneď s poryvom
    else if ((this.wispT += dt * 1000) >= W.everyMs) { this.wispT = 0; this.wisp(win); }
    const T = this.cfg.trail;
    this.trailT += dt * 1000;
    if (this.trailT >= T.everyMs) {
      this.trailT = Math.min(this.trailT - T.everyMs, T.everyMs);
      this.emit({ x: plane.x + T.back, y: plane.y, z: -1, dx: T.drift, dy: 0, ms: T.ms, size: T.size, color: T.color, a: T.alpha });
    }
    this.list = this.list.filter((p) => (p.t += (dt * 1000) / p.ms) < 1);
    this.list.forEach((p, i) => {
      const e = p.lin ? p.t : 1 - (1 - p.t) ** 2;
      this.pos.setXYZ(i, p.x + p.dx * e, p.y + p.dy * e, p.z);
      this.tint.setXYZW(i, p.color.r, p.color.g, p.color.b, p.a * (1 - p.t ** (p.hold || 1)));   // iskry svietia skoro do konca
      this.size.setX(i, p.size[0] + (p.size[1] - p.size[0]) * p.t);
      this.soft.setX(i, p.soft || 0);
    });
    this.points.geometry.setDrawRange(0, this.list.length);
    this.points.visible = this.list.length > 0;
    for (const a of [this.pos, this.tint, this.size, this.soft]) a.needsUpdate = true;
    this.gust(dt, show, win);
  }

  gust(dt, show, win) {
    this.lines.visible = !!show;
    if (!show) return;
    const { wind, wpos } = this, { z, width } = this.cfg.wind, W = win.halfW * 2, H = win.halfH * 2;
    this.lines.material.opacity = wind.alpha * show.alpha;
    this.streaks.forEach((s, i) => {
      s.y += (show.dir * wind.speed * dt) / H;
      const over = s.len / H;
      if (show.dir < 0 ? s.y < -over : s.y > 1 + over) { s.y = show.dir < 0 ? 1 + over : -over; s.x = Math.random(); }
      const x = (s.x - 0.5) * W * U, a = (0.5 - s.y) * H * U, b = a + show.dir * s.len * U, w = width / 2;
      [[x - w, a], [x + w, a], [x + w, b], [x - w, a], [x + w, b], [x - w, b]].forEach(([px, py], j) => wpos.setXYZ(i * 6 + j, px, py, z));
    });
    wpos.needsUpdate = true;
  }

  /** Všetko viditeľné na prípravu programov grafiky. */
  warm() { this.points.geometry.setDrawRange(0, 1); this.points.visible = this.lines.visible = true; }
}
