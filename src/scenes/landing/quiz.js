// Kvíz s vlajkami po pristátí: 4 vlajky, správna na náhodnej pozícii. Čísla sú v data/economy.json → quiz.
import * as data from '../../systems/data.js';
import * as audio from '../../systems/audio.js';
import * as fx from '../../ui/fx.js';
import { landVoice } from '../../systems/weather.js';
import { confetti } from '../../ui/fx-particles.js';
import { addSprite } from '../../systems/sprites.js';
import { bigFlag, hasFlag } from '../../ui/flags.js';
import { showCountryName } from './countryName.js';

export const quizCfg = () => (data.get('economy') || {}).quiz;
export const FLAG_DEPTH = 2;   // nad závojom dňa a noci (depth 1), aby mala vlajka pravé farby

// Čisté zloženie možností: správna + (options-1) rôznych iných vlajok, zamiešané.
export function buildOptions(dest, dests, quiz, rng = Math.random, has = () => true) {
  const right = dest.flag;
  const pool = [];
  const add = (k) => { if (k && k !== right && has(k) && !pool.includes(k)) pool.push(k); };   // vlajka bez kresby sa neponúka
  (dests || []).forEach((d) => add(d.flag));
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const extra = [];
  (quiz.extraFlags || []).forEach((k) => { if (k !== right && has(k) && !pool.includes(k) && !extra.includes(k)) extra.push(k); });
  const need = Math.max(1, quiz.options) - 1;
  const wrong = shuffle(pool).slice(0, need);
  if (wrong.length < need) wrong.push(...shuffle(extra).slice(0, need - wrong.length));
  return shuffle([right, ...wrong]);
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Spustí kvíz. onDone(firstTry) sa zavolá po oslave správnej odpovede.
export function startQuiz(scene, input, dest, onDone) {
  const q = quizCfg();
  const keys = buildOptions(dest, data.get('destinations'), q, Math.random, hasFlag);
  let alive = true, ready = false, done = false, firstTry = true, idle = null;
  const items = [];
  scene.events.once('shutdown', () => { alive = false; audio.stopVoice(); if (idle) idle.remove(false); });

  const total = keys.length * q.flagW + (keys.length - 1) * q.gap;
  const h = Math.round(q.flagW * 0.75);
  const hint = () => { if (alive && !done) audio.play('quiz_flag'); };
  const armIdle = () => {
    if (idle) idle.remove(false);
    idle = scene.time.addEvent({ delay: q.idleMs, callback: () => { hint(); armIdle(); } });
  };

  keys.forEach((key, i) => {
    const x = 640 - total / 2 + q.flagW / 2 + i * (q.flagW + q.gap);
    const spr = addSprite(scene, bigFlag(scene, key), x, q.y, { w: q.flagW });
    const obj = spr || scene.add.rectangle(x, q.y, q.flagW, h, 0x999999).setStrokeStyle(8, 0xffffff);
    obj.setVisible(false).setDepth(FLAG_DEPTH);
    const it = { key, obj, spr, off: false, base: obj.scale };
    items.push(it);
    input.onTapIn(input.hitZone(x, q.y, q.flagW + 20, h + 20), () => tap(it));
  });

  function tap(it) {
    if (!ready || done || it.off) return;
    armIdle();
    if (it.key !== dest.flag) {
      firstTry = false;
      it.off = true;
      scene.tweens.killTweensOf(it.obj);
      const bx = it.obj.x;
      scene.tweens.add({ targets: it.obj, x: bx + 12, duration: 60, yoyo: true, repeat: 3, onComplete: () => it.obj.setX(bx) });
      if (it.spr) it.spr.setTint(0x888888); else it.obj.setAlpha(0.4);
      return;
    }
    done = true;
    if (idle) idle.remove(false);
    items.forEach((o) => { if (o !== it) scene.tweens.add({ targets: o.obj, alpha: 0, duration: 300 }); });
    scene.tweens.add({ targets: it.obj, x: 640, y: q.y - 20, scale: it.base * 1.5, duration: 400, ease: 'Back.out' });
    const gap = ((data.get('airport').landing || {}).countryText || {}).gap || 24;
    showCountryName(scene, dest, 640, q.y - 20 + (it.obj.displayHeight / it.obj.scale) * it.base * 1.5 / 2 + gap);
    fx.sparks(scene, 640, q.y - 20);
    confetti(scene, 640, q.y - 20);
    audio.play('sfx_star');
    // Obrazovka ostane, kým syn neťukne (po poistke tapAfterMs); po idleMs vlajka jemne pulzuje.
    const t0 = scene.time.now;
    let left = false;
    input.on('tap', (pt) => {
      if (!alive || left || scene.time.now - t0 < q.tapAfterMs) return;
      if (pt.x < 125 && pt.y < 125) return;    // ikona domov má vlastný ťuk
      left = true;
      onDone(firstTry);
    });
    scene.time.addEvent({
      delay: q.idleMs, loop: true,
      callback: () => {
        if (!alive || left) return;
        scene.tweens.add({ targets: it.obj, scale: it.base * 1.65, duration: 350, yoyo: true, ease: 'Sine.inOut' });
      },
    });
  }

  (async () => {
    const capped = (p) => Promise.race([p, wait(q.maxWaitMs)]);
    await capped(audio.play(landVoice(dest.id)));
    if (!alive) return;
    await wait(q.gapMs);
    if (!alive) return;
    items.forEach((it) => {
      it.obj.setVisible(true);
      fx.press(scene, it.obj);
    });
    ready = true;
    armIdle();
    await capped(audio.play('quiz_flag'));
  })();
}
