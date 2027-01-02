import * as data from '../../systems/data.js';
import * as save from '../../systems/save.js';
import * as economy from '../../systems/economy.js';
import * as audio from '../../systems/audio.js';
import * as fx from '../../ui/fx.js';
import { addPlane } from '../../systems/sprites.js';
import { makeCoin } from '../../ui/coins.js';
import { confetti } from '../../ui/fx-particles.js';
import { addCard, textStyle } from '../../ui/icons.js';

const Y = 120, SIZE = 140, GAP = 30;   // rad miniatúr hore nad panelmi upgradov (x vycentrované na 500)

// Rad miniatúr lietadiel. Vlastnené bez ceny (ťuk vyberie, vybrané má hrubý rám), nevlastnené s cenou:
// na ktoré sú mince, je v plných farbách, ostatné vyblednuté (ťuk kúpi a vyberie, bez mincí zatrasie). Po zmene sa hangár prekreslí (scene.restart);
// state.busy je zámok proti dvojťuku, aby sa kúpa neodpočítala dvakrát.
export function addPlanePicker(scene, input, { counter, state }) {
  const planes = data.get('planes');
  const s = save.get();
  audio.init(data.get('voice'));
  audio.preload(['sfx_upgrade', 'st_water_only']);
  const x0 = 500 - ((planes.length - 1) * (SIZE + GAP)) / 2;

  planes.forEach((p, i) => {
    const x = x0 + i * (SIZE + GAP);
    const owned = s.owned.includes(p.id), active = s.activePlane === p.id;
    const color = Number(p.color) || 0x999999;
    const box = scene.add.container(x, Y).setDepth(5);
    const frame = addCard(scene, 0, 0, SIZE, SIZE, active ? { edge: '$greenDark', edgeWidth: 10 } : {});
    const pic = addPlane(scene, 'side', 0, owned ? 4 : -14, SIZE - 20, { plane: p })
      || scene.add.rectangle(0, owned ? 4 : -14, SIZE - 30, 56, color).setStrokeStyle(4, 0x555555);
    box.add([frame, pic]);
    if (!owned) {
      box.add([makeCoin(scene, -34, 46, 15), scene.add.text(26, 46, String(p.cost), textStyle(30)).setOrigin(0.5)]);
      if (s.coins < p.cost) box.setAlpha(0.45);
    }
    const dry = !economy.canUse(p);   // na vode: vyblednuté so značkou vlny, ťuk len zatrasie
    if (dry) {
      box.setAlpha(0.45);
      const wave = scene.add.graphics().fillStyle(0xfffaf0).fillCircle(44, -44, 22).lineStyle(5, 0x1f6fb8).strokeCircle(44, -44, 22);
      for (const y of [-49, -39]) wave.beginPath().moveTo(31, y).lineTo(38, y - 5).lineTo(45, y).lineTo(52, y - 5).lineTo(57, y - 1).strokePath();
      box.add(wave);
    }
    if (active) scene.tweens.add({ targets: box, scale: 1.05, duration: 700, yoyo: true, repeat: -1 });

    input.onTapIn(input.hitZone(x, Y, SIZE, SIZE), () => {
      if (state.busy || active) return;
      if (dry) {
        scene.tweens.add({ targets: box, x: x + 12, duration: 60, yoyo: true, repeat: 3, onComplete: () => box.setX(x) });
        audio.play('st_water_only');
        return;
      }
      if (owned) {
        state.busy = true;
        economy.setActivePlane(p.id);
        fx.press(scene, box);
        scene.time.delayedCall(250, () => scene.scene.restart());
        return;
      }
      if (s.coins < p.cost) {   // zatrasenie, nič sa neodpočíta
        scene.tweens.add({ targets: box, x: x + 12, duration: 60, yoyo: true, repeat: 3, onComplete: () => box.setX(x) });
        return;
      }
      state.busy = true;
      economy.buyPlane(p.id);
      counter.set(save.get().coins);
      counter.tick();
      confetti(scene, x, Y);
      audio.play('sfx_upgrade');
      scene.time.delayedCall(900, () => scene.scene.restart());
    });
  });
}
