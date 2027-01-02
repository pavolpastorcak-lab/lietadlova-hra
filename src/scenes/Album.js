// Album suvenírov (S1): poličky z data/souvenirs.json na stranách (listuje šípka alebo prst, N2), získané figúrky v kove svojho stupňa, ostatné ako tiene
// s vlajkou. Ťuk na získanú ju zväčší (dá sa otáčať prstom) a povie meno, ťuk na tieň ním zatrasie. Domček = letisko.
// Vpravo od poličiek s ozdobami za prvú návštevu (souvenirs.gifts) je ozdoba alebo jej tieň s vlajkou mesta.
// Kreslí sa vykresľovačom letiska na jeho plátne (svet je zamknutý), vlajky a hviezdičky sú HTML nad ním.
import * as data from '../systems/data.js';
import * as save from '../systems/save.js';
import * as economy from '../systems/economy.js';
import * as audio from '../systems/audio.js';
import * as album from '../systems/album.js';
import * as album3d from '../systems/album3d.js';
import * as port3d from '../systems/port3d.js';
import * as hall from '../systems/hall.js';
import * as fx from '../ui/fx.js';
import { createInput } from '../systems/input.js';
import { hallLayer } from '../ui/hall/layer.js';
import { add, frame } from '../ui/hudParts.js';
import { renderFlag } from '../ui/flagPaint.js';
import { dots, sparkles, stars } from '../ui/albumMarks.js';
import { albumView } from '../three/souvenirs/shelves.js';
import { arrows, hit } from '../three/souvenirs/math.js';
import { drawArrows } from '../ui/albumArrows.js';
import { decorCount } from '../ui/decorCount.js';
import { compiled } from '../three/compiled.js';
import { MIN_FRAME } from '../three/perf.js';

const SMILE = 60;      // vrstva je spoločná s halou: šírku smajlíka berie z jej dát
const WIGGLE_S = 0.6;
const BIG = { x: 390, y: 110, w: 500, h: 500 };   // zväčšená figúrka: ťuk do nej zopakuje meno

export default class Album extends Phaser.Scene {
  constructor() { super('Album'); }

  create() {
    this.live = this.gone = this.busy = false;
    this.view = this.marks = this.shake = this.leaving = this.next = null;
    this.asking = this.telling = false;
    this.said = [];
    const { world, overlay } = port3d.get();
    Object.assign(this, { world, overlay });
    const visit = this.visit = {};
    overlay.curtain(1, fx.curtainColor());
    overlay.forGlobe(true);
    overlay.icon.hide();
    overlay.show();
    this.game.canvas.style.visibility = 'hidden';
    world.locked = true;

    const emitter = new Phaser.Events.EventEmitter();
    this.touch = createInput({ input: emitter, events: this.events, time: this.time });
    this.layer = hallLayer(data.get('icons'), hall.config()?.hall.smile || SMILE);
    this.layer.show({ emitter, onHome: () => this.leave() });
    this.labels = add(this.layer.root, 'div', {}, { position: 'absolute', inset: '0', pointerEvents: 'none' });
    audio.init(data.get('voice'));

    const off = port3d.onChange((state) => { if (state !== 'ok') this.bail(); });
    const visible = () => { this.last = 0; };
    this.game.events.on('visible', visible);
    this.events.once('shutdown', () => {
      off();
      this.game.events.off('visible', visible);
      this.live = false;
      this.visit = null;
      this.layer.hide();
      this.labels.remove();
      this.view?.dispose();
      this.view = null;
      overlay.forGlobe(false);
      overlay.hide();
      this.game.canvas.style.visibility = '';
      audio.stopVoice();
    });

    // Stavba chvíľu trvá, preto za oponou.
    this.time.delayedCall(60, () => {
      if (this.visit !== visit) return;
      this.open(visit).catch((error) => { album3d.fail(error); if (this.visit === visit) this.bail(); });
    });
  }

