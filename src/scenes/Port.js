import * as data from '../systems/data.js';
import * as save from '../systems/save.js';
import * as economy from '../systems/economy.js';
import * as audio from '../systems/audio.js';
import * as rest from '../systems/rest.js';
import * as port3d from '../systems/port3d.js';
import * as globe from '../systems/globe.js';
import * as album3d from '../systems/album3d.js';
import * as fx from '../ui/fx.js';
import * as trip from '../systems/trip.js';
import * as builds from '../systems/builds.js';
import { albumButtonBox, hideAlbumButton, showAlbumButton } from '../ui/albumButton.js';
import { badgeBox, hideBadge, showBadge } from '../ui/pilotBadge.js';
import * as pilot from '../systems/pilot.js';
import { openTrip } from './port/trip.js';
import { createBuildMode } from './port/build.js';
import { createForeign } from './port/foreign.js';
import { resume as resumeFlight, waiting } from './airport/departure.js';

// Domov: 3D letisko (src/three) pod vlastným plátnom. Ťuk na lietadlo → glóbus (bez neho mapa), na hangár → Hangar,
// na terminál → rozrobené odbavenie (vtedy je nad ním ikona), inak mapa; veža len poskočí.
// Rozletená cesta (systems/trip.js) má dole veľké tlačidlo natankovať / letíme ďalej (port/trip.js) a vlastný hlas.
// Kreslí sa zo slučky Phasera, takže naraz beží len jedna. Čísla: data/port/game.json.
let greeted = false;              // hlas pri prvom otvorení po spustení

export default class Port extends Phaser.Scene {
  constructor() { super('Port'); }

  create() {
    this.world = null;
    // Prestávka má prednosť ako na mape.
    if (rest.check(Date.now())) { this.scene.start('Rest'); return; }
    if (trip.due()) { this.scene.start('Payout', {}); return; }   // odlietaný úsek cesty sa najprv vyplatí
    const rec = waiting();   // neplatný rozrobený let sa tu zahodí
    if (builds.sync(save.get(), data.get('port/builds'), data.get('souvenirs'))) save.save();   // stavby za plné poličky
    if (!port3d.ready()) { this.scene.start('Map'); return; }
    const { world, overlay } = port3d.get();
    const cfg = this.cfg = data.get('port/game');
    const city = save.get().location;
    this.building = port3d.stale(city);   // iné mesto alebo počasie: najprv sa za oponou postaví
    this.world = world;
    this.overlay = overlay;
    this.busy = this.building;
    this.zooming = false;
    this.rec = rec;
    this.trip = null;
    this.construction = null;   // režim stavania (kladivko), len v meste stavania
    this.foreign = null;        // cudzie lietadlo na druhej dráhe, len doma
    this.idle = 0;
    this.said = 0;
    world.hero.show(Math.max(0, data.get('planes').indexOf(economy.activePlane())));
    world.tapPlane = () => this.openMap();
    world.tapHouse = (id) => {
      if (id === 'hangar') this.openHangar();
      else if (id === 'terminal') this.openTerminal();
    };
    world.iconHit = (x, y) => overlay.icon.hit(x, y);
    overlay.setCoins(save.get().coins);
    // Opona skôr ako plátno: staré mesto sa nesmie ani mihnúť.
    if (this.building) overlay.curtain(1, this.curtainColor());
    overlay.show();
    this.game.canvas.style.visibility = 'hidden';
    if (this.building) this.rebuild(city); else this.open();

    const off = port3d.onChange((state) => { if (state !== 'ok') this.scene.start('Map'); });
    const touched = () => {       // po dotyku sa hlas pri nečinnosti zase smie ozvať
      this.idle = 0;
      this.said = 0;
    };
    const resume = () => { world.last = 0; world.perf.settle(); };   // po skrytí čas neposkočí
    overlay.root.addEventListener('pointerdown', touched);
    this.game.events.on('visible', resume);
    this.events.once('shutdown', () => {
      off();
      this.trip?.close();
      this.trip = null;
      try { this.construction?.remove(); } catch (error) { console.warn('[stavby] upratanie', error); }   // pred port3d.release
      this.construction = null;
      this.foreign?.remove();   // ten istý svet používajú aj iné scény
      this.foreign = null;
      hideAlbumButton();
      hideBadge();
      overlay.root.removeEventListener('pointerdown', touched);
      this.game.events.off('visible', resume);
      world.tapPlane = world.tapHouse = world.iconHit = null;
      this.world = null;
      world.play.input.reset();
      overlay.hide();
      port3d.release();
      this.game.canvas.style.visibility = '';
      audio.stopVoice();
    });
    // Pred prvým dotykom môže prehliadač zvuk pozdržať; dohrá sa po ňom.
    // Pri rozrobenom lete a na ceste sa neozýva: posielal by na lietadlo. Cesta má vlastný hlas pri každom príchode.
    if (!greeted) { greeted = true; if (!rec && !trip.step()) audio.play(cfg.voice.key); }
  }

  curtainColor() {
    return fx.fxCfg().transition?.color || [0, 0, 0];
  }

