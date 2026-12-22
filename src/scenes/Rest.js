import { createInput } from '../systems/input.js';
import * as data from '../systems/data.js';
import * as audio from '../systems/audio.js';
import * as rest from '../systems/rest.js';
import * as stats from '../systems/stats.js';
import * as economy from '../systems/economy.js';
import { addPlane } from '../systems/sprites.js';
import { createSky } from '../ui/daytime.js';
import { counterZone } from '../ui/coins.js';
import * as fx from '../ui/fx.js';
import { homeScene } from '../systems/port3d.js';

// Prestávka: noc, hviezdy a spiace lietadlo, bez textu, čísel a odpočítavania. Po uplynutí svitá
// a ťuk na lietadlo vráti na mapu. Rodič ju skončí podržaním tam, kde sú na mape mince.
// Vstup je len zo začiatku Map.create (systems/rest.js). Čísla: data/parent.json → rest.scene.
export default class Rest extends Phaser.Scene {
  constructor() { super('Rest'); }

  create() {
    const cfg = data.get('parent').rest;
    const look = cfg.scene;
    this.look = look;
    this.dawn = false;                          // verejné: po svitaní ťuk na lietadlo pokračuje
    stats.pause(true, Date.now());              // prestávka sa neráta do času hrania

    // Obloha: hotový prechod času dňa (k = 1 noc s hviezdami, k = 0 ranné zore).
    this.sky = createSky(this, { t0: 'dusk', t1: 'night', k: 1, veil: false, starsY: [20, look.groundY - 120], starsDepth: -5 });
    this.drawWorld(look);
    this.addSleeper(look);

    const input = createInput(this);
    input.onTapIn(this.zone, () => {
      if (this.dawn) return this.leave();
      if (performance.now() - this.spoke >= cfg.voiceRepeatMs) this.speak();
    });
    const c = counterZone();
    input.onHoldIn(input.hitZone(c.centerX, c.centerY, c.width, c.height), data.get('parent').holdMs, () => this.leave());

    this.speak();
    this.cameras.main.fadeIn(look.fadeMs, 13, 27, 61);
    this.time.addEvent({ delay: 1000, loop: true, callback: () => this.tick() });
    this.events.once('shutdown', () => { audio.stopVoice(); stats.pause(false, Date.now()); });
    this.tick();
  }

  update(_, delta) { this.sky.update(delta / 1000); }

  // Nie this.time.now: hodiny novej scény sú v create ešte staré a hlas by sa dal zopakovať hneď.
  speak() {
    this.spoke = performance.now();
    audio.play('st_rest');
  }

  // Mesiac, slnko pod obzorom, zem a nočný závoj na nej.
  drawWorld(look) {
    const n = (v) => Number(v), m = look.moon, s = look.sun;
    this.moon = this.add.container(m.x, m.y, [this.add.circle(0, 0, m.r, n(m.color)),
      this.add.circle(-m.r * 0.3, -m.r * 0.2, m.r * 0.2, n(m.spot)), this.add.circle(m.r * 0.3, m.r * 0.3, m.r * 0.14, n(m.spot))]).setDepth(-4);
    this.sun = this.add.circle(s.x, look.groundY + s.r, s.r, n(s.color)).setDepth(-3);
    const h = 800 - look.groundY;
    this.add.rectangle(640, look.groundY + h / 2, 1280, h, n(look.ground)).setDepth(-2);
    this.veil = this.add.rectangle(640, look.groundY + h / 2, 1280, h, n(look.nightVeil), look.nightVeilAlpha).setDepth(-1);
  }

  // Aktívne lietadlo stojí na zemi a pomaly „dýcha". Bez sprite záložný tvar.
  addSleeper(look) {
    const p = look.plane, plane = economy.activePlane();
    let body = addPlane(this, 'side', p.x, 0, p.w, { scaled: true });
    if (body) {
      body.setTint(Number(look.planeTint));
    } else {
      const col = Number(plane.color) || 0x2e7d32;
      body = this.add.container(p.x, 0, [this.add.ellipse(0, 0, p.w, 150, 0xffffff).setStrokeStyle(8, col),
        this.add.triangle(-p.w * 0.4, -80, 0, 90, 80, 90, 0, 0, col)]).setSize(p.w, 180);
    }
    const height = body.displayHeight || body.height;
    this.baseY = look.groundY - height / 2 + p.sink;
    this.plane = body.setY(this.baseY).setDepth(10);
    this.zone = new Phaser.Geom.Rectangle(p.x - p.w / 2, this.baseY - height / 2, p.w, height);
    this.sleep = fx.breathe(this, body, look.breathe);
  }

  tick() {
    if (!this.dawn && rest.remaining(Date.now()) <= 0) this.wake();
  }

  // Svitá: hviezdy zhasnú, vyjde slnko a lietadlo sa zobudí (pohupuje sa a občas poskočí).
  wake() {
    this.dawn = true;
    const look = this.look, ms = look.dawnMs;
    this.tweens.addCounter({ from: 1, to: 0, duration: ms, onUpdate: (t) => this.sky.setK(t.getValue()) });
    this.tweens.add({ targets: [this.veil, this.moon], alpha: 0, duration: ms });
    this.tweens.add({ targets: this.sun, y: look.sun.toY, duration: ms, ease: 'Sine.out' });
    this.sleep.stop();
    if (this.plane.clearTint) this.plane.clearTint();
    fx.sway(this, this.plane);
    fx.hop(this, this.plane, this.baseY);
    this.time.addEvent({ delay: look.hopEveryMs, loop: true, callback: () => fx.hop(this, this.plane, this.baseY) });
  }

  leave() {
    if (this.__going) return;
    rest.end(Date.now());
    fx.go(this, homeScene());
  }
}
