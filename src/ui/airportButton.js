import * as fx from './fx.js';
import * as data from '../systems/data.js';
import * as port3d from '../systems/port3d.js';
import { addIcon } from './icons.js';

// Na mape: návrat na 3D letisko (rovnaký obrázok ako domov). Ukáže sa len keď 3D funguje.
// Vráti { zone, obj } pre HUD mapy (stojí na mieste, špendlíky pod ním nereagujú).
export function addAirportButton(scene, input) {
  const c = data.get('port/game').mapButton;
  const icon = addIcon(scene, 'airport', c.x, c.y, { w: c.size }).setDepth(100).setScrollFactor(0);
  const zone = input.hitZone(c.x, c.y, c.size, c.size);
  const show = () => { icon.setVisible(port3d.ready()); };
  show();
  const off = port3d.onChange(show);
  scene.events.once('shutdown', off);
  input.onTapIn(zone, () => {
    if (!port3d.ready()) return;
    fx.press(scene, icon);
    fx.go(scene, 'Port');
  });
  return { zone, obj: icon };
}
