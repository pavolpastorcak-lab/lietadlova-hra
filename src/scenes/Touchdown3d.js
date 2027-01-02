// Pristátie v 3D na letisku mesta, do ktorého sa letí: navádzanie šípkami na os dráhy, povinné klapky a kolesá, dosadnutie
// alebo oblet, brzdenie pákou a stojisko s číslom do 99 (jedno je obsadené). Brzdenie a stojiská majú pravidlá
// (touchdown/rules.js), navádzanie three/landing/guide.js. Pri poruche grafiky pred dosadnutím staré pristátie, po ňom rovno Landing.
// S args.handoff = { cover } preberá zatvorený oblak z 3D letu. Podrobne docs/ARCHITECTURE.md, časť 15.
import { createInput } from '../systems/input.js';
import * as data from '../systems/data.js';
import * as audio from '../systems/audio.js';
import * as economy from '../systems/economy.js';
import * as weather from '../systems/weather.js';
import * as port3d from '../systems/port3d.js';
import * as flight3d from '../systems/flight3d.js';
import * as hall from '../systems/hall.js';
import * as fx from '../ui/fx.js';
import { timeOf } from '../ui/daytime.js';
import { hallLayer } from '../ui/hall/layer.js';
import { frame } from '../ui/hudParts.js';
import { createThrottle } from '../ui/throttle.js';
import { createCloud } from '../ui/cloudWipe.js';
import { createSteer } from '../ui/steer.js';
import { createGauges, FLYING } from '../ui/gauges.js';
import { createStage } from '../three/landing/stage.js';
import { createRun } from '../three/landing/math.js';
import { createStick, windLevel, withBonus } from '../three/landing/guide.js';
import { cloudColor } from '../three/takeoff/math.js';
import { MIN_FRAME } from '../three/perf.js';
import { brakeSpeed, engineRate, pickBusyStands, stops } from './touchdown/rules.js';
import { createStandGame, pickTask, recentStands } from './touchdown/standGame.js';
import { createVoices, preloadSounds } from './touchdown/voices.js';
import { stepSmiles } from './touchdown/smiles.js';
import { compiled } from '../three/compiled.js';

export default class Touchdown3d extends Phaser.Scene {
  constructor() { super('Touchdown3d'); }