  open() {
    this.building = false;
    this.world.wake();   // po stavbe neposkočí čas a kvalita sa neznižuje
    try { this.trimmed = port3d.tidy(); } catch (error) { console.warn('[stavby] poistka rozpočtu', error); }
    this.frame(this.time.now);
    // Až po prvej snímke: vtedy je skryté všetko, čo sa nekreslí, a poistka ráta správne. Opona ešte stojí.
    this.visitor(() => {
      this.foreign = createForeign({ scene: this, world: this.world, kit: port3d.buildKit() });
      this.foreign?.update(0);
    });
    this.trip = openTrip({ scene: this, overlay: this.overlay, leave: () => this.leave() });
    if (album3d.ready()) showAlbumButton(this.overlay.root, data.get('icons'), album3d.config().album.button, () => this.openAlbum());
    showBadge(this.overlay.root, this.cfg.hud.badge, pilot.badge(save.get().pilot, data.get('economy').pilot));
    try {
      this.construction = createBuildMode({ scene: this, world: this.world, overlay: this.overlay, kit: port3d.buildKit() });
    } catch (error) { console.warn('[stavby] bez stavania', error); }
    if (this.trip) audio.play(this.trip.voice);
    this.openCurtain();
  }

  // Chvíľa počká, aby sa opona stihla nakresliť; stavba potom trvá zlomok sekundy.
  rebuild(city) {
    this.world.locked = true;
    this.time.delayedCall(60, () => {
      try {
        port3d.setPlace(city);
      } catch (error) {
        port3d.fail(error);   // onChange prepne na mapu
        return;
      }
      this.busy = false;
      this.open();
    });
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

  // Odchod tlačidlom cesty: ostatné ťuky už neplatia.
  leave() {
    if (this.busy) return false;
    this.busy = this.world.locked = true;
    return true;
  }

  // Kamera sa plynulo priblíži k lietadlu a otvorí sa mapa.
  openMap() {
    if (this.busy) return;
    this.busy = true;
    this.zooming = true;
    this.trip?.close();
    const { world } = this, z = this.cfg.zoom, h = world.hero;
    world.locked = true;
    world.rig.focus({ x: h.pos.x, y: 3, z: h.pos.z - h.cur.mid, dist: z.dist + h.cur.P.length * z.lengthK, pitch: z.pitch });
    this.time.delayedCall(z.ms, () => fx.go(this, globe.picker()));
  }

  openHangar() {
    if (this.busy) return;
    this.busy = true;
    this.world.locked = true;
    this.time.delayedCall(this.cfg.hangarDelayMs, () => fx.go(this, 'Hangar'));
  }

  openAlbum() {
    if (this.busy) return;
    this.busy = true;
    this.world.locked = true;
    this.time.delayedCall(this.cfg.hangarDelayMs, () => fx.go(this, 'Album'));
  }

  // Terminál poskočí a potom pokračuje rozrobený let, bez neho mapa.
  openTerminal() {
    if (this.busy) return;
    this.busy = true;
    this.world.locked = true;
    const next = this.rec ? resumeFlight(this.rec) : [globe.picker()];
    this.time.delayedCall(this.cfg.terminalDelayMs, () => fx.go(this, ...next));
  }

  // Ikona cestujúcich nad terminálom; počas približovania k lietadlu je skrytá.
  placeIcon() {
    const { icon } = this.overlay;
    const a = this.cfg.hud.pending.anchor, t = this.world.place?.terminal;
    const at = { ...a, y: t?.iconY ?? a.y, z: t?.icon?.z ?? a.z };   // nad vyšším terminálom (K2), nad ikonou na streche (N1)
    const spot = this.rec && !this.zooming && !this.construction?.active && this.world.play.iconSpot(at);
    if (spot) icon.place(spot.tip, spot.avoid, [albumButtonBox(), badgeBox(), this.construction?.box()]); else icon.hide();
  }

  /** Kde je na obrazovke lietadlo (testovací robot); null, kým sa naň nedá ťuknúť. */
  planePoint() {
    if (this.busy || !this.world) return null;
    const h = this.world.hero;
    const p = h.pos.clone();
    p.y += 2;
    return this.world.play.project(p);
  }

  frame(time) {
    try {
      if (this.world.frame(time)) this.placeIcon();
    } catch (error) {
      port3d.fail(error);
    }
  }

  // Cudzie lietadlo je len ozdoba: keď zlyhá, zmizne a letisko beží ďalej.
  visitor(step) {
    try { step(); } catch (error) {
      console.warn('[cudzie lietadlo] bez neho', error);
      this.foreign?.remove();
      this.foreign = null;
    }
  }

  update(time, delta) {
    if (!this.world || this.building || !port3d.ready()) return;
    try { this.construction?.update(Math.min(0.05, delta / 1000)); } catch (error) {
      console.warn('[stavby] režim stavania zlyhal', error);
      this.construction.close();
    }
    this.visitor(() => this.foreign?.update(Math.min(50, delta)));
    this.frame(time);
    const v = this.cfg.voice;
    if (this.busy || this.rec || this.said >= v.repeats) return;
    this.idle += delta;
    if (this.idle < v.idleMs) return;
    this.idle = 0;
    this.said += 1;
    audio.play(this.trip ? this.trip.voice : v.key);
  }
}
