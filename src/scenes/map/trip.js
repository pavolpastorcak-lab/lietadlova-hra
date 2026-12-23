// Rozletená cesta na plochej mape (bez 3D): to isté tlačidlo ako na letisku. Nádrž tankuje nádržou mapy (map/fuel.js),
// lietadlo pokračuje vzletom. Rozmery: data/port/game.json → hud.trip.
import * as data from '../../systems/data.js';
import * as audio from '../../systems/audio.js';
import * as trip from '../../systems/trip.js';
import * as fx from '../../ui/fx.js';
import { addIcon } from '../../ui/icons.js';
import { addSprite } from '../../systems/sprites.js';
import { smallFlag } from '../../ui/flags.js';

/** Vráti { zone (alebo null bez cesty), refresh() }; refresh volaj po tankovaní. */
export function addTripButton(scene, input, tank) {
  let st = trip.step();
  if (!st) return { zone: null, refresh() {} };
  const cfg = data.get('port/game').hud.trip, { x, y, size } = cfg;
  const box = scene.add.container(x, y).setDepth(100).setScrollFactor(0);
  const icons = { fuel: addIcon(scene, 'refuel', 0, 0, { w: size }), go: addIcon(scene, 'fly', 0, 0, { w: size }) };
  box.add(Object.values(icons));
  const dest = data.destination(st.to);
  const flag = addSprite(scene, smallFlag(scene, dest.flag), x + cfg.flag.dx, y, { w: cfg.flag.w });
  if (flag) flag.setDepth(100).setScrollFactor(0);
  scene.tweens.add({ targets: box, scale: cfg.pulse, duration: cfg.pulseMs, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

  let armed = 0;
  const show = () => {
    icons.fuel.setVisible(st.state === 'fuel');
    icons.go.setVisible(st.state === 'go');
    box.setAlpha(0.5);
    armed = performance.now() + cfg.armMs;   // dvojťuk na nádrž nesmie odštartovať let
    scene.time.delayedCall(cfg.armMs, () => box.setAlpha(1));
    audio.play(cfg.voice[st.state]);
  };
  show();
  const zone = input.hitZone(x, y, size, size);
  input.onTapIn(zone, () => {
    if (performance.now() < armed) return;
    if (st.state === 'fuel') { tank.use(); return; }
    const args = trip.leg();
    if (args) fx.go(scene, 'Takeoff', args);
  });
  return {
    zone,
    get state() { return st.state; },
    refresh() {
      const next = trip.step();
      if (!next || next.state === st.state) return;
      st = next;
      show();
    },
  };
}
