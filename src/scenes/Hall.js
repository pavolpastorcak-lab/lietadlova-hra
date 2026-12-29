// 3D odbavovacia hala (D3, D4): check-in, batožina a kontrola kufrov. Kreslí sa vykresľovačom letiska na jeho plátne,
// nad ním HTML vrstva (ui/hall). Po každej stanici sa zapíše rozrobené odbavenie; po kontrole kufrov
// nasleduje nástup vonku (scenes/Boarding.js). Keď hala nemôže bežať (bez 3D, strata grafiky, chyba), tiež ono.
import * as data from '../systems/data.js';
import * as season from '../ui/season.js';
import * as audio from '../systems/audio.js';
import * as voiceLocal from '../systems/voiceLocal.js';
import * as port3d from '../systems/port3d.js';
import * as hall from '../systems/hall.js';
import * as pending from '../systems/pending.js';
import * as trip from '../systems/trip.js';
import * as stats from '../systems/stats.js';
import * as fx from '../ui/fx.js';
import { crowd, newSeed } from '../systems/hallPeople.js';
import { createInput } from '../systems/input.js';
import { frame } from '../ui/hudParts.js';
import { hallLayer } from '../ui/hall/layer.js';
import { openRecord, station } from './airport/departure.js';
import { createActors, walk, zones, personBox, bagBox } from './hall/actors.js';
import { checkin } from './hall/checkin.js';
import { bags } from './hall/bags.js';
import { weigh, weighTask, WEIGH_VOICES } from './hall/weigh.js';
import { xray } from './hall/xray.js';
import { arrive, xraySpots } from './hall/xrayStage.js';
import { stationCam } from '../three/hall/xrayMath.js';
import { hallView } from '../three/hall/view.js';
import { PERSON, beltZone, fit, places, project, safeArea, stationPoints } from '../three/hall/math.js';
import { MIN_FRAME } from '../three/perf.js';

const RUNNERS = { checkin, bags, security: xray };
const SOUNDS = ['sfx_airport', 'sfx_belt'];
const mix = (a, b, u) => Object.fromEntries(Object.keys(b).map((k) => [k, a[k] + (b[k] - a[k]) * u]));

export default class Hall extends Phaser.Scene {
  constructor() { super('Hall'); }