  create(init) {
    const { handoff, only2d, ...args } = init || {};
    delete init?.handoff;   // Phaser drží dáta scény aj po odchode
    this.args = args;
    this.live = this.gone = this.home = false;
    this.leaving = this.next = this.stage = this.run = this.lever = this.steer = this.gauges = this.game3d = this.engine = this.rain = null;
    this.cloud = handoff?.cover || null;
    this.speed = this.brake = 1;
    this.last = this.rate = 0;
    this.state = 'closed';   // closed → fly → brake → stand → taxi → done
    this.smiles = null;
    if (!flight3d.landingReady()) { this.cloud?.remove(); this.scene.start('Touchdown', { ...args, only2d: true }); return; }
    this.cfg = flight3d.landingConfig();
    const land = data.get('airport').landing, wet = data.destination(args.to).needs;   // na vode iné vety a miesta medzi mólami
    this.rules = wet ? { ...land, ...land.water } : land;
    if (wet) this.cfg = { ...this.cfg, stands: { ...this.cfg.stands, ...this.cfg.stands.water } };
    this.wx = weather.at(args.to);

    const { world, overlay } = port3d.get();
    Object.assign(this, { world, overlay });
    const visit = this.visit = {};
    overlay.curtain(1, fx.curtainColor());   // pod oblakom je poistka: letisko sa nesmie mihnúť
    overlay.forGlobe(true);
    overlay.icon.hide();
    overlay.show();
    this.game.canvas.style.visibility = 'hidden';
    world.locked = true;

    const emitter = new Phaser.Events.EventEmitter();
    this.input3d = createInput({ input: emitter, events: this.events, time: this.time });
    this.input3d.on('tap', (p) => { if (this.live && !this.leaving) this.game3d?.tap(p); });   // číslice stojiska
    const layer = this.layer = hallLayer(data.get('icons'), hall.config()?.hall.smile || 54);   // vrstva je spoločná s halou
    layer.show({ emitter, onHome: () => { this.home = true; fx.leave(this, () => port3d.homeScene()); } });
    this.stick = createStick(this.cfg.steer.tapSec);
    this.steer = createSteer(layer.root, this.cfg.buttons, this.stick, { blinkSec: this.cfg.parts.blinkSec, handSec: this.cfg.parts.handSec, onPart: () => this.run?.extend(), onTouch: () => this.run?.touch() });
    this.steer.lock(true);
    this.gauges = createGauges(layer.root, this.cfg.gauges);
    const stands = this.stands = pickBusyStands(this.rules, recentStands());
    this.task = pickTask(this.cfg.number);
    stands.nums = stands.nums.map((_, i) => (i === stands.busy ? null : i === stands.target ? this.task.n : ''));

    audio.init(data.get('voice'));
    preloadSounds(this.rules, [this.task.n]);
    this.voices = createVoices((sec) => new Promise((done) => this.time.delayedCall(sec * 1000, done)), () => this.live && !this.gone && !this.leaving, this.cfg.parts.voiceMaxSec, this.rules.steerVoice);

    const off = port3d.onChange((state) => { if (state !== 'ok') this.bail(); });
    const resume = () => { this.last = 0; world.last = 0; world.perf.settle(); };   // po skrytí čas neposkočí
    this.game.events.on('visible', resume);
    this.events.once('shutdown', () => {
      off();
      this.game.events.off('visible', resume);
      this.gone = true;
      this.live = false;
      this.visit = null;
      this.engine?.stop();
      this.rain?.stop();
      this.steer.remove();
      this.game3d?.remove();
      this.gauges.remove();
      this.lever?.remove();
      layer.hide();
      this.cloud?.remove();
      this.stage?.restore(this.home);
      world.play.input.reset();
      overlay.forGlobe(false);
      overlay.hide();
      this.game.canvas.style.visibility = '';
      audio.stopVoice();
    });

    // Postavenie letiska chvíľu trvá, preto pod oblakom alebo za oponou.
    this.time.delayedCall(handoff ? 0 : 60, () => {
      if (this.left(visit)) return;
      this.open(visit).catch((error) => this.broken(error, visit));
    });
  }

  left(visit) { return this.visit !== visit || !!this.leaving; }

  async open(visit) {
    const { world, cfg } = this, { from, to } = this.args, start = performance.now();
    if (port3d.stale(to)) port3d.setPlace(to);
    world.wake();
    world.locked = true;
    const index = Math.max(0, data.get('planes').findIndex((p) => p.id === economy.activePlane().id));
    const guest = world.place.water ? cfg.visitor.water : null;   // pri móle môže stáť len hydroplán
    const other = data.get('port/models').find((m) => m.id === (guest?.model || cfg.visitor.byPlane[data.get('planes')[index].id]));
    this.stage = createStage(world, cfg, { index, time: timeOf(from, to), sky: this.args.skyTo, nums: this.stands.nums, busy: this.stands.busy, other: guest ? { ...other, livery: guest.livery } : other });
    this.run = createRun(cfg, {
      level: windLevel(data.destination(to), this.wx), gearFixed: !!world.hero.planes[index].P.gearFixed, runwayZ: this.stage.runwayZ, taxiZ: this.stage.taxiZ,
    });
    this.run.covered = true;   // tlačidlo sa ukáže, až keď sa dá stlačiť (started)
    await world.warm();
    if (this.left(visit)) return;
    this.stage.enter(this.run);
    await compiled(world.renderer, world.scene, world.rig.cam);
    if (this.left(visit)) return;
    this.trimmed = this.stage.trim(this.run);
    this.prepMs = Math.round(performance.now() - start);
    this.engine = audio.loop('sfx_engine');
    if (this.wx === 'rain') { this.rain = audio.loop('sfx_rain'); }
    world.last = 0;
    this.draw(0);
    const go = () => {
      if (this.left(visit) || this.gone) return;
      this.live = true;
      this.steer.lock(false);
    };
    if (!this.cloud || this.cloud.state === 'gone') { this.cloud = null; fx.openCurtain(this); go(); this.started(); return; }
    this.reveal(visit, () => { this.overlay.curtain(0, fx.curtainColor()); go(); }, () => this.started());
  }

