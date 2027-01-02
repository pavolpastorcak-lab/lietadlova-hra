// Zostaví 3D letisko po krokoch a kreslí ho. Slučku točí ten, kto ho použije (hra Phaserom, proto3d sám).
import * as THREE from './three.js';
import { uniforms, paintMaterials } from './material.js';
import { Rig } from './camera.js';
import { Day } from './day.js';
import { buildScenery } from './scenery.js';
import { heightAt } from './terrain.js';
import { Anims, clamp } from './util.js';
import { Hero } from './hero.js';
import { Fleet, Traffic } from './cars.js';
import { Fx } from './fx.js';
import { Lot } from './parking.js';
import { Builds } from './builds.js';
import { Play } from './play.js';
import { Flag } from './flag.js';
import { Precip } from './precip.js';
import { Perf, MIN_FRAME } from './perf.js';
import { compiled } from './compiled.js';
import { terminalGeo, showStanding } from './standing.js';
import { landmarkBox } from './landmarks.js';
import { markBoxes } from './shoreMarks.js';

/** Prekážky pre kameru: budovy letiska, dominanta mesta a rad mrakodrapov ako jeden blok, aby cez ne nepreletela. */
export function solids(houses, place) {
  const T = place?.towers, M = landmarkBox(place?.landmark), out = [...houses, ...markBoxes(place?.water?.marks)];
  if (M) out.push({ id: 'landmark', box: { min: { x: M.x - M.w / 2, z: M.z - M.d / 2 }, max: { x: M.x + M.w / 2, z: M.z + M.d / 2, y: M.h } } });
  if (T) {
    const max = { x: T.x1 + 2, z: T.z + 8, y: T.h[1] + (T.spire ? 14 : 0) };
    out.push({ id: 'towers', box: { min: { x: T.x0 - 2, z: T.z - 16 }, max } });
  }
  return out.length > houses.length ? out : houses;
}

export class World {
  /**
   * data: { pal, layout, planes (modely v poradí hry), day, quality,
   *         place (letisko mesta zo systems/places.js), flagCanvas }; bez place je to Bratislava bez vlajky
   * opt: { turn, fps (prvky stránky), hud ({ add(n) }), builds, coins (false = bez stavieb a mincí) }
   */
  constructor(canvas, data, q, opt = {}) {
    const { day, ...rest } = data;
    Object.assign(this, rest); this.dayData = day;
    this.canvas = canvas; this.q = q; this.opt = opt; this.coins = opt.coins !== false;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = q.get('tiene') !== '0';
    r.shadowMap.autoUpdate = false; // tieň budov sa počíta len pri zmene, nie každú snímku
    r.shadowMap.needsUpdate = true; // prvá snímka ho musí mať, inak grafika hlási chyby
  }

  /** Stavba po krokoch, aby medzi nimi mohol bežať ukazovateľ načítania. */
  *steps() {
    const { q, opt } = this;
    paintMaterials(this.pal);
    this.scene = new THREE.Scene();
    this.anims = new Anims();
    this.day = new Day(this.scene, this.dayData, q);
    yield* buildScenery(this);
    this.fx = new Fx(this.scene, this.pal, opt.hud ?? { add() {} });
    this.fleet = new Fleet(this.scene, this.pal, { small: 24, van: 16, bus: 4 });
    this.traffic = new Traffic(this.layout, this.fleet);
    this.lots = [new Lot(this, this.layout.lots[0])];
    this.lots[0].fill(false);
    this.land = new THREE.Group();   // čo na vode nie je: autá, parkovisko, kruhy svetla
    this.land.add(...Object.values(this.fleet.kinds), ...this.lots.map((l) => l.frame), this.pools);
    this.scene.add(this.land);
    yield;
    this.hero = new Hero(this);
    yield* this.hero.build();
    this.onPlane = () => this.bridge?.dock();
    this.builds = opt.builds === false ? { sites: [], update() {} } : new Builds(this);
    this.play = new Play(this);
    this.rig = new Rig(this.layout, (x, z) => this.floorAt(x, z));
    this.perf = new Perf(this, this.quality, opt.fps);
    if (this.flagCanvas) this.flag = new Flag(this.scene, this.flagCanvas);
    if (this.place) this.precip = new Precip(this.scene);
    this.applyQuality(this.perf.current);
    this.dress();
    addEventListener('resize', () => this.setRatio(this.ratio));
    yield;
  }

  /** Celá stavba naraz (proto3d a testy). */
  buildAll() { for (const _ of this.steps()); return this; }

  /** Iné mesto alebo počasie: krajina, budovy, vlajka a obloha sa postavia nanovo (za oponou). */
  setPlace(place) {
    this.place = place;
    for (const _ of buildScenery(this)) { /* naraz */ }
    for (const p of this.hero.planes) p.trip = null; // dráha letu ide nad terénom
    this.dress();
  }

