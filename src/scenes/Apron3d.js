// Uvoľňovanie cesty vo svete 3D letiska (C1): vozidlá blokujú lietadlo, dieťa otáča pohľad prstom a ťukom ich posiela
// preč. Scéna si požičia svet letiska (systems/port3d.js) ako nástup; po odchode je letisko ako predtým.
// Dáta { from, to, passengers, smiles, route?, handoff? }. Bez 3D alebo po chybe hrá stará 2D hádanka toho istého letu.
import * as data from '../systems/data.js';
import * as save from '../systems/save.js';
import * as economy from '../systems/economy.js';
import * as audio from '../systems/audio.js';
import * as port3d from '../systems/port3d.js';
import * as clear from '../systems/clear.js';
import * as hall from '../systems/hall.js';
import * as stats from '../systems/stats.js';
import * as trip from '../systems/trip.js';
import * as fx from '../ui/fx.js';
import { createInput } from '../systems/input.js';
import { frame } from '../ui/hudParts.js';
import { hallLayer } from '../ui/hall/layer.js';
import { createButtons } from './apron3d/buttons.js';
import { bindTouch } from './apron3d/touch.js';
import { createHelp } from './apron3d/help.js';
import { aim, look } from './apron3d/camera.js';
import { robotState, robotProject } from './apron3d/state.js';
import * as leave from './apron3d/leave.js';
import { createBoard, obstacle, remove } from './apron/board.js';
import { pickLevel, markDone } from './apron/pick.js';
import { ApronView } from '../three/apron/view.js';
import * as math from '../three/apron/math.js';

export default class Apron3d extends Phaser.Scene {
  constructor() { super('Apron3d'); }

  create(init) {
    const { handoff, ...args } = init || {};
    delete init?.handoff;   // kulisy nástupu nepatria do dát scény (Phaser ich drží aj po odchode)
    this.args = args;
    this.before = handoff?.view || null;   // kulisy nástupu (schody, brána), patria už tejto scéne
    this.live = this.gone = this.rotated = false;
    this.world = this.view = this.board = this.help = this.fit = this.blend = this.turnTo = this.pending = null;
    this.phase = null;
    this.spin = this.clock = this.last = this.mistakes = 0;
    if (trip.due()) { this.dropBefore(); this.scene.start('Payout', {}); return; }
    if (!clear.ready()) { this.fallback(); return; }
    this.cfg = clear.config();

    const { world, overlay } = port3d.get();
    this.overlay = overlay;
    const visit = this.visit = {};
    if (!handoff) overlay.curtain(1, this.curtainColor());   // z nástupu sa prechádza bez opony
    overlay.forGlobe(true);
    overlay.icon.hide();
    overlay.show();
    this.game.canvas.style.visibility = 'hidden';
    world.locked = true;

    const emitter = new Phaser.Events.EventEmitter();
    this.touch = createInput({ input: emitter, events: this.events, time: this.time });
    const layer = hallLayer(data.get('icons'), hall.config()?.hall.smile || 54);   // vrstva je spoločná s halou
    layer.show({ emitter, onHome: () => fx.go(this, port3d.homeScene()) });
    const buttons = createButtons(layer.root, { turn: () => this.turn(), lamp: () => this.help?.lamp() });

    audio.init(data.get('voice'));
    audio.preload([this.cfg.voice.start, this.cfg.voice.turn, this.cfg.voice.help, 'sfx_drive', 'sfx_honk']);
    this.help = createHelp(this, buttons.lamp);
    bindTouch(this, emitter);

    const off = port3d.onChange((state) => { if (state !== 'ok') this.bail(); });
    const resume = () => { world.last = 0; world.perf.settle(); this.last = 0; };
    this.game.events.on('visible', resume);
    this.events.once('shutdown', () => {
      off();
      this.game.events.off('visible', resume);
      this.live = false;
      this.visit = null;
      this.help.stop();
      buttons.remove();
      layer.hide();
      this.leaveWorld();
      this.dropBefore();
      overlay.forGlobe(false);
      overlay.hide();
      this.game.canvas.style.visibility = '';
      audio.stopVoice();
    });

    const start = () => {
      if (this.visit !== visit) return;
      try {
        if (port3d.stale(save.get().location)) port3d.setPlace(save.get().location);
      } catch (error) {
        port3d.fail(error);   // onChange spustí 2D
        return;
      }
      this.open(world, visit, handoff).catch((error) => { clear.fail(error); if (this.visit === visit) this.bail(); });
    };
    if (handoff && !port3d.stale(save.get().location)) start();
    else this.time.delayedCall(60, start);   // chvíľa na nakreslenie opony; stavba mesta a level sa počítajú za ňou
  }

