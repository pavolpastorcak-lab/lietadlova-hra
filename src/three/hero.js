// Lietadlo na stojisku: výmena v hangári, rolovanie, vzlet, okruh a pristátie.
import * as THREE from './three.js';
import { glossMat, worldMat, planarShadowMat, Lights } from './material.js';
import { makePlaneParts } from './plane.js';
import { floatFoam } from './floats.js';
import { merge } from './geo.js';
import { makeTrip } from './path.js';
import { damp, clamp, smooth, lerp, easeOutBack } from './util.js';

const a3 = new THREE.Vector3(); const b3 = new THREE.Vector3();
const GROUND = 0.12; // výška betónu nad trávou

export class Hero {
  constructor(w) {
    this.w = w; this.i = 0; this.state = 'stand';
    this.planes = [];
    this.shadowMat = planarShadowMat;
    this.shadowM = shadowMatrix(w.day.sun, 0.2);
    this.ring = ringMesh(w.pal); w.scene.add(this.ring);
    this.pos = new THREE.Vector3(); this.bank = 0; this.pitch = 0; this.gearK = 1; this.pop = 1; this.wave = 0;
  }

  /** Postaví všetky lietadlá (po jednom, aby sa stránka nezasekla) a ukáže prvé. */
  *build() {
    for (const P of this.w.planes) { this.planes.push(this.make(P)); yield; }
    this.show(0);
  }