  /** Väčší terminál po kúpe (K2): mení sa len jeho sieť a plocha na ťuk, zvyšok letiska ostáva. */
  setTerminal(shape) {
    const m = this.buildings.terminal;
    m.geometry.dispose();
    m.geometry = terminalGeo(this.layout, this.place?.pal || this.pal, { ...this.place, terminal: shape });
    this.place = { ...this.place, terminal: shape };
    this.dress();
  }

  /** Stojaci rukáv cudzieho letiska (K4): v nástupe, uvoľňovaní a prestávke sa nekreslí. */
  showBridge(on) { if (showStanding(this.buildings.terminal, on)) this.shadows(); }

  /** To, čo z miesta nie je geometria. */
  dress() {
    const p = this.place || {};
    this.play.setTerminal(p.terminal, p.water && this.layout.pier);
    this.land.visible = this.radarBox.visible = !p.water;
    this.hero.rest();
    this.solids = solids(this.play.houses, p);
    this.day.setSky(p.mood, p.fog);
    this.flag?.set(p.flag);
    this.precip?.set(p.precip, this.lite);
    this.shadows();
  }

  /** Pripraví programy grafiky dopredu a nakreslí jednu snímku so všetkými lietadlami, vlajkou a počasím. */
  async warm() {
    const extra = [this.flag?.mesh, this.precip?.mesh, this.steam].filter(Boolean);
    const shown = extra.map((m) => m.visible);
    for (const m of extra) m.visible = true;
    const seen = this.hero.planes.map((p) => [p.g.visible, p.shadow.visible]);
    for (const p of this.hero.planes) p.g.visible = p.shadow.visible = true;
    this.rig.update(0.016);
    await compiled(this.renderer, this.scene, this.rig.cam);
    this.shadows();
    this.renderer.render(this.scene, this.rig.cam);
    this.hero.planes.forEach((p, i) => { [p.g.visible, p.shadow.visible] = seen[i]; });
    extra.forEach((m, i) => { m.visible = shown[i]; });
  }

  /** Stupeň kvality: rozlíšenie a úsporný režim (menej stromov, bez tieňov). */
  applyQuality({ ratio, lite }) {
    this.lite = !!lite;
    this.day.sun.castShadow = !this.lite;
    if (this.lite) { this.day.sun.shadow.map?.dispose(); this.day.sun.shadow.map = null; }
    this.extraTrees.visible = !this.lite && !this.dropped?.extra;   // poistka rozpočtu (three/build/budget.js)
    this.precip?.set(this.place?.precip, this.lite);
    this.shadows();
    this.setRatio(Number(this.q.get('ratio')) || ratio);
  }

  /** Návrat na letisko: čas neposkočí, kamera je na celom letisku, prvé snímky sa nemerajú. */
  wake() {
    this.last = 0; this.locked = false;
    this.play.input.reset();
    this.rig.reset();
    this.perf.settle();
    this.setRatio(this.ratio);
    this.shadows();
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
    for (const { box: b } of this.solids || this.play.houses) {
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

  /** Vlastná slučka, len pre proto3d. V hre volá frame() Phaser. */
  start() {
    if (this.running) return;
    this.running = true; this.last = 0; this.shadows();
    this.renderer.setAnimationLoop((t) => this.frame(t));
  }
  stop() { this.running = false; this.renderer.setAnimationLoop(null); }

  /** t = čas v ms. Vráti true, keď sa snímka naozaj nakreslila. */
  frame(t) {
    const ms = this.last ? t - this.last : 16;
    if (this.last && ms < MIN_FRAME) return false;
    this.last = t;
    this.step(Math.min(0.05, ms / 1000));
    this.perf.tick(ms);
    return true;
  }

  step(dt) {
    uniforms.time.value += dt; const { time } = this;
    this.anims.update(dt);
    this.day.update(dt);
    this.hero.update(dt);
    this.traffic.update(dt);
    for (const l of this.lots) l.update(dt, time, this.play.collecting);
    this.rig.update(dt);
    const { cam } = this.rig;
    cam.updateMatrixWorld();
    this.builds.update(time, cam);
    this.fx.update(dt, cam);
    this.radar.rotation.y = time * 1.1;
    this.clouds.rotation.y = time * 0.004;
    this.clouds.material.emissive.copy(this.day.cur.hemiSky); // spodok mrakov má farbu oblohy
    this.flag?.update(time, cam);
    this.precip?.update(this.rig.now);
    this.swim?.(time);   // tvor na jazere (creatures.js)
    this.day.sky.mesh.position.copy(cam.position);
    this.beforeRender?.(dt);   // nástup vonku (scenes/Boarding.js) tu hýbe svojimi vecami a skryje to, čo nekreslí
    this.renderer.render(this.scene, cam);
  }
}
