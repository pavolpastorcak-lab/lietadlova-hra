// Dotyk nástupu vonku: schody alebo kabína rukáva sa ťahajú prstom (s odstupom od miesta chytenia), na bránu sa ťuká.
// Blízko dverí samy docvaknú, inak sa vrátia na svoje miesto. b = scenes/Boarding.js, b.way = three/boarding/way.js.
import * as math from '../../three/boarding/math.js';
import { frame } from '../../ui/hudParts.js';

export function bindTouch(b) {
  const ground = (pt) => {
    const f = frame();
    return math.groundAt(b.shot, f.x + pt.x * f.k, f.y + pt.y * f.k, innerWidth, innerHeight, b.way.dragY);
  };
  let held = null;

  b.touch.on('dragStart', (pt) => {
    if (b.phase !== 'stairs' || !math.inBox(b.zones().stairs, pt.x, pt.y)) return;
    b.tweens.killTweensOf(b.off);
    held = { at: ground(pt), dx: b.off.dx, dz: b.off.dz };
  });
  b.touch.on('drag', (pt) => {
    if (!held || b.phase !== 'stairs') return;
    const [x, z] = ground(pt);
    Object.assign(b.off, math.clampDrag({ dx: held.dx + x - held.at[0], dz: held.dz + z - held.at[1] }, b.way.zone));
  });
  b.touch.on('dragEnd', () => {
    if (!held) return;
    held = null;
    if (b.phase !== 'stairs') return;
    const to = near(b) ? math.HOME_OFF : b.way.park;
    if (to === math.HOME_OFF) b.phase = 'dock';
    b.tweens.add({ targets: b.off, dx: to.dx, dz: to.dz, duration: b.cfg.times.dockMs, ease: 'Sine.easeOut', onComplete: () => { if (b.phase === 'dock') b.docked(); } });
  });
  b.touch.on('tap', (pt) => { if (b.phase === 'gate' && math.inBox(b.zones().gate, pt.x, pt.y)) b.openGate(); });
}

// Pri dverách: na betóne aj na obrazovke (tam stačí, aby to tak vyzeralo).
function near(b) {
  const { way, off, cfg } = b;
  if (Math.hypot(off.dx, off.dz) <= cfg.snap.world) return true;
  const at = (o) => math.project(b.shot, way.anchor(o), innerWidth, innerHeight);
  const a = at(off), t = at(math.HOME_OFF);
  return Math.hypot(a.x - t.x, a.y - t.y) / frame().k <= cfg.snap.px;
}
