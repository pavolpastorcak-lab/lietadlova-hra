// Vzlet v 3D z dráhy letiska, na ktorom syn stojí: páka plynu, rozbeh, odlepenie a stúpanie do oblaku, za ktorým sa
// svet vymení za 3D let. Pravidlá sú tie isté ako v 2D (scenes/takeoff/rules.js). Pri poruche
// grafiky starý vzlet, po rozhodnutí o vzlete rovno let. Podrobne docs/ARCHITECTURE.md, časť 15.
import { createInput } from '../systems/input.js';
import * as data from '../systems/data.js';
import * as audio from '../systems/audio.js';
import * as voiceLocal from '../systems/voiceLocal.js';
import * as economy from '../systems/economy.js';
import * as weather from '../systems/weather.js';
import * as pending from '../systems/pending.js';
import * as trip from '../systems/trip.js';
import * as port3d from '../systems/port3d.js';
import * as flight3d from '../systems/flight3d.js';
import * as hall from '../systems/hall.js';
import * as fx from '../ui/fx.js';
import { hallLayer } from '../ui/hall/layer.js';
import { createThrottle } from '../ui/throttle.js';
import { createCloud } from '../ui/cloudWipe.js';
import { createStage } from '../three/takeoff/stage.js';
import { cloudColor, createRun } from '../three/takeoff/math.js';
import { sideShot } from '../three/flight/math.js';
import { uniforms } from '../three/material.js';
import { MIN_FRAME } from '../three/perf.js';
import { engineRate, liftsOff, takeoffSpeed } from './takeoff/rules.js';
import { compiled } from '../three/compiled.js';

export default class Takeoff3d extends Phaser.Scene {
  constructor() { super('Takeoff3d'); }

  create(init) {
    this.live = this.gone = false;
    this.leaving = this.next = this.stage = this.run = this.cloud = this.lever = this.engine = null;
    this.speed = this.throttle = this.last = 0;
    this.rain = null;
    this.handed = false;
    if (!flight3d.takeoffReady()) { this.scene.start('Takeoff', init); return; }
    this.args = trip.depart(init || {});   // cesta so zastávkami sa zapíše skôr, než zmizne odbavenie
    pending.clear();                       // odlieta sa: rozrobené odbavenie už nie je
    this.cfg = flight3d.takeoffConfig();
    this.rules = data.get('airport').takeoff;

    const { world, overlay } = port3d.get();
    Object.assign(this, { world, overlay });
    const visit = this.visit = {};
    overlay.curtain(1, fx.curtainColor());   // skôr ako plátno: letisko sa nesmie mihnúť
    overlay.forGlobe(true);
    overlay.icon.hide();
    overlay.show();
    this.game.canvas.style.visibility = 'hidden';
    world.locked = true;

    const emitter = new Phaser.Events.EventEmitter();
    const input = createInput({ input: emitter, events: this.events, time: this.time });
    const layer = hallLayer(data.get('icons'), hall.config()?.hall.smile || 54);   // vrstva je spoločná s halou
    layer.show({ emitter, onHome: () => fx.leave(this, () => port3d.homeScene()) });
    this.lever = createThrottle(layer.root, input, this.cfg.lever, { onChange: (v) => { this.throttle = v; } });

    const hint = this.rules.hintVoice, from = this.args.from;
    audio.init(data.get('voice'));
    audio.preload([hint, 'sfx_engine', 'sfx_takeoff', 'sfx_rain']);
    voiceLocal.preloadLocal([hint], from);
    this.engine = audio.loop('sfx_engine');

    const off = port3d.onChange((state) => { if (state !== 'ok') this.bail(); });
    const resume = () => { this.last = 0; world.last = 0; world.perf.settle(); };   // po skrytí čas neposkočí
    this.game.events.on('visible', resume);
    this.events.once('shutdown', () => {
      off();
      this.game.events.off('visible', resume);
      this.gone = true;   // oblak pri odchode odpovie, let sa z toho už neštartuje
      this.live = false;
      this.visit = null;
      this.engine.stop();
      this.rain?.stop();
      this.lever.remove();
      layer.hide();
      if (!this.handed) this.cloud?.remove();   // odovzdaný oblak patrí letu
      this.stage?.restore();
      world.play.input.reset();
      overlay.forGlobe(false);
      overlay.hide();
      this.game.canvas.style.visibility = '';
      audio.stopVoice();
    });

    // Postavenie letiska iného mesta chvíľu trvá, preto za oponou.
    this.time.delayedCall(60, () => {
      if (this.left(visit)) return;
      this.open(visit).catch((error) => this.broken(error, visit));
    });
  }

  // Stavba za oponou sa zahodí po odchode scény aj po ťuknutí domov.
  left(visit) { return this.visit !== visit || !!this.leaving; }

