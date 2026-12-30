// Kreslenie 3D letu vykresľovačom letiska: vlastná scéna, svetlá aj hodnoty, takže letisko ostáva nedotknuté. Postaví sa raz
// a ostáva v pamäti; pre každú trasu sa za oponou len prepíšu zásobníky. Scéna: scenes/Flight3d.js.
import * as THREE from '../three.js';
import { patch } from '../material.js';
import { Precip } from '../precip.js';
import { SPAWN_X, STORM_SCALE } from '../../scenes/flight/rules.js';
import { Actors } from './actors.js';
import { Effects } from './effects.js';
import { FlightPlane } from './plane.js';
import { FlightSky } from './sky.js';
import { Sea } from './sea.js';
import { createLand } from './land.js';
import { Ground, Things } from './ring.js';
import { smooth } from '../util.js';
import { shakeAt, strength } from './turbulence.js';
import { U, basis, fovOf, mixShot, rearShot, sideShot, windowOf } from './math.js';
import { compiled } from '../compiled.js';

let built = null;

/** Pohľad sa stavia raz za beh hry. world = letisko (vykresľovač a lietadlá), cfg = flight.json. */
export function flightView(world, cfg, wind) {
  built ||= new FlightView(world.renderer, cfg, { pal: world.pal, day: world.dayData, wind });
  return built;
}

