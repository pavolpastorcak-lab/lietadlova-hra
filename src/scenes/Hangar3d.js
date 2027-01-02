// 3D hangár (H1): lietadlo v strede, prstom sa dá otáčať, karty lietadiel, panely vylepšení a odchod.
// Kreslí sa vykresľovačom letiska na jeho plátne, nad ním HTML vrstva (ui/hangar). Keď nemôže bežať
// (bez 3D, strata grafiky, chyba), tie isté veci ukáže starý 2D hangár zo save.
import * as data from '../systems/data.js';
import * as save from '../systems/save.js';
import * as economy from '../systems/economy.js';
import * as audio from '../systems/audio.js';
import * as port3d from '../systems/port3d.js';
import * as hangar3d from '../systems/hangar3d.js';
import * as fx from '../ui/fx.js';
import { createInput } from '../systems/input.js';
import { hangarLayer } from '../ui/hangar/layer.js';
import { createActions, model } from './hangar/actions.js';
import { hangarView } from '../three/hangar/view.js';
import { dragSpin, mixCam, newSpin, shots, stageArea, stepSpin } from '../three/hangar/math.js';
import { MIN_FRAME } from '../three/perf.js';

export default class Hangar3d extends Phaser.Scene {
  constructor() { super('Hangar3d'); }

  create() {
    this.live = this.busy = this.gone = false;
    this.view = this.leaving = this.next = this.look = this.shown = this.actions = null;
    const cfg = this.cfg = hangar3d.config();
    const { world, overlay } = port3d.get();
    this.world = world;
    this.overlay = overlay;
    const visit = this.visit = {};
    // Opona skôr ako plátno: letisko sa nesmie ani mihnúť.
    overlay.curtain(1, fx.curtainColor());
    overlay.forGlobe(true);
    overlay.show();
    this.game.canvas.style.visibility = 'hidden';
    world.locked = true;

    const icons = data.get('icons');
    this.layer = hangarLayer({
      icons, flags: (data.get('flags') || {}).flags || {}, layout: cfg.layout, thumb: cfg.thumb, seats: cfg.seats, confetti: data.get('sprites').fx.confetti,
    }, data.get('planes').map((p) => p.id));

    audio.init(data.get('voice'));
    audio.preload(['sfx_upgrade', 'st_water_only']);

    const off = port3d.onChange((state) => { if (state !== 'ok') this.bail(); });
    const visible = () => { this.last = 0; };
    this.game.events.on('visible', visible);
    this.events.once('shutdown', () => {
      off();
      this.game.events.off('visible', visible);
      this.live = false;
      this.visit = null;
      this.layer.hide();
      this.view = null;
      overlay.forGlobe(false);
      overlay.hide();
      this.game.canvas.style.visibility = '';
    });

    // Prvé postavenie chvíľu trvá, preto za oponou.
    this.time.delayedCall(60, () => {
      const broken = (error) => { hangar3d.fail(error); if (this.visit === visit) this.bail(); };
      hangarView(world, cfg, icons.style.bg).then((view) => { if (this.visit === visit) this.open(view); }).catch(broken);
    });
  }

  /** Starý hangár: stav si prečíta zo save, takže sa nič nekúpi znova ani nestratí. */
  bail() {
    if (this.gone) return;
    this.gone = true;
    this.live = false;
    if (fx.resume(this)) return;
    this.scene.start('Hangar', { only2d: true });
  }