  async open(visit) {
    const { world, cfg } = this, from = this.args.from;
    if (port3d.stale(from)) port3d.setPlace(from);
    world.wake();
    world.locked = true;
    const index = Math.max(0, data.get('planes').findIndex((p) => p.id === economy.activePlane().id));
    this.run = createRun(cfg);
    this.stage = createStage(world, cfg, data.get('port/layout').runway, index);
    await world.warm();
    if (this.left(visit)) return;
    this.stage.enter(this.run);
    await compiled(world.renderer, world.scene, world.rig.cam);
    if (this.left(visit)) return;
    this.live = true;
    if (weather.at(from) === 'rain') this.rain ||= audio.loop('sfx_rain');
    world.last = 0;
    this.draw(0);
    this.stage.trim(data.get('port/builds')?.budget?.triangles - cfg.budget.reserve);   // rezerva na dym a vrtuľu
    fx.openCurtain(this);
    voiceLocal.playStation(this, this.rules.hintVoice, from);
  }

  // Bez 3D: starý vzlet od začiatku, po rozhodnutí o vzlete (alebo po ťuku domov) rovno ďalej.
  bail() {
    if (this.gone) return;
    this.gone = true;
    this.live = false;
    this.cloud?.remove();
    if (fx.resume(this)) return;
    this.scene.start('Takeoff', { ...this.args, only2d: true });
  }

  broken(error, visit) {
    flight3d.failTakeoff(error);
    if (this.visit === visit) this.bail();
  }

  update(t) {
    if (!this.live) return;
    const ms = this.last ? t - this.last : 16;
    if (this.last && ms < MIN_FRAME) return;
    this.last = t;
    try {
      this.step(Math.min(50, ms) / 1000);   // dlhá snímka neposkočí (ako world.frame)
    } catch (error) {
      this.broken(error, this.visit);
    }
  }

  step(dt) {
    const { run, rules } = this;
    if (this.cloud && this.cloud.state !== 'closing') return;   // pod plným oblakom sa už nič nehýbe
    this.speed = takeoffSpeed(this.speed, this.throttle, dt, rules);
    this.engine.setRate(engineRate(this.speed));
    if (run.phase === 'roll' && liftsOff(this.throttle, this.speed, rules)) this.decide();
    run.step(dt, this.throttle >= rules.fullAt, this.speed);
    this.draw(dt);
    if (!this.cloud && !this.leaving && run.phase === 'climb' && run.t >= this.cfg.climb.cloudAt) this.wipe();
  }

  draw(dt) {
    this.stage.place(this.run, this.speed, dt);
    if (this.world.frame(performance.now())) this.world.perf.tick(dt * 1000 || 16, true);   // len meria: vzlet nesmie znížiť kvalitu letiska
  }

  // Pravidlá povedali vzlet: páka sa zamkne a ďalej je to let, aj keby 3D vypadlo.
  decide() {
    this.run.decide();
    this.lever.lock();
    this.lever.hide();
    audio.play('sfx_takeoff');
    this.next = { where: () => flight3d.sceneKey(), args: { ...this.args, skyFrom: this.world.day.pos } };
  }

  wipe() {
    const night = uniforms.night.value;
    this.cloud = createCloud(this.cfg.cloud, cloudColor(this.cfg.cloud, weather.at(this.args.from), night), night);
    this.cloud.close(this.stage.ahead(this.run), () => this.fly());
  }

  // Obloha je celá zakrytá: výmena svetov.
  fly() {
    if (this.gone || this.leaving) return;
    this.gone = true;
    const key = flight3d.sceneKey();
    if (key !== 'Flight3d') { this.cloud.remove(); this.scene.start(key, this.args); return; }
    const cam = flight3d.config().camera, h = this.cfg.handoff, side = sideShot(cam);
    this.handed = true;
    // Let sa začne presne vo svetle, ktoré je na letisku (hodiny pod oblakom stoja).
    this.scene.start(key, { ...this.args, skyFrom: this.world.day.pos, handoff: { shot: { ...side, yaw: h.yaw * Math.PI / 180, dist: side.dist * h.dist }, ms: h.ms, cover: this.cloud } });
  }

  // Volá fx.go pri odchode domov: opona cez 3D (kamera Phasera ho nezakryje). Kým je letisko za oponou, ostane zatiahnutá.
  closeCurtain(ms, color, done) { fx.closeCurtain(this, ms, color, done, this.live ? 0 : 1); }

  /** Pre robota (tests/robot). */
  robotState() {
    const lever = this.lever, run = this.run;
    return {
      phase: run?.phase, x: run?.x, y: run?.y, gear: run?.gear, speed: this.speed, throttle: this.throttle, live: this.live,
      lever: lever && { ...lever.at(), bottom: this.cfg.lever.bottom, top: this.cfg.lever.top, grabbed: lever.grabbed },
      cloud: this.cloud?.state || null, plane: this.live ? this.stage.outline(run) : null,
    };
  }
}
