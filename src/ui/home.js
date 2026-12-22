import { addSprite, role } from '../systems/sprites.js';
import * as fx from './fx.js';
import { homeScene } from '../systems/port3d.js';

// Ikona domov vľavo hore (jediné stále tlačidlo v hre). Ťuk → letisko (bez 3D mapa).
export function addHome(scene, input) {
  const x = 70, y = 70;
  const spr = addSprite(scene, role('home'), x, y, { w: 104 });
  if (spr) spr.setDepth(100);
  else {
    const g = scene.add.graphics().setDepth(100);
    g.fillStyle(0xffffff, 0.9).fillCircle(x, y, 48);
    g.fillStyle(0xd9534f).fillTriangle(x - 30, y - 2, x, y - 30, x + 30, y - 2); // strecha
    g.fillStyle(0x8a5a2b).fillRect(x - 22, y - 2, 44, 30);                      // dom
    g.fillStyle(0xffffff).fillRect(x - 7, y + 10, 14, 18);                       // dvere
  }
  input.onTapIn(input.hitZone(x, y, 110, 110), () => { if (spr) fx.press(scene, spr); fx.go(scene, homeScene()); });
}
