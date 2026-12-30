// Pravidlá obrazovky prestávky bez Phaseru, spoločné pre 2D (Rest.js) aj 3D (Rest3d.js): hlas pri začiatku a po ťuku
// najviac raz za voiceRepeatMs, v noci ťuk nepustí, po uplynutí svitá, rodič končí podržaním. Priebeh: systems/rest.js.
import * as rest from '../../systems/rest.js';
import * as stats from '../../systems/stats.js';

/** cfg = data/parent.json → rest; spoke = čas posledného hlasu z predchádzajúcej verzie obrazovky (pri poruche 3D);
 *  play(kľúč) = hlas, onWake() = svitá, onLeave() = odchod domov. */
export function createRest({ cfg, spoke, play, onWake, onLeave }) {
  // Po konci sa opona ešte zatvára a tick beží: bez tohto by po podržaní rodičom v noci svitlo a hodiny ostali ráno.
  let done = false;
  const r = {
    dawn: false,
    spoke,
    speak() {
      r.spoke = performance.now();
      play('st_rest');
    },
    /** Pri vstupe: prestávka sa neráta do času hrania; hlas, ak ešte nezaznel. */
    start() {
      stats.pause(true, Date.now());
      if (r.spoke === undefined) r.speak();
    },
    stop() { stats.pause(false, Date.now()); },
    /** Ťuk na lietadlo. */
    tap() {
      if (done) return;
      if (r.dawn) r.end();
      else if (performance.now() - r.spoke >= cfg.voiceRepeatMs) r.speak();
    },
    /** Raz za sekundu: uplynul čas? */
    tick() {
      if (done || r.dawn || rest.remaining(Date.now()) > 0) return;
      r.dawn = true;
      onWake();
    },
    /** Ťuk po svitaní alebo rodič podržaním. */
    end() {
      if (done) return;
      done = true;
      rest.end(Date.now());
      onLeave();
    },
  };
  return r;
}
