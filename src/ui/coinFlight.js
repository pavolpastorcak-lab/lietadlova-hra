// Mince preletia z počítadla do nádrže (HTML vrstva nad 3D: glóbus aj letisko, čísla fx.coinFly ako na mape).
import { fxCfg } from './fx.js';
import { addIcon } from './hudParts.js';

/** stage = prvok v herných súradniciach, to = { x, y }. onCoin(i, n) po každej minci, onDone po poslednej (alebo hneď, keď niet čo). */
export function flyCoins({ scene, stage, icons, to, amount, onCoin, onDone }) {
  const f = fxCfg().coinFly, c = icons.counter;
  const n = f && amount > 0 ? Math.max(1, Math.min(f.max, amount)) : 0;
  if (!n) { onDone(); return; }
  const size = Math.round((f.size / 2.2) * 2), x = c.x + c.coinX, y = c.y + c.h / 2;
  let arrived = 0;
  for (let i = 0; i < n; i++) {
    const coin = addIcon(stage, icons, 'coin', size, { position: 'absolute', left: `${-size / 2}px`, top: `${-size / 2}px`, visibility: 'hidden' });
    coin.classList.add('fly-coin');
    const place = (p) => { coin.style.transform = `translate(${x + (to.x - x) * p}px, ${y + (to.y - y) * p - Math.sin(Math.PI * p) * f.arc}px) scale(${1 + (f.endScale - 1) * p})`; };
    place(0);
    scene.tweens.addCounter({ from: 0, to: 1, duration: f.ms, delay: i * f.gapMs, ease: 'Sine.inOut',
      onStart: () => { coin.style.visibility = ''; },
      onUpdate: (tw) => place(tw.getValue()),
      onComplete: () => { coin.remove(); onCoin(i, n); if (++arrived === n) onDone(); } });
  }
}

/** Odchod zo scény uprostred letu. */
export const dropCoins = (stage) => stage.querySelectorAll('.fly-coin').forEach((n) => n.remove());