  /** Stará 2D hádanka toho istého letu (počítadlo 3D nezvyšuje). */
  fallback() {
    this.dropBefore();
    const { from, to } = this.args, level = pickLevel(from, to);
    this.scene.start(level ? 'Apron' : 'Takeoff', level ? { level, next: 'Takeoff', args: this.args } : this.args);
  }

  /** Kulisy nástupu preč, keď ich scéna neuprace spolu so svetom (odchod skôr, než letisko otvorila). */
  dropBefore() {
    if (this.world) return;
    this.before?.dispose();
    this.before = null;
  }

  bail() {
    if (this.gone) return;
    this.gone = true;
    this.live = false;
    this.fallback();
  }

  async open(world, visit, handoff) {
    if (!handoff) world.wake();   // z nástupu letisko beží: zmena veľkosti plátna by bliklo prázdno
    world.locked = true;
    this.world = world;
    world.hero.show(Math.max(0, data.get('planes').findIndex((p) => p.id === economy.activePlane().id)));
    world.hero.calm = true;
    const cfg = this.cfg, plan = this.plan = clear.plan(this.args), level = clear.level(this.args);
    if (!level) throw new Error(`nenašla sa hádanka (stupeň ${plan.tier}, seed ${plan.seed})`);
    this.build(level, plan.seed % 8);
    this.yaw = cfg.camera.yaw;
    if (handoff) this.blend = { from: handoff.shot, t: 0 };
    aim(this);
    await world.renderer.compileAsync(world.scene, world.rig.cam);   // nech prvá snímka nezasekne
    if (this.visit !== visit) return;
    this.phase = 'play';
    world.beforeRender = (dt) => this.animate(dt);
    world.last = 0;
    this.live = true;
    world.frame(this.time.now);
    if (!handoff) this.openCurtain();
    this.help.start(plan.solved);
  }

  /** Postaví hádanku: pravidlá (board), vozidlá a ich obraz. */
  build(level, seed) {
    const cfg = this.cfg;
    this.view?.dispose();
    this.area = { size: level.cols, cut: level.cut };   // podľa plochy sa posúva obraz (kamera sa prepočíta)
    this.size = null;
    this.board = createBoard(level);
    const lays = level.pieces.map((v) => math.layout(v, cfg.place, level.cols));
    this.cars = this.board.pieces.map((piece, i) => ({ i, piece, lay: lays[i], boxes: math.boxes(lays[i]), dep: null, bump: null, blink: 0 }));
    this.view = new ApronView(this.world, { cfg, level, lays, seed });
    this.cars.forEach((car) => this.view.place(car.i, car.boxes));
  }

  turn() {
    if (this.phase !== 'play') return;
    this.turnTo = (this.turnTo ?? this.yaw) + (this.cfg.touch.turnStep * Math.PI) / 180;
    this.spin = 0;
    this.rotated = true;
    this.help.touched();
  }

  /** Vozidlá, ktoré ešte stoja na ploche (na ťuk a lampu). */
  standing() {
    const here = new Set(this.board.pieces);
    return this.cars.filter((car) => here.has(car.piece));
  }

  /** Ťuk v herných px. */
  tap(pt) {
    if (this.phase !== 'play' || this.blend) return;   // počas preletu z nástupu sa ešte netrafí
    const f = frame(), list = this.standing(), shot = math.shotOf(this.cfg, this.yaw, this.fit);
    const i = math.pick(shot, list, f.x + pt.x * f.k, f.y + pt.y * f.k, innerWidth, innerHeight, this.cfg.touch.near * f.k);
    if (i < 0) return;
    const car = list[i], stop = obstacle(this.board, car.piece);
    if (stop) {
      this.mistakes++;
      car.bump = { t: 0, gap: stop.gap };
      this.cars.find((o) => o.piece === stop.piece).blink = this.cfg.drive.blinkSec;
      audio.play('sfx_honk');
      this.help.error();
      return;
    }
    // Logika sa mení hneď, odchod je len obraz (dá sa ťukať ďalej).
    remove(this.board, car.piece);
    car.bump = null;
    const running = this.cars.map((o) => o.dep).filter(Boolean);
    car.dep = leave.schedule(this.cfg, leave.departure(this.cfg, car.lay, this.board.cols), running, this.clock);
    audio.play('sfx_drive');
    this.help.correct();
  }

