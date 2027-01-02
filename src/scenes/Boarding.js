// Nástup vonku na 3D letisku (D5, K1): pritiahni schody alebo rukáv k dverám, otvor bránu, cestujúci nastúpia.
// Scéna si požičia svet letiska (systems/port3d.js): kamera stojí, svet neprijíma dotyk, po odchode je ako predtým.
// Po každej stanici sa zapíše rozrobené odbavenie. Keď nástup nemôže bežať, hrá staré letisko od tej istej stanice.
import * as data from '../systems/data.js';
import * as save from '../systems/save.js';
import * as economy from '../systems/economy.js';
import * as audio from '../systems/audio.js';
import * as voiceLocal from '../systems/voiceLocal.js';
import * as port3d from '../systems/port3d.js';
import * as hall from '../systems/hall.js';
import * as clear from '../systems/clear.js';
import * as pending from '../systems/pending.js';
import * as trip from '../systems/trip.js';
import * as fx from '../ui/fx.js';
import { crowd, newSeed } from '../systems/hallPeople.js';
import { createInput } from '../systems/input.js';
import { frame } from '../ui/hudParts.js';
import { hallLayer } from '../ui/hall/layer.js';
import { openRecord, departure } from './airport/departure.js';
import { bindTouch } from './boarding/touch.js';
import { BoardingView } from '../three/boarding/view.js';
import * as math from '../three/boarding/math.js';
import * as ways from '../three/boarding/way.js';
import { bridgeParts, bridgePal } from '../three/boarding/bridge.js';
import { compiled } from '../three/compiled.js';

export default class Boarding extends Phaser.Scene {
  constructor() { super('Boarding'); }

  create(args) {
    this.live = this.gone = this.handed = false;
    this.leaving = this.next = null;
    this.view = this.rec = this.world = this.plan = null;
    if (trip.due()) { this.scene.start('Payout', {}); return; }   // najprv vyplatiť odlietaný úsek
    const { from, to, route } = args || {};
    this.trail = { from, to, ...(route && { route }) };
    const rec = hall.ready() ? openRecord(args) : null;
    if (!rec || hall.sceneFor(rec.done.length) !== 'Boarding') { this.scene.start('Airport', args); return; }
    this.rec = rec;
    if (rec.seed === undefined) { rec.seed = newSeed(); pending.write(rec); }
    this.seek = clear.prepare(this.trail);   // hádanka po nástupe (C1) sa hľadá vopred po kúskoch
    const all = hall.config();
    this.cfg = all.boarding;
    this.look = all.people;
    this.who = crowd(rec.seed, rec.capacity, all.people, all.bags);   // rovnaké semienko = tí istí ľudia ako v hale
    this.smiles = rec.smiles;
    this.stations = data.get('airport').stations;

    const { world, overlay } = port3d.get();
    this.overlay = overlay;
    const visit = this.visit = {};
    // Opona skôr ako plátno: letisko sa nesmie mihnúť skôr, než stojí záber.
    overlay.curtain(1, fx.curtainColor());
    overlay.forGlobe(true);
    overlay.icon.hide();
    overlay.show();
    this.game.canvas.style.visibility = 'hidden';
    world.locked = true;

    const emitter = new Phaser.Events.EventEmitter();
    this.touch = createInput({ input: emitter, events: this.events, time: this.time });
    const layer = hallLayer(data.get('icons'), all.hall.smile);
    layer.show({ emitter, onHome: () => fx.leave(this, () => port3d.homeScene()) });

    const voices = ['boarding', 'gate'].map((id) => this.stations.find((s) => s.id === id).voice);
    audio.init(data.get('voice'));
    const extra = [...(ways.ok(this.cfg) ? [this.cfg.bridge.voice] : []), ...(this.cfg.water ? [this.cfg.water.voice] : [])];
    audio.preload([...voices, ...extra, 'sfx_gate', 'sfx_airport']);
    voiceLocal.preloadLocal([...voices, ...extra], rec.from);
    const ambient = audio.loop('sfx_airport');

    const off = port3d.onChange((state) => { if (state !== 'ok') this.bail(); });
    const resume = () => { world.last = 0; world.perf.settle(); this.last = 0; };
    this.game.events.on('visible', resume);
    this.events.once('shutdown', () => {
      off();
      this.game.events.off('visible', resume);
      this.live = false;
      this.visit = null;
      ambient.stop();
      layer.hide();
      this.leaveWorld();
      overlay.forGlobe(false);
      overlay.hide();
      this.game.canvas.style.visibility = '';
      audio.stopVoice();
    });

    // Chvíľa na nakreslenie opony; stavba iného mesta a shadery trvajú za ňou.
    this.time.delayedCall(60, () => {
      if (this.visit !== visit) return;
      try {
        if (port3d.stale(save.get().location)) port3d.setPlace(save.get().location);
      } catch (error) {
        port3d.fail(error);   // onChange spustí staré odbavenie
        return;
      }
      this.open(world, visit).catch((error) => { hall.fail(error); if (this.visit === visit) this.bail(); });
    });
  }

