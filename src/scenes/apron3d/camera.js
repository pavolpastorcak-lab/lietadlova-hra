// Kamera uvoľňovania: záber podľa okna a natočenia (three/apron/math.js) do kamery letiska (three/camera.js),
// pri príchode z nástupu plynulý prechod zo záberu nástupu. s = scenes/Apron3d.js.
import * as math from '../../three/apron/math.js';

/** Po otvorení a pri zmene veľkosti okna. */
export function aim(s) {
  const w = innerWidth, h = innerHeight;
  s.size = `${w}x${h}`;
  s.fit = math.fitView(s.cfg, w, h, s.area);
  s.world.rig.resize(w / h);
  look(s);
}

/** Každú snímku: terajšie natočenie (a prechod) do kamery. */
export function look(s) {
  const rig = s.world.rig, w = innerWidth, h = innerHeight;
  let shot = math.shotOf(s.cfg, s.yaw, s.fit);
  if (s.blend) {
    const k = Math.min(1, s.blend.t / s.cfg.camera.blendSec), e = k * k * (3 - 2 * k), a = s.blend.from;
    const mix = (from, to) => from + (to - from) * e;
    const turn = Math.atan2(Math.sin(shot.yaw - a.yaw), Math.cos(shot.yaw - a.yaw));
    shot = { x: mix(a.x, shot.x), y: mix(a.y, shot.y), z: mix(a.z, shot.z), dist: mix(a.dist, shot.dist),
      yaw: a.yaw + turn * e, pitch: mix(a.pitch, shot.pitch), shift: shot.shift * e };
    if (k >= 1) s.blend = null;
  }
  const { x, y, z, yaw, pitch, dist, shift } = shot;
  Object.assign(rig.goal, { x, y, z, yaw, pitch, dist: dist / rig.fit });
  Object.assign(rig.now, rig.goal);
  rig.place(0);   // step() už kameru posunul, táto snímka musí sedieť
  rig.cam.setViewOffset(w, h, -shift, 0, w, h);
}