  create(args) {
    this.live = this.walking = this.gone = this.beltRuns = this.weighedDone = false;
    this.side = null;
    this.view = this.rec = this.leaving = this.next = null;
    if (trip.due()) { this.scene.start('Payout', {}); return; }   // najprv vyplatiť odlietaný úsek
    const { from, to, route } = args || {};
    this.trail = { from, to, ...(route && { route }) };
    const rec = hall.ready() ? openRecord(args) : null;
    if (!rec || hall.sceneFor(rec.done.length) !== 'Hall') { this.scene.start(rec ? station(args, rec.done.length)[0] : 'Airport', args); return; }
    this.rec = rec;
    if (rec.seed === undefined) { rec.seed = newSeed(); pending.write(rec); }
    const cfg = this.cfg = hall.config();
    this.who = crowd(rec.seed, rec.capacity, cfg.people, cfg.bags);
    const stations = data.get('airport').stations;
    this.station = stations[rec.done.length].id;
    this.actors = createActors(cfg.hall.layout, this.who, this.station);
    this.smiles = rec.smiles;
    this.cleanups = [];
    this.frames = new Set();
    this.speaking = this.extraState = this.weighState = null;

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

    const emitter = new Phaser.Events.EventEmitter();
    this.touch = createInput({ input: emitter, events: this.events, time: this.time });
    const layer = this.layer = hallLayer(data.get('icons'), cfg.hall.smile);
    layer.show({ emitter, onHome: () => fx.leave(this, () => port3d.homeScene()) });

    const voices = hall.STATIONS.map((id) => stations.find((s) => s.id === id).voice);
    audio.init(data.get('voice'));
    audio.preload([...voices, ...SOUNDS, ...(cfg.weigh ? WEIGH_VOICES : [])]);
    voiceLocal.preloadLocal(voices, rec.from);
    const ambient = audio.loop('sfx_airport');

    const off = port3d.onChange((state) => { if (state !== 'ok') this.bail(); });
    const visible = () => { this.last = 0; };
    this.game.events.on('visible', visible);
    this.events.once('shutdown', () => {
      off();
      this.game.events.off('visible', visible);
      this.live = false;
      this.visit = null;
      this.cleanups.splice(0).forEach((fn) => fn());
      ambient.stop();
      layer.hide();
      this.view?.clear();
      this.view = null;
      overlay.forGlobe(false);
      overlay.hide();
      this.game.canvas.style.visibility = '';
      audio.stopVoice();
    });

    // Prvé postavenie chvíľu trvá, preto za oponou.
    this.time.delayedCall(60, () => {
      const broken = (error) => { hall.fail(error); if (this.visit === visit) this.bail(); };
      hallView(world.renderer).then((view) => { if (this.visit === visit) this.open(view); }).catch(broken);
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

  open(view) {
    this.view = view;
    view.setCrowd(this.who, this.who.bags.map((_, i) => season.gift(i)));
    view.lite(this.world.lite);
    view.glow.visible = false;
    view.stripes.position.x = 0;
    this.world.perf.low = Infinity;   // ?fps=1 od tejto chvíle meria halu
    this.framed = {};
    this.clock = this.last = 0;
    this.live = true;
    this.draw();
    fx.openCurtain(this);
    this.play();
  }

  play() {
    const offs = [];
    this.cleanups.push(() => { offs.splice(0).forEach((fn) => fn()); this.frames.clear(); this.extraState = this.weighState = null; });
    const h = this.context((event, fn) => { this.touch.on(event, fn); offs.push(() => this.touch.off(event, fn)); });
    // Váženie (M2) je začiatok stanice pri páse; pokyn stanice zaznie až po ňom. Po chybe idú kufre rovno na pás.
    const task = this.station === 'bags' && !this.weighedDone && weighTask(this.cfg, this.rec.seed, this.who);
    if (task) {
      const next = () => { this.weighedDone = true; this.cleanups.splice(0).forEach((fn) => fn()); this.play(); };
      try { weigh(h, this.cfg, task, season.gift(task.owner), next); } catch (error) { console.error('[váha]', error); next(); }
      return;
    }
    const s = data.get('airport').stations.find((x) => x.id === this.station);
    this.speaking = voiceLocal.playStation(this, s.voice, this.rec.from);
    RUNNERS[this.station](h, () => this.finish());
  }

  // To, čo dostane stanica (scenes/hall/*).
  context(on) {
    const cfg = this.cfg.hall, scene = this, { people, bags: list } = this.actors;
    return {
      scene, time: this.time, on, people, bags: list, layout: cfg.layout, timing: cfg.timing, drag: cfg.drag,
      get cam() { return scene.cam; },
      actors: this.actors, view: this.view, layer: this.layer, who: this.who, seed: this.rec.seed,
      get speaking() { return scene.speaking; },
      aside: (camera) => (this.side = camera ? { camera, t: 0 } : null),   // pohľad vedľa (váha)
      robotWeigh: (fn) => { this.weighState = fn; },
      frame: (fn) => { this.frames.add(fn); return () => this.frames.delete(fn); },
      robot: (fn) => { this.extraState = fn; },
      set moving(run) { scene.beltRuns = run; },
      cleanup: (fn) => this.cleanups.push(fn),
      toScreen: (pt) => { const f = frame(); return { x: f.x + pt.x * f.k, y: f.y + pt.y * f.k }; },
      personZones: (keep) => zones(this.cam, innerWidth, innerHeight, people, personBox, keep),
      bagZones: (keep) => zones(this.cam, innerWidth, innerHeight, list, bagBox, keep),
      beltZone: () => beltZone(this.cam, cfg, innerWidth, innerHeight),
      glow: (a) => { this.view.glow.visible = a > 0; this.view.glow.material.opacity = a; },
      smiled: () => { this.smiles += 1; },
      hop: (i) => this.tweens.add({ targets: people[i], hop: 0.55, duration: cfg.timing.jumpMs, yoyo: true, onComplete: () => { people[i].hop = 0; } }),
    };
  }

  finish() {
    this.cleanups.splice(0).forEach((fn) => fn());
    this.rec.done.push(this.station);
    this.rec.smiles = this.smiles;
    pending.write(this.rec);
    if (this.station === 'security') stats.addCheck(Date.now());   // náročnosť rastie s dokončenými kontrolami
    const next = data.get('airport').stations[this.rec.done.length];
    if (hall.sceneFor(this.rec.done.length) !== 'Hall') {
      const [key, args] = station({ ...this.trail, carry: this.rec }, this.rec.done.length);
      fx.leave(this, () => key, args);
      return;
    }
    const from = this.station, ms = this.cfg.hall.timing.walkMs;
    this.station = next.id;
    this.walking = { from, t: 0 };
    this.tweens.add({ targets: this.walking, t: 1, duration: ms, ease: 'Sine.easeInOut' });
    const to = next.id === 'security'
      ? arrive(this.actors, xraySpots(this.cfg.xray, this.rec.seed, this.actors))
      : places(this.cfg.hall.layout, this.who.people.length, next.id);
    walk(this, this.actors, to, ms, () => { this.walking = false; this.play(); });
  }

  // Pohľad na stanicu: všetko musí byť vidno pri tejto veľkosti okna.
  frameFor(station, w, h) {
    const key = `${station} ${w}x${h}`;
    if (station === 'security') return this.framed[key] ||= stationCam(this.cfg.xray.camera, w, h);
    if (!this.framed[key]) {
      const cfg = this.cfg.hall, heights = this.who.people.map((p) => p.height);
      const pts = stationPoints(cfg, station, heights.length, heights);
      this.framed[key] = fit(pts, cfg.views[station], w, h, safeArea(cfg, w, h));
    }
    return this.framed[key];
  }

  update(t) {
    if (!this.live) return;
    const ms = this.last ? t - this.last : 16;
    if (this.last && ms < MIN_FRAME) return;
    this.last = t;
    const dt = Math.min(0.05, ms / 1000);
    this.clock += dt;
    this.frames.forEach((fn) => fn(dt));
    this.draw();
    this.world.perf.tick(ms, true);   // len meria: hala nesmie znížiť kvalitu letiska
  }

  draw() {
    const w = innerWidth, h = innerHeight, view = this.view, c = this.clock, alive = this.world.lite ? 0 : 1;
    const to = this.frameFor(this.station, w, h);
    if (this.walking) {
      const from = this.frameFor(this.walking.from, w, h), u = this.walking.t;
      this.cam = mix(from, to, u);
    } else this.cam = to;
    if (this.side) this.cam = mix(this.cam, stationCam(this.side.camera, w, h), this.side.t);
    view.setCamera(this.cam, w, h);
    view.animate(c, this.beltRuns);
    this.actors.people.forEach((a, i) => {
      view.place(0, i, {
        x: a.x, y: a.hop, z: a.z, smile: a.smile, ticket: a.ticket, grow: a.grow,
        yaw: a.yaw + alive * Math.sin(c * 0.9 + i * 2) * 0.07,
        roll: alive * Math.sin(c * 1.6 + i * 1.3) * 0.018,
        scale: (a.scale ?? 1) * (1 + alive * Math.sin(c * 2.4 + i) * 0.012),
      }, a.height * 0.8);
      const head = a.smile ? project(this.cam, [a.x, PERSON.h * a.height * a.grow + a.hop + 0.25, a.z], w, h) : null;
      this.layer.smile(i, head);
    });
    this.actors.bags.forEach((a, i) => view.place(1, i, a, a.size * 0.8));
    view.render();
  }

  /** Pre robota: stanica a stredy cestujúcich, kufrov a pásu v herných súradniciach. */
  robotState() {
    const f = frame(), w = innerWidth, h = innerHeight;
    const game = (z) => ({ x: (z.x - f.x) / f.k, y: (z.y - f.y) / f.k, w: z.w / f.k, h: z.h / f.k });
    const { people, bags: list } = this.actors, scale = this.weighState?.() || null;
    return {
      station: this.station, ready: this.live && !this.walking && (!scale || scale.phase === 'play'), weigh: scale, seed: this.rec.seed, smiles: this.smiles,
      signature: JSON.stringify(this.who),
      people: zones(this.cam, w, h, people, personBox, () => true)
        .map((z, i) => ({ ...game(z), done: !!(this.station === 'checkin' ? people[i].ticket : people[i].smile) })),
      bags: zones(this.cam, w, h, list, bagBox, () => true).map((z, i) => ({ ...game(z), done: list[i].done })),
      belt: game(beltZone(this.cam, this.cfg.hall, w, h)),
      xray: this.extraState?.() || null,
    };
  }

  // Volá fx.go pri odchode: opona cez 3D (kamera Phasera ho nezakryje).
  closeCurtain(ms, color, done) { fx.closeCurtain(this, ms, color, done); }
}
