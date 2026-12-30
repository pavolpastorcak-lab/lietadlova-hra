// Let v 3D (L1): hrá sa presne ako starý let (scenes/Flight.js), pravidlá sú tie isté (flight/rules.js), mení sa len obraz.
// Kreslí vykresľovač letiska na jeho plátne, dotyk a domov má vrstva haly, ukazovatele ui/flight/hud.js.
// Keď 3D vypadne, starý let pokračuje s tými istými pravidlami z toho istého miesta (carry). V polovici trasy medzihra
// „Pohľad zozadu“ (flight/rear.js): pravidlá stoja, kým trvá.
// S args.handoff = { shot, ms?, cover? } sa začne z daného záberu v bode returnX, returnY vodorovne (cover = oblak zo vzletu,
// pravidlá počkajú, kým sa rozostúpi). Na konci zatvorí oblak a odovzdá ho pristátiu v 3D (L3), bez neho ide staré pristátie.
// Podrobne docs/ARCHITECTURE.md.
import * as data from '../systems/data.js';
import * as economy from '../systems/economy.js';
import * as audio from '../systems/audio.js';
import * as port3d from '../systems/port3d.js';
import * as flight3d from '../systems/flight3d.js';
import * as hall from '../systems/hall.js';
import * as places from '../systems/places.js';
import * as weather from '../systems/weather.js';
import * as fx from '../ui/fx.js';
import { flightSpan, landedAt, lookOf } from '../systems/skyClock.js';
import { createCloud } from '../ui/cloudWipe.js';
import { cloudColor } from '../three/takeoff/math.js';
import { createInput } from '../systems/input.js';
import { hallLayer } from '../ui/hall/layer.js';
import { createFlightHud } from '../ui/flight/hud.js';
import { frame } from '../ui/hudParts.js';
import { rulesFor } from './Flight.js';
import { createCruise } from './flight/cruise.js';
import { flightWeather } from './flight/weather.js';
import { createInterlude } from './flight/rear.js';
import { flightView } from '../three/flight/view.js';
import { MIN_FRAME } from '../three/perf.js';

const SOUNDS = ['sfx_bump', 'sfx_star', 'sfx_cruise', 'sfx_rain', 'sfx_wind', 'fly_turb', 'fly_rear'];

export default class Flight3d extends Phaser.Scene {
  constructor() { super('Flight3d'); }

