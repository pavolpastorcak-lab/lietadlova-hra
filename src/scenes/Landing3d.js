// Vlajky po pristátí na 3D letisku (H2): to isté letisko, lietadlo a svetlo z konca letu, pred lietadlom stožiare
// s vlajkami. Pravidlá sú spoločné s plochou verziou (landing/rules.js). Zápis pristátia urobil už Landing, ktorý sem
// presmeroval; táto scéna len ukazuje. Bez 3D, po chybe a strate grafiky pokračuje plochý Landing.
import * as data from '../systems/data.js';
import * as audio from '../systems/audio.js';
import * as economy from '../systems/economy.js';
import * as arrival from '../systems/arrival.js';
import { lookOf } from '../systems/skyClock.js';
import * as weather from '../systems/weather.js';
import * as daytime from '../ui/daytime.js';
import * as fx from '../ui/fx.js';
import { hasFlag } from '../ui/flags.js';
import { hudText } from '../ui/arrivalText.js';
import { buildOptions, countryLabel, createQuiz, hasQuiz, quizCfg } from './landing/rules.js';
import { borrow, drawn, frameStep, planeIndex, resized, reveal } from './arrival/borrow.js';
import { frameOf } from '../three/hall/math.js';
import { inBox } from '../three/boarding/math.js';
import * as math from '../three/arrival/math.js';
import * as THREE from '../three/three.js';
import { createStage } from '../three/arrival/stage.js';
import { createFlags } from '../three/arrival/flags.js';
import { compiled } from '../three/compiled.js';

export default class Landing3d extends Phaser.Scene {
  constructor() { super('Landing3d'); }

  create(args) {
    this.args = args;
    const dest = this.dest = data.destination(args.to);
    this.cfg = arrival.config();
    this.wx = weather.at(dest.id);
    this.quiz = this.flags = this.name = this.rain = this.trimmed = this.visitShot = null;
    this.rainSound();
    borrow(this, {
      city: dest.id, open: (visit) => this.open(visit), fail: arrival.fail,
      cleanup: () => {
        this.quiz?.stop();
        this.rain?.stop();
        this.flags?.dispose();
        this.name?.remove();
        this.flags = this.name = null;
      },
    });
    this.touch.on('tap', (pt) => this.tap(pt));
  }

  // Dážď znie ako na plochej obrazovke.
  rainSound() {
    if (this.wx !== 'rain') return;
    audio.init(data.get('voice'));
    audio.preload(['sfx_rain']);
    this.rain = audio.loop('sfx_rain');
    this.rain.setVolume((data.get('voice').sfx_rain?.volume ?? 0.5) * (fx.fxCfg().weather?.backdrop?.rainVolume ?? 1));
  }

  async open(visit) {
    const { world, dest, args, cfg } = this;
    const index = planeIndex(economy.activePlane().id);
    this.ask = hasQuiz(dest, hasFlag);
    this.stage = createStage(world, cfg, {
      index, sky: args.skyTo, time: args.from && args.to ? daytime.timeOf(args.from, args.to) : undefined, cityFlag: !this.ask,
    });
    this.stage.enter();
    this.P = world.hero.planes[index].P;
    this.keys = this.ask ? buildOptions(dest, data.get('destinations'), quizCfg(), Math.random, hasFlag) : [dest.flag];
    this.slots = math.flagSlots(this.P, data.get('port/layout').stand, cfg, this.keys.length);
    this.flags = createFlags(world.scene, world.pal, cfg, data.get('flags').flags, this.keys, this.slots);
    this.aim();
    this.stage.run((dt) => this.animate(dt));
    await compiled(world.renderer, world.scene, world.rig.cam);
    if (this.visit !== visit) return;
    this.animate(0);
    this.trimmed = this.stage.trim(this.ask ? cfg.budget.reserve : 0);   // po odpovedi pribudnú konfety a stožiar mesta
    if (this.ask) this.startQuiz();
    else this.label();
    reveal(this);
    if (this.ask) this.quiz.start();
    else audio.play(weather.landVoice(dest.id));
  }

  startQuiz() {
    const flags = this.flags, at = (key) => this.keys.indexOf(key);
    flags.show(false);
    this.quiz = createQuiz({
      dest: this.dest, keys: this.keys,
      delay: (ms, fn) => this.time.delayedCall(ms, fn), now: () => this.time.now,
      play: (key) => audio.play(key), stopVoice: () => audio.stopVoice(),
      view: {
        show: () => flags.show(true),
        wrong: (key) => flags.wrong(at(key)),
        right: (key) => {
          flags.right(at(key));
          this.stage.cityFlag();
          this.label();
          this.confetti();
        },
        pulse: (key) => flags.pulse(at(key)),
      },
    });
  }