  // Volá sa tesne pred každou snímkou letiska.
  animate(dt) {
    try {
      this.step(dt);
    } catch (error) {
      clear.fail(error);
      this.time.delayedCall(0, () => this.bail());
    }
  }

  step(dt) {
    this.clock += dt;
    this.view.trim();
    if (this.turnTo !== null) {
      this.yaw += (this.turnTo - this.yaw) * Math.min(1, dt * 7);
      if (Math.abs(this.turnTo - this.yaw) < 0.002) { this.yaw = this.turnTo; this.turnTo = null; }
    } else if (this.spin) {
      this.yaw += this.spin * dt;
      this.spin *= Math.exp(-dt / this.cfg.touch.glide);
      if (Math.abs(this.spin) < 0.03) this.spin = 0;
    }
    if (this.blend) this.blend.t += dt;
    if (`${innerWidth}x${innerHeight}` !== this.size) aim(this);
    else look(this);
    for (const car of this.cars) this.moveCar(car, dt);
    this.help.tick(dt);
    if (this.phase === 'play' && !this.board.pieces.length && !this.cars.some((c) => c.dep)) this.solved();
  }

  moveCar(car, dt) {
    if (car.dep) {
      const t = this.clock - car.dep.start;
      if (t >= 0) this.view.place(car.i, leave.framesAt(car.dep, t));
      if (t >= car.dep.duration) car.dep = null;
    } else if (car.bump) {
      car.bump.t += dt;
      const done = car.bump.t >= this.cfg.drive.bumpSec;
      this.view.place(car.i, done ? car.boxes : math.boxes(car.lay, leave.bumpAt(this.cfg, car.bump.gap, car.bump.t)));
      if (done) car.bump = null;
    }
    if (car.blink > 0) {
      car.blink -= dt;
      this.view.tint(car.i, car.blink > 0 ? 0.8 * Math.abs(Math.sin(car.blink * 11)) : 0);
    }
  }

  solved() {
    this.phase = 'done';
    const { from, to, smiles } = this.args;
    stats.addRoad(Date.now());
    markDone(from, to);
    const args = this.mistakes === 0 && typeof smiles === 'number' ? { ...this.args, smiles: smiles + 1 } : this.args;
    const { x, z } = this.cfg.place;
    for (const dx of [-7, 0, 7]) this.world.fx.confetti(this.world.hero.pos.clone().set(x + dx, 3, z), 50);
    this.time.delayedCall(this.cfg.doneMs, () => fx.go(this, 'Takeoff', args));
  }

  update(t) {
    if (!this.live) return;
    const ms = this.last ? t - this.last : 16;
    try {
      if (!this.world.frame(t)) return;
    } catch (error) {
      port3d.fail(error);
      return;
    }
    this.last = t;
    this.world?.perf.tick(ms, true);   // len meria: hádanka nesmie znížiť kvalitu letiska
  }

  leaveWorld() {
    const world = this.world;
    if (!world) return;
    this.world = null;
    world.beforeRender = null;
    world.hero.calm = false;
    this.view?.dispose();
    this.before?.dispose();
    this.view = this.before = null;
    world.play.input.reset();
    world.rig.cam.clearViewOffset();
    world.rig.reset();
  }

  /** Pre robota (tests/robot). */
  robotState() {
    return robotState(this);
  }
  robotProject(point) {
    return robotProject(this, point);
  }

  curtainColor() {
    return fx.fxCfg().transition?.color || [0, 0, 0];
  }

  openCurtain() {
    const t = fx.fxCfg().transition;
    if (!t) { this.overlay.curtain(0, [0, 0, 0]); return; }
    this.tweens.addCounter({ from: 1, to: 0, duration: t.ms, onUpdate: (tw) => this.overlay.curtain(tw.getValue(), t.color) });
  }

  // Volá fx.go pri odchode: opona cez 3D (kamera Phasera ho nezakryje).
  closeCurtain(ms, color, done) {
    this.tweens.addCounter({ from: 0, to: 1, duration: ms, onUpdate: (tw) => this.overlay.curtain(tw.getValue(), color), onComplete: done });
  }
}
