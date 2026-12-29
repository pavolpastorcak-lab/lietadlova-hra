// Nájdi stojisko v 3D: hlas povie číslo do 99, syn ho poskladá z číslic (okienka a číslice kreslí ui/standDigits.js). Zlá
// číslica sa len zatrasie, pri nečinnosti správna pulzuje a hlas vetu zopakuje, ťuk na okienko povie číslo. Po poslednej
// číslici sa číslo rozsvieti na správnom stojisku. Pravidlá výberu sú v rules.js, podložky v three/landing/parts.js.
import * as audio from '../../systems/audio.js';
import { createStandDigits } from '../../ui/standDigits.js';
import { digitsOf, pickNumber, pickTiles } from './rules.js';

const shown = [], said = [];   // posledné správne miesta a čísla; pamätá sa len za behu hry
/** Pre pickBusyStands (rules.js). */
export const recentStands = () => [...shown];

/** Číslo a číslice na toto pristátie; vyberá sa už pri príprave, aby sa hlas stihol načítať. */
export function pickTask(cfg) {
  const n = pickNumber(cfg, said);
  return { n, tiles: pickTiles(cfg, n) };
}

/**
 * o = { rules (airport.json → landing), cfg (port/landing.json), style (icons.json → style), root (HTML vrstva), target
 * (správne stojisko), task = pickTask(), onRight(i) }. Vráti { start(), tap(bod v herných px), remove(), robot() }.
 */
export function createStandGame(scene, stage, { rules, cfg, style, root, target, task, onRight }) {
  const want = digitsOf(task.n), used = new Set(), T = cfg.digits;
  let active = false, view = null, idle = null, filled = 0, turn = 0;

  const later = (sec, fn) => scene.time.delayedCall(sec * 1000, fn);
  const live = () => scene.live && !scene.leaving;
  const number = () => { turn += 1; audio.play(`num_${task.n}`); };
  // Číslo zaznie hneď po dohraní vety. Novší hlas (turn) starú vetu o číslo pripraví; poistka, keby koniec neprišiel.
  const say = () => {
    const mine = turn += 1, wait = new Promise((done) => later(cfg.parts.voiceMaxSec, done));
    Promise.race([audio.play(rules.standVoice), wait]).then(() => { if (mine === turn && active && live()) audio.play(`num_${task.n}`); });
  };
  const next = () => task.tiles.findIndex((d, i) => d === want[filled] && !used.has(i));
  const rearm = () => {
    idle?.remove();
    idle = later(rules.idleHintSec, () => {
      if (!active || !live()) return;
      view.pulse(next());
      say();
      rearm();
    });
  };
  const finish = () => {
    active = false;
    idle?.remove();
    turn += 1;
    later(T.flySec, () => {
      if (!live()) return;
      view.remove();
      view = null;
      stage.light(target);
      stage.pulse(target);
      number();
      later(T.litSec, () => { if (live()) onRight(target); });
    });
  };

  return {
    start() {
      active = true;
      shown.push(target);
      shown.splice(0, shown.length - 2);
      said.push(task.n);
      said.splice(0, said.length - cfg.number.remember);
      view = createStandDigits(root, T, style, { count: want.length, tiles: task.tiles });
      stage.showPads(); say(); rearm();
    },
    tap(p) {
      if (!active || !live()) return;
      const hit = view.hit(p);
      if (!hit) return;
      if (hit.box !== undefined) { number(); rearm(); return; }
      const i = hit.tile;
      if (task.tiles[i] !== want[filled]) { view.shake(i); rearm(); return; }
      used.add(i);
      view.fly(i, filled);
      filled += 1;
      if (filled === want.length) finish(); else rearm();
    },
    remove() { active = false; idle?.remove(); view?.remove(); view = null; },
    /** Pre robota: polohy v herných px. */
    robot() { return { active, n: task.n, want, filled, ...view?.state() }; },
  };
}
