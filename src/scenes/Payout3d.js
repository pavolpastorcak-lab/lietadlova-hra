// Výplata na 3D letisku (H2): dve kôpky mincí pri lietadle, ťuk = mince letia do počítadla. Mince už zapísal Payout,
// ktorý sem presmeroval (rules.enter); táto scéna len ukazuje. Bez 3D, po chybe a strate grafiky pokračuje plochá
// výplata s tým, čo ešte nebolo zozbierané.
import * as data from '../systems/data.js';
import * as save from '../systems/save.js';
import * as audio from '../systems/audio.js';
import * as economy from '../systems/economy.js';
import * as arrival from '../systems/arrival.js';
import { lookOf } from '../systems/skyClock.js';
import * as daytime from '../ui/daytime.js';
import * as fx from '../ui/fx.js';
import { createCoins, frame } from '../ui/hudParts.js';
import { bonusChip, hudText } from '../ui/arrivalText.js';
import { createCard } from '../ui/payoutCard.js';
import { createBadge } from '../ui/pilotBadge.js';
import * as pilot from '../systems/pilot.js';
import * as rules from './payout/rules.js';
import { createQueue } from './payout/queue.js';
import { borrow, drawn, frameStep, planeIndex, resized, reveal } from './arrival/borrow.js';
import { inBox } from '../three/boarding/math.js';
import * as math from '../three/arrival/math.js';
import { createStage } from '../three/arrival/stage.js';
import { createCoins3d } from '../three/arrival/coins.js';
import { compiled } from '../three/compiled.js';

export default class Payout3d extends Phaser.Scene {
  constructor() { super('Payout3d'); }

  create(init) {
    const result = init.carry?.result;
    delete init.carry;
    this.args = init;
    if (!result) { this.scene.start('Payout', init); return; }
    this.cfg = arrival.config();
    this.before = result.before;
    this.pay = result.pay;
    this.leg = result.leg;
    this.souvenir = result.souvenir;   // návšteva mesta { city, n } alebo null
    this.pilot = result.pilot;         // postup úrovne pilota z tohto letu alebo null
    this.list = rules.piles(result.pay);
    this.sum = rules.tally(result.before, this.list);
    this.taken = new Set();
    this.coins = this.counter = this.card = this.badge = this.trimmed = this.show = this.chip = null;
    this.numbers = new Map();
    audio.preload(['sfx_coins', 'pay_time']);
    borrow(this, {
      city: save.get().location, open: (visit) => this.open(visit), fail: arrival.fail,
      cleanup: () => {
        this.coins?.dispose();
        this.counter?.node.remove();
        this.card?.remove();
        this.badge?.remove();
        this.show?.dispose();
        this.show = null;
        this.numbers.forEach((n) => n.remove());
        this.chip?.remove();
        this.coins = this.counter = this.chip = null;
      },
    });
    this.touch.on('tap', (pt) => this.tap(pt));
  }

  async open(visit) {
    const { world, args, cfg } = this;
    const index = planeIndex(economy.activePlane().id);
    this.stage = createStage(world, cfg, {
      index, sky: args.skyTo, time: args.from && args.to ? daytime.timeOf(args.from, args.to) : undefined,
    });
    this.stage.enter();
    this.P = world.hero.planes[index].P;
    this.card = createCard(this.layer.root, cfg.card, this.leg, economy.activePlane().id);   // M3: čas a rýchlosť letu
    // Pod kartou mince letia plochšie, aby sa za ňu neschovávali.
    this.coins = createCoins3d(world.scene, this.card ? { ...cfg, coins: { ...cfg.coins, arc: cfg.card.coinArc } } : cfg);
    this.spots = new Map();
    const stand = data.get('port/layout').stand, t = cfg.text;
    for (const p of this.list) {
      const spots = math.pileCoins(this.P, stand, cfg, p.id === 'base' ? -1 : 1, rules.coinsIn(p.amount));
      this.spots.set(p.id, spots);
      this.coins.add(p.id, spots);
      this.numbers.set(p.id, hudText(this.layer.root, String(p.amount), { size: t.number, color: t.color, stroke: t.stroke, strokeW: t.strokeW }));
    }
    // Bonus za stavby je v kôpke prepitného: nad jej číslom domček a „+N“.
    if (this.pay.build > 0 && this.numbers.has('tip')) this.chip = bonusChip(this.layer.root, data.get('icons'), this.pay.build);
    this.counter = createCoins(this.layer.root, data.get('icons'));
    this.counter.set(this.sum.shown);
    this.badge = createBadge(this.layer.root, data.get('port/game').hud.badge);   // stav pred letom, po otvorení sa posunie
    this.badge.set(this.level(this.pilot?.from));
    this.show = createQueue(this, this.souvenir, this.pilot);   // suvenír a nová úroveň; pred meraním rozpočtu
    this.aim();
    this.stage.run((dt) => this.animate(dt));
    await compiled(world.renderer, world.scene, world.rig.cam);
    if (this.visit !== visit) return;
    this.animate(0);
    this.trimmed = this.stage.trim();
    reveal(this);
    // Hlas o lete počká, kým zaznie meno suveníru (jeden kanál hlasu). Ak sú vtedy už mince pozbierané,
    // scéna len čaká na odchod a veta by zaznela useknutá, preto sa nepustí.
    const talk = this.card ? () => audio.play('pay_time') : null;
    this.card?.spin();
    // Pri novej úrovni krúžok najprv dobehne po plný so starým číslom, nové naskočí v oslave.
    this.badge?.set(this.show?.rising ? { ...this.level(this.pilot.from), part: 1 } : this.level(), true);
    if (this.show) this.show.start(() => { if (this.taken.size < this.list.length) talk?.(); }); else talk?.();
    if (!this.list.length) this.finish();
  }