  create(init) {
    const { handoff, ...args } = init || {};
    delete init?.handoff;   // Phaser drží dáta scény aj po odchode
    this.args = args;
    this.live = this.gone = this.opening = this.closing = this.warned = false;
    this.leaving = this.next = null;
    this.cover = handoff?.cover || null;   // oblak pri príchode, potom aj pri odchode
    this.view = this.hud = this.rules = this.rain = this.mid = null;
    this.last = this.late = 0;
    if (!flight3d.ready()) { this.cover?.remove(); this.scene.start('Flight', this.args); return; }
    const { world, overlay } = port3d.get();
    Object.assign(this, { world, overlay });
    const visit = this.visit = {};
    if (!handoff || this.cover) overlay.curtain(1, fx.curtainColor());   // skôr ako plátno: letisko sa nesmie mihnúť (pod oblakom je poistka)
    overlay.forGlobe(true);
    overlay.show();
    this.game.canvas.style.visibility = 'hidden';
    world.locked = true;

    const emitter = new Phaser.Events.EventEmitter();
    const input = createInput({ input: emitter, events: this.events, time: this.time });
    for (const name of ['dragStart', 'drag', 'dragEnd']) {
      input.on(name, (p) => { this.mid?.touch(name, p); if (!this.mid?.active) this.rules?.[name](p); });
    }
    const layer = this.layer = hallLayer(data.get('icons'), hall.config()?.hall.smile || 54);   // vrstva je spoločná s halou
    layer.show({ emitter, onHome: () => fx.leave(this, () => port3d.homeScene()) });

    audio.init(data.get('voice'));
    audio.preload(SOUNDS);
    this.cruise = createCruise(this);

    const off = port3d.onChange((state) => { if (state !== 'ok') this.bail(); });
    this.events.once('shutdown', () => {
      off();
      this.live = false;
      this.visit = null;
      this.cover?.remove();
      this.cover = null;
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

  /** Bez 3D: rozbehnutý odchod sa hneď dokončí, inak starý let s rozletenými pravidlami z toho istého miesta alebo od začiatku. */
  bail() {
    if (this.gone) return;
    this.gone = true;
    this.cover?.remove();
    if (fx.resume(this)) { this.live = false; return; }
    const carry = this.live && !this.rules.ended ? this.rules : null;
    this.live = false;
    carry?.dragEnd();   // prst treba položiť znova, dotyk starého letu je iný
    this.scene.start('Flight', carry ? { ...this.args, carry } : this.args);
  }

  async open(visit, handoff) {
    const start = performance.now(), { from, to } = this.args, { world } = this, cfg = flight3d.config();
    const rules = rulesFor(this.args), flight = rules.flight, c = fx.fxCfg(), tc = c.time || {};
    const span = this.span = flightSpan(this.args.skyFrom, flight.time || 'day', tc.shift);   // svetlo z letiska, len dopredu
    const spec = (id) => places.spec(data.get('port/places'), data.get('port/palette'), data.destination(id), weather.at(id));
    this.sky = flightWeather(flight, from, to);
    const view = flightView(world, cfg, c.wind);
    view.prepare({
      rules, specs: [spec(flight.from), spec(to)], sky: span, blend: [tc.blendFrom ?? 0.3, tc.blendTo ?? 0.8],
      storm: c.storm?.cloudScale, seed: [...`${flight.from}-${to}`].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7), lite: world.lite,
      rear: !!cfg.rear,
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
    this.mid = createInterlude(this);
    this.hud = createFlightHud(this.layer.root, { icons: data.get('icons'), faces: flight.faces, happy: rules.faces.happy, stars: rules.stars, plane });
    this.prepMs = Math.round(performance.now() - start);
    world.perf.low = Infinity;   // ?fps=1 od tejto chvíle meria let
    this.paint(0);
    const go = () => {
      if (this.visit !== visit || this.gone) return;
      this.opening = false;
      this.live = true;
      const dest = data.destination(to);
      if (dest) audio.play(dest.voice);
    };
    const cover = this.cover;
    if (!cover) { if (!handoff) fx.openCurtain(this); go(); return; }
    // Oblak sa rozostúpi až nad hotovým obrazom; záber sa už otáča, pravidlá čakajú.
    this.opening = true;
    this.last = 0;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (this.visit !== visit || this.gone) return;
      if (cover.state === 'gone') fx.openCurtain(this); else this.overlay.curtain(0, fx.curtainColor());
      cover.open(this.args.skyFrom === undefined ? lookOf(span[0]) : null, go);   // oblak z letiska už farbu oblohy má
    }));
  }

  fit(view) {
    const key = `${innerWidth}x${innerHeight}@${this.world.ratio}`;
    if (key === this.size) return;
    this.size = key;
    view.resize(innerWidth, innerHeight, this.world.ratio);
  }

  // Pravidlá idú každý krok Phaseru tým istým delta ako v 2D, šetrí sa len kreslenie.
  update(t, delta) {
    if (this.opening || this.closing) { this.turning(t); return; }
    if (!this.live) return;
    const { rules, mid } = this;
    try {
      if (mid.active) { this.cruise.update(rules.plane.x, delta); mid.update(t, delta); return; }
      const before = rules.elapsed, events = rules.step(delta), end = events.find((e) => e.type === 'finish');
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
      else if (mid.due(before)) mid.start();
    } catch (error) {
      flight3d.fail(error);
      this.bail();
    }
  }

  turning(t) {
    const ms = this.last ? t - this.last : MIN_FRAME;
    if (ms < MIN_FRAME) return;
    this.last = t;
    try { this.paint(Math.min(0.05, ms / 1000)); } catch (error) { flight3d.fail(error); this.bail(); }
  }

  react(e) {
    this.view.react(e);
    if (e.type === 'wind') this.gustWarning();
    else if (e.type === 'happy') this.hud.happy(e.i);
    else if (e.type === 'star') { this.hud.setStars(e.stars); audio.play('sfx_star'); }
    else if (e.type === 'hit') { this.hud.sad(e.sad); audio.play('sfx_bump'); }
  }

  // Varovanie pred poryvom; o turbulencii povie len raz za let.
  gustWarning() {
    audio.play('sfx_wind');
    if (this.warned) return;
    this.warned = true;
    audio.play('fly_turb');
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
    this.live = false;   // posledný obraz ostane pod oponou alebo oblakom
    this.cruise.stop();
    const { skyFrom, ...rest } = this.args;
    const args = { ...rest, to, passengers, smiles: (smiles || 0) + flightSmiles, flightSmiles, stars,
      ...(skyFrom !== undefined && { skyTo: landedAt(this.span) }) };   // len v argumentoch scén, do save nejde
    if (!flight3d.landingReady()) { fx.leave(this, () => 'Touchdown', args); return; }
    // Pristátie v 3D: oblak vo farbe oblohy cieľa vyrastie z lietadla a pod ním sa vymenia svety.
    this.next = { where: () => 'Touchdown', args };   // let je dohraný, aj keby 3D vypadlo
    this.closing = true;
    const C = flight3d.takeoffConfig().cloud, night = this.view.u.night.value, f = frame(), p = this.rules.plane;
    this.cover = createCloud(C, cloudColor(C, weather.at(to), night), night);
    this.cover.close([f.x + (p.x + 90) * f.k, f.y + p.y * f.k], () => {
      if (this.gone || this.leaving) return;
      this.gone = true;
      const cover = this.cover;
      this.cover = null;
      this.scene.start('Touchdown3d', { ...args, handoff: { cover } });
    });
  }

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

  // Volá fx.go pri odchode: opona cez 3D (kamera Phasera ho nezakryje).
  closeCurtain(ms, color, done) { fx.closeCurtain(this, ms, color, done); }
}
