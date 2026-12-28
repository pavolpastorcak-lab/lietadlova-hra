// Let v 3D (L1): hrá sa presne ako starý let (scenes/Flight.js), pravidlá sú tie isté (flight/rules.js), mení sa len obraz.
// Kreslí vykresľovač letiska na jeho plátne, dotyk a domov má vrstva haly, ukazovatele ui/flight/hud.js.
// Keď 3D vypadne, starý let pokračuje s tými istými pravidlami z toho istého miesta (carry).
// Pre L2 a L3 (vzlet a pristátie v 3D): s args.handoff = { shot, ms? } sa začne bez opony z daného záberu, v bode
// returnX, returnY vodorovne; tam aj končí a `handoff` vráti { shot, view }. Podrobne docs/ARCHITECTURE.md.
import * as data from '../systems/data.js';
import * as economy from '../systems/economy.js';
import * as audio from '../systems/audio.js';
import * as port3d from '../systems/port3d.js';
import * as flight3d from '../systems/flight3d.js';
import * as hall from '../systems/hall.js';
import * as places from '../systems/places.js';
import * as weather from '../systems/weather.js';
import * as fx from '../ui/fx.js';
import { startTime } from '../ui/daytime.js';
import { createInput } from '../systems/input.js';
import { hallLayer } from '../ui/hall/layer.js';
import { createFlightHud } from '../ui/flight/hud.js';
import { rulesFor } from './Flight.js';
import { createCruise } from './flight/cruise.js';
import { flightWeather } from './flight/weather.js';
import { flightView } from '../three/flight/view.js';
import { MIN_FRAME } from '../three/perf.js';

const SOUNDS = ['sfx_bump', 'sfx_star', 'sfx_cruise', 'sfx_rain', 'sfx_wind'];

export default class Flight3d extends Phaser.Scene {
  constructor() { super('Flight3d'); }

  create(init) {
    const { handoff, ...args } = init || {};
    delete init?.handoff;   // Phaser drží dáta scény aj po odchode
    this.args = args;
    this.live = this.gone = false;
    this.leaving = null;
    this.view = this.hud = this.rules = this.rain = null;
    this.last = this.late = 0;
    if (!flight3d.ready()) { this.scene.start('Flight', this.args); return; }
    const { world, overlay } = port3d.get();
    Object.assign(this, { world, overlay });
    const visit = this.visit = {};
    if (!handoff) overlay.curtain(1, this.curtainColor());   // skôr ako plátno: letisko sa nesmie mihnúť
    overlay.forGlobe(true);
    overlay.show();
    this.game.canvas.style.visibility = 'hidden';
    world.locked = true;

    const emitter = new Phaser.Events.EventEmitter();
    const input = createInput({ input: emitter, events: this.events, time: this.time });
    for (const name of ['dragStart', 'drag', 'dragEnd']) input.on(name, (p) => this.rules?.[name](p));
    const layer = this.layer = hallLayer(data.get('icons'), hall.config()?.hall.smile || 54);   // vrstva je spoločná s halou
    layer.show({ emitter, onHome: () => this.leave(() => port3d.homeScene()) });

    audio.init(data.get('voice'));
    audio.preload(SOUNDS);
    this.cruise = createCruise(this);

    const off = port3d.onChange((state) => { if (state !== 'ok') this.bail(); });
    this.events.once('shutdown', () => {
      off();
      this.live = false;
      this.visit = null;
      this.rain?.stop();
      this.hud?.remove();
      layer.hide();
      overlay.forGlobe(false);
      overlay.hide();
      this.game.canvas.style.visibility = '';
    });

    // Krajina trasy sa skladá za oponou, s handoff nad posledným obrazom vzletu.
    this.time.delayedCall(handoff ? 0 : 60, () => {
      if (this.visit !== visit) return;
      this.open(visit, handoff).catch((error) => { flight3d.fail(error); if (this.visit === visit) this.bail(); });
    });
  }

  /** Odchod cez oponu. where = funkcia: pri strate grafiky sa domov mení na mapu. Platí prvý odchod. */
  leave(where, args) {
    if (this.leaving) return;
    this.leaving = { where, args };
    fx.go(this, where(), args);
  }

  /** Bez 3D: rozbehnutý odchod sa hneď dokončí, inak starý let s rozletenými pravidlami z toho istého miesta alebo od začiatku. */
  bail() {
    if (this.gone) return;
    this.gone = true;
    if (this.leaving) { this.live = false; this.scene.start(this.leaving.where(), this.leaving.args); return; }
    const carry = this.live && !this.rules.ended ? this.rules : null;
    this.live = false;
    carry?.dragEnd();   // prst treba položiť znova, dotyk starého letu je iný
    this.scene.start('Flight', carry ? { ...this.args, carry } : this.args);
  }

