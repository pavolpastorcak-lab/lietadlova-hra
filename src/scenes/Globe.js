// Výber cieľa na 3D zemeguli (náhrada plochej mapy, keď 3D funguje). Kreslí sa vykresľovačom letiska na jeho
// plátne, nad ním HTML značky miest a HUD (ui/globe). Pravidlá miest sú z economy.pinState ako na mape,
// navyše sa dá vybrať mesto za doletom, ak k nemu vedie cesta so zastávkami (systems/trip.js).
import * as data from '../systems/data.js';
import * as save from '../systems/save.js';
import * as economy from '../systems/economy.js';
import * as audio from '../systems/audio.js';
import * as rest from '../systems/rest.js';
import * as port3d from '../systems/port3d.js';
import * as globe from '../systems/globe.js';
import * as trip from '../systems/trip.js';
import * as routes from '../systems/routes.js';
import * as fx from '../ui/fx.js';
import { frame } from '../ui/hudParts.js';
import { createGlobeLayer } from '../ui/globe/layer.js';
import { openParentPage } from '../ui/parent/page.js';
import { begin, waiting } from './airport/departure.js';
import { Selection } from './globe/selection.js';
import { Control } from '../three/globe/control.js';
import { MIN_FRAME } from '../three/perf.js';
import { project, limits, maxZoom, ranks, openZoom, levels, hits, box, tapAction, splitView, clamp } from '../three/globe/math.js';

let layer = null, control = null, current = null;   // vrstva a ovládanie sa vytvoria raz, obsluhujú bežiacu návštevu

export default class Globe extends Phaser.Scene {
  constructor() { super('Globe'); }

  create() {
    this.live = false;
    this.world = null;
    if (rest.check(Date.now())) { this.scene.start('Rest'); return; }   // prestávka má prednosť ako na mape
    if (trip.due()) { this.scene.start('Payout', {}); return; }         // odlietaný úsek cesty sa najprv vyplatí
    waiting();                                                         // neplatný rozrobený let sa zahodí
    if (!globe.ready()) { this.scene.start('Map'); return; }
    const { world, overlay } = port3d.get();
    this.world = world;
    this.overlay = overlay;
    this.here = save.get().location;
    this.cities = data.get('destinations');
    const visit = this.visit = {};
    // Opona skôr ako plátno: letisko sa nesmie ani mihnúť.
    overlay.curtain(1, this.curtainColor());
    overlay.forGlobe(true);
    overlay.show();
    this.game.canvas.style.visibility = 'hidden';
    world.locked = true;

    const off = port3d.onChange((state) => { if (state !== 'ok') this.scene.start('Map'); });
    const reset = () => { control?.reset(); layer?.hud.release(); };
    const back = () => { this.last = 0; layer?.hud.bind(this.hudVisit); };
    const visible = () => { this.last = 0; };
    this.events.on('pause', reset);   // rodičovský kútik: prst na glóbuse ani podržanie neostanú visieť
    this.events.on('resume', back);
    this.game.events.on('visible', visible);
    this.events.once('shutdown', () => {
      off();
      this.events.off('pause', reset);
      this.events.off('resume', back);
      this.game.events.off('visible', visible);
      this.live = false;
      this.visit = this.world = current = null;
      reset();
      this.sel?.clear();
      this.sel = null;
      layer?.marks.dropHint();
      layer?.hide();
      overlay.forGlobe(false);
      overlay.hide();
      this.game.canvas.style.visibility = '';
      audio.stopVoice();
    });

    // Prvé postavenie chvíľu trvá, preto za oponou.
    if (globe.scene3d()) { this.open(); return; }
    this.time.delayedCall(60, () => {
      globe.build().then(() => { if (this.visit === visit) this.open(); }, (error) => {
        globe.fail(error);
        if (this.visit === visit) this.scene.start('Map');
      });
    });
  }

  open() {
    const cfg = this.cfg = globe.config();
    if (!layer) layer = createGlobeLayer(data.get('icons'), data.get('flags').flags, this.cities, cfg.route.button);
    if (!control) {
      control = new Control(layer.surface, cfg, { tap: (x, y) => !!current?.tap(x, y), locked: () => !current?.live });
    }
    current = this;
    const plane = economy.activePlane();
    this.zMax = maxZoom(this.cities, cfg.zoom, cfg.markers);
    this.hereAt = Math.max(0, this.cities.findIndex((d) => d.id === this.here));
    control.k = frame().k;
    const center = this.cities[this.hereAt].geo;
    const lim = limits(this.cities, cfg.limits);
    control.open(center, lim, this.zMax);
    this.sel = new Selection({ cfg, cities: this.cities, here: this.hereAt, control, confirm: layer.hud.confirm, lim, zMax: this.zMax, go: (i) => this.confirm(i) });
    this.level = this.cities.map(() => null);
    const view = globe.scene3d();
    view.setPlane(this.world.hero.planes[Math.max(0, data.get('planes').indexOf(plane))]);
    view.lite(this.world.lite);
    this.world.perf.low = Infinity;   // ?fps=1 od tejto chvíle meria glóbus
    layer.marks.dropHint();
    this.states();
    const k = control.k, zoom = cfg.zoom;   // voľné mestá majú mať vlajku: podľa potreby otvoriť o čosi bližšie
    control.z = openZoom(this.cities, this.rank, center, k, innerWidth, innerHeight, zoom, cfg.markers);
    this.hudVisit = {
      scene: this,
      onFuel: () => this.states(),
      onAirport: () => fx.go(this, 'Port'),
      onParent: () => openParentPage(this),
    };
    layer.hud.bind(this.hudVisit);
    layer.show();
    this.live = true;
    this.last = 0;
    this.draw(16);
    this.openCurtain();
  }

