// Rad tvárí cestujúcich v lete (HUD; ikony smile a smileSad z data/icons.json). Náraz zosmutní najbližšiu usmiatu tvár sprava,
// po cfg.recoverSec bez nárazu sa jedna smutná znova usmeje. Usmiate tváre na konci = smajlíky do prepitného.
// Nikdy sa neodpočítavajú mince. cfg = data/flights.json → base.faces. count 0 = nič sa nevytvorí.

import { addIcon, iconTexture } from '../../ui/icons.js';

const DEPTH = 102;   // nad závojom, dažďom aj HUD

export function createFaces(scene, count, cfg) {
  const n = Math.max(0, Math.floor(count || 0));
  if (!n || !cfg) return { sad() {}, update() {}, smiling: () => 0, total: () => 0, destroy() {} };
  // Pri viac ako maxRow sa tváre úmerne zmenšia, aby rad ostal rovnako široký.
  const k = Math.min(1, (cfg.maxRow * cfg.size + (cfg.maxRow - 1) * cfg.gap) / (n * cfg.size + (n - 1) * cfg.gap));
  const size = cfg.size * k, step = (cfg.size + cfg.gap) * k, r = size / 2;
  const x0 = cfg.x - ((n - 1) * step) / 2;
  const sadKey = iconTexture(scene, 'smileSad', size);   // zosmutnie až pri náraze: textúra vopred
  const happyKey = iconTexture(scene, 'smile', size);
  const faces = [];
  for (let i = 0; i < n; i++) {
    faces.push({ g: addIcon(scene, 'smile', x0 + i * step, cfg.y, { w: size }).setDepth(DEPTH), happy: true });
  }
  let calm = 0;   // s bez nárazu

  function spark(f) {
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      const s = scene.add.circle(f.g.x, f.g.y, 4, 0xffffff).setDepth(DEPTH + 1);
      scene.tweens.add({ targets: s, x: f.g.x + Math.cos(a) * r * 1.3, y: f.g.y + Math.sin(a) * r * 1.3,
        alpha: 0, duration: 400, onComplete: () => s.destroy() });
    }
  }

  return {
    sad() {
      calm = 0;
      for (let i = n - 1; i >= 0; i--) {
        const f = faces[i];
        if (!f.happy) continue;
        f.happy = false;
        f.g.setTexture(sadKey);
        scene.tweens.add({ targets: f.g, x: f.g.x + 6, duration: cfg.shakeMs / 8, yoyo: true, repeat: 3,
          onComplete: () => f.g.setX(x0 + i * step) });
        return;
      }
    },
    update(dt) {
      if (faces.every((f) => f.happy)) { calm = 0; return; }
      calm += dt;
      if (calm < cfg.recoverSec) return;
      calm = 0;
      const f = faces.find((q) => !q.happy);   // zľava: najskôr sa usmeje najstaršia (najvzdialenejšia od nárazu)
      f.happy = true;
      f.g.setTexture(happyKey);
      spark(f);
    },
    smiling: () => faces.filter((f) => f.happy).length,
    total: () => n,
    destroy() { faces.forEach((f) => f.g.destroy()); },
  };
}
