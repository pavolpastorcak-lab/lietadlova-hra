// Čo robí dotyk: rozhodne, či prst posúva alebo zbiera, a čo sa stane po ťuknutí.
import * as THREE from './three.js';
import { Input } from './input.js';
import { terminalBoxes } from './terminal.js';

const v = new THREE.Vector3();
const ndc = new THREE.Vector2();
const UP = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const q = new THREE.Vector3();
// 26 smerov: z každého najkrajnejší bod trupu s krídlami stačí na obrys lietadla na obrazovke.
const DIRS = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => [x, y, z]))).filter((d) => d.some(Boolean));

function corners(geo) {
  const at = geo.attributes.position;
  return DIRS.map(([x, y, z]) => {
    let best = 0, max = -Infinity;
    for (let i = 0; i < at.count; i++) {
      const k = at.getX(i) * x + at.getY(i) * y + at.getZ(i) * z;
      if (k > max) { max = k; best = i; }
    }
    return new THREE.Vector3().fromBufferAttribute(at, best);
  });
}

const b = (x, z, w2, d2, h) => new THREE.Box3(new THREE.Vector3(x - w2 / 2, 0, z - d2 / 2), new THREE.Vector3(x + w2 / 2, h, z + d2 / 2));

// Domček, maják a lodenica na móle (water.js) namiesto terminálu, veže a hangára.
function waterBoxes({ house: H, lighthouse: O, boathouse: B }) {
  return [
    { id: 'terminal', box: b(H.x, H.z, H.w, H.d + 2, 9), focus: { x: H.x, y: 3, z: H.z + 8, dist: 60, pitch: 0.42 } },
    { id: 'tower', box: b(O.x, O.z, 9, 9, 20), focus: { x: O.x, y: 9, z: O.z + 2, dist: 50, pitch: 0.34 } },
    { id: 'hangar', box: b(B.x, B.z, B.w + 2, B.d + 3, 9), focus: { x: B.x - 20, y: 3, z: B.z + 14, dist: 70, pitch: 0.46 } },
  ];
}