  // Oblak sa rozostúpi až nad hotovým obrazom; lietadlo sa pod ním už hýbe a šípky platia.
  reveal(visit, ready, done) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (this.left(visit) || this.gone) return;
      ready();
      this.last = 0;
      this.cloud.open(null, () => { this.cloud = null; if (!this.left(visit) && !this.gone) done(); });
    }));
  }

  started() {
    this.state = 'fly';
    this.run.covered = false;
    if (this.run.level === 2) audio.play('sfx_wind');
  }

  // Bez 3D: pred dosadnutím staré pristátie od začiatku, potom (alebo po ťuku domov) rovno ďalej.
  bail() {
    if (this.gone) return;
    this.gone = true;
    this.live = false;
    this.cloud?.remove();
    if (fx.resume(this)) return;
    this.scene.start('Touchdown', { ...this.args, only2d: true });
  }

  broken(error, visit) {
    flight3d.failLanding(error);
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
    if (this.cloud?.state === 'full' || this.cloud?.state === 'gone') return;   // pod plným oblakom sa nič nehýbe
    if (this.state === 'brake') {
      this.speed = brakeSpeed(this.speed, this.brake, dt, rules);
      if (stops(this.brake, this.speed, rules)) this.stopped();
    }
    run.step(dt, this.stick.step(dt), this.speed);
    for (const e of run.events.splice(0)) this.react(e);
    this.steer.show(run.phase === 'approach' ? run.s : 0, run.hint, run.ask, run.urge);
    const want = { approach: 1.05, flare: 1, around: 1.6, roll: engineRate(this.speed), leave: 0.95, taxi: 0.95 }[run.phase] ?? 0.7;
    this.rate += (want - this.rate) * (1 - Math.exp(-dt / 0.25));
    this.engine?.setRate(this.rate);
    this.draw(dt);
    if (this.smiles && !stepSmiles(this.smiles, this.cfg.smiles, this.stage, run, this.layer, dt)) this.smiles = null;
  }

  draw(dt) {
    this.stage.place(this.run, this.speed, dt);
    if (!this.world.frame(performance.now())) return;
    this.gauges.show(this.run);   // v tej istej snímke ako obraz lietadla
    this.world.perf.tick(dt * 1000 || 16, true);   // len meria: pristátie nesmie znížiť kvalitu letiska
  }

  react(e) {
    if ((e.type === 'ask' && !e.quiet) || e.type === 'repeat') this.voices.ask(e.part, this.run);
    else if (e.type === 'extend') audio.play('sfx_gear');
    else if (e.type === 'decide') this.steer.lock(true);
    else if (e.type === 'around') this.voices.around(e.why);
    else if (e.type === 'cloud') this.wipe();
    else if (e.type === 'touch') this.touch(e);
    else if (e.type === 'parked') this.parked();
  }

  wipe() {
    if (this.leaving) return;
    const visit = this.visit, C = flight3d.takeoffConfig().cloud, night = this.stage.night;
    this.cloud = createCloud(C, cloudColor(C, this.wx, night), night);
    this.cloud.close(this.stage.above(this.run, 6, 0), () => {
      if (this.left(visit) || this.gone) return;
      if (this.cloud.state === 'gone') this.cloud = null;   // zrušila ho poistka
      this.run.again();
      this.run.covered = true;
      this.stage.snap();
      this.world.last = 0;
      this.draw(0);
      const go = () => this.steer.lock(false), open = () => { this.run.covered = false; };
      if (this.cloud) this.reveal(visit, go, open); else { go(); open(); }
    });
  }

  // Kolesá na dráhe: let je hotový, aj keby 3D vypadlo. Odmena sa pripíše práve raz, tu.
  touch({ smiles, perfect }) {
    this.args = { ...this.args, smiles: withBonus(this.args.smiles, smiles, data.get('economy').trip.maxSmiles) };
    this.next = { where: () => 'Landing', args: this.args };
    this.state = 'brake';
    audio.play('sfx_touchdown');
    this.stage.dust(this.run);
    if (smiles) this.smiles = { n: smiles, t: 0 };
    if (perfect) this.time.delayedCall(350, () => { if (this.live) this.stage.confetti(this.run); });
    if (smiles) this.time.delayedCall(300, () => audio.play('st_land_great'));
    this.time.delayedCall(smiles ? 2300 : 700, () => { if (this.state === 'brake') audio.play(this.rules.brakeVoice); });
    this.lever = createThrottle(this.layer.root, this.input3d, flight3d.takeoffConfig().lever, { goal: 'bottom', onChange: (v) => { this.brake = v; } });
  }

  stopped() {
    this.state = 'stand';
    this.run.stop();
    this.lever.lock();
    this.lever.hide();
    this.engine.stop();
    this.engine = null;
    this.game3d = createStandGame(this, this.stage, { rules: this.rules, cfg: this.cfg, style: data.get('icons').style,
      root: this.layer.root, target: this.stands.target, task: this.task, onRight: (i) => this.taxi(i) });
    this.game3d.start();
  }

  taxi(i) {
    this.state = 'taxi';
    this.stage.choose(i);
    this.run.toStand(i, this.stage.size, innerWidth / frame().k);
    this.engine = audio.loop('sfx_engine');
  }

  parked() {
    this.state = 'done';
    this.engine?.stop();
    this.engine = null;
    this.stage.pulse(this.stands.target);
    this.time.delayedCall(this.cfg.stands.endSec * 1000, () => fx.leave(this, () => 'Landing', this.args));
  }

  // Volá fx.go pri odchode: opona cez 3D (kamera Phasera ho nezakryje). Kým je letisko za oponou, ostane zatiahnutá.
  closeCurtain(ms, color, done) { fx.closeCurtain(this, ms, color, done, this.live ? 0 : 1); }

  /** Pre robota (tests/robot). */
  robotState() {
    const { run, lever, stands } = this, on = this.live && this.stage;
    return {
      state: this.state, live: this.live, phase: run?.phase, attempt: run?.attempt, t: run?.t, x: run?.x, y: run?.y, d: run?.d, s: run?.s, good: run?.good, hint: run?.hint,
      ask: run?.ask || null, urge: run?.urge, out: run?.out && { ...run.out }, draws: on ? this.world.renderer.info.render.calls : null, bits: on ? this.world.fx.bits.length : null, flap: run?.flap, gear: run?.gear, level: run?.level, flying: FLYING.includes(run?.phase), speed: this.speed, brake: this.brake, smiles: this.args?.smiles,
      cloud: this.cloud?.state || null, trimmed: this.trimmed, buttons: this.cfg?.buttons, target: stands?.target, busy: stands?.busy, nums: stands?.nums, stand: this.game3d?.robot(),
      lever: lever && { ...lever.at(), bottom: flight3d.takeoffConfig().lever.bottom, top: flight3d.takeoffConfig().lever.top },
      plane: on ? this.stage.outline(run) : null, control: on ? this.stage.control : null, pads: on && this.state === 'stand' ? [0, 1, 2].map((i) => this.stage.padPoint(i)) : null,
    };
  }
}
