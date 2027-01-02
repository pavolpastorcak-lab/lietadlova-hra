import * as data from '../../systems/data.js';
import * as save from '../../systems/save.js';
import * as economy from '../../systems/economy.js';
import * as routes from '../../systems/routes.js';
import * as audio from '../../systems/audio.js';
import * as fx from '../../ui/fx.js';
import { addPlane, addSprite } from '../../systems/sprites.js';
import { makeCoin } from '../../ui/coins.js';
import { addIcon, addCard, textStyle } from '../../ui/icons.js';
import { confetti } from '../../ui/fx-particles.js';
import { tinyFlag } from '../../ui/flags.js';

// Panel upgradu v hangári (kind = 'capacity' | 'range' | 'engine'): rám a ikony z data/icons.json.
// Poloha a rozmer: data/sprites.json → hangarPanels[kind]. Pri maxe sa nevykreslí (vráti null).
// Bez mincí je celý panel vyblednutý, inak v plných farbách.
// state = { busy } zdieľaný medzi panelmi a bránou; onBought(info) sa volá po kúpe.
export function addUpgradePanel(scene, input, { kind, plane, counter, state, onBought }) {
  const info = economy.upgradeInfo(plane, kind);
  if (info.maxed) return null;
  audio.init(data.get('voice'));
  audio.preload(['sfx_upgrade']);
  const { x: ux, y: uy, w, h } = data.get('sprites').hangarPanels[kind];
  const txt = (x, s, ox) => scene.add.text(x, 0, s, textStyle(36)).setOrigin(ox, 0.5);

  // Symbol: sedadlo (kapacita), nádrž (dolet) alebo motor. Pred sedadlom ešte lietadlo.
  const range = kind === 'range', engine = kind === 'engine';
  const symbol = addIcon(scene, engine ? 'engine' : range ? 'tank' : 'seat', range || engine ? -112 : -62, 0, { w: engine ? 58 : range ? 46 : 42 });
  const icon = range || engine ? null : addPlane(scene, 'side', -114, 0, 62);
  // Hodnota: "+N" pri kapacite, pri dolete vlajky (max 3) destinácií, ktoré ďalší stupeň otvorí,
  // pri motore šípky » (počet = číslo stupňa, ktorý sa kúpi).
  let value;
  if (engine) {
    const level = save.get().planes[plane.id].engine + 1;
    value = Array.from({ length: level }, (_, i) => addIcon(scene, 'chevron', -58 + i * 28, 0, { w: 28 }));
  } else if (range) {
    const here = save.get().location;
    const opens = data.get('destinations').filter((d) => d.id !== routes.HOME && routes.flyable(d.id, plane) && routes.km(here, d.id) > info.current && routes.km(here, d.id) <= info.next).slice(0, 3);
    value = opens.map((d, i) => addSprite(scene, tinyFlag(scene, d.flag), -68 + i * 34, 0, { w: 33 })).filter(Boolean);
  } else {
    value = [txt(-36, '+' + (info.next - info.current), 0)];
  }
  const price = txt(138, String(info.cost), 1);
  const up = scene.add.container(ux, uy);
  up.add([
    addCard(scene, 0, 0, w, h),
    ...(icon ? [icon] : []),
    symbol,
    ...value,
    makeCoin(scene, 138 - price.width - 23, 0, 16),   // minca tesne pred cenou (aj štvorcifernou)
    price,
  ]);
  if (!info.affordable) up.setAlpha(0.4);

  input.onTapIn(input.hitZone(ux, uy, w, h), () => {
    if (state.busy) return;
    if (!info.affordable) {
      scene.tweens.add({ targets: up, x: ux + 12, duration: 60, yoyo: true, repeat: 3, onComplete: () => up.setX(ux) });
      return;
    }
    fx.press(scene, up);
    state.busy = true;
    economy.buyUpgrade(plane, kind);
    if (kind === 'range') economy.fillTank(plane);   // darček: nádrž na nový maximálny objem
    counter.set(save.get().coins);
    counter.tick();
    confetti(scene, ux, uy);
    audio.play('sfx_upgrade');
    onBought(info, up, symbol);
  });
  return up;
}