  // Stav miest podľa paliva a doletu (open, needFuel, locked) a trasa k nim.
  states() {
    const plane = economy.activePlane();
    const ways = trip.options(plane);
    this.zones = this.cities.map((d, i) => ({ d, ...ways[i] }));
    this.zones.forEach((z, i) => layer.marks.state(i, z.state, z.d.id === this.here));
    // Mesto so zastávkou má pri zhluku nižšiu prednosť než mesto v dolete: glóbus sa otvára rovnako blízko ako predtým.
    // Najbližšie mesto (tam nádrž pustí aj bez mincí) má prednosť ako voľné, aj keď ešte chce palivo: drží si vlajku s kvapkou.
    const near = routes.nearest(this.here, plane);
    const look = (z) => (z.d.id === near ? 'open' : z.state === 'open' && z.route.length > 2 ? 'needFuel' : z.state);
    this.rank = ranks(this.cities, this.zones.map(look), this.hereAt);
  }

  update(t) {
    if (!this.live) return;
    const ms = this.last ? t - this.last : 16;
    if (this.last && ms < MIN_FRAME) return;
    this.last = t;
    this.draw(ms);
  }

  draw(ms) {
    const w = innerWidth, h = innerHeight, k = frame().k, M = this.cfg.markers;
    control.k = k;
    control.step(Math.min(0.05, ms / 1000));
    const m = this.m = Math.max(k, M.minPx / M.dot);   // plocha na ťuk nikdy pod minPx
    const pts = this.cities.map((c) => project(c.geo, control.view, control.s, w, h));
    const seen = pts.map((p, i) => i).filter((i) => pts[i].z > M.limb);
    const line = this.sel.step(w, h), stops = this.sel.route;
    if (stops) this.level = this.sel.levels(pts, seen, m, this.level, w, h);
    else {
      const lv = levels(seen.map((i) => ({ ...pts[i], rank: this.rank[i], top: this.rank[i] > 0 ? 2 : 1 })), m, M, seen.map((i) => this.level[i]));
      this.level = this.cities.map(() => null);
      seen.forEach((i, n) => { this.level[i] = lv[n]; });
    }
    this.pts = pts;
    const far = clamp(control.z / this.cfg.zoom.open, M.farScale, 1);   // oddialené: menšie bodky a lietadlo
    pts.forEach((p, i) => {
      const shown = this.level[i] === null ? 0 : clamp((p.z - M.limb) / (M.limbTap - M.limb), 0, 1);
      const alpha = stops && !stops.includes(i) ? shown * this.cfg.route.others : shown;
      layer.marks.place(i, p.x, p.y, m, this.level[i], alpha, far);
    });
    const view = globe.scene3d(), P = this.cfg.plane, at = pts[this.hereAt];
    view.set(control.view, control.s, w, h);
    view.showBorders(control.z / this.cfg.zoom.open);
    const plane = at.z > M.limbTap ? { x: at.x, y: at.y + P.below * m * far } : null, len = P.length * m * far;
    view.placePlane(plane, len, w, h);
    layer.marks.seaBadges(plane && [plane.x - len / 2, plane.y - len / 3, plane.x + len / 2, plane.y + len / 3], M.hys * m);
    view.setRoute(line, k, w, h);
    view.render();
    this.world.perf.tick(ms, true);   // len meria: glóbus nesmie znížiť kvalitu letiska
  }

  // Značky, ktoré sa práve dajú ťuknúť.
  tappable() {
    return this.cities.map((c, i) => i).filter((i) => this.level[i] !== null && this.pts[i].z >= this.cfg.markers.limbTap);
  }

  /** Vráti true, keď ťuk patril nejakej značke. */
  tap(x, y) {
    if (!this.live || this.__going || this.sel.repeated(x, y)) return true;
    const M = this.cfg.markers, ids = this.tappable();
    const level = ids.map((i) => this.level[i]);
    const found = hits(ids.map((i) => this.pts[i]), level, x, y, this.m, M), top = found.length ? this.pts[ids[found[0]]] : null;
    const under = this.sel.hiddenAt(x, y, this.pts, this.m, top ? Math.hypot(top.x - x, top.y - y) : Infinity);
    if (under !== null) { this.reveal(under); return true; }
    const act = tapAction(found, level, control.atMax);
    if (!act) { this.sel.clear(); return false; }
    if (act.zoom) this.split(act.zoom.map((n) => ids[n]));
    else this.pick(ids[act.pick], x, y);
    return true;
  }