  async open(visit) {
    const cfg = this.cfg = album3d.config(), S = cfg.souvenirs, owned = save.get().album;
    this.tiers = {};
    for (const c of S.collections) for (const city of c.cities) this.tiers[city] = album.cityTier(owned, city, album.tiersOf(S, city));
    this.lit = Object.fromEntries(S.collections.map((c) => [c.id, album.shelfTier(owned, c.cities, c.tiers || S.tiers)]));
    const stock = save.get().decor;
    this.decor = data.get('economy').pilot.decor.filter((id) => cfg.decor[id]).map((id) => ({ id, n: stock[id] || 0, recipe: cfg.decor[id] }));
    this.gifts = Object.fromEntries(Object.entries(S.gifts || {}).filter(([, id]) => cfg.decor[id])
      .map(([city, id]) => [city, { id, n: stock[id] || 0, recipe: cfg.decor[id] }]));
    const view = albumView({ cfg: cfg.album, souvenirs: S, models: cfg.models }, this.tiers, this.lit, this.decor, this.gifts);
    this.view = view;
    this.world.perf.low = Infinity;   // ?fps=1 od tejto chvíle meria album
    this.touch.on('tap', (pt) => this.tap(pt));
    this.touch.on('dragStart', (p) => { this.drag = { x: p.x, yaw: this.yaw }; });
    this.touch.on('drag', (p) => { if (this.drag && this.view.open) this.yaw = this.drag.yaw + (p.x - this.drag.x) * cfg.album.sheet.detail.drag; });
    this.touch.on('dragEnd', (p) => {   // potiahnutie po stránke listuje, vo zväčšenej figúrke len otáča
      const dx = this.drag && !this.view.open ? p.x - this.drag.x : 0;
      this.drag = null;
      if (Math.abs(dx) >= cfg.album.sheet.arrow.swipe) this.turnPage(dx < 0 ? 1 : -1);
    });
    this.yaw = this.last = 0;
    this.drag = null;
    this.aim();
    await compiled(this.world.renderer, view.scene, view.camera);
    if (this.visit !== visit) return;
    this.live = true;
    this.draw();
    fx.openCurtain(this);
    this.say('alb_open');
  }

  say(key) {
    this.said.push(key);
    return audio.play(key);
  }

  aim() {
    this.size = `${innerWidth}x${innerHeight}`;
    this.view.aim(innerWidth, innerHeight, frame());
    this.draw2d();
  }

  arrows() { return arrows(this.cfg.album, this.view.page, this.view.pages); }

  turnPage(dir) {
    if (!this.live || this.busy) return;
    if (this.shake) this.view.wiggle(this.shake.city, 1);   // tieň nesmie ostať vychýlený
    if (!this.view.setPage(this.view.page + dir)) return;
    this.shake = null;
    audio.play('sfx_star');
    this.draw2d();
  }

  // Vlajky a hviezdičky nad plátnom: pod poličkami, alebo pri zväčšenej figúrke.
  draw2d() {
    const root = this.labels, f = frame(), S = this.cfg.album.sheet, flags = data.get('flags').flags;
    const places = data.get('destinations'), city = this.view.open;
    const css = (x, y) => [f.x + x * f.k, f.y + y * f.k];
    root.replaceChildren();
    const flag = (id, x, y, width) => {
      const def = flags[places.find((d) => d.id === id)?.flag];
      if (!def) return;
      const picture = renderFlag(def, Math.round(width * Math.max(2, devicePixelRatio || 1)), { wave: false, shadow: false });
      const [cx, cy] = css(x, y), w = width * f.k;
      Object.assign(picture.style, { position: 'absolute', width: `${w}px`, left: `${cx - w / 2}px`, top: `${cy - (w * picture.height) / picture.width / 2}px` });
      root.appendChild(picture);
    };
    if (city) {
      const D = S.detail, tier = this.tiers[city], next = album.dots(album.count(save.get().album, city), album.tiersOf(this.cfg.souvenirs, city), tier);
      flag(city, D.x - 130, D.marks, 100);
      stars(root, tier, ...css(D.x + 20, D.marks), 54 * f.k);
      if (next) dots(root, next.have, next.need, ...css(D.x + 20, D.marks + 56), 26 * f.k);
      if (tier === 3) {
        const [x, y] = css(BIG.x, BIG.y);
        sparkles(root, { x, y, w: BIG.w * f.k, h: BIG.h * f.k }, 44 * f.k);
      }
      return;
    }
    drawArrows(root, data.get('icons'), this.arrows(), f);
    for (const cell of this.view.cells) {
      const tier = this.tiers[cell.city], mid = cell.x + cell.w / 2, y = cell.y + cell.mark, k = cell.k;
      flag(cell.city, tier ? mid - 30 * k : mid, y, cell.flag);
      if (tier) stars(root, tier, ...css(mid + 24 * k, y), 20 * k * f.k);
    }
    for (const g of this.view.slots) flag(g.city, g.x + g.w / 2, g.y + g.mark, g.flag);
    // Koľko kusov ozdoby má (od dvoch).
    this.view.garden?.cells.forEach((cell, i) => {
      if (this.decor[i].n < 2) return;
      const low = cell.y + cell.h >= this.view.garden.box.y + this.view.garden.box.h;   // spodný rad vyššie, nech sa nedotýka okraja
      decorCount(root, this.decor[i].n, ...css(cell.x + cell.w / 2, cell.y + cell.h - (low ? 20 : 13)), f.k);
    });
  }

