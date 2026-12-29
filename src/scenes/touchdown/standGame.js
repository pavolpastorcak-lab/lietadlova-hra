// Nájdi stojisko v 3D: hlas povie číslo, syn ťukne na podložku na ploche. Zlé číslo aj obsadené miesto sa len zatrasie, pri nečinnosti správne
// pulzuje a hlas ho zopakuje (ako stands.js v 2D). Čísla vyberá rules.js, kreslí a ťuk premieta three/landing/stage.js.
import * as audio from '../../systems/audio.js';
import { frame } from '../../ui/hudParts.js';

const shown = [];   // správne miesta naposledy ukázaných stojísk; pamätá sa len za behu hry
/** Pre pickBusyStands (rules.js). */
export const recentStands = () => [...shown];

/** stands = { nums, target, busy }, onRight(i) sa zavolá raz. Vráti { start(), tap(bod v herných px) }. */
export function createStandGame(scene, stage, rules, stands, onRight) {
  let active = false, idle = null;
  const say = () => {
    audio.play(rules.standVoice);
    scene.time.delayedCall(rules.numberDelaySec * 1000, () => { if (active && scene.live) audio.play(`num_${stands.nums[stands.target]}`); });
  };
  const rearm = () => {
    idle?.remove();
    idle = scene.time.delayedCall(rules.idleHintSec * 1000, () => {
      if (!active || !scene.live) return;
      stage.pulse(stands.target);
      say();
      rearm();
    });
  };
  return {
    start() {
      active = true;
      shown.push(stands.target);
      shown.splice(0, shown.length - 2);
      stage.showPads(); say(); rearm();
    },
    tap(p) {
      if (!active) return;
      const f = frame(), i = stage.padAt(f.x + p.x * f.k, f.y + p.y * f.k);
      if (i < 0) return;
      if (i !== stands.target) { stage.shake(i); rearm(); return; }
      active = false;
      idle?.remove();
      stage.pulse(i);
      onRight(i);
    },
  };
}