export class Play {
  constructor(w) {
    this.w = w; this.ray = new THREE.Raycaster(); this.collecting = false;
    const L = w.layout; const { tower: O, hangar: H } = L;
    this.dry = [
      { id: 'tower', box: b(O.x, O.z, 13, 13, 28), focus: { x: O.x, y: 12, z: O.z + 2, dist: 58, pitch: 0.34 } },
      { id: 'hangar', box: b(H.x, H.z, H.width, H.depth + 3, 12), focus: { x: H.x - 26, y: 3, z: H.z + 15, dist: 86, pitch: 0.46 } },
    ];
    this.setTerminal(w.place?.terminal);   // po ňom je v this.houses všetko
    this.input = new Input(w.canvas, {
      begin: (x, y) => this.begin(x, y),
      collect: (a, c, d, e) => this.collect(a, c, d, e),
      grab: (x, y, one) => w.rig.grab(x, y, one),
      move: (x, y) => w.rig.move(x, y),
      pinch: (k, a, x, y) => w.rig.pinch(k, a, x, y),
      release: () => w.rig.release(),
      wheel: (k, x, y) => w.rig.wheel(k, x, y),
      tap: (x, y) => this.tap(x, y),
      end: () => { this.collecting = false; w.rig.release(); },
      locked: () => w.locked, // kým sa kamera približuje k lietadlu
    }, L.camera.twistMin * Math.PI / 180);
    w.opt.turn?.addEventListener('pointerdown', () => { if (!w.locked) w.rig.turn(); });
    this.project = (p) => { // bod sveta → pixely; scale = koľko pixelov má jeden meter
      const cam = w.rig.cam; const d = p.distanceTo(cam.position);
      p.project(cam);
      return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight, scale: innerHeight / (2 * d * Math.tan(cam.fov * Math.PI / 360)) };
    };
  }

  /** Plochy budov na ťuk: terminál podľa stupňa (K2), hlavná budova prvá, krídlo má vlastný kváder. pier = letisko na vode. */
  setTerminal(shape, pier) {
    this.pier = pier || null;
    if (pier) { this.houses = waterBoxes(pier); return; }
    const T = this.w.layout.terminal, focus = { x: T.x, y: 4, z: T.z + 6, dist: 66, pitch: 0.42 };
    const mine = terminalBoxes(this.w.layout, shape).map((k) => ({ id: 'terminal', box: b(k.x, k.z, k.w, k.d, k.h), focus }));
    this.houses = [...mine, ...this.dry];
  }

  aim(x, y) {
    ndc.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2);
    this.ray.setFromCamera(ndc, this.w.rig.cam);
    return this.ray.ray;
  }

  ground(x, y) { return this.aim(x, y).intersectPlane(UP, v); }

  /** Dotyk na parkovisku s mincami zbiera, všade inde posúva letisko. */
  begin(x, y) {
    this.w.rig.halt();
    const p = this.ground(x, y);
    this.collecting = !!p && this.w.lots.some((l) => l.waiting && l.contains(p));
    return this.collecting ? 'collect' : 'pan';
  }

  collect(x0, y0, x1, y1) {
    for (const l of this.w.lots) l.sweep(x0, y0, x1, y1, this.project);
    const p = this.ground(x1, y1);
    if (p && p.length() < 200) this.w.fx.spark(p.setY(2.4)); // zlatá stopa za prstom
  }

  /** Bod sveta na obrazovke; null, keď je za kamerou. */
  screen(p) {
    const c = this.w.rig.cam;
    q.copy(p).applyMatrix4(c.matrixWorldInverse);
    if (q.z > -c.near) return null;
    q.applyMatrix4(c.projectionMatrix);
    return { x: (q.x + 1) / 2 * innerWidth, y: (1 - q.y) / 2 * innerHeight };
  }

  /** Obdĺžnik stojaceho lietadla na obrazovke, alebo null. */
  planeRect() {
    const h = this.w.hero; const k = h.cur;
    k.corners ||= corners(k.shadow.geometry); // tieň kreslí tú istú geometriu ako trup
    let r = null;
    for (const local of k.corners) {
      const s = this.screen(local.clone().applyMatrix4(k.g.matrixWorld));
      if (!s) continue;
      r = r ? { x0: Math.min(r.x0, s.x), y0: Math.min(r.y0, s.y), x1: Math.max(r.x1, s.x), y1: Math.max(r.y1, s.y) } : { x0: s.x, y0: s.y, x1: s.x, y1: s.y };
    }
    return r;
  }

  /** Kam patrí ikona nad terminálom: { tip (bod nad strechou), avoid (lietadlo) } alebo null. */
  iconSpot(at) {
    const T = this.pier?.house || this.w.layout.terminal;
    const tip = this.screen(new THREE.Vector3(T.x + at.x, at.y, T.z + at.z));
    return tip && { tip, avoid: this.planeRect() };
  }

  tap(x, y) {
    const { w } = this;
    if (w.iconHit?.(x, y)) { this.house(this.houses.find((h) => h.id === 'terminal')); return; } // ikona má prednosť aj pred lietadlom
    const ray = this.aim(x, y); const hits = [];
    const test = (box, fn, bonus = 0) => { const p = ray.intersectBox(box, v); if (p) hits.push([p.distanceTo(ray.origin) - bonus, fn]); };
    for (const s of w.builds.sites) if (!s.done) test(w.builds.box(s), () => this.build(s), 12);
    for (const h of this.houses) test(h.box, () => this.house(h));
    test(this.planeBox(), () => this.plane(), 15);
    // Kladivko a lietadlo sa dajú trafiť aj „okolo" (malý prst, malé lietadlo)
    const near = (p, fn, r) => { const s = this.project(p); const d = Math.hypot(s.x - x, s.y - y); if (d < Math.max(r, s.scale * 3)) hits.push([d - 5000, fn]); };
    for (const s of w.builds.sites) if (!s.done) near(v.copy(s.m.position), () => this.build(s), 46);
    near(v.copy(w.hero.pos).setY(w.hero.pos.y + 2), () => this.plane(), 56); // priemer aspoň 112 px
    if (hits.length) hits.sort((a, b) => a[0] - b[0])[0][1]();
    else if (w.rig.focused || w.rig.follow) w.rig.home(); // ťuk do trávy = späť na celé letisko
  }

  planeBox() {
    const h = this.w.hero; const r = Math.max(6, h.cur.P.length * 0.5);
    return new THREE.Box3().setFromCenterAndSize(v.set(h.pos.x, h.pos.y + 2.5, h.pos.z + (h.state === 'stand' ? -h.cur.mid : 0)), new THREE.Vector3(r * 1.7, 7, r * 2));
  }

  // w.tapPlane, w.tapHouse a w.iconHit nastavuje hra; bez nich platí správanie prototypu
  plane() {
    if (this.w.tapPlane) { this.w.tapPlane(); return; }
    this.w.hero.fly(); this.w.rig.followPlane(this.w.hero);
  }

  house(h) {
    this.w.bounce(h.id);
    if (this.w.tapHouse) { this.w.tapHouse(h.id); return; }
    this.w.rig.focus(h.focus);
    if (h.id === 'hangar') this.w.hero.next();
  }

  build(s) {
    this.w.rig.focus({ x: s.x, y: 3, z: s.z, dist: Math.max(46, s.w * 1.35), pitch: 0.42 });
    this.w.builds.build(s);
  }
}
