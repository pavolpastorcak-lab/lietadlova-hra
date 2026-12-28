// Rad tvárí cestujúcich v 2D lete (HUD; ikony smile a smileSad z data/icons.json). Kto zosmutnie a kto sa usmeje, rozhodujú
// pravidlá (rules.js → faces), tu sa len kreslí. cfg = data/flights.json → base.faces. happy = [true, …] z pravidiel.

import { addIcon, iconTexture } from '../../ui/icons.js';

const DEPTH = 102;   // nad závojom, dažďom aj HUD

/** Miesta tvárí v herných px: { size, x(i) }. Pri viac ako maxRow sa úmerne zmenšia, aby rad ostal rovnako široký. */
export function faceRow(n, cfg) {
  const k = Math.min(1, (cfg.maxRow * cfg.size + (cfg.maxRow - 1) * cfg.gap) / (n * cfg.size + (n - 1) * cfg.gap));
  const step = (cfg.size + cfg.gap) * k, x0 = cfg.x - ((n - 1) * step) / 2;
  return { size: cfg.size * k, x: (i) => x0 + i * step };
}

export function createFaces(scene, happy, cfg) {
  const n = happy.length;
  if (!n) return { sad() {}, happy() {} };
  const { size, x } = faceRow(n, cfg), r = size / 2;
  const sadKey = iconTexture(scene, 'smileSad', size);   // zosmutnie až pri náraze: textúra vopred
  const happyKey = iconTexture(scene, 'smile', size);
  const faces = happy.map((ok, i) => {
    const g = addIcon(scene, 'smile', x(i), cfg.y, { w: size }).setDepth(DEPTH);
    if (!ok) g.setTexture(sadKey);
    return g;
  });

  return {
    sad(i) {
      const g = faces[i];
      if (!g) return;
      g.setTexture(sadKey);
      scene.tweens.add({ targets: g, x: g.x + 6, duration: cfg.shakeMs / 8, yoyo: true, repeat: 3, onComplete: () => g.setX(x(i)) });
    },
    happy(i) {
      const g = faces[i];
      g.setTexture(happyKey);
      for (let j = 0; j < 6; j++) {
        const a = (Math.PI * 2 * j) / 6;
        const s = scene.add.circle(g.x, g.y, 4, 0xffffff).setDepth(DEPTH + 1);
        scene.tweens.add({ targets: s, x: g.x + Math.cos(a) * r * 1.3, y: g.y + Math.sin(a) * r * 1.3,
          alpha: 0, duration: 400, onComplete: () => s.destroy() });
      }
    },
  };
}
