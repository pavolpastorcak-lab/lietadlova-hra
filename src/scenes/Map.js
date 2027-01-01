import { createInput } from '../systems/input.js';
import * as data from '../systems/data.js';
import { addSprite, addPlane } from '../systems/sprites.js';
import * as economy from '../systems/economy.js';
import * as save from '../systems/save.js';
import { desaturate, addVeil } from '../ui/haze.js';
import * as fx from '../ui/fx.js';
import * as audio from '../systems/audio.js';
import { addCoinCounter } from '../ui/coins.js';
import { addFuelTank } from './map/fuel.js';
import { addGlobe } from './map/globe.js';
import { flagPole, smallFlag } from '../ui/flags.js';
import { addIcon, iconTexture } from '../ui/icons.js';
import { addPan, centerOn } from './map/pan.js';
import { openParentPage } from '../ui/parent/page.js';
import * as rest from '../systems/rest.js';
import { addAirportButton } from '../ui/airportButton.js';
import * as trip from '../systems/trip.js';
import { addTripButton } from './map/trip.js';
import { begin, waiting } from './airport/departure.js';

const PIN_H = 100;   // výška špendlíka; hrot sedí presne na súradnici

// Mapa zhora: špendlíky destinácií, ťuk na cieľ → letisko. Ten istý cieľ ako v rozrobenom lete = pokračovanie.
// Cesty so zastávkou sa tu neponúkajú (len na glóbuse), rozletená sa dá dokončiť tlačidlom (map/trip.js).
// Pozadie = vrstva zvolenej mapy (sprites.json → maps), špendlík (icons.json → pin, pinLocked) s vlajkou nad ním; polohy v destinations.json → maps[view].
// Veľká mapa (sprites.json → mapZoom) je zväčšená v súradniciach (pozadie aj polohy ×zoom, špendlíky nie) a posúva sa jedným prstom (map/pan.js).
// Špendlíky žijú vo svete (zásahová plocha = svet), HUD (glóbus, nádrž, mince, závoj, tiene) je pripnutý k obrazovke (scrollFactor 0).
// Glóbus (map/globe.js) prepína europa ↔ svet. Mapa sa otvorí tá, na ktorej stojí lietadlo.
export default class MapScene extends Phaser.Scene {
  constructor() { super('Map'); }

  create(args) {
    // Jediný vstup do prestávky (aj po obnovení stránky). Pred kreslením, aby mapa nepreblesla.
    if (rest.check(Date.now())) { this.scene.start('Rest'); return; }
    if (trip.due()) { this.scene.start('Payout', {}); return; }   // hra sa zavrela po pristátí, pred výplatou
    this.cameras.main.setBackgroundColor('#4aa3df');
    waiting();                                        // neplatný rozrobený let zahodí aj hra bez 3D
    const here = save.get().location;                 // tu lietadlo stojí, odtiaľ sa letí
    const dests = data.get('destinations').filter((d) => d.maps[this.pickView(args, here)]);
    const view = this.pickView(args, here);
    this.viewName = view;
    if (args && args.switched) this.cameras.main.fadeIn(data.get('sprites').globe.fadeMs, 74, 163, 223);
    const mapCfg = data.get('sprites').maps[view];
    const zoom = (data.get('sprites').mapZoom || {})[view] || 1;
    const W = 1280 * zoom, H = 800 * zoom;
    const layer = addSprite(this, mapCfg.layer, W / 2, H / 2, { w: W });
    if (!layer) this.add.ellipse(560 * zoom, 380 * zoom, 760 * zoom, 520 * zoom, 0x7cc36b);      // pevnina
    desaturate(layer, 'map');
    const veil = addVeil(this, 'map', 1);
    if (veil) veil.setScrollFactor(0);
    const plane = economy.activePlane();
    const input = createInput(this);
    iconTexture(this, 'tank', 70);                     // nádrž nad zamknutým špendlíkom: vopred, nie pri ťuku

    fx.mapShadows(this, 4).forEach((o) => o.setScrollFactor(0));
    const drops = [];
    const zones = [];
    dests.forEach((d) => {
      const at = { ...d.maps[view], x: d.maps[view].x * zoom, y: d.maps[view].y * zoom };   // súradnice sveta
      const k = at.k ?? (d.maps.europa && mapCfg.pinScale ? mapCfg.pinScale : 1);   // európske mestá na veľkej mape sú menšie, husté zhluky (Zálivy, Kaukaz) tiež (maps.svet.k)
      const pin = this.add.container(at.x, at.y).setScale(k);
      const head = addIcon(this, 'pin', 0, 0, { h: PIN_H });   // hrot na súradnici
      pin.add(head);
      const flag = addSprite(this, smallFlag(this, d.flag), 0, -128, { w: 96 });
      if (flag) pin.add([...flagPole(this, d.flag, 0, -128, 96), flag]);
      if (d.id === here) this.addHere(pin);
      pin.setDepth(5 + at.y / 1000);           // nižšie na mape = vpredu
      const cy = at.y - 70 * k;
      const z = { d, pin, head, at, k, state: 'open', dropY: -150 * k, cx: at.x, cy, rect: input.hitZone(at.x, cy, 110 * k, 190 * k) };
      this.applyState(z, plane);
      zones.push(z);
      if (z.state === 'open') drops.push({ obj: pin, y: at.y });
    });
    this.zones = zones;
    const globe = addGlobe(this, input, view);
    const counter = addCoinCounter(this, save.get().coins);
    const tank = addFuelTank(this, input, plane, counter, () => { zones.forEach((z) => this.applyState(z, plane)); go.refresh(); });
    const go = this.trip = addTripButton(this, input, tank);
    [globe.box, tank.box, ...counter.objs].forEach((o) => o.setScrollFactor(0));   // HUD stojí na mieste
    const airport = addAirportButton(this, input);
    const hud = [globe.zone, tank.zone, counter.zone, airport.zone, ...(go.zone ? [go.zone] : [])];
    const hereZ = zones.find((z) => z.d.id === here);
    const c0 = hereZ ? { x: hereZ.cx, y: hereZ.cy } : { x: W / 2, y: H / 2 };
    const s0 = centerOn(c0.x, c0.y, W, H);
    addPan(this, input, W, H);
    this.cameras.main.setScroll(s0.x, s0.y);
    // Rodičovský kútik: podržať počítadlo mincí. Bez efektu, aby dieťa nelákal.
    const c = counter.zone;
    input.onHoldIn(input.hitZone(c.centerX, c.centerY, c.width, c.height), data.get('parent').holdMs, () => openParentPage(this));

    // Jeden ťuk = najbližší špendlík so zásahovou plochou pod prstom (susedné plochy sa môžu dotýkať).
    input.on('tap', (pt) => {
      if (hud.some((h) => h.contains(pt.x, pt.y))) return;       // ťuk do HUD (obrazovka) nejde na špendlík pod ním
      const cam = this.cameras.main, wx = pt.x + cam.scrollX, wy = pt.y + cam.scrollY;   // ťuk (obrazovka) → svet
      const hit = zones.filter((z) => z.rect.contains(wx, wy))
        .sort((p, q) => Phaser.Math.Distance.Between(wx, wy, p.cx, p.cy) - Phaser.Math.Distance.Between(wx, wy, q.cx, q.cy))[0];
      if (!hit) return;
      const { d, pin } = hit;
      if (hit.state === 'needFuel') return this.needFuelPin(hit, tank);
      if (hit.state === 'locked') return this.lockedPin(hit);
      if (d.id === here) {
        this.tweens.add({ targets: pin, scale: hit.k * 1.2, duration: 120, yoyo: true });
        return;
      }
      fx.press(this, pin);
      fx.go(this, ...begin([here, d.id]));
    });
    if (!(args && args.switched)) fx.dropPins(this, drops);
  }