  /** Staré letisko s tým istým letom od prvej nehotovej stanice. */
  bail() {
    if (this.gone) return;
    this.gone = true;
    this.live = false;
    if (fx.resume(this)) return;
    this.scene.start('Airport', { ...this.trail, carry: this.rec });
  }

  async open(world, visit) {
    world.wake();
    world.locked = true;
    this.world = world;
    world.hero.show(Math.max(0, data.get('planes').findIndex((p) => p.id === economy.activePlane().id)));
    world.hero.calm = true;
    const P = this.plane = world.hero.cur.P, cfg = this.cfg;
    const { way, parts } = this.access(world, P, math.doorOf(P, data.get('port/layout').stand, cfg, world.hero.floor));
    this.way = way;
    this.view = new BoardingView(world, { cfg, look: this.look, who: this.who, P, door: this.door, way, parts });

    const atGate = this.stations[this.rec.done.length].id === 'gate';   // schody alebo rukáv už stoja pri dverách
    this.phase = atGate ? 'gate' : 'stairs';
    this.off = { ...(atGate ? math.HOME_OFF : way.park) };
    this.anim = { gate: 0, door: atGate ? 1 : 0 };
    this.clock = this.walked = this.last = 0;
    this.aim();
    await compiled(world.renderer, world.scene, world.rig.cam);   // nech prvá snímka nezasekne
    if (this.visit !== visit) return;
    world.beforeRender = (dt) => this.animate(dt);
    world.last = 0;
    bindTouch(this);
    this.live = true;
    world.frame(this.time.now);
    fx.openCurtain(this);
    this.say();
  }

  // Rukáv, keď ho mesto má a lietadlo naň dosiahne; inak (aj po chybe jeho stavby) schody.
  access(world, P, door) {
    this.door = door;
    const s = save.get(), cfg = this.cfg;
    try {
      if (world.place.water) return { way: ways.gangwayWay(P, door, cfg), parts: null };
      const tier = ways.tierFor({ city: s.location, plane: P.id, save: s, buildCfg: data.get('port/builds'), cfg });
      if (tier) {
        const layout = data.get('port/layout');
        const way = ways.bridgeWay(P, door, cfg, layout.bridge, tier);
        return { way, parts: bridgeParts(way, layout, bridgePal(world.place, world.pal)) };
      }
    } catch (error) {
      console.warn('[rukáv] nedá sa postaviť, idú schody', error);
    }
    return { way: ways.stairsWay(P, door, cfg), parts: null };
  }

  say() {
    const s = this.stations[this.rec.done.length];
    voiceLocal.playStation(this, (s.id === 'boarding' && this.way?.voice) || s.voice, this.rec.from);
  }

  // Pevný záber pre túto veľkosť okna: kamera letiska (three/camera.js) dostane presne tieto hodnoty.
  aim() {
    const rig = this.world.rig, w = innerWidth, h = innerHeight;
    this.size = `${w}x${h}`;
    rig.reset();
    rig.resize(w / h);
    this.shot = math.frameShot(this.way.shot, this.cfg, rig.c.fov, w, h);
    const { x, y, z, yaw, pitch, dist } = this.shot;
    Object.assign(rig.goal, { x, y, z, yaw, pitch, dist: dist / rig.fit });
    Object.assign(rig.now, rig.goal);
    rig.update(0);   // záber je pevný: stavby mimo neho sa nekreslia (rozpočet)
    this.world.built?.show({ scene: 'boarding', cameras: [rig.cam] });
  }

  /** Plochy na dotyk v herných px. */
  zones() {
    const w = innerWidth, h = innerHeight, way = this.way;
    return {
      stairs: math.hitBox(this.shot, way.points(this.off), w, h),
      target: math.hitBox(this.shot, way.points(math.HOME_OFF), w, h),
      gate: math.hitBox(this.shot, way.gatePoints, w, h),
    };
  }

