import { addIcon } from './icons.js';
import * as fx from './fx.js';
import { homeScene } from '../systems/port3d.js';

// Ikona domov vľavo hore (jediné stále tlačidlo v hre). Ťuk → letisko (bez 3D mapa).
// Rovnaký obrázok ako tlačidlo letiska na mape (data/icons.json → airport).
export function addHome(scene, input) {
  const x = 70, y = 70;
  const icon = addIcon(scene, 'airport', x, y, { w: 104 }).setDepth(100);
  input.onTapIn(input.hitZone(x, y, 110, 110), () => { fx.press(scene, icon); fx.go(scene, homeScene()); });
}
