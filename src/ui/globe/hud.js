// HUD glóbusu ako na mape: mince (podržanie = rodičovský kútik), nádrž s tankovaním a tlačidlo letisko.
// Rozmery sú tie isté ako na mape (icons.counter, economy.fuel.tank, port/game.mapButton), pravidlá z economy.
import * as data from '../../systems/data.js';
import * as economy from '../../systems/economy.js';
import * as save from '../../systems/save.js';
import * as audio from '../../systems/audio.js';
import { fxCfg, press } from '../fx.js';
import * as trip from '../../systems/trip.js';
import { add, addIcon, createCoins, frame, onTap, rim } from '../hudParts.js';
import { flyCoins, dropCoins } from '../coinFlight.js';
import { createConfirm, CONFIRM_CSS } from './confirm.js';

export const HUD_GLOBE_CSS = `
.gh { position: absolute; inset: 0; pointer-events: none; }
.gh .stage { position: absolute; left: 0; top: 0; width: 0; height: 0; transform-origin: 0 0; }
#globe .gh .coins, .gh .tank, .gh .airport { pointer-events: auto; touch-action: none; }
.gh .tank, .gh .airport { position: absolute; box-sizing: border-box; }
.gh .bar { position: absolute; box-sizing: border-box; border: 3px solid; }
.gh .bar i { position: absolute; left: 0; right: 0; bottom: 0; }
.gh .fly { position: absolute; left: 0; top: 0; }${CONFIRM_CSS}`;

export function createGlobeHud(parent, icons, button) {
  const root = add(parent, 'div', { className: 'gh' });
  const coins = createCoins(root, icons);
  const stage = add(root, 'div', { className: 'stage' });
  const { style, colors } = icons;
  const cfg = data.get('economy').fuel, t = cfg.tank, b = data.get('port/game').mapButton;

  const tank = add(stage, 'div', { className: 'tank' }, { ...rim(style), left: `${t.x - t.hit / 2}px`, top: `${t.y - t.hit / 2}px`,
    width: `${t.hit}px`, height: `${t.hit}px`, borderRadius: `${style.radius}px`, boxShadow: `0 4px 12px ${style.shadow}` });
  addIcon(tank, icons, 'tank', t.h, { position: 'absolute', left: `${t.hit / 2 - 22 - t.h / 2 - style.edgeWidth}px`, top: `${(t.hit - t.h) / 2 - style.edgeWidth}px` });
  const bar = add(tank, 'div', { className: 'bar' }, { left: `${t.hit - t.barW - 10 - style.edgeWidth}px`, top: `${(t.hit - t.barH) / 2 - style.edgeWidth}px`,
    width: `${t.barW}px`, height: `${t.barH}px`, background: colors.grayLight, borderColor: colors.grayDark });
  const fill = add(bar, 'i');
  const airport = add(stage, 'div', { className: 'airport' }, { left: `${b.x - b.size / 2}px`, top: `${b.y - b.size / 2}px`, width: `${b.size}px`, height: `${b.size}px` });
  addIcon(airport, icons, 'airport', b.size);

  const confirm = createConfirm(stage, icons, button, onTap);

  let cur = null;         // { scene, onFuel, onAirport, onParent } aktuálnej návštevy
  let busy = false, hold = null;

  const place = () => {
    const f = frame();
    coins.place();
    stage.style.transform = `translate(${f.x}px, ${f.y}px) scale(${f.k})`;
  };
  const draw = (km) => {
    const info = economy.fuelInfo(economy.activePlane());
    const frac = info.max ? Math.min(1, km / info.max) : 0;
    Object.assign(fill.style, { height: `${frac * 100}%`, background: frac < cfg.lowFrac ? colors.orange : colors.green });
  };
  const tween = (opts) => cur.scene.tweens.addCounter(opts);
  const blink = () => tween({ from: 1, to: 1.25, duration: 160, yoyo: true, repeat: 2, onUpdate: (tw) => { tank.style.transform = `scale(${tw.getValue()})`; }, onComplete: () => { tank.style.transform = ''; } });
  const shake = () => tween({ from: 0, to: 10, duration: 60, yoyo: true, repeat: 3, onUpdate: (tw) => { tank.style.transform = `translateX(${tw.getValue()}px)`; }, onComplete: () => { tank.style.transform = ''; } });

  onTap(tank, () => {
    if (!cur || busy) return;
    const plane = economy.activePlane(), before = economy.fuelInfo(plane);
    if (before.missing <= 0) { audio.play('st_fuel_full'); blink(); return; }
    const coins0 = save.get().coins;
    const res = economy.refuel(plane, trip.need());
    if (!res.km) { shake(); return; }          // 0 mincí a netreba doplniť: len zatrasie (inak sa doplní zadarmo, trip.need)
    busy = true;
    audio.play('sfx_fuel');
    cur.onFuel();
    tween({ from: before.fuel, to: before.fuel + res.km, duration: cfg.fillSec * 1000, onUpdate: (tw) => draw(tw.getValue()), onComplete: () => draw(before.fuel + res.km) });
    flyCoins({ scene: cur.scene, stage, icons, to: t, amount: res.coins,
      onCoin: (i, n) => coins.set(coins0 - Math.round((res.coins * (i + 1)) / n)),
      onDone: () => { coins.set(save.get().coins); busy = false; } });
  });

  onTap(airport, () => {
    if (!cur) return;
    airport.animate([{ transform: 'scale(1)' }, { transform: `scale(${fxCfg().press?.scale || 0.92})` }, { transform: 'scale(1)' }], { duration: 120 });
    cur.onAirport();
  });

  // Rodičovský kútik: podržať počítadlo mincí. Bez efektu, aby dieťa nelákal; prst mimo plochy podržanie zruší.
  const drop = () => { hold?.timer.remove(false); hold = null; };
  coins.node.addEventListener('pointerdown', (e) => {
    if (!cur || hold) return;
    hold = { id: e.pointerId, timer: cur.scene.time.delayedCall(data.get('parent').holdMs, () => { hold = null; cur.onParent(); }) };
  });
  coins.node.addEventListener('pointermove', (e) => {
    if (hold?.id !== e.pointerId) return;
    const r = coins.node.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) drop();
  });
  for (const n of ['pointerup', 'pointercancel']) coins.node.addEventListener(n, (e) => { if (hold?.id === e.pointerId) drop(); });

  return {
    place, blink, confirm,
    bind(visit) {
      cur = visit;
      busy = false;
      place();
      coins.set(save.get().coins);
      draw(economy.fuelInfo(economy.activePlane()).fuel);
    },
    release() {
      drop();
      cur = null;
      tank.style.transform = '';
      dropCoins(stage);
    },
  };
}
