// Mince: ikona a počítadlo (číslo). Kresba a rozmery: data/icons.json → coin, counter.
import { addIcon, addCard, iconTexture, icfg, textStyle } from './icons.js';
import { counterBounce, fxCfg } from './fx.js';

export const makeCoin = (scene, x, y, r = 22) => addIcon(scene, 'coin', x, y, { w: r * 2 });

// Plocha počítadla (aj tam, kde sa nekreslí: rodič ňou v prestávke skončí prestávku).
export function counterZone() {
  const c = icfg().counter;
  return new Phaser.Geom.Rectangle(c.x, c.y, c.w, c.h);
}

// Počítadlo vpravo hore (objs = prvky na pripnutie k obrazovke, zone = jeho plocha). set(n) zmení zobrazené číslo.
// Rovnaký vzhľad a miesto má počítadlo nad 3D letiskom (ui/portOverlay.js).
export function addCoinCounter(scene, value) {
  const c = icfg().counter, y = c.y + c.h / 2;
  const back = addCard(scene, c.x + c.w / 2, y, c.w, c.h).setDepth(100);
  const icon = makeCoin(scene, c.x + c.coinX, y, c.coinR).setDepth(101);
  const txt = scene.add.text(c.x + c.w - c.pad, y, String(value), textStyle(c.fontSize)).setOrigin(1, 0.5).setDepth(101);
  const fly = fxCfg().coinFly;
  if (fly) iconTexture(scene, 'coin', (fly.size / 2.2) * 2);   // letiace mince: textúra vopred, nie pri prvom ťuku
  return { icon, objs: [back, icon, txt], zone: counterZone(), set: (n) => txt.setText(String(n)), tick: () => counterBounce(scene, txt, fxCfg().tick) };
}
