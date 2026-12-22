import * as fx from './fx.js';
import * as data from '../systems/data.js';
import * as port3d from '../systems/port3d.js';

// Na mape: návrat na 3D letisko (domček a veža, kreslené kódom). Ukáže sa len keď 3D funguje.
// Vráti { zone, objs } pre HUD mapy (stojí na mieste, špendlíky pod ním nereagujú).
export function addAirportButton(scene, input) {
  const c = data.get('port/game').mapButton;
  const col = (hex) => Phaser.Display.Color.HexStringToColor(hex).color;
  const k = c.size / 112;
  const g = scene.add.graphics({ x: c.x, y: c.y }).setDepth(100).setScrollFactor(0);
  g.fillStyle(0x000000, 0.22).fillCircle(0, 5 * k, 56 * k);
  g.fillStyle(col(c.bg)).fillCircle(0, 0, 56 * k);
  g.fillStyle(col(c.accent)).fillRect(-36 * k, -2 * k, 46 * k, 30 * k);                                   // terminál
  g.fillTriangle(-40 * k, -2 * k, -13 * k, -20 * k, 14 * k, -2 * k);
  g.fillStyle(0xffffff).fillRect(-28 * k, 8 * k, 10 * k, 10 * k).fillRect(-8 * k, 8 * k, 10 * k, 10 * k);
  g.fillStyle(col(c.icon)).fillRect(20 * k, -14 * k, 10 * k, 42 * k);                                     // veža
  g.fillRoundedRect(12 * k, -32 * k, 26 * k, 18 * k, 5 * k);
  g.fillRect(24 * k, -42 * k, 3 * k, 10 * k);
  const zone = input.hitZone(c.x, c.y, c.size, c.size);
  const show = () => { g.setVisible(port3d.ready()); };
  show();
  const off = port3d.onChange(show);
  scene.events.once('shutdown', off);
  input.onTapIn(zone, () => {
    if (!port3d.ready()) return;
    fx.press(scene, g);
    fx.go(scene, 'Port');
  });
  return { zone, obj: g };
}