class FlightView {
  constructor(renderer, cfg, { pal, day, wind }) {
    Object.assign(this, { renderer, cfg });
    const u = this.u = {
      night: { value: 0 }, time: { value: 0 }, warm: { value: new THREE.Color(pal.windowGlow) }, pointScale: { value: 800 },
      tint: { value: new THREE.Color('#ffffff') }, flap: { value: cfg.actors.bird.flap },
    };
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(37, 1, cfg.camera.near, cfg.camera.far);
    this.sky = new FlightSky(this.scene, cfg, day, u);
    this.landMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), u);
    this.lands = [this.addLand(-1)];
    this.sea = new Sea(this.scene, cfg.land, cfg.sky.wave);
    this.actors = new Actors(this.scene, cfg, u, SPAWN_X);
    this.effects = new Effects(this.scene, cfg, u, wind);
    this.precip = new Precip(this.scene, u, cfg.weather.box);
    this.precip.u.uCenter.value.set(...cfg.weather.center);
    this.plane = new FlightPlane(this.scene, cfg, pal, u);
    this.shot = sideShot(cfg.camera);
    this.shake = this.blink = 0;
  }

  addLand(side) {
    const s = { side, ground: new Ground(this.landMat, this.cfg.land), things: new Things(this.landMat, this.cfg.land) };
    this.scene.add(s.ground.mesh, s.things.mesh);
    return s;
  }

  /** o = { rules, specs, sky, blend, storm, hero, seed, lite, rear (bude medzihra) } */
  prepare(o) {
    const { rules } = o;
    Object.assign(this, { rules, specs: o.specs, seed: o.seed, lite: o.lite, travel: 0, shake: 0, blink: 0, mode: null, turn: null });
    this.turb = shakeAt(0, 0, this.cfg.turbulence);
    this.lookSide();
    this.long = (rules.flight.durationSec + rules.cfg.returnMs / 1000) * rules.speed * U;
    this.u.time.value = 0;
    // Druhá strana krajiny pre pohľad zozadu (medzihra) vznikne už za oponou, nie uprostred letu.
    if (o.rear && this.lands.length < 2) this.lands.push(this.addLand(1));
    this.near(false);
    this.lands.forEach((s) => this.fill(s));
    this.sky.set(o);
    this.clouds = this.sky.clouds.visible = !o.lite && o.specs.every((s) => s.clouds);
    this.plane.use(o.hero);
    this.plane.reset();
    this.actors.reset(o.storm || STORM_SCALE);
    this.effects.reset();
    this.actors.behind(false);   // istota po lete, ktorý skončil uprostred medzihry
    this.precip.u.uCenter.value.set(...this.cfg.weather.center);
  }

  fill(s) {
    const land = createLand({ from: this.specs[0], to: this.specs[1], travel: this.long, seed: this.seed, cfg: this.cfg.land, side: s.side });
    s.things.share = this.lite ? this.cfg.land.liteTrees : 1;
    s.ground.reset(land);
    s.things.reset(land);
    if (this.travel) { s.ground.advance(this.travel); s.things.advance(this.travel); }
  }

  resize(w, h, ratio) {
    const win = this.win = windowOf(w, h), c = this.camera;
    c.fov = fovOf(win, this.cfg.camera.dist);
    c.aspect = w / h;
    this.u.pointScale.value = h * ratio / (2 * Math.tan(c.fov * Math.PI / 360));
    this.actors.setWindow(win);
  }

  /** Pohľad zozadu (pripravený pre L2 a L3): krajina na strane kamery sa postaví, až keď ju treba. */
  lookRear() { this.lookFrom(rearShot(this.cfg.camera, this.rules.plane)); }
  lookFrom(shot) {
    if (shot.yaw && this.lands.length < 2) { this.lands.push(this.addLand(1)); this.fill(this.lands[1]); }
    this.near(!!shot.yaw);
    this.shot = shot;
  }
  /** Prevezme záber predošlej scény a za ms ho plynule otočí na pohľad zboku. */
  turnFrom(shot, ms) { this.lookFrom(shot); this.turn = { from: shot, ms, t: 0 }; }
  lookSide() { this.shot = sideShot(this.cfg.camera); this.near(false); }
  near(on) { const s = this.lands[1]; if (s) s.ground.mesh.visible = s.things.mesh.visible = on; }

  /** Udalosť pravidiel, ktorá mení obraz. */
  react(e) {
    const o = e.item, A = this.actors;
    if (e.type === 'spawn') A.spawn(o);
    else if (e.type === 'gone') A.gone(o);
    else if (e.type === 'star') { A.collect(o); this.effects.sparks(o.x, o.y); }
    else if (e.type === 'hit') {
      A.hit(o);
      if (o.kind !== 'bird') this.effects.puff(this.rules.plane.x + 70, this.rules.plane.y, o.kind === 'stormCloud');
      this.shake = this.cfg.effects.shake.ms;
      this.blink = this.cfg.effects.blink.ms;
    }
  }

  /** Posunie obraz o dt sekúnd; L = { rain, snow } sila počasia. */
  step(dt, L) {
    const { rules: r, u, cfg } = this, B = cfg.effects.blink;
    u.time.value += dt;
    if (this.turn) {
      const T = this.turn;
      T.t = Math.min(1, T.t + (dt * 1000) / T.ms);
      this.shot = mixShot(T.from, sideShot(cfg.camera), smooth(0, 1, T.t));
      if (T.t === 1) { this.turn = null; this.lookSide(); }
    }
    this.travel = r.elapsed * r.speed * U;
    for (const s of this.lands) if (s.ground.mesh.visible) { s.ground.advance(this.travel); s.things.advance(this.travel); }
    const land = this.lands[0].ground.land, m = land.mixAt(this.travel + 60);
    this.sky.update(Math.min(1, r.progress), m, L);
    this.sea.update(this.travel, u.time.value, land.water(this.travel + 60), this.sky.light, this.sky.cur.fog, land.sea(this.travel + 60));
    this.rainfall(L);
    this.shake = Math.max(0, this.shake - dt * 1000);
    this.blink = Math.max(0, this.blink - dt * 1000);
    const wave = Math.abs(((B.ms - this.blink) / B.each) % 2 - 1);   // 100 ms dole, 100 ms hore, ako v 2D
    const b = basis(this.shot), T = cfg.turbulence, env = r.returning ? 0 : strength(r.wind.offset, T);
    this.turb = shakeAt(u.time.value, env, T);
    this.plane.update(dt, r.plane, { shake: this.turb, calm: r.returning, light: this.sky.light, eye: { y: b.pos[1], dist: this.shot.dist, side: Math.cos(this.shot.yaw) }, alpha: this.blink ? B.alpha + (1 - B.alpha) * wave : 1 });
    this.actors.update(dt, r.speed, u.time.value);
    this.effects.update(dt, this.plane.root.position, r.wind.show, this.win, env);
  }

  rainfall(L) {
    const rain = L.rain >= L.snow, power = Math.max(L.rain, L.snow), mode = rain ? 'rain' : 'snow', { weather: W } = this.cfg;
    const p = power > 0.01 ? this.specs.map((s) => s.precip).find((q) => q?.mode === mode) : null;
    if (!p) { this.precip.mesh.visible = false; return; }
    if (this.mode !== mode || !this.precip.mesh.visible) this.precip.set(p, this.lite);
    this.mode = mode;
    this.precip.u.uDrift.value = W.drift[mode];
    this.precip.u.uAlpha.value = p.alpha * power;
  }

  draw() {
    const c = this.camera, s = this.shot, b = basis(s), { win, cfg } = this, S = cfg.effects.shake;
    c.position.set(...b.pos);
    c.lookAt(s.x, s.y, s.z);
    // Náraz trasie ako doteraz; inak v poryve jemné plynulé chvenie (nesčítavajú sa).
    const j = (soft) => (this.shake ? (Math.random() * 2 - 1) * S.px * win.k : soft * win.w);
    c.setViewOffset(win.w, win.h, j(this.turb.camX), (-s.shift / U) * win.k + j(this.turb.camY), win.w, win.h);
    this.sky.drift(this.travel, sideShot(cfg.camera), cfg.camera.dist, win);
    this.sky.sky.mesh.position.copy(c.position);
    this.renderer.render(this.scene, c);
  }

  /** Programy grafiky a prvá snímka so všetkým, čo sa môže objaviť (vták, búrka, iskry, dážď). Volá sa za oponou. */
  async warm() {
    const p = this.specs.map((s) => s.precip).find(Boolean);
    if (p) this.precip.set(p, this.lite);
    this.actors.warm();
    this.effects.warm();
    await compiled(this.renderer, this.scene, this.camera);
    this.draw();
    this.precip.mesh.visible = false;
    this.actors.update(0, 0, 0);
    this.effects.update(0, this.plane.root.position, null, this.win);
  }
}