  make(P) {
    const k = makePlaneParts(P, this.w.pal);
    const g = new THREE.Group();
    const bodyMesh = new THREE.Mesh(k.geo, glossMat); bodyMesh.receiveShadow = false;
    const gear = new THREE.Mesh(k.gear, worldMat);
    const props = k.props.map((p) => {
      const m = new THREE.Mesh(p.geo, worldMat); m.position.copy(p.pos);
      const d = new THREE.Mesh(new THREE.CircleGeometry(p.r, 20), new THREE.MeshBasicMaterial({ color: this.w.pal.propBlur, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
      d.position.copy(p.pos); d.position.z += 0.05;
      g.add(m, d);
      return { m, d };
    });
    const lights = new Lights(k.lights);
    const shadow = new THREE.Mesh(k.geo, planarShadowMat);
    shadow.matrixAutoUpdate = false; shadow.frustumCulled = false; shadow.renderOrder = 3; shadow.visible = false;
    g.add(bodyMesh, gear, lights.mesh); g.visible = false; g.rotation.order = 'YXZ';
    this.w.scene.add(g, shadow);
    const home = { x: this.w.layout.stand.x, z: this.w.layout.stand.noseZ + k.noseZ };
    return { P, g, body: bodyMesh, dry: k.geo, gear, props, shadow, home, door: k.door, lamps: k.lights, wing: k.wing, mid: (k.noseZ + k.tailZ) / 2, trip: null };
  }

  get cur() { return this.planes[this.i]; }
  /** Na vode (place.water) lietadlo sedí ponorené na plavákoch, bez koliesok. */
  get wet() { return this.w.place?.water || null; }
  get floor() { return this.wet ? GROUND - this.wet.draft : GROUND; }
  /** Po prestavbe letiska: stojace lietadlo si sadne na novú výšku a tieň na novú rovinu. */
  rest() {
    this.shadowM = shadowMatrix(this.w.day.sun, this.wet ? this.wet.level + 0.08 : 0.2);
    if (this.state === 'stand' && this.planes.length) this.pos.y = this.floor;
  }
  /** Trup s penou okolo plavákov (na vode, kým sa dotýka hladiny): tá istá sieť, žiadne vykreslenie navyše. */
  afloat(k) {
    if (k.sea !== this.wet) {
      k.sea = this.wet;
      k.foamed?.dispose();   // sieť z predošlého vodného miesta
      const foam = floatFoam(k.P, this.wet.level - this.floor, this.wet.spray);
      k.foamed = merge([k.dry, foam]);
      foam.dispose();
    }
    return k.foamed;
  }
  /** Poloha dverí vo svete, keď lietadlo stojí na mieste (kvôli nástupnému rukávu). */
  doorWorld(k = this.cur) {
    return k.P.gearFixed ? null : new THREE.Vector3(k.home.x - k.door.x, GROUND + k.door.y, k.home.z - k.door.z);
  }

  show(i) {
    this.cur.g.visible = this.cur.shadow.visible = false;
    this.i = i; const k = this.cur;
    k.g.visible = k.shadow.visible = true;
    this.pos.set(k.home.x, this.floor, k.home.z); this.yaw = Math.PI; this.v = 0; this.bank = this.pitch = 0; this.gearK = 1;
    this.w.onPlane?.();
  }

  /** Ďalšie lietadlo z hangára. Počas letu sa nemení. */
  next() {
    if (this.state !== 'stand') return false;
    this.state = 'swap';
    const { anims, fx } = this.w; const at = () => b3.set(this.pos.x, 3, this.pos.z);
    anims.add(0.28, (u) => { this.pop = 1 - u; }, () => {
      this.show((this.i + 1) % this.planes.length);
      fx.confetti(at(), 34, 0.9);
      anims.add(0.7, (u) => { this.pop = Math.max(0.01, easeOutBack(u)); }, () => { this.pop = 1; this.state = 'stand'; });
    });
    return true;
  }

  fly() {
    if (this.state !== 'stand') { this.wave = 1; return; } // v lete zamáva krídlami
    const k = this.cur;
    k.trip ||= makeTrip(this.w.layout, k.P, k.home);
    this.state = 'fly'; this.leg = 0; this.s = 0; this.air = false;
    this.wait = this.w.bridge?.undock() ? 1.4 : 0.5;
  }

  /** Kam sa má kamera pozerať: na zemi zblízka, vo vzduchu o kus ďalej. */
  view() {
    const f = smooth(3, 34, this.pos.y); const L = this.cur.P.length;
    return { x: this.pos.x * lerp(1, 0.92, f), y: 2 + this.pos.y * lerp(1, 0.9, f), z: this.pos.z * lerp(1, 0.92, f), dist: lerp(38 + L * 1.1, 54 + L * 1.2, f) };
  }

  update(dt) {
    const k = this.cur; const t = this.w.time;
    if (this.state === 'fly') this.travel(dt, k);
    // Vrtuľa: na stojisku stojí, inak sa točí; 3D vzlet (scenes/Takeoff3d.js) určuje otáčky sám cez engine
    const spin = this.engine ?? (this.state === 'fly' ? 1 : 0); this.rpm = damp(this.rpm || 0, spin, 1.6, dt);
    k.props.forEach(({ m, d }) => { m.rotation.z += this.rpm * 26 * dt; d.material.opacity = 0.22 * this.rpm; d.visible = this.rpm > 0.05; });
    const g = k.g; const idle = this.state === 'stand' && !this.calm ? Math.max(0, Math.sin(t * 0.9)) ** 24 * 0.5 : 0; // občas poskočí: „ťukni na mňa"
    this.wave = Math.max(0, this.wave - dt * 0.7);
    g.position.copy(this.pos); g.position.y += idle;
    g.rotation.set(-this.pitch, this.yaw, this.bank + Math.sin(this.wave * 14) * this.wave * 0.5);
    g.scale.setScalar(this.pop);
    if (!k.P.gearFixed) { k.gear.visible = this.gearK > 0.04; k.gear.scale.setScalar(Math.max(0.01, this.gearK)); k.gear.position.y = (1 - this.gearK) * k.P.gear * 1.6; }
    if (k.P.gearFixed) k.gear.visible = !this.wet;
    if (k.P.floats) k.body.geometry = this.wet && g.position.y < this.floor + 0.12 ? this.afloat(k) : k.dry;
    g.updateMatrixWorld();
    k.shadow.matrix.multiplyMatrices(this.shadowM, g.matrixWorld);
    k.shadow.visible = this.pos.y < 40;
    this.shadowMat.opacity = 0.34 * (1 - 0.75 * this.w.night) * (1 - smooth(4, 40, this.pos.y) * 0.8);
    const r = this.ring; r.visible = this.state === 'stand' && !this.calm;   // calm = pri nástupe neposkakuje a nemá kruh
    if (r.visible) { r.position.set(this.pos.x, this.wet ? this.wet.level + 0.1 : 0.17, this.pos.z + k.mid * -1); r.scale.setScalar(k.P.length * (0.56 + 0.02 * Math.sin(t * 3))); r.material.opacity = 0.5 + 0.25 * Math.sin(t * 3); }
  }

  travel(dt, k) {
    if (this.wait > 0) { this.wait -= dt; return; }
    const leg = k.trip[this.leg];
    this.v = leg.speed(this.s); this.s += this.v * dt;
    leg.at(this.s, this.pos);
    const alt = this.pos.y; const span = alt > 1 ? 7 : k.P.length * 0.16;
    leg.at(this.s - span, a3); leg.at(this.s + span, b3); b3.sub(a3);
    if (leg.reverse) b3.negate();
    if (b3.lengthSq() > 0.01) {
      const yaw = Math.atan2(b3.x, b3.z);
      const d = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw));
      this.yaw += d * (1 - Math.exp(-9 * dt));
      const turn = alt > 3 ? clamp(d * 9 * this.v * 0.13, -1, 1) : 0;
      this.bank = damp(this.bank, -turn * k.P.bank, 2, dt);
      // Pri vzlete sa nos dvihne skôr, pri dosadnutí je mierne hore
      const slope = Math.atan2(b3.y, Math.hypot(b3.x, b3.z));
      const flare = slope < 0 ? 0.13 * (1 - smooth(3, 16, alt)) * smooth(0, 0.6, alt) - slope * (1 - smooth(2, 12, alt)) : 0.12 * smooth(0.05, 1.2, alt) * (1 - smooth(8, 24, alt));
      this.pitch = damp(this.pitch, slope * 0.9 + flare, 4, dt);
    }
    const up = alt > 7 && !(b3.y < 0 && alt < 24);
    this.gearK = clamp(this.gearK + (up ? -dt : dt) * 0.8, 0, 1);
    if (alt > 1) this.air = true;
    else if (this.air && alt < 0.15) { this.air = false; this.w.fx.puff(b3.set(this.pos.x, 0.5, this.pos.z), 14, 1.7, this.wet?.spray); }   // na vode biela spŕška
    this.pos.y += this.floor;
    if (this.s >= leg.length) {
      this.s = 0; this.leg++;
      if (this.leg >= k.trip.length) this.arrive(k);
    }
  }

  arrive(k) {
    this.state = 'stand'; this.pos.set(k.home.x, this.floor, k.home.z); this.yaw = Math.PI; this.pitch = this.bank = 0;
    this.w.fx.confetti(b3.set(k.home.x, 5, k.home.z), 50, 1.1);
    this.w.bridge?.dock(); this.w.onLanded?.();
  }
}

/** Premietne sieť na rovinu y = h v smere slnka. */
function shadowMatrix(sun, h) {
  const d = sun.position.clone().sub(sun.target.position); const x = -d.x / d.y; const z = -d.z / d.y;
  return new THREE.Matrix4().set(1, x, 0, -x * h, 0, 0, 0, h, 0, z, 1, -z * h, 0, 0, 0, 1);
}

function ringMesh(pal) {
  const g = new THREE.RingGeometry(0.93, 1, 48); g.rotateX(-Math.PI / 2);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: pal.paint, transparent: true, depthWrite: false }));
}