  /** Schody alebo rukáv sú pri dverách: dvere sa otvoria a príde na rad brána. */
  docked() {
    this.done('boarding');
    this.phase = 'door';
    this.tweens.add({ targets: this.anim, door: 1, duration: this.cfg.times.doorSec * 1000, onComplete: () => { this.phase = 'gate'; this.say(); } });
  }

  openGate() {
    this.phase = 'walk';
    this.plan = math.walkPlan(this.way.path, this.who.people.length, this.cfg.walk);
    this.walked = 0;
    audio.play('sfx_gate');
    this.tweens.add({ targets: this.anim, gate: 1, duration: this.cfg.walk.openSec * 1000, ease: 'Sine.easeOut' });
  }

  // Všetci sú dnu: dvere sa zavrú, schody alebo rukáv odídu a letí sa (hádanka alebo vzlet).
  leave() {
    this.phase = 'leave';
    const t = this.cfg.times;
    this.tweens.add({ targets: this.anim, door: 0, gate: 0, duration: t.doorSec * 1000 });
    this.tweens.add({
      targets: this.off, dx: this.way.park.dx, dz: this.way.park.dz, delay: t.doorSec * 1000, duration: t.leaveSec * 1000, ease: 'Sine.easeIn',
      onComplete: () => {
        this.done('gate');
        this.phase = 'done';
        const [scene, args] = departure({ ...this.trail, passengers: this.rec.capacity, smiles: this.smiles });
        if (scene !== 'Apron3d') { fx.leave(this, () => scene, args); return; }
        // Uvoľňovanie v 3D hrá na tom istom letisku: bez opony, kamera z tohto záberu plynule prejde. Schody, brána
        // a vlajka ostanú stáť (nič nezmizne na očiach), uprace ich až hádanka pri odchode.
        this.handed = true;   // kulisy tejto scéne ostávajú len na kreslenie, neupratuje ich
        this.scene.start(scene, { ...args, handoff: { shot: this.shot, view: this.view } });
      },
    });
  }

  done(id) {
    this.rec.done.push(id);
    this.rec.smiles = this.smiles;
    pending.write(this.rec);
  }

  // Volá sa tesne pred každou snímkou letiska.
  animate(dt) {
    if (`${innerWidth}x${innerHeight}` !== this.size) this.aim();
    this.clock += dt;
    this.seek();
    const view = this.view, walking = this.phase === 'walk';
    view.trim();
    view.moveTo(this.off);
    view.set({
      ghost: this.phase === 'stairs', beacon: this.phase === 'gate',
      gate: this.anim.gate, door: this.anim.door, people: walking,
    }, this.clock);
    if (!walking) return;
    this.walked += dt;
    const { plan, cfg } = this;
    for (let i = 0; i < this.who.people.length; i++) view.person(i, math.actorAt(plan, i, this.walked, cfg.walk, cfg.figure, this.shot.yaw));
    if (this.walked > plan.total + cfg.times.afterSec) this.leave();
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
    this.world.perf.tick(ms, true);   // len meria: nástup nesmie znížiť kvalitu letiska
  }

  leaveWorld() {
    const world = this.world;
    if (!world) return;
    this.world = null;
    world.beforeRender = null;
    world.hero.calm = false;
    if (!this.handed) this.view?.dispose();
    this.view = null;
    world.play.input.reset();
    world.rig.reset();
  }

  /** Pre robota: fáza, plochy na dotyk v herných px, koľko cestujúcich je práve vonku. */
  robotState() {
    if (!this.live) return { station: null, ready: false, phase: null };
    const out = this.phase === 'walk'
      ? this.who.people.filter((_, i) => math.actorAt(this.plan, i, this.walked, this.cfg.walk, 1, 0)).length : 0;
    return {
      station: this.stations[this.rec.done.length]?.id || null, ready: ['stairs', 'gate'].includes(this.phase), phase: this.phase,
      seed: this.rec.seed, smiles: this.smiles, passengers: this.rec.capacity, outside: out, walked: this.walked,
      signature: JSON.stringify(this.who), plane: this.plane.id, kind: this.way.kind, tier: this.way.tier, ...this.zones(),
      frame: frame(),
    };
  }

  // Volá fx.go pri odchode: opona cez 3D (kamera Phasera ho nezakryje).
  closeCurtain(ms, color, done) { fx.closeCurtain(this, ms, color, done); }
}