  open(view) {
    this.view = view;
    view.lite(this.world.lite);
    this.world.perf.low = Infinity;   // ?fps=1 od tejto chvíle meria hangár
    this.spin = newSpin(this.cfg.turn);
    this.pop = { t: 1 };
    this.from = this.cam = null;
    this.clock = this.last = this.dragAt = 0;

    const emitter = new Phaser.Events.EventEmitter();
    const touch = createInput({ input: emitter, events: this.events, time: this.time });
    let x = 0;
    touch.on('dragStart', (p) => { x = p.x; this.spin.held = true; this.dragAt = this.clock; });
    touch.on('drag', (p) => {
      dragSpin(this.spin, p.x - x, this.clock - this.dragAt, this.cfg.turn);
      x = p.x;
      this.dragAt = this.clock;
    });
    touch.on('dragEnd', () => {
      if (this.clock - this.dragAt > 0.1) this.spin.vel = 0;   // prst pred pustením stál
      this.spin.held = false;
    });

    this.layer.show({
      emitter,
      onHome: () => this.leave(),
      onCard: (id) => this.actions.card(id),
      onPanel: (kind) => this.actions.panel(kind),
      onBuy: () => this.actions.buy(),
      onGate: () => this.actions.gate(),
    }, view.thumbs);
    this.actions = createActions(this, this.layer);
    this.layer.coins(save.get().coins);
    this.refresh();
    this.live = true;
    this.draw();
    fx.openCurtain(this);
  }

  delay(ms, fn) { this.time.delayedCall(ms, fn); }

  /** Domov (vždy) aj zelené tlačidlo. */
  leave() {
    this.busy = true;
    fx.leave(this, () => port3d.homeScene());
  }

  /** HUD a lietadlo v strede podľa save a prezerania. bought = od ktorého sedadla sú práve kúpené. */
  refresh(bought = null) {
    this.layer.render(model(this.look, bought));
    const id = this.look || economy.activePlane().id;
    if (id === this.shown) return;
    const first = this.shown === null;
    this.shown = id;
    this.view.use(data.get('planes').findIndex((p) => p.id === id));
    if (first) return;
    this.from = this.cam;   // kamera prejde k novej veľkosti a lietadlo „vyskočí"
    this.pop = { t: 0 };
    this.tweens.add({ targets: this.pop, t: 1, duration: this.cfg.switch.ms, ease: 'Sine.easeInOut' });
  }

  // Zábery všetkých lietadiel pre túto veľkosť okna.
  shot(w, h) {
    const key = `${w}x${h}`;
    if (this.view.shotsFor !== key) {
      this.view.shotsFor = key;
      this.view.shots = shots(this.view.planes.map((p) => p.points), this.cfg.camera, w, h, stageArea(this.cfg.layout, w, h));
    }
    return this.view.shots[this.view.planes.indexOf(this.view.now)];
  }

  update(t) {
    if (!this.live) return;
    const ms = this.last ? t - this.last : 16;
    if (this.last && ms < MIN_FRAME) return;
    this.last = t;
    const dt = Math.min(0.05, ms / 1000);
    this.clock += dt;
    stepSpin(this.spin, dt, this.cfg.turn);
    this.draw();
    this.world.perf.tick(ms, true);   // len meria: hangár nesmie znížiť kvalitu letiska
  }

  draw() {
    const w = innerWidth, h = innerHeight, to = this.shot(w, h), u = this.pop.t, low = this.cfg.switch.pop;
    this.cam = this.from && u < 1 ? mixCam(this.from, to, u) : to;
    this.view.setCamera(this.cam, w, h);
    this.view.pose(this.spin.yaw, low + (1 - low) * u + Math.sin(u * Math.PI) * this.cfg.switch.jump);
    this.view.render();
    this.drawn = { ...this.world.renderer.info.render };
  }

  /** Pre robota: polohy v herných súradniciach, ceny, čo je v strede a koľko sa kreslí. */
  robotState() {
    if (!this.live) return { ready: false, busy: this.busy };
    const ids = data.get('planes').map((p) => p.id), mem = this.world.renderer.info.memory;
    return {
      ready: this.live && this.pop.t >= 1, busy: this.busy, shown: this.shown, look: this.look, yaw: this.spin.yaw,
      active: economy.activePlane().id, ...this.layer.spots(ids),
      drawn: { calls: this.drawn.calls, triangles: this.drawn.triangles, geometries: mem.geometries, textures: mem.textures },
    };
  }

  // Volá fx.go pri odchode: opona cez 3D (kamera Phasera ho nezakryje).
  closeCurtain(ms, color, done) { fx.closeCurtain(this, ms, color, done); }
}
