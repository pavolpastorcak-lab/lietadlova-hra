// Zostaví celý prototyp a točí hlavnú slučku.
import * as THREE from './three.js';
import { uniforms, paintMaterials } from './material.js';
import { Rig } from './camera.js';
import { Day } from './day.js';
import { buildScenery } from './scenery.js';
import { heightAt } from './terrain.js';
import { Anims, clamp } from './util.js';
import { Hero } from './hero.js';
import { Fleet, Traffic } from './cars.js';
import { Fx, Hud } from './fx.js';
import { Lot } from './parking.js';
import { Builds } from './builds.js';
import { Play } from './play.js';
import { Perf } from './perf.js';

const MAX_RATIO = 1.5; // viac bodov už na tablete nevidno, len brzdí
const MIN_FRAME = 1000 / 75; // na 120 Hz displeji sa kreslí každá druhá snímka (menej tepla)

export class World {
  constructor(canvas, data, q) {
    Object.assign(this, data);
    this.canvas = canvas; this.q = q;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = q.get('tiene') !== '0';
    r.shadowMap.autoUpdate = false; // tieň budov sa počíta len pri zmene, nie každú snímku
    r.shadowMap.needsUpdate = true; // prvá snímka ho musí mať, inak grafika hlási chyby
    paintMaterials(this.pal);
    this.scene = new THREE.Scene();
    this.anims = new Anims();
    this.day = new Day(this.scene, data.day, q);
    buildScenery(this);
    this.fx = new Fx(this.scene, this.pal, new Hud());
    this.fleet = new Fleet(this.scene, this.pal, { small: 24, van: 16, bus: 4 });
    this.traffic = new Traffic(this.layout, this.fleet);
    this.lots = [new Lot(this, this.layout.lots[0])];
    this.lots[0].fill(false);
    this.hero = new Hero(this);
    this.onPlane = () => this.bridge?.dock();
    this.builds = new Builds(this);
    this.play = new Play(this);
    this.rig = new Rig(this.layout, (x, z) => this.floorAt(x, z));
    this.perf = new Perf(this);
    this.setRatio(Number(q.get('ratio')) || Math.min(devicePixelRatio || 1, MAX_RATIO));
    addEventListener('resize', () => this.setRatio(this.ratio));
    document.addEventListener('visibilitychange', () => (document.hidden ? this.stop() : this.start()));
  }

  get night() { return uniforms.night.value; }
  get time() { return uniforms.time.value; }

  setRatio(ratio) {
    this.ratio = ratio;
    const w = innerWidth; const h = innerHeight;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.rig.resize(w / h);
    uniforms.pointScale.value = h * ratio / (2 * Math.tan(this.rig.cam.fov * Math.PI / 360));
  }

  /** Najnižšia povolená výška kamery: terén alebo strecha budovy. */
  floorAt(x, z) {
    let y = heightAt(x, z) + 4;
    for (const { box: b } of this.play.houses) {
      const d = Math.max(b.min.x - x, x - b.max.x, b.min.z - z, z - b.max.z);
      if (d < 7) y = Math.max(y, (b.max.y + 3) * clamp((7 - d) / 5, 0, 1));
    }
    return y;
  }

  /** Prepočíta tiene budov pri najbližšej snímke. */
  shadows() { this.renderer.shadowMap.needsUpdate = true; }

  bounce(id) {
    const m = this.buildings[id];
    this.anims.add(0.75, (u) => {
      const k = Math.sin(u * Math.PI * 3) * (1 - u) ** 1.6;
      m.scale.set(1 - k * 0.05, 1 + k * 0.13, 1 - k * 0.05);
      m.position.y = Math.max(0, Math.sin(u * Math.PI * 2)) * (1 - u) * 1.6;
    }, () => { m.scale.setScalar(1); m.position.y = 0; });
  }

  start() {
    if (this.running) return;
    this.running = true; this.last = 0; this.shadows();
    this.renderer.setAnimationLoop((t) => this.frame(t));
  }
  stop() { this.running = false; this.renderer.setAnimationLoop(null); }

  frame(t) {
    const ms = this.last ? t - this.last : 16;
    if (this.last && ms < MIN_FRAME) return;
    this.last = t;
    this.step(Math.min(0.05, ms / 1000));
    this.perf.tick(ms);
  }

  step(dt) {
    uniforms.time.value += dt; const { time } = this;
    this.anims.update(dt);
    this.day.update(dt);
    this.hero.update(dt);
    this.traffic.update(dt);
    for (const l of this.lots) l.update(dt, time, this.play.collecting);
    this.rig.update(dt, this.play.input.dragging);
    const { cam } = this.rig;
    cam.updateMatrixWorld();
    this.builds.update(time, cam);
    this.fx.update(dt, cam);
    this.radar.rotation.y = time * 1.1;
    this.clouds.rotation.y = time * 0.004;
    this.clouds.material.emissive.copy(this.day.cur.hemiSky); // spodok mrakov má farbu oblohy
    this.day.sky.mesh.position.copy(cam.position);
    this.renderer.render(this.scene, cam);
  }
}