  // Ktorá mapa sa otvorí: zvolená glóbusom, inak tá, na ktorej stojí lietadlo (mesto len na `svet` alebo bez miesta na mape → svet).
  pickView(args, here) {
    if (args && args.view) return args.view;
    const d = data.destination(here);
    return !d || d.maps.europa ? 'europa' : Object.keys(d.maps)[0] || 'svet';
  }

  // Stav špendlíka podľa paliva: open = ako dnes, needFuel = priesvitný + kvapka, locked = priesvitnejší, sivý so zámkom.
  applyState(z, plane) {
    z.state = trip.state(z.d, plane);
    z.pin.setAlpha(z.state === 'open' ? 1 : z.state === 'needFuel' ? 0.6 : 0.45);
    z.head.setTexture(iconTexture(this, z.state === 'locked' ? 'pinLocked' : 'pin', (PIN_H * 80) / 100));   // rovnaká veľkosť, iná kresba
    if (z.drop) { z.drop.destroy(); z.drop = null; }
    if (z.state !== 'needFuel') return;
    const s = data.get('economy').fuel.drop.size;
    z.drop = addIcon(this, 'drop', z.at.x + 62 * z.k, z.at.y + z.dropY, { h: s * 1.3 }).setDepth(30);   // mimo špendlíka, aby ho priesvitnosť nezoslabila
  }

  // Treba natankovať: špendlík zatrasie, nádrž sa rozbliká a hlas.
  needFuelPin({ at, pin }, tank) {
    this.tweens.add({ targets: pin, x: at.x + 10, duration: 60, yoyo: true, repeat: 3, onComplete: () => pin.setX(at.x) });
    tank.blink();
    audio.play('st_fuel_need');
  }

  // „Si tu": pulzujúci krúžok pri hrote a malé lietadlo zhora pod ním (záložný tvar: trojuholník), vlajku nezakrýva.
  addHere(pin) {
    const ring = this.add.ellipse(0, 0, 90, 34).setStrokeStyle(6, 0xffffff);
    pin.addAt(ring, 0);
    this.tweens.add({ targets: ring, scale: 1.35, alpha: 0.35, duration: 800, yoyo: true, repeat: -1 });
    const y = 56;
    const plane = addPlane(this, 'top', 0, y, 56) || this.add.triangle(0, y, 0, 40, 40, 40, 20, 0, 0x2e7d32);
    const disc = this.add.circle(0, y, 34, 0xffffff, 0.92).setStrokeStyle(5, 0xff9800);   // aby lietadlo nezapadlo do mapy
    pin.add([disc, plane]);
    this.tweens.add({ targets: [disc, plane], y: y + 8, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  // Zamknutý špendlík: zatrasie sa a nad ním sa na 1,5 s ukáže nádrž (treba väčší dolet).
  lockedPin({ at, k, pin }) {
    this.tweens.add({ targets: pin, x: at.x + 10, duration: 60, yoyo: true, repeat: 3, onComplete: () => pin.setX(at.x) });
    if (pin.tankShown) return;
    pin.tankShown = true;
    const tank = addIcon(this, 'tank', at.x, at.y - 215 * k, { h: 70 });
    tank.setDepth(20);
    this.time.delayedCall(1500, () => { tank.destroy(); pin.tankShown = false; });
  }
}
