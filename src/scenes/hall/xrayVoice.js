// Hlasy na kontrole sa nesmú skákať do reči: jeden hrá, najviac jeden čaká (novší nahradí čakajúci).
// systems/audio.play() by inak bežiaci hlas prerušil.
import * as audio from '../../systems/audio.js';

const HANG_MS = 20000;   // poistka: keby sa prísľub zvuku nikdy nesplnil (uspatý AudioContext)

/** first = prísľub hlásenia, ktoré už beží (prvý pokyn stanice); play = prehratie kľúča (test dá vlastné). */
export function voiceQueue(first, play = audio.play) {
  let busy = false, next = null, alive = true;
  const run = (start) => {
    busy = true;
    let over = false;
    const end = () => {
      if (over) return;
      over = true;
      clearTimeout(guard);
      busy = false;
      const waiting = next;
      next = null;
      if (alive && waiting) run(waiting);
    };
    const guard = setTimeout(end, HANG_MS);
    Promise.resolve(start()).then(end, end);
  };
  if (first) run(() => first);
  return {
    say(key) {
      if (busy) next = () => play(key);
      else run(() => play(key));
    },
    /** Zahodí čakajúci hlas (úloha, ku ktorej patril, sa skončila). */
    drop() { next = null; },
    get busy() { return busy; },
    stop() { alive = false; next = null; },
  };
}
