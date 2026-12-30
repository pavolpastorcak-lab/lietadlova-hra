import { createInput } from '../systems/input.js';
import * as data from '../systems/data.js';
import { addHome } from '../ui/home.js';
import * as audio from '../systems/audio.js';
import * as fx from '../ui/fx.js';
import { coinFly } from '../ui/fx-particles.js';
import { makeCoin, addCoinCounter } from '../ui/coins.js';
import { addIcon, textStyle } from '../ui/icons.js';
import * as rules from './payout/rules.js';
import * as arrival from '../systems/arrival.js';
import * as port3d from '../systems/port3d.js';

// Výplata: kôpka za cestujúcich (základ) a kôpka prepitného. Ťuk = mince do počítadla.
// Mince sa uložia hneď pri vstupe (nič sa nestratí ani pri odchode cez domov),
// ťuk na kôpku len zobrazí pripočítanie. Po zozbieraní oboch → Hangar, na zastávke cesty → letisko.
// Let sa platí zo save (trip.due), nie z argumentov: sem vedie aj domov či zavretie hry pred výplatou.
// Pri funkčnom 3D tu prebehne len zápis a kôpky ukáže Payout3d na letisku; prázdna výplata len preblikne tu.
export default class Payout extends Phaser.Scene {
  constructor() { super('Payout'); }

  create(args) {
    const carry = args?.carry || {};
    if (args) delete args.carry;
    const { before, pay, leg, souvenir, pilot } = carry.result || rules.enter(args);   // jediný zápis (po poruche 3D už prebehol)
    if (!carry.only2d && arrival.ready() && rules.piles(pay).length) {
      port3d.get().overlay.curtain(1, fx.curtainColor());
      this.scene.start('Payout3d', { ...args, carry: { result: { before, pay, leg, souvenir, pilot } } });
      return;
    }
    this.cameras.main.setBackgroundColor('#fff3d6');
    audio.init(data.get('voice'));
    audio.preload(['sfx_coins']);

    const input = createInput(this);
    addHome(this, input);
    const counter = addCoinCounter(this, before);

    const list = rules.piles(pay), sum = rules.tally(before, list);
    const finish = () => this.time.delayedCall(rules.NEXT_MS, () => fx.go(this, rules.nextScene()));
    if (!list.length) finish();

    list.forEach((p) => {
      const x = p.id === 'base' ? 420 : 860, y = 450;
      const c = this.add.container(x, y);
      const n = rules.coinsIn(p.amount);
      for (let i = 0; i < n; i++) {
        c.add(makeCoin(this, (i % 3 - 1) * 46 + (i % 2) * 10, 40 - Math.floor(i / 3) * 30, 36));
      }
      c.add(this.add.text(0, 110, String(p.amount), textStyle(64)).setOrigin(0.5));
      if (p.id === 'tip' && pay.build > 0) {   // bonus za stavby: domček a „+N“
        c.add([addIcon(this, 'house', -34, 176, { w: 48 }), this.add.text(30, 176, `+${pay.build}`, textStyle(44)).setOrigin(0.5)]);
      }
      this.tweens.add({ targets: c, scale: 1.08, duration: 600, yoyo: true, repeat: -1 });
      let taken = false;
      input.onTapIn(input.hitZone(x, y + 40, 260, 300), () => {
        if (taken) return;
        taken = true;
        audio.play('sfx_coins');
        this.tweens.killTweensOf(c);
        c.destroy();
        // mince letia po jednej (max 12), zvyšok sa pripočíta číslom; súčet = p.amount presne
        coinFly(this, x, y + 40, counter.icon, p.amount, (i, flying) => {
          counter.set(sum.add(rules.part(p.amount, i, flying)));
          counter.tick();
        }, () => {
          if (!sum.landed()) return;
          counter.set(sum.shown);   // záruka presného čísla
          finish();
        });
      });
    });
  }
}
