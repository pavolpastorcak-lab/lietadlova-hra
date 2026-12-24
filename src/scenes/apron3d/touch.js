// Dotyk uvoľňovania v 3D: ťuk = vozidlo, ťah vodorovne = otáčanie pohľadu (voľné, s jemným dobehom).
// Druhý prst a dlaň ignoruje systems/input.js; dlhé podržanie nie je ťuk. s = scenes/Apron3d.js.
import { frame } from '../../ui/hudParts.js';

export function bindTouch(s, emitter) {
  let pressedAt = 0, held = null, finger = null;

  // Čas stlačenia prvého prsta (tap z input.js príde pri jeho pustení).
  emitter.on('pointerdown', (p) => {
    if (finger !== null) return;
    finger = p.id;
    pressedAt = s.time.now;
    s.spin = 0;
    s.help.touched();
  });
  emitter.on('pointerup', (p) => { if (p.id === finger) finger = null; });
  s.touch.on('tap', (pt) => { if (s.time.now - pressedAt <= s.cfg.touch.tapMs) s.tap(pt); });

  s.touch.on('dragStart', (pt) => {
    held = { x: pt.x, yaw: s.yaw, last: s.yaw, at: s.time.now, speed: 0 };
    s.rotated = true;
    s.turnTo = null;
  });
  s.touch.on('drag', (pt) => {
    if (!held) return;
    s.yaw = held.yaw - (pt.x - held.x) * frame().k * s.cfg.touch.radPerPx;
    const now = s.time.now, dt = (now - held.at) / 1000;
    if (dt > 0.008) Object.assign(held, { speed: (s.yaw - held.last) / dt, last: s.yaw, at: now });
  });
  s.touch.on('dragEnd', () => {
    if (!held) return;
    const still = s.time.now - held.at > 90;   // prst sa pred pustením zastavil: pohľad ostane, kde je
    s.spin = still ? 0 : Math.max(-s.cfg.touch.maxSpin, Math.min(s.cfg.touch.maxSpin, held.speed));
    held = null;
  });
}
