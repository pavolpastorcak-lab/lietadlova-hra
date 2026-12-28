import { createInput } from '../systems/input.js';
import * as data from '../systems/data.js';
import * as audio from '../systems/audio.js';
import * as voiceLocal from '../systems/voiceLocal.js';
import { addHome } from '../ui/home.js';
import * as fx from '../ui/fx.js';
import { addPlane } from '../systems/sprites.js';
import { makeLever } from './takeoff/lever.js';
import { engineRate, liftsOff, takeoffSpeed } from './takeoff/rules.js';
import * as daytime from '../ui/daytime.js';
import { addSnowStrip } from '../ui/snow.js';
import { createWeatherFx } from '../ui/weatherFx.js';
import * as weather from '../systems/weather.js';
import * as pending from '../systems/pending.js';
import * as trip from '../systems/trip.js';
import * as flight3d from '../systems/flight3d.js';
import * as port3d from '../systems/port3d.js';

const RUNWAY_Y = 660;          // horný okraj dráhy
const START_X = 200, END_X = 300, END_Y = 400;   // END_* = štart lietadla vo Flight
const MARK_GAP = 220, MARK_SPEED = 1100;         // čiary na dráhe (px/s pri plnej rýchlosti)

// Vzlet zboku: syn ťahá páku plynu nahor, lietadlo sa rozbehne a pri plnom výkone vzlietne → Flight.
// Číselné parametre sú v data/airport.json (takeoff). Nič sa nedá pokaziť, páka ostáva kde ju pustí.
export default class Takeoff extends Phaser.Scene {
  constructor() { super('Takeoff'); }

  create(init) {
    const { only2d, ...args } = init || {};
    delete init?.only2d;   // platí len pre tento vzlet, nie pre ďalšie úseky cesty
    this.wx = this.lever = null;
    if (!only2d && flight3d.takeoffReady()) {   // 3D vzlet; only2d = vypadol, cesta je už zapísaná
      port3d.get().overlay.curtain(1, fx.curtainColor());   // medzi dvoma scénami sa nesmie mihnúť prázdne plátno
      this.scene.start('Takeoff3d', args);
      return;
    }
    this.args = only2d ? args : trip.depart(args);   // cesta so zastávkami sa zapíše skôr, než zmizne odbavenie
    if (!only2d) pending.clear();                    // odlieta sa: rozrobené odbavenie už nie je
    this.cfg = data.get('airport').takeoff;
    this.speed = 0;
    this.throttle = 0;
    this.state = 'roll';    // roll → lift → (Flight)
    this.cameras.main.setBackgroundColor('#87ceeb');
    const routeTime = daytime.timeOf(this.args.from, this.args.to), t = daytime.startTime(routeTime);   // štartuje o stupeň skôr
    daytime.createSky(this, { t0: t, t1: t, k: 1, veil: false });

    const wx = weather.at(this.args.from), snowy = wx === 'snow';   // počasie mesta odletu
    const rainA = wx === 'rain' ? fx.fxCfg().storm.veilAlpha : 0;   // dážď má vlastný závoj: neprikrývame dvakrát

    // Svet (zem, dráha, čiary) sa pri stúpaní posunie dole.
    this.world = this.add.container(0, 0).setDepth(1);
    this.world.add([
      this.add.rectangle(640, 760, 1280, 240, snowy ? Number(fx.fxCfg().weather.snow.ground) : 0x6aa84f),
      this.add.rectangle(640, RUNWAY_Y + 50, 1280, 100, 0x5f6b73),
    ]);
    if (snowy) addSnowStrip(this, this.world, [{ y: 644, h: 16, up: true }, { y: 760, h: 16, up: false }]);
    daytime.addGroundVeil(this, this.world, t, { x: 640, y: 760, w: 1280, h: 240 }, rainA);
    const rain = data.get('airport').landing.rain;   // sivé mraky zdieľa s pristátím; pri stúpaní zmiznú (liftOff)
    this.wx = createWeatherFx(this, { rain: wx === 'rain' ? 1 : 0, snow: snowy ? 1 : 0, clouds: rain.clouds, cloudDepth: rain.cloudDepth });
    this.snow = this.wx.flakes;
    this.marks = [];
    for (let i = 0; i < 8; i++) {
      const m = this.add.rectangle(i * MARK_GAP, RUNWAY_Y + 50, 110, 14, daytime.dim(0xffffff, t, rainA));
      this.marks.push(m);
      this.world.add(m);
    }

    // Lietadlo: sprite so zemou a sprite vo vzduchu (prekríži sa pri odlepení).
    const side = addPlane(this, 'side', 0, 0, 260, { scaled: true })
      || this.add.rectangle(0, 0, 260, 90, 0xffffff).setStrokeStyle(6, 0x2e7d32);
    const air = addPlane(this, 'air', 0, 0, 230, { scaled: true });
    if (air) air.setAlpha(0);
    this.sideImg = side;
    this.airImg = air;
    this.groundY = RUNWAY_Y + 10 - side.displayHeight / 2;
    this.plane = this.add.container(START_X, this.groundY).setDepth(20);
    this.plane.add(air ? [side, air] : [side]);
    daytime.wingLight(this, this.plane, routeTime);

    const input = createInput(this);
    addHome(this, input);
    this.lever = makeLever(this, input, 1160, 230, 620, (v) => { this.throttle = v; });

    audio.init(data.get('voice'));
    audio.preload([this.cfg.hintVoice, 'sfx_engine', 'sfx_takeoff']);
    voiceLocal.preloadLocal([this.cfg.hintVoice], this.args.from);
    voiceLocal.playStation(this, this.cfg.hintVoice, this.args.from);
    this.engine = audio.loop('sfx_engine');
    this.events.once('shutdown', () => this.engine.stop());
  }