  tap(pt) {
    if (!this.live || this.busy) return;
    const city = this.view.open;
    if (city) {
      if (hit(BIG, pt.x, pt.y)) { this.say(`sou_${city}`); return; }
      this.view.close();
      this.draw2d();
      return;
    }
    const arrow = this.arrows().find((a) => hit(a, pt.x, pt.y));
    if (arrow) { this.turnPage(arrow.dir); return; }
    const cell = this.view.cells.find((c) => hit(c, pt.x, pt.y));
    if (!cell) {
      const slot = this.view.slots.find((c) => hit(c, pt.x, pt.y));
      if (slot) {
        if (this.gifts[slot.city].n) this.tell(); else this.miss(`deco:${slot.id}`, 'alb_missing');
        return;
      }
      // Celá polička ozdôb je jeden ťuk.
      if (this.view.garden && hit(this.view.garden.box, pt.x, pt.y)) this.tell();
      return;
    }
    const tier = this.tiers[cell.city];
    if (tier) {
      this.yaw = this.cfg.album.view.yaw * (Math.PI / 180);
      this.view.detail(cell.city, tier);
      audio.play('sfx_star');
      this.say(`sou_${cell.city}`);
      this.draw2d();
      return;
    }
    const to = data.destination(cell.city);   // Maldivy: sľub „musíme tam doletieť“ by nebol pravda
    this.miss(cell.city, to?.needs ? economy.needVoice(to) : 'alb_missing');
  }

  // Ozdoba, ktorú dieťa má (alebo polička ozdôb): povie, čo to je. Hlas sa pri opakovaných ťukoch neprekrýva.
  tell() {
    if (this.telling) return;
    this.telling = true;
    audio.play('sfx_star');
    this.say('deco_open').then(() => { this.telling = false; });
  }

  // Tieň zatrasie a povie, ako ho získať.
  miss(key, voice) {
    this.shake = { city: key, t: 0 };
    if (this.asking || !voice) return;
    this.asking = true;
    this.say(voice).then(() => { this.asking = false; });
  }

  leave() {
    if (this.busy) return;
    this.busy = true;
    fx.leave(this, () => port3d.homeScene());
  }

  bail() {
    if (this.gone) return;
    this.gone = true;
    this.live = false;
    if (fx.resume(this)) return;
    this.scene.start(port3d.homeScene());
  }

  update(t) {
    if (!this.live) return;
    const ms = this.last ? t - this.last : 16;
    if (this.last && ms < MIN_FRAME) return;
    this.last = t;
    const dt = Math.min(0.05, ms / 1000);
    if (`${innerWidth}x${innerHeight}` !== this.size) this.aim();
    if (this.view.open && !this.drag) this.yaw += (dt * Math.PI * 2) / this.cfg.album.sheet.detail.spinSec;
    this.view.turn(this.yaw);
    if (this.shake) {
      this.shake.t += dt / WIGGLE_S;
      this.view.wiggle(this.shake.city, Math.min(1, this.shake.t));
      if (this.shake.t >= 1) this.shake = null;
    }
    this.draw();
    this.world.perf.tick(ms, true);
  }

  draw() {
    this.world.renderer.render(this.view.scene, this.view.camera);
    this.drawn = { ...this.world.renderer.info.render };
  }

  /** Pre robota: bunky so stupňom (herné px), otvorený detail, hlasy a koľko sa kreslí. */
  robotState() {
    if (!this.live) return { ready: false };
    const mem = this.world.renderer.info.memory;
    return {
      ready: true, busy: this.busy, open: this.view.open, yaw: this.yaw, said: [...this.said], shaking: this.shake?.city || null,
      cells: this.view.cells.map((c) => ({ city: c.city, tier: this.tiers[c.city], x: c.x + c.w / 2, y: c.y + c.h / 2, w: c.w, h: c.h })),
      lit: this.lit, tops: this.view.boardTops(), page: this.view.page, pages: this.view.pages,
      arrows: this.arrows().map((a) => ({ dir: a.dir, x: a.x + a.w / 2, y: a.y + a.h / 2, size: a.w })),
      shelves: this.view.shelves.map((s) => ({ id: s.id, x: s.x - 8, y: s.y, w: s.w + 16, h: s.h })),
      gifts: this.view.slots.map((g) => ({ city: g.city, id: g.id, n: this.gifts[g.city].n, x: g.x + g.w / 2, y: g.y + g.h / 2, w: g.w, h: g.h })),
      decor: this.view.garden && { box: this.view.garden.box, cells: this.view.garden.cells.map((c, i) => ({ id: c.id, n: this.decor[i].n })) },
      drawn: { calls: this.drawn.calls, triangles: this.drawn.triangles, geometries: mem.geometries, textures: mem.textures },
    };
  }

  // Volá fx.go pri odchode: opona cez 3D (kamera Phasera ho nezakryje).
  closeCurtain(ms, color, done) { fx.closeCurtain(this, ms, color, done); }
}
