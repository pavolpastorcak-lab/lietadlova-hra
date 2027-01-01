// Nádrž na mape: ikona + stĺpec hladiny (zelená, pod lowFrac oranžová). Ťuk = natankovať za mince.
// Čísla (pozícia, veľkosť, trvanie) sú v data/economy.json → fuel.
import * as data from '../../systems/data.js';
import * as economy from '../../systems/economy.js';
import * as save from '../../systems/save.js';
import * as trip from '../../systems/trip.js';
import * as audio from '../../systems/audio.js';
import { addIcon, addCard, color } from '../../ui/icons.js';
import { coinFly } from '../../ui/fx-particles.js';

// Vráti { blink, zone, box, use } (use = to isté ako ťuk na nádrž). onChange() sa zavolá hneď po zmene paliva (prekreslenie špendlíkov).
export function addFuelTank(scene, input, plane, counter, onChange) {
  const cfg = data.get('economy').fuel;
  const t = cfg.tank;
  const green = color('green'), orange = color('orange');
  const box = scene.add.container(t.x, t.y).setDepth(60);
  box.add(addCard(scene, 0, 0, t.hit, t.hit));
  const icon = addIcon(scene, 'tank', -22, 0, { h: t.h });
  const barX = t.hit / 2 - t.barW / 2 - 10;
  const back = scene.add.rectangle(barX, 0, t.barW, t.barH, color('grayLight')).setStrokeStyle(3, color('grayDark'));
  const fill = scene.add.rectangle(barX, t.barH / 2, t.barW - 6, 1, green).setOrigin(0.5, 1);
  box.add([icon, back, fill]);

  const draw = (km) => {
    const info = economy.fuelInfo(plane);
    const frac = info.max ? Math.min(1, km / info.max) : 0;
    fill.setSize(t.barW - 6, Math.max(0, (t.barH - 6) * frac)).setFillStyle(frac < cfg.lowFrac ? orange : green);
  };
  draw(economy.fuelInfo(plane).fuel);

  const blink = () => scene.tweens.add({ targets: box, scale: 1.25, duration: 160, yoyo: true, repeat: 2 });
  const shake = () => scene.tweens.add({ targets: box, x: t.x + 10, duration: 60, yoyo: true, repeat: 3, onComplete: () => box.setX(t.x) });

  let busy = false;
  const zone = input.hitZone(t.x, t.y, t.hit, t.hit);
  const use = () => {
    if (busy) return;
    const before = economy.fuelInfo(plane);
    if (before.missing <= 0) { audio.play('st_fuel_full'); blink(); return; }
    const coins0 = save.get().coins;
    const res = economy.refuel(plane, trip.need());
    if (!res.km) { shake(); return; }          // 0 mincí a netreba doplniť: len zatrasie (inak sa doplní zadarmo, trip.need)
    busy = true;
    audio.play('sfx_fuel');
    onChange();
    const p = { km: before.fuel };
    scene.tweens.add({ targets: p, km: before.fuel + res.km, duration: cfg.fillSec * 1000, onUpdate: () => draw(p.km), onComplete: () => draw(before.fuel + res.km) });
    const done = () => { counter.set(save.get().coins); counter.tick(); busy = false; };
    if (!res.coins) { busy = false; return; }
    coinFly(scene, counter.icon.x, counter.icon.y, { x: t.x, y: t.y }, res.coins,
      (i, n) => counter.set(coins0 - Math.round((res.coins * (i + 1)) / n)), done);
  };
  input.on('tap', (pt) => { if (zone.contains(pt.x, pt.y)) use(); });
  return { blink, zone, box, use };
}
