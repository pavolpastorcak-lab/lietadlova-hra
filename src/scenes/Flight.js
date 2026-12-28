import { createInput } from '../systems/input.js';
import * as data from '../systems/data.js';
import * as audio from '../systems/audio.js';
import * as routes from '../systems/routes.js';
import * as economy from '../systems/economy.js';
import { addHome } from '../ui/home.js';
import * as fx from '../ui/fx.js';
import { createRules } from './flight/rules.js';
import { createCruise } from './flight/cruise.js';
import { createWeather } from './flight/weather.js';
import { createWindLines } from './flight/wind.js';
import { createFaces } from './flight/faces.js';
import { startTime, createSky, wingLight } from '../ui/daytime.js';
import { makePlane, makeCloud, makeStormCloud, makeBird, makeStar, makeHud } from './flight/shapes.js';

const MAKERS = { cloud: makeCloud, stormCloud: makeStormCloud, bird: makeBird, star: makeStar };

/** Pravidlá letu z argumentov scény (rovnaké pre 2D aj 3D let). */
export function rulesFor(args) {
  const flight = routes.flight(args.from, args.to, economy.engineValue(economy.activePlane()));
  const { storm, wind } = fx.fxCfg();
  return createRules({ flight, cfg: data.flightCfg(), storm, wind, passengers: args.passengers });
}

// Let zboku: lietadlo plynulo sleduje prst (aj doprava/doľava, kúsok vľavo od prsta), vyhýba sa prekážkam, zbiera hviezdičky.
// Náraz = zatrasenie + zvuk (žiadna škoda). Pravidlá sú vo flight/rules.js, čísla v airport.flight, tu je len obraz a zvuk.
// Po durationSec sa lietadlo plynulo vráti na začiatok pristátia (hviezdičky sa ešte zbierajú) → Touchdown.
// args.carry = rozletené pravidlá z 3D letu, ktorému vypadla grafika: pokračuje sa z toho istého miesta.
export default class Flight extends Phaser.Scene {
  constructor() { super('Flight'); }

  create(init) {
    const { carry, ...args } = init || {};
    delete init?.carry;   // Phaser drží dáta scény aj po odchode a do pristátia nepatria
    this.args = args;
    const rules = this.rules = carry || rulesFor(args);
    this.flight = rules.flight;
    this.cameras.main.setBackgroundColor('#87ceeb');
    this.cfg = rules.cfg;
    this.speed = rules.speed;

    this.plane = makePlane(this, rules.plane.x, rules.plane.y);
    this.views = new Map();   // vec z pravidiel → jej obraz
    this.hud = makeHud(this);
    if (rules.stars) this.hud.setStars(rules.stars);
    this.faces = createFaces(this, rules.faces.happy, this.flight.faces);
    this.far = fx.farClouds(this);
    this.trail = fx.trail(this);
    // Obraz a zvuk počasia: od odletu po cieľ (P1).
    this.weather = createWeather(this, this.flight, this.far, this.args.from, this.args.to);
    this.snow = this.weather.look.flakes;
    this.lines = createWindLines(this, this.flight);
    const time = this.flight.time || 'day', tc = fx.fxCfg().time || {}, storm = fx.fxCfg().storm;
    this.blend = [tc.blendFrom ?? 0.3, tc.blendTo ?? 0.8];
    this.sky = createSky(this, { t0: startTime(time), t1: time, k: 0, far: this.far,
      storm: this.weather.rains && storm ? { alpha: storm.veilAlpha, farTint: storm.farTint } : null });
    wingLight(this, this.plane, time);
    this.events.once('shutdown', () => { this.far.destroy(); this.trail.destroy(); });
    rules.items.forEach((o) => this.show(o));

    const input = createInput(this);
    input.on('dragStart', rules.dragStart);
    input.on('drag', rules.drag);
    input.on('dragEnd', rules.dragEnd);
    addHome(this, input);

    audio.init(data.get('voice'));
    audio.preload(['sfx_bump', 'sfx_star', 'sfx_cruise', 'sfx_rain', 'sfx_wind']);
    this.cruise = createCruise(this);
    const dest = data.destination(this.args.to);
    if (dest && !carry) audio.play(dest.voice);
  }

  // Stav pravidiel (číta ho aj robot; elapsed smie posunúť).
  get items() { return this.rules.items; }
  get stars() { return this.rules.stars; }
  get elapsed() { return this.rules.elapsed; }
  set elapsed(v) { this.rules.elapsed = v; }
  get returning() { return this.rules.returning; }
  get targetX() { return this.rules.targetX; }
  get targetY() { return this.rules.targetY; }

  show(o) {
    const view = MAKERS[o.kind](this);
    view.setPosition(o.x, o.y);
    this.views.set(o, view);
    return view;
  }

  update(time, delta) {
    const rules = this.rules;
    if (rules.ended) return;
    const events = rules.step(delta), dt = delta / 1000, { plane } = rules;
    this.plane.x = plane.x;
    this.plane.y = plane.y;
    this.plane.angle = plane.angle;
    this.hud.setProgress(rules.progress);
    const end = events.find((e) => e.type === 'finish');
    if (end) this.finish(end);
    this.cruise.update(plane.x, delta);
    this.far.update(dt, this.speed);
    this.trail.update(dt, plane.x, plane.y);
    this.weather.update(dt, rules.progress);
    const look = this.weather.look;
    this.sky.setK(Phaser.Math.Clamp((rules.progress - this.blend[0]) / (this.blend[1] - this.blend[0]), 0, 1),
      look.rain, Math.max(look.rain, look.snow));   // hviezdy slabnú s dažďom a snehom
    this.sky.update(dt);
    this.lines.draw(dt, rules.wind.show);
    events.forEach((e) => this.react(e));
    rules.items.forEach((o) => { this.views.get(o).x = o.x; });
  }

  react(e) {
    const o = e.item;
    if (e.type === 'wind') audio.play('sfx_wind');
    else if (e.type === 'happy') this.faces.happy(e.i);
    else if (e.type === 'spawn') this.show(o);
    else if (e.type === 'gone') this.drop(o).destroy();
    else if (e.type === 'star') this.collect(this.drop(o), e);
    else if (e.type === 'hit') this.bump(o, e.sad);
  }

  drop(o) {
    const view = this.views.get(o);
    this.views.delete(o);
    view.x = o.x;
    return view;
  }

  collect(view, { item: o, stars }) {
    this.hud.setStars(stars);
    audio.play('sfx_star');
    fx.sparks(this, o.x, o.y);
    fx.counterBounce(this, this.hud.counter);
    this.tweens.add({ targets: view, scale: 1.8, alpha: 0, y: o.y - 40, duration: 250, onComplete: () => view.destroy() });
  }

  bump(o, sad) {
    if (o.kind === 'cloud' || o.kind === 'stormCloud') fx.puff(this, this.views.get(o));
    this.faces.sad(sad);
    audio.play('sfx_bump');
    this.cameras.main.shake(250, 0.012);
    this.tweens.add({ targets: this.plane, alpha: 0.3, duration: 100, yoyo: true, repeat: 5, onComplete: () => this.plane.setAlpha(1) });
  }

  finish({ stars, flightSmiles }) {
    this.cruise.stop();
    this.lines.stop();
    const { to, passengers, smiles } = this.args;
    fx.go(this, 'Touchdown', { ...this.args, to, passengers, smiles: (smiles || 0) + flightSmiles, flightSmiles, stars }, { fade: false });
  }
}
