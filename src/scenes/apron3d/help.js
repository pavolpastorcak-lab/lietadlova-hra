// Hlasy a pomoc uvoľňovania v 3D: pokyn, rada otočiť sa, opakovanie po nečinnosti a lampa, ktorá zakrúžkuje
// vozidlo s voľnou cestou (po čase alebo po chybách). Čas beží len pri viditeľnej hre (volá sa zo snímok).
import * as audio from '../../systems/audio.js';
import { movable } from '../apron/board.js';
import { seen, shotOf } from '../../three/apron/math.js';

const LOOK = 0.35;      // toľko strechy stačí, aby krúžok nebolo treba dotáčať
const STEP = Math.PI / 12;

export function createHelp(s, lamp) {
  const cfg = s.cfg.help, voice = s.cfg.voice;
  let idle = 0, quiet = 0, errors = 0, repeats = 0, offered = false, target = null, alive = true;

  const show = (on) => { offered = on; lamp.style.display = on ? 'flex' : 'none'; };
  const offer = () => {
    if (offered) return;
    show(true);
    audio.play(voice.help);
  };

  // Natočenie (najbližšie k terajšiemu), pri ktorom vozidlo vidno.
  function viewOf(list, i) {
    for (let k = 0; k <= 12; k++) {
      for (const side of k ? [1, -1] : [1]) {
        const yaw = s.yaw + side * k * STEP;
        if (seen(shotOf(s.cfg, yaw, s.fit), list, i, innerWidth, innerHeight).share >= (k ? 0.6 : LOOK)) return yaw;
      }
    }
    return s.yaw;
  }

  return {
    start(solved) {
      show(false);
      audio.play(voice.start).then(() => {
        if (!alive || solved >= cfg.turnFirst) return;
        s.time.delayedCall(cfg.turnVoiceMs, () => { if (alive && !s.rotated && s.phase === 'play') audio.play(voice.turn); });
      });
    },
    tick(dt) {
      if (s.phase !== 'play') return;
      idle += dt; quiet += dt;
      if (idle >= cfg.idleSec) offer();
      else if (quiet >= cfg.repeatSec && repeats < cfg.repeats && !offered) { quiet = 0; repeats++; audio.play(voice.start); }
      if (!target) return;
      const b = target.boxes[0];
      s.view.circle({ x: b.x, y: b.h + 0.6, z: b.z }, s.clock);
    },
    touched() { quiet = 0; },
    correct() { idle = quiet = errors = repeats = 0; target = null; s.view.circle(null); show(false); },
    error() { quiet = 0; if (++errors >= cfg.errors) offer(); },
    /** Ťuk na lampu: najlepšie viditeľné voľné vozidlo, zakrytému sa pohľad dotočí. */
    lamp() {
      const list = s.standing(), free = new Set(movable(s.board));
      let best = null, share = -1;
      list.forEach((car, i) => {
        if (!free.has(car.piece)) return;
        const got = seen(shotOf(s.cfg, s.yaw, s.fit), list, i, innerWidth, innerHeight).share;
        if (got > share) { share = got; best = i; }
      });
      if (best === null) return;
      quiet = 0;
      target = list[best];
      s.spin = 0;
      if (share < LOOK) s.turnTo = viewOf(list, best);
    },
    target: () => target,
    offered: () => offered,
    /** Pre robota: posunie čas bez dotyku. */
    skip(sec) { idle += sec; quiet += sec; },
    stop() { alive = false; },
  };
}