  // Záber, plochy na ťuk a názov pre túto veľkosť okna.
  aim() {
    const w = innerWidth, h = innerHeight;
    this.size = `${w}x${h}`;
    this.shot = math.flagShot(this.P, data.get('port/layout').stand, this.cfg, this.slots, this.world.rig.cam.fov, w, h);
    this.stage.look(this.shot);
    this.zones = this.slots.map((s) => math.flagZone(this.shot, s, this.cfg, w, h));
    this.placeLabel();
  }

  label() {
    const c = data.get('airport').landing.countryText;
    this.name = hudText(this.layer.root, countryLabel(this.dest), c);
    this.placeLabel();
  }

  // Názov je pod vlajkou: po kvíze pod tou vpredu, v Bratislave pod jedinou na stožiari.
  placeLabel() {
    if (!this.name) return;
    const gap = data.get('airport').landing.countryText.gap, W = this.cfg.winner;
    if (this.ask) { this.name.place(W.x, W.y + W.height / 2 + gap); return; }
    const slot = this.slots[0], f = frameOf(innerWidth, innerHeight);
    const bottom = Math.max(...math.clothCorners(slot, this.cfg).map((p) => math.project(this.shot, p, innerWidth, innerHeight).y));
    this.name.place(this.zones[0].x, (bottom - f.y) / f.k + gap);
  }

  confetti() {
    const W = this.cfg.winner, at = math.atScreen(this.shot, W.x, W.y - W.height / 2, this.shot.dist * W.depth, innerWidth, innerHeight);
    this.world.fx.confetti(new THREE.Vector3(...at), this.cfg.flags.confetti, this.cfg.flags.confettiPower);
  }

  animate(dt) {
    if (resized(this)) this.aim();
    this.clock = (this.clock || 0) + dt;
    this.flags.update(dt, this.clock, (aspect) => math.winnerCorners(this.shot, this.cfg, aspect, innerWidth, innerHeight));
  }

  tap(pt) {
    if (!this.live) return;
    if (!this.ask) {
      if (inBox(this.zones[0], pt.x, pt.y)) fx.leave(this, () => 'Payout', this.args);
      return;
    }
    if (this.quiz.done) {
      if (this.quiz.next(pt)) fx.leave(this, () => 'Payout', { ...this.args, quizFirstTry: this.quiz.firstTry });
      return;
    }
    const i = this.zones.findIndex((z) => inBox(z, pt.x, pt.y));
    if (i >= 0) this.quiz.tap(this.keys[i]);
  }

  /** Plochý kvíz s tým, čo už syn urobil: po správnej odpovedi rovno výplata, po zlej bez bonusu. */
  bail() {
    if (this.gone) return;
    this.gone = true;
    this.live = false;
    if (fx.resume(this)) return;
    if (this.quiz?.done) { this.scene.start('Payout', { ...this.args, quizFirstTry: this.quiz.firstTry }); return; }
    this.scene.start('Landing', { ...this.args, carry: { only2d: true, missed: !!this.quiz && !this.quiz.firstTry } });
  }

  update(t) { frameStep(this, t); }

  /** Pre robota: vlajky s plochami v herných px (ktorá je správna), názov, svetlo a koľko sa kreslí. */
  robotState() {
    if (!this.live) return { ready: false };
    return {
      ready: true, ask: this.ask, shown: !this.ask || this.quiz.ready, done: !!this.quiz?.done, firstTry: this.quiz ? this.quiz.firstTry : true,
      flags: this.keys.map((key, i) => ({ key, right: key === this.dest.flag, off: !!this.quiz?.off(key), ...this.zones[i] })),
      label: this.name?.node.textContent || '', wx: this.wx, raining: !!this.rain,
      precip: this.world.precip?.mesh.visible ? (this.world.precip.u.uSnow.value ? 'snow' : 'rain') : 'sun',
      day: { pos: this.world.day.pos, look: lookOf(this.world.day.pos) }, winner: { ...this.cfg.winner },
      drawn: drawn(this.world), trimmed: this.trimmed, plane: this.P.id,
    };
  }

  // Volá fx.go pri odchode: opona cez 3D (kamera Phasera ho nezakryje).
  closeCurtain(ms, color, done) { fx.closeCurtain(this, ms, color, done); }
}