  async open(visit, handoff) {
    const start = performance.now(), { from, to } = this.args, { world } = this, cfg = flight3d.config();
    const rules = rulesFor(this.args), flight = rules.flight, c = fx.fxCfg(), tc = c.time || {}, time = flight.time || 'day';
    const spec = (id) => places.spec(data.get('port/places'), data.get('port/palette'), data.destination(id), weather.at(id));
    this.sky = flightWeather(flight, from, to);
    const view = flightView(world, cfg, c.wind);
    view.prepare({
      rules, specs: [spec(flight.from), spec(to)], time: [startTime(time), time], blend: [tc.blendFrom ?? 0.3, tc.blendTo ?? 0.8],
      storm: c.storm?.cloudScale, seed: [...`${flight.from}-${to}`].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7), lite: world.lite,
      hero: world.hero.planes[Math.max(0, data.get('planes').findIndex((p) => p.id === economy.activePlane().id))],
    });
    if (handoff) view.turnFrom(handoff.shot, handoff.ms ?? cfg.camera.handoffMs);
    this.size = null;
    this.fit(view);
    view.step(0, this.sky.at(0));
    const plane = view.plane.picture(world.renderer, 168, 80);
    await view.warm();
    if (this.visit !== visit) return;
    Object.assign(this, { view, rules });
    this.hud = createFlightHud(this.layer.root, { icons: data.get('icons'), faces: flight.faces, happy: rules.faces.happy, stars: rules.stars, plane });
    this.prepMs = Math.round(performance.now() - start);
    world.perf.low = Infinity;   // ?fps=1 od tejto chvíle meria let
    this.live = true;
    this.paint(0);
    if (!handoff) this.openCurtain();
    const dest = data.destination(to);
    if (dest) audio.play(dest.voice);
  }

  fit(view) {
    const key = `${innerWidth}x${innerHeight}@${this.world.ratio}`;
    if (key === this.size) return;
    this.size = key;
    view.resize(innerWidth, innerHeight, this.world.ratio);
  }

  // Pravidlá idú každý krok Phaseru tým istým delta ako v 2D, šetrí sa len kreslenie.
  update(t, delta) {
    if (!this.live) return;
    const { rules } = this;
    try {
      const events = rules.step(delta), end = events.find((e) => e.type === 'finish');
      this.cruise.update(rules.plane.x, delta);
      for (const e of events) this.react(e);
      this.late += delta;
      const ms = this.last ? t - this.last : MIN_FRAME;
      if (ms >= MIN_FRAME) {
        this.last = t;
        this.paint(Math.min(0.2, this.late / 1000));
        this.late = 0;
        this.world.perf.tick(ms, true);   // len meria: let nesmie znížiť kvalitu letiska
      }
      if (end) this.finish(end);
    } catch (error) {
      flight3d.fail(error);
      this.bail();
    }
  }

  react(e) {
    this.view.react(e);
    if (e.type === 'wind') audio.play('sfx_wind');
    else if (e.type === 'happy') this.hud.happy(e.i);
    else if (e.type === 'star') { this.hud.setStars(e.stars); audio.play('sfx_star'); }
    else if (e.type === 'hit') { this.hud.sad(e.sad); audio.play('sfx_bump'); }
  }

  paint(dt) {
    const { rules, view } = this, L = this.sky.at(Math.min(1, rules.progress));
    this.fit(view);
    this.rainSound(L.rain);
    this.hud.setProgress(rules.progress);
    view.step(dt, L);
    view.draw();
  }

  // Dážď znie len vtedy, keď prší (ako ui/weatherFx.js).
  rainSound(rain) {
    if (rain > 0) {
      this.rain ||= audio.loop('sfx_rain');
      this.rain.setVolume((data.get('voice').sfx_rain?.volume ?? 0.5) * rain);
    } else if (this.rain) { this.rain.stop(); this.rain = null; }
  }

  finish({ stars, flightSmiles }) {
    const { to, passengers, smiles } = this.args;
    this.live = false;   // posledný obraz ostane pod oponou
    this.cruise.stop();
    this.leave(() => 'Touchdown', { ...this.args, to, passengers, smiles: (smiles || 0) + flightSmiles, flightSmiles, stars });
  }

  /** Odovzdanie pristátiu v 3D (L3): záber a pohľad letu, ktorý ďalej drží krajinu, oblohu aj lietadlo. */
  get handoff() { return { shot: { ...this.view.shot }, view: this.view }; }

  // Stav pre robota, rovnaké mená ako v 2D lete.
  get items() { return this.rules?.items || []; }
  get stars() { return this.rules?.stars || 0; }
  get plane() { return this.rules?.plane; }
  get cfg() { return this.rules?.cfg; }
  get flight() { return this.rules?.flight; }
  get returning() { return !!this.rules?.returning; }
  get targetY() { return this.rules?.targetY; }
  get elapsed() { return this.rules?.elapsed || 0; }
  set elapsed(v) { this.rules.elapsed = v; }

  curtainColor() { return fx.fxCfg().transition?.color || [0, 0, 0]; }

  openCurtain() {
    const t = fx.fxCfg().transition;
    if (!t) { this.overlay.curtain(0, [0, 0, 0]); return; }
    this.tweens.addCounter({ from: 1, to: 0, duration: t.ms, onUpdate: (tw) => this.overlay.curtain(tw.getValue(), t.color) });
  }

  // Volá fx.go pri odchode: opona cez 3D (kamera Phasera ho nezakryje).
  closeCurtain(ms, color, done) {
    this.tweens.addCounter({ from: 0, to: 1, duration: ms, onUpdate: (tw) => this.overlay.curtain(tw.getValue(), color), onComplete: () => { if (!this.gone) { this.gone = true; done(); } } });
  }
}
