// Prestávka na nočnom 3D letisku (H3): spiace lietadlo mesta, kde práve stojí, bez textu, čísel a tlačidiel. Po uplynutí
// svitá a ťuk na lietadlo vráti na letisko; rodič ju skončí podržaním tam, kde sú mince. Pravidlá sú spoločné
// s kreslenou verziou (rest/rules.js). Bez 3D, po chybe a strate grafiky pokračuje Rest.js.
import * as data from '../systems/data.js';
import * as save from '../systems/save.js';
import * as audio from '../systems/audio.js';
import * as economy from '../systems/economy.js';
import * as port3d from '../systems/port3d.js';
import * as rest3d from '../systems/rest3d.js';
import * as fx from '../ui/fx.js';
import { counterZone } from '../ui/coins.js';
import { createRest } from './rest/rules.js';
import { borrow, drawn, planeIndex, resized, reveal } from './arrival/borrow.js';
import * as math from '../three/rest/math.js';
import { createStage } from '../three/rest/stage.js';
import { compiled } from '../three/compiled.js';

export default class Rest3d extends Phaser.Scene {
  constructor() { super('Rest3d'); }

  create() {
    const cfg = data.get('parent').rest;
    this.look = cfg.scene;
    this.cfg = rest3d.config();
    this.shot = this.zone = this.trimmed = null;
    this.clock = this.frames = 0;
    this.rules = createRest({
      cfg, play: (key) => audio.play(key), onWake: () => this.wake(), onLeave: () => fx.leave(this, () => port3d.homeScene()),
    });
    borrow(this, {
      city: save.get().location, noHome: true, open: (visit) => this.open(visit), fail: rest3d.fail,
      cleanup: () => this.rules.stop(),
    });
    // Kým sa letisko stavia za oponou, dotyk nič nerobí.
    this.touch.on('tap', (pt) => { if (this.live && this.zone.contains(pt.x, pt.y)) this.rules.tap(); });
    const c = counterZone();
    this.touch.onHoldIn(this.touch.hitZone(c.centerX, c.centerY, c.width, c.height), data.get('parent').holdMs, () => {
      if (this.live) this.rules.end();
    });
    this.rules.start();
    this.time.addEvent({ delay: 1000, loop: true, callback: () => { if (this.live) this.rules.tick(); } });
  }

  async open(visit) {
    const { world } = this;
    const index = planeIndex(economy.activePlane().id);
    this.P = world.hero.planes[index].P;
    this.stage = createStage(world, this.cfg, this.look, index);
    this.stage.enter();
    this.aim();
    this.stage.run(() => this.clock);
    await compiled(world.renderer, world.scene, world.rig.cam);
    if (this.visit !== visit) return;
    this.trimmed = this.stage.trim(this.cfg.budget.reserve);
    reveal(this);
    this.rules.tick();
  }

  // Záber a plocha lietadla pre túto veľkosť okna.
  aim() {
    const w = innerWidth, h = innerHeight, stand = data.get('port/layout').stand;
    this.size = `${w}x${h}`;
    this.shot = math.restShot(this.P, stand, this.cfg, this.world.rig.cam.fov, w, h);
    const z = math.planeZone(this.shot, this.P, stand, w, h);
    this.zone = new Phaser.Geom.Rectangle(z.x - z.w / 2, z.y - z.h / 2, z.w, z.h);
    this.stage.look(this.shot, w, h);
  }

  wake() {
    this.stage.wake();
    this.tweens.addCounter({ from: 0, to: 1, duration: this.look.dawnMs, onUpdate: (t) => this.stage?.dawn(t.getValue()) });
  }

  get dawn() { return !!this.rules?.dawn; }

  // Kvôli batérii sa v noci kreslí len nightFps snímok za sekundu. Kvalita letiska sa tu nemeria.
  update(t) {
    if (!this.live) return;
    const ms = this.last ? t - this.last : 16;
    if (!this.dawn && this.last && ms < 1000 / this.cfg.nightFps - 2) return;
    if (resized(this)) this.aim();
    try {
      if (!this.world.frame(t)) return;
    } catch (error) {
      port3d.fail(error);
      return;
    }
    this.clock += Math.min(ms, 200);   // až po nakreslení: nad 75 Hz sa nesmie rátať ten istý čas dvakrát
    this.last = t;
    this.frames += 1;
  }

  /** Porucha 3D: kreslená prestávka pokračuje, hlas sa neopakuje. */
  bail() {
    if (this.gone) return;
    this.gone = true;
    this.live = false;
    if (fx.resume(this)) return;
    this.scene.start('Rest', { only2d: true, spoke: this.rules.spoke });
  }

  /** Pre robota: noc alebo svitanie, plocha lietadla, hodiny letiska a koľko sa kreslí. */
  robotState() {
    if (!this.live) return { ready: false };
    const { day, perf, precip } = this.world;
    return {
      ready: true, dawn: this.dawn, plane: this.P.id,
      zone: { x: this.zone.centerX, y: this.zone.centerY, w: this.zone.width, h: this.zone.height },
      day: { t: day.t, hold: day.hold, pos: day.pos, phase: day.phase }, frames: this.frames, quality: perf.step,
      precip: precip?.mesh.visible ? (precip.u.uSnow.value ? 'snow' : 'rain') : 'sun',
      home: !!this.layer.root.querySelector('.home')?.offsetParent,
      drawn: drawn(this.world), trimmed: this.trimmed, ...this.stage.state,
    };
  }

  // Volá fx.go pri odchode: opona cez 3D (kamera Phasera ho nezakryje).
  closeCurtain(ms, color, done) { fx.closeCurtain(this, ms, color, done); }
}
