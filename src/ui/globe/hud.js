// HUD glóbusu ako na mape: mince (podržanie = rodičovský kútik), nádrž s tankovaním a tlačidlo letisko.
// Rozmery sú tie isté ako na mape (icons.counter, economy.fuel.tank, port/game.mapButton), pravidlá z economy.
import * as data from '../../systems/data.js';
import * as economy from '../../systems/economy.js';
import * as save from '../../systems/save.js';
import * as audio from '../../systems/audio.js';
import { fxCfg, press } from '../fx.js';
import { add, addIcon, createCoins, frame, rim } from '../hudParts.js';
import { createConfirm, CONFIRM_CSS } from './confirm.js';

export const HUD_GLOBE_CSS = `
.gh { position: absolute; inset: 0; pointer-events: none; }
.gh .stage { position: absolute; left: 0; top: 0; width: 0; height: 0; transform-origin: 0 0; }
#globe .gh .coins, .gh .tank, .gh .airport { pointer-events: auto; touch-action: none; }
.gh .tank, .gh .airport { position: absolute; box-sizing: border-box; }
.gh .bar { position: absolute; box-sizing: border-box; border: 3px solid; }
.gh .bar i { position: absolute; left: 0; right: 0; bottom: 0; }
.gh .fly { position: absolute; left: 0; top: 0; }${CONFIRM_CSS}`;

const SLOP = 12;   // posun do 12 herných px je ešte ťuk (ako systems/input.js)

/** Ťuk = prst sa zdvihol na tom istom prvku bez posunu. ok() = či sa dotyk, ktorý sa práve začal, ráta. */
function onTap(node, fn, ok = () => true) {
  let from = null;
  node.addEventListener('pointerdown', (e) => { from = ok() ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null; });
  node.addEventListener('pointercancel', () => { from = null; });
  node.addEventListener('pointerup', (e) => {
    const f = from;
    from = null;
    if (f && f.id === e.pointerId && Math.hypot(e.clientX - f.x, e.clientY - f.y) <= SLOP * frame().k) fn();
  });
}

export function createGlobeHud(parent, icons, button) {
  const root = add(parent, 'div', { className: 'gh' });
  const coins = createCoins(root, icons);
  const stage = add(root, 'div', { className: 'stage' });
  const { style, colors, counter: c } = icons;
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

  // Mince preletia z počítadla do nádrže (ako na mape, fx coinFly).
  function fly(amount, onCoin, onDone) {
    const f = fxCfg().coinFly;
    const n = f ? Math.max(1, Math.min(f.max, amount)) : 0;
    if (!n) { onDone(); return; }
    const size = Math.round((f.size / 2.2) * 2), x = c.x + c.coinX, y = c.y + c.h / 2;
    let arrived = 0;
    for (let i = 0; i < n; i++) {
      const coin = addIcon(stage, icons, 'coin', size, { position: 'absolute', left: `${-size / 2}px`, top: `${-size / 2}px`, visibility: 'hidden' });
      coin.classList.add('fly-coin');
      tween({ from: 0, to: 1, duration: f.ms, delay: i * f.gapMs, ease: 'Sine.inOut',
        onStart: () => { coin.style.visibility = ''; },
        onUpdate: (tw) => {
          const p = tw.getValue();
          coin.style.transform = `translate(${x + (t.x - x) * p}px, ${y + (t.y - y) * p - Math.sin(Math.PI * p) * f.arc}px) scale(${1 + (f.endScale - 1) * p})`;
        },
        onComplete: () => { coin.remove(); onCoin(i, n); if (++arrived === n) onDone(); } });
    }
  }

  onTap(tank, () => {
    if (!cur || busy) return;
    const plane = economy.activePlane(), before = economy.fuelInfo(plane);
    if (before.missing <= 0) { audio.play('st_fuel_full'); blink(); return; }
    const coins0 = save.get().coins;
    const res = economy.refuel(plane);
    if (!res.coins) { shake(); return; }          // 0 mincí: len zatrasie
    busy = true;
    audio.play('sfx_fuel');
    cur.onFuel();
    tween({ from: before.fuel, to: before.fuel + res.km, duration: cfg.fillSec * 1000, onUpdate: (tw) => draw(tw.getValue()), onComplete: () => draw(before.fuel + res.km) });
    fly(res.coins, (i, n) => coins.set(coins0 - Math.round((res.coins * (i + 1)) / n)),
      () => { coins.set(save.get().coins); busy = false; });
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
      stage.querySelectorAll('.fly-coin').forEach((n) => n.remove());
    },
  };
}
