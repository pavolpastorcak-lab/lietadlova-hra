import { createInput } from '../systems/input.js';
import * as data from '../systems/data.js';
import * as audio from '../systems/audio.js';
import * as trip from '../systems/trip.js';
import { addHome } from '../ui/home.js';
import * as fx from '../ui/fx.js';
import { addSprite, role } from '../systems/sprites.js';
import { desaturate, addVeil } from '../ui/haze.js';
import * as daytime from '../ui/daytime.js';
import { lookOf } from '../systems/skyClock.js';
import * as weather from '../systems/weather.js';
import { createWeatherFx } from '../ui/weatherFx.js';
import { drawBackdrop } from './landing/backdrop.js';
import { startQuiz, quizCfg, FLAG_DEPTH } from './landing/quiz.js';
import { bigFlag, hasFlag } from '../ui/flags.js';
import { showCountryName, belowY } from './landing/countryName.js';
import * as arrival from '../systems/arrival.js';
import * as port3d from '../systems/port3d.js';

// Pristátie: počasie v cieli, vlajka a hlas `land_<id>` (chýba = ticho).
// Ťuk na vlajku → výplata. Pri funkčnom 3D tu prebehne len zápis pristátia a vlajky ukáže Landing3d na letisku.
export default class Landing extends Phaser.Scene {
  constructor() { super('Landing'); }

  create(args) {
    const carry = args?.carry || {};
    if (args) delete args.carry;
    this.wx = null;
    const dest = data.destination(args && args.to);
    if (args && !carry.only2d) trip.land(args);   // lietadlo pristálo: poloha, palivo a dlh za let jedným zápisom (vyplatí ho Payout)
    if (!carry.only2d && arrival.ready() && dest && hasFlag(dest.flag)) {
      port3d.get().overlay.curtain(1, fx.curtainColor());
      this.scene.start('Landing3d', { ...args });
      return;
    }
    const wx = weather.at(dest && dest.id);   // rovnaké počasie a čas dňa ako pristátie
    // Svetlo z 3D letu, inak čas trasy (R2d): len pozadie a závoj.
    const time = args?.skyTo !== undefined ? lookOf(args.skyTo) : daytime.timeOf(args?.from, args?.to);
    if (wx === 'sun' && time !== 'night') this.sunny(time);
    else drawBackdrop(this, wx, time);   // dážď, sneh, noc: bez slnka

    const input = createInput(this);
    addHome(this, input);
    audio.init(data.get('voice'));
    const bd = fx.fxCfg().weather.backdrop;   // kvapky a vločky za vlajkami, závoj netreba (obloha je už zatiahnutá)
    this.wx = createWeatherFx(this, { rain: wx === 'rain' ? 1 : 0, snow: wx === 'snow' ? 1 : 0, veil: false,
      dropDepth: bd.precipDepth, flakeDepth: bd.precipDepth, volume: bd.rainVolume });
    if (dest && dest.id !== 'bts' && quizCfg() && hasFlag(dest.flag)) {   // chýba kresba vlajky → bez kvízu (ako Bratislava)
      startQuiz(this, input, dest, (quizFirstTry) => fx.go(this, 'Payout', { ...args, quizFirstTry }), carry.missed);
      return;
    }

    const flag = addSprite(this, bigFlag(this, dest && dest.flag), 640, 380, { w: 256 }) || this.add.rectangle(640, 380, 256, 192, 0x999999).setStrokeStyle(8, 0xffffff);
    flag.setDepth(FLAG_DEPTH);
    const base = flag.scale;
    this.tweens.add({ targets: flag, scale: base * 1.08, duration: 700, yoyo: true, repeat: -1 });
    const gap = ((data.get('airport').landing || {}).countryText || {}).gap || 24;
    showCountryName(this, dest, 640, belowY(flag, gap) + (flag.displayHeight * 0.08) / 2);
    input.onTapIn(input.hitZone(640, 380, 256, 192), () => fx.go(this, 'Payout', args));
    if (dest) audio.play(weather.landVoice(dest.id));
  }

  update(time, delta) {
    this.wx?.update(delta / 1000);   // po presmerovaní do 3D tu počasie nie je
  }

  // Slnečný deň a podvečer: obrázok s namaľovaným slnkom (ako doteraz).
  sunny(time) {
    this.cameras.main.setBackgroundColor(time === 'day' ? '#ffd54f' : daytime.skyHex(time));
    const bg = addSprite(this, role('bgLanding'), 640, 400, { w: 1280 });
    desaturate(bg, 'landing');
    if (time === 'day') addVeil(this, 'landing', 1); else daytime.addScreenVeil(this, time, 1);
    if (!bg) {
      this.add.rectangle(640, 700, 1280, 200, 0x6e7b82);   // dráha
      this.add.circle(1050, 160, 70, 0xfff176).setStrokeStyle(8, 0xffa000);
    }
  }
}