  // Priblíži sa tak, aby sa vlajky miest rozišli.
  split(ids, z = control.z) {
    const to = splitView(this.cities, ids, z, this.zMax, this.cfg.zoom.cluster, this.cfg.markers);
    control.flyTo(to.view, to.z);
  }

  // Ťuk na mesto skryté pod vlajkou trasy: výber sa zruší a mesto sa hneď ukáže; keby bolo len bodkou, aj zblízka.
  reveal(i) {
    this.sel.clear();
    this.draw(16);
    if (!this.level[i]) this.split([i]);
  }

  // Vodné mesto, kam dolet stačí z iného mesta (Vancouver z New Yorku): najbližšie také mesto, kam sa dá dostať, alebo -1.
  stopover(i) {
    const plane = economy.activePlane(), range = economy.planeRange(plane), to = this.cities[i].id;
    let best = -1, near = Infinity;
    this.cities.forEach((c, n) => {
      if (c.needs || !this.zones[n].route) return;
      const km = routes.km(c.id, to);
      if (km <= range && km < near) { best = n; near = km; }
    });
    return best;
  }

  // Nadskočí mesto, z ktorého sa tam letí; keď ho nevidno, glóbus sa najprv otočí na obe.
  point(i, n) {
    const p = this.pts[n], seen = this.level[n] !== null && p.z >= this.cfg.markers.limbTap
      && p.x > 0 && p.x < innerWidth && p.y > 0 && p.y < innerHeight;
    if (seen) { layer.marks.bounce(n); return; }
    this.split([i, n], Math.min(control.z, this.cfg.zoom.open) / this.cfg.zoom.cluster);
    this.time.delayedCall(700, () => layer.marks.bounce(n));
  }

  pick(i, x, y) {
    const { d, state } = this.zones[i];
    if (state !== 'open' || d.id === this.here) this.sel.clear();
    if (d.needs && state === 'locked' && !routes.flyable(d.id, economy.activePlane())) {   // Maldivy: pozvanie, nie zákaz — väčší hydroplán a prečo
      layer.marks.bounce(i);
      if (layer.marks.needHint(i, d.needIcon)) {
        this.hint?.remove(false);
        this.hint = this.time.delayedCall(3600, () => layer.marks.dropHint());
        const say = economy.needVoice(d);
        if (say) audio.play(say);
      }
      return;
    }
    if (state === 'needFuel') {
      layer.marks.shake(i);
      layer.hud.blink();
      audio.play('st_fuel_need');
      return;
    }
    if (state === 'locked') {                       // nádrž nad mestom: treba väčší dolet
      layer.marks.shake(i);
      const via = d.needs ? this.stopover(i) : -1;
      if (via >= 0) { this.point(i, via); return; }   // dolet stačí, len odinakiaľ
      if (layer.marks.tankHint(i)) {
        this.hint?.remove(false);
        this.hint = this.time.delayedCall(1500, () => layer.marks.dropHint());
      }
      return;
    }
    layer.marks.bounce(i);
    if (i === this.sel.target) this.sel.keepFraming();   // opakovaný ťuk nič nepotvrdí
    else if (d.id !== this.here) this.sel.pick(this.zones[i].route.map((id) => this.cities.findIndex((c) => c.id === id)), x, y);
  }

  // Tlačidlo „letíme".
  confirm(i) {
    if (this.live && !this.__going && this.zones[i].state === 'open') fx.go(this, ...begin(this.zones[i].route));
  }

  /** Pre robota: miesta, ktoré vidno, so stredom ich plochy na ťuk. */
  markers() {
    const M = this.cfg.markers, ok = new Set(this.tappable());
    return this.cities.map((c, i) => {
      const level = this.level[i];
      const b = box(this.pts[i], level ?? 0, this.m, M);
      return { id: c.id, x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, box: b, level, front: ok.has(i), z: this.pts[i].z };
    });
  }

  get steer() { return control; }
  /** Pre robota: id vybratého mesta (alebo null) a či sa už dá potvrdiť. */
  get selected() { return this.sel?.route ? this.cities[this.sel.target].id : null; }
  get armed() { return !!this.sel?.route && layer.hud.confirm.ready; }

  curtainColor() {
    return fx.fxCfg().transition?.color || [0, 0, 0];
  }

  openCurtain() {
    const t = fx.fxCfg().transition;
    if (!t) { this.overlay.curtain(0, [0, 0, 0]); return; }
    this.overlay.curtain(1, t.color);
    this.tweens.addCounter({ from: 1, to: 0, duration: t.ms, onUpdate: (tw) => this.overlay.curtain(tw.getValue(), t.color) });
  }

  // Volá fx.go pri odchode: opona cez 3D (kamera Phasera ho nezakryje).
  closeCurtain(ms, color, done) {
    this.tweens.addCounter({ from: 0, to: 1, duration: ms, onUpdate: (tw) => this.overlay.curtain(tw.getValue(), color), onComplete: done });
  }
}
