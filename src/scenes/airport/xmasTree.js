import * as season from '../../ui/season.js';
import { addSprite } from '../../systems/sprites.js';

// Vianočný stromček na letisku (V1), len v sezóne. Sprite `tree.sprite`, inak záložný tvar z trojuholníkov.
// Svetielka (jeden Graphics) blikajú striedavo po `blinkMs`. Je to len kulisa: bez zásahovej plochy, pod ľuďmi (depth 9 < 10).
// Poloha a čísla: data/sprites.json → fx.season.xmas.tree. Po odchode zo scény sa všetko upratá.
export function addXmasTree(scene) {
  if (!season.active()) return null;
  const c = season.cfg().tree, L = c.lights;
  const objs = [];
  let spr = addSprite(scene, c.sprite, c.x, c.y, { h: c.h, origin: [0.5, 1] });
  if (spr) spr.setDepth(c.depth);
  else spr = drawFallback(scene, c);
  objs.push(spr);

  // Svetielka v kuželi stromčeka: riadky od vrcholu, každý riadok širší.
  const w = c.h * 0.55, top = c.y - c.h * 0.9, span = c.h * 0.72;
  const pts = [];
  for (let row = 0; pts.length < L.count; row++) {
    for (let k = 0; k <= row && pts.length < L.count; k++) {
      pts.push({ x: c.x + (k - row / 2) * w * 0.26, y: top + row * span / 4.2, col: Number(L.colors[pts.length % L.colors.length]) });
    }
  }
  const g = scene.add.graphics().setDepth(c.depth + 0.1);
  objs.push(g);
  let phase = 0;
  const draw = () => {
    g.clear();
    pts.forEach((p, i) => {
      const on = (i + phase) % 2 === 0;
      g.fillStyle(p.col, on ? 1 : 0.25).fillCircle(p.x, p.y, on ? L.r : L.r - 1.5);
    });
  };
  draw();
  const timer = scene.time.addEvent({ delay: L.blinkMs, loop: true, callback: () => { phase = 1 - phase; draw(); } });
  const stop = () => { timer.remove(false); objs.forEach((o) => o.destroy()); };
  scene.events.once('shutdown', stop);
  return { stop, lights: pts.length };
}

// Záložný stromček: kmeň, 3 zelené poschodia a žltá hviezda na vrchole (kreslené kódom).
function drawFallback(scene, c) {
  const g = scene.add.graphics().setDepth(c.depth), h = c.h, x = c.x, b = c.y;
  g.fillStyle(0x7a4a21).fillRect(x - h * 0.05, b - h * 0.14, h * 0.1, h * 0.14);
  [[0.14, 0.55, 0.42], [0.36, 0.45, 0.4], [0.58, 0.33, 0.36]].forEach(([from, hw, len]) => {
    const yb = b - h * from;
    g.fillStyle(0x2e8b57).fillTriangle(x - h * hw * 0.5, yb, x + h * hw * 0.5, yb, x, yb - h * len);
    g.lineStyle(3, 0x1d5e3b).strokeTriangle(x - h * hw * 0.5, yb, x + h * hw * 0.5, yb, x, yb - h * len);
  });
  g.fillStyle(0xffd23f).fillCircle(x, b - h * 0.93, h * 0.045);
  return g;
}
