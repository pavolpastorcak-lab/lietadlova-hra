// Zastávka na 3D letisku: veľké tlačidlo rozletenej cesty. Najprv natankovať, potom letieť ďalej rovno vzletom.
// Pravidlá a zápis sú v systems/trip.js, vzhľad v ui/tripButton.js.
import * as data from '../../systems/data.js';
import * as save from '../../systems/save.js';
import * as economy from '../../systems/economy.js';
import * as routes from '../../systems/routes.js';
import * as audio from '../../systems/audio.js';
import * as trip from '../../systems/trip.js';
import * as fx from '../../ui/fx.js';
import { flyCoins } from '../../ui/coinFlight.js';

/** Vráti { voice (kľúč hlasu), close() } alebo null, keď cesta nie je. env = { scene, overlay, leave() → smie sa odísť }. */
export function openTrip({ scene, overlay, leave }) {
  if (!trip.step()) return null;
  const button = overlay.trip, cfg = data.get('port/game').hud.trip, icons = data.get('icons');
  const plane = economy.activePlane();
  let open = true;
  const now = { voice: null };

  function show() {
    const st = trip.step();
    if (!open || !st) { button.hide(); return; }
    const max = economy.planeRange(plane), need = Math.min(1, routes.km(save.get().location, st.to) / max);
    button.show(st.state, data.destination(st.to).flag, st.state === 'go' ? go : fuel);
    button.level(economy.fuelInfo(plane).fuel / max, need);
    scene.time.delayedCall(cfg.armMs, () => { if (open) button.arm(); });
    now.voice = cfg.voice[st.state];
  }

  function fuel() {
    const max = economy.planeRange(plane), need = trip.need(), coins = save.get().coins, before = economy.fuelInfo(plane).fuel;
    const res = economy.refuel(plane, need);
    button.lock();
    audio.play('sfx_fuel');
    let left = 2;   // hladina aj mince
    const done = () => { if (--left || !open) return; show(); audio.play(now.voice); };
    scene.tweens.addCounter({ from: before, to: before + res.km, duration: data.get('economy').fuel.fillSec * 1000,
      onUpdate: (tw) => button.level(tw.getValue() / max, need / max), onComplete: done });
    flyCoins({ scene, stage: button.stage, icons, to: cfg, amount: res.coins,
      onCoin: (i, n) => overlay.setCoins(coins - Math.round((res.coins * (i + 1)) / n)),
      onDone: () => { overlay.setCoins(save.get().coins); done(); } });
  }

  function go() {
    const args = trip.leg();
    if (!args || !leave()) return;
    button.lock();
    fx.go(scene, 'Takeoff', args);
  }

  show();
  return Object.assign(now, { close() { open = false; button.hide(); } });
}
