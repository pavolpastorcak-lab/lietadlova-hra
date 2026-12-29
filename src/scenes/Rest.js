import { createInput } from '../systems/input.js';
import * as data from '../systems/data.js';
import * as audio from '../systems/audio.js';
import * as economy from '../systems/economy.js';
import { addPlane } from '../systems/sprites.js';
import { createSky } from '../ui/daytime.js';
import { counterZone } from '../ui/coins.js';
import * as fx from '../ui/fx.js';
import { get as port, homeScene } from '../systems/port3d.js';
import * as rest3d from '../systems/rest3d.js';
import { createRest } from './rest/rules.js';

// Prestávka: noc, hviezdy a spiace lietadlo, bez textu, čísel a odpočítavania. Po uplynutí svitá
// a ťuk na lietadlo vráti domov. Rodič ju skončí podržaním tam, kde sú na mape mince.
// Vstup je len cez rest.check (Port, Globe, Map). S 3D sa sám presmeruje na Rest3d; táto kreslená je náhrada
// (only2d = 3D prestávka vypadla). Pravidlá: rest/rules.js, čísla: data/parent.json → rest.scene.
export default class Rest extends Phaser.Scene {
  constructor() { super('Rest'); }

  create(init) {
    const only2d = init?.only2d, spoke = init?.spoke;
    delete init?.only2d;   // platí len pre túto návštevu
    delete init?.spoke;
    this.sky = this.rules = null;
    if (!only2d && rest3d.ready()) {
      port().overlay.curtain(1, fx.curtainColor());   // medzi dvoma scénami sa nesmie mihnúť prázdne plátno
      this.scene.start('Rest3d');
      return;
    }
    const cfg = data.get('parent').rest;
    const look = cfg.scene;
    this.look = look;
    this.rules = createRest({ cfg, spoke, play: (key) => audio.play(key), onWake: () => this.wake(), onLeave: () => this.leave() });

    // Obloha: hotový prechod času dňa (k = 1 noc s hviezdami, k = 0 ranné zore).
    this.sky = createSky(this, { t0: 'dusk', t1: 'night', k: 1, veil: false, starsY: [20, look.groundY - 120], starsDepth: -5 });
    this.drawWorld(look);
    this.addSleeper(look);

    const input = createInput(this);
    input.onTapIn(this.zone, () => this.rules.tap());
    const c = counterZone();
    input.onHoldIn(input.hitZone(c.centerX, c.centerY, c.width, c.height), data.get('parent').holdMs, () => this.rules.end());

    this.rules.start();
    this.cameras.main.fadeIn(look.fadeMs, 13, 27, 61);
    this.time.addEvent({ delay: 1000, loop: true, callback: () => this.rules.tick() });
    this.events.once('shutdown', () => { audio.stopVoice(); this.rules.stop(); });
    this.rules.tick();
  }

  update(_, delta) { this.sky?.update(delta / 1000); }

  get dawn() { return !!this.rules?.dawn; }   // verejné: po svitaní ťuk na lietadlo pokračuje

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

  // Svitá: hviezdy zhasnú, vyjde slnko a lietadlo sa zobudí (pohupuje sa a občas poskočí).
  wake() {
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

  leave() { fx.go(this, homeScene()); }
}
