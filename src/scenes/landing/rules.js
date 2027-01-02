// Pravidlá kvízu s vlajkami, spoločné pre plochú (landing/quiz.js) aj 3D verziu (Landing3d.js). Bez Phaseru.
// Kreslí ten, kto kvíz spúšťa; tu je len priebeh: kedy sa dá ťukať, čo je správne, hlasy a bonus za prvý pokus.
import * as data from '../../systems/data.js';
import { landVoice } from '../../systems/weather.js';

export const quizCfg = () => (data.get('economy') || {}).quiz;

/** Bratislava a mesto bez kresby vlajky kvíz nemajú. */
export const hasQuiz = (dest, has) => !!(dest && dest.id !== 'bts' && quizCfg() && has(dest.flag));

/** "Finland / Suomi" (rovnaké názvy raz). */
export function countryLabel(dest) {
  const n = dest && dest.countryName;
  if (!n) return '';
  return n.intl === n.local ? n.intl : `${n.intl} / ${n.local}`;
}

// Čisté zloženie možností: správna + (options-1) rôznych iných vlajok, zamiešané.
export function buildOptions(dest, dests, quiz, rng = Math.random, has = () => true) {
  const right = dest.flag;
  const alike = (quiz.alike || []).find((g) => g.includes(right)) || [right];   // podobná vlajka sa k správnej neponúkne
  const pool = [];
  const add = (k) => { if (k && !alike.includes(k) && has(k) && !pool.includes(k)) pool.push(k); };   // vlajka bez kresby sa neponúka
  (dests || []).forEach((d) => add(d.flag));
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const extra = [];
  (quiz.extraFlags || []).forEach((k) => { if (!alike.includes(k) && has(k) && !pool.includes(k) && !extra.includes(k)) extra.push(k); });
  const need = Math.max(1, quiz.options) - 1;
  const wrong = shuffle(pool).slice(0, need);
  if (wrong.length < need) wrong.push(...shuffle(extra).slice(0, need - wrong.length));
  return shuffle([right, ...wrong]);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const HOME = 125;   // ikona domov má vlastný ťuk

/**
 * env = { dest, keys, missed (už raz ťukol zle: bez bonusu), delay(ms, fn) → { remove() }, now() → ms,
 *         play(kľúč) → Promise, stopVoice(), view: { show(), wrong(key), right(key), pulse(key) } }
 */
export function createQuiz(env, q = quizCfg()) {
  const { dest, keys, view } = env;
  const off = new Set();
  let alive = true, ready = false, done = false, left = false, firstTry = !env.missed, idle = null, doneAt = 0;

  const arm = () => {
    idle?.remove(false);
    idle = env.delay(q.idleMs, () => { if (alive && !done) env.play('quiz_flag'); arm(); });
  };
  const beat = () => env.delay(q.idleMs, () => { if (alive && !left) { view.pulse(dest.flag); beat(); } });

  return {
    /** Najprv dohrá hlas pristátia, až potom sa ukážu vlajky. */
    async start() {
      const capped = (p) => Promise.race([p, sleep(q.maxWaitMs)]);
      await capped(env.play(landVoice(dest.id)));
      if (!alive) return;
      await sleep(q.gapMs);
      if (!alive) return;
      view.show();
      ready = true;
      arm();
      await capped(env.play('quiz_flag'));
    },
    tap(key) {
      if (!ready || done || off.has(key)) return;
      arm();
      if (key !== dest.flag) {
        firstTry = false;
        off.add(key);
        view.wrong(key);
        return;
      }
      done = true;
      doneAt = env.now();
      idle?.remove(false);
      view.right(key);
      env.play('sfx_star');
      beat();   // obrazovka ostane, kým syn neťukne; po idleMs vlajka jemne pulzuje
    },
    /** Ťuk po oslave: true práve raz = choď ďalej. pt v herných px. */
    next(pt) {
      if (!alive || !done || left || env.now() - doneAt < q.tapAfterMs) return false;
      if (pt.x < HOME && pt.y < HOME) return false;
      left = true;
      return true;
    },
    stop() {
      alive = false;
      idle?.remove(false);
      env.stopVoice();
    },
    get firstTry() { return firstTry; },
    get done() { return done; },
    get ready() { return ready; },
    off: (key) => off.has(key),
  };
}