  update(time, delta) {
    if (!this.wx) return;   // presmerované na 3D vzlet: táto scéna už nič nemá
    const dt = delta / 1000;
    this.wx.update(dt);
    this.speed = takeoffSpeed(this.speed, this.throttle, dt, this.cfg);
    this.engine.setRate(engineRate(this.speed));

    this.marks.forEach((m) => {
      m.x -= this.speed * MARK_SPEED * dt;
      if (m.x < -80) m.x += this.marks.length * MARK_GAP;
    });

    if (this.state !== 'roll') return;
    this.plane.x = START_X + (END_X - START_X) * this.speed;
    this.plane.y = this.groundY + Math.sin(time / 40) * this.speed * 1.2;   // jemné drncanie
    if (liftsOff(this.throttle, this.speed, this.cfg)) this.liftOff();
  }

  liftOff() {
    this.state = 'lift';
    this.lever.lock();
    audio.play('sfx_takeoff');
    const climbMs = this.cfg.climbSec * 1000;
    const tw = (props) => this.tweens.add({ ...props });

    tw({ targets: this.wx, cloudK: 0, duration: climbMs });   // vo Flight statické mraky nie sú
    tw({ targets: this.lever.root, alpha: 0, duration: 600 });
    tw({ targets: this.plane, x: END_X, y: END_Y, duration: climbMs, ease: 'Quad.easeIn' });
    tw({ targets: this.plane, angle: -14, duration: 700, ease: 'Sine.out' });
    tw({ targets: this.plane, angle: 0, duration: climbMs - 700, delay: 700, ease: 'Sine.inOut' });
    tw({ targets: this.world, y: 520, duration: climbMs, ease: 'Quad.easeIn' });
    if (this.airImg) {
      tw({ targets: this.sideImg, alpha: 0, duration: 500, delay: 300 });
      tw({ targets: this.airImg, alpha: 1, duration: 500, delay: 300 });
    }
    this.time.delayedCall(climbMs + 100, () => fx.go(this, flight3d.sceneKey(), this.args, { fade: flight3d.ready() }));   // do 3D letu cez oponu
  }
}