  // Odznak pre stav pred letom (from) alebo dnešný.
  level(from) { return pilot.badge(from || save.get().pilot, data.get('economy').pilot); }

  // Záber, plochy na ťuk, čísla a počítadlo pre túto veľkosť okna.
  aim() {
    const w = innerWidth, h = innerHeight, f = frame(), c = data.get('icons').counter;
    this.size = `${w}x${h}`;
    this.shot = math.coinShot(this.P, data.get('port/layout').stand, this.cfg, this.world.rig.cam.fov, w, h);
    this.stage.look(this.shot);
    this.zones = new Map();
    for (const [id, spots] of this.spots) {
      this.zones.set(id, math.pileZone(this.shot, spots, this.cfg, w, h));
      const at = math.project(this.shot, math.numberPoint(spots, this.cfg), w, h);
      const x = (at.x - f.x) / f.k, y = (at.y - f.y) / f.k - this.cfg.text.number / 2;
      this.numbers.get(id)?.place(x, y);
      if (id === 'tip') this.chip?.place(x, y - this.cfg.text.number * 1.15);   // nad číslom, pod ním sú mince
    }
    this.counter.place();
    this.card?.place();
    this.badge?.place(true);
    this.show?.place();
    // Kam mince letia: ikona mince v počítadle, o kus bližšie ku kamere než kôpky.
    this.target = math.atScreen(this.shot, c.x + c.coinX, c.y + c.h / 2, this.shot.dist * this.cfg.coins.depth, w, h);
  }

  animate(dt) {
    if (resized(this)) this.aim();
    this.clock = (this.clock || 0) + dt;
    const up = [0, 1, 0];
    this.coins.update(dt, this.clock, this.target, up);
    this.show?.update();
  }

  tap(pt) {
    if (!this.live) return;
    const p = this.list.find((q) => !this.taken.has(q.id) && inBox(this.zones.get(q.id), pt.x, pt.y));
    if (p) this.take(p);
    else if (this.taken.size === this.list.length) this.show?.skip();
  }

  // Mince letia po jednej, zvyšok sumy sa pripočíta číslom; súčet = p.amount presne.
  take(p) {
    const C = fx.fxCfg().coinFly, total = Math.max(1, Math.min(C.max, p.amount));
    this.taken.add(p.id);
    audio.play('sfx_coins');
    this.numbers.get(p.id)?.remove();
    this.numbers.delete(p.id);
    if (p.id === 'tip') { this.chip?.remove(); this.chip = null; }
    let landed = 0;
    this.coins.take(p.id, total, C, () => {
      this.counter.set(this.sum.add(rules.part(p.amount, landed, total)));
      this.counter.icon.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], 160);
      if (++landed < total || !this.sum.landed()) return;
      this.counter.set(this.sum.shown);   // záruka presného čísla
      this.finish();
    });
  }

  // Mince sú doma; so suveníru sa odíde, až keď doletí do albumu.
  finish() {
    const go = () => fx.leave(this, rules.nextScene, undefined);
    this.time.delayedCall(rules.NEXT_MS, () => (this.show ? this.show.whenDone(go) : go()));
  }

  /** Plochá výplata so zvyškom: už zapísané mince sa nezapisujú znova. */
  bail() {
    if (this.gone) return;
    this.gone = true;
    this.live = false;
    if (fx.resume(this)) return;
    const gone = (id) => (this.taken.has(id) ? this.pay[id] : 0);
    const pay = { ...this.pay, base: this.pay.base - gone('base'), tip: this.pay.tip - gone('tip') };
    const result = { before: this.before + gone('base') + gone('tip'), pay, souvenir: this.souvenir, pilot: this.pilot };
    this.scene.start('Payout', { ...this.args, carry: { only2d: true, result } });
  }

  update(t) { frameStep(this, t); }

  /** Pre robota: kôpky s plochami v herných px, číslo v počítadle a koľko sa kreslí. */
  robotState() {
    if (!this.live) return { ready: false };
    return {
      ready: true, piles: this.list.map((p) => ({ id: p.id, amount: p.amount, taken: this.taken.has(p.id), ...this.zones.get(p.id) })),
      counter: Number(this.counter.num.textContent), before: this.before,
      day: { pos: this.world.day.pos, look: lookOf(this.world.day.pos) },
      drawn: drawn(this.world), trimmed: this.trimmed, plane: this.P.id,
      card: this.card && { ...this.card.info, box: this.card.box() },
      show: this.show?.state() || null, badge: this.badge && { ...this.badge.state, box: this.badge.box() },
    };
  }

  // Volá fx.go pri odchode: opona cez 3D (kamera Phasera ho nezakryje).
  closeCurtain(ms, color, done) { fx.closeCurtain(this, ms, color, done); }
}
