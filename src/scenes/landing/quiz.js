// Plochý kvíz s vlajkami po pristátí: 4 vlajky, správna na náhodnej pozícii. Pravidlá sú v rules.js (spoločné s 3D),
// čísla v data/economy.json → quiz.
import * as data from '../../systems/data.js';
import * as audio from '../../systems/audio.js';
import * as fx from '../../ui/fx.js';
import { confetti } from '../../ui/fx-particles.js';
import { addSprite } from '../../systems/sprites.js';
import { bigFlag, hasFlag } from '../../ui/flags.js';
import { showCountryName } from './countryName.js';
import { buildOptions, createQuiz, quizCfg } from './rules.js';

export { buildOptions, quizCfg };
export const FLAG_DEPTH = 2;   // nad závojom dňa a noci (depth 1), aby mala vlajka pravé farby

// Spustí kvíz. onDone(firstTry) sa zavolá po oslave správnej odpovede. missed = v 3D už raz ťukol zle.
export function startQuiz(scene, input, dest, onDone, missed = false) {
  const q = quizCfg();
  const keys = buildOptions(dest, data.get('destinations'), q, Math.random, hasFlag);
  const items = new Map();
  const h = Math.round(q.flagW * 0.75);

  const view = {
    show() {
      items.forEach((it) => {
        it.obj.setVisible(true);
        fx.press(scene, it.obj);
      });
    },
    wrong(key) {
      const it = items.get(key);
      scene.tweens.killTweensOf(it.obj);
      const bx = it.obj.x;
      scene.tweens.add({ targets: it.obj, x: bx + 12, duration: 60, yoyo: true, repeat: 3, onComplete: () => it.obj.setX(bx) });
      if (it.spr) it.spr.setTint(0x888888); else it.obj.setAlpha(0.4);
    },
    right(key) {
      const it = items.get(key);
      items.forEach((o) => { if (o !== it) scene.tweens.add({ targets: o.obj, alpha: 0, duration: 300 }); });
      scene.tweens.add({ targets: it.obj, x: 640, y: q.y - 20, scale: it.base * 1.5, duration: 400, ease: 'Back.out' });
      const gap = ((data.get('airport').landing || {}).countryText || {}).gap || 24;
      showCountryName(scene, dest, 640, q.y - 20 + (it.obj.displayHeight / it.obj.scale) * it.base * 1.5 / 2 + gap);
      fx.sparks(scene, 640, q.y - 20);
      confetti(scene, 640, q.y - 20);
    },
    pulse(key) {
      const it = items.get(key);
      scene.tweens.add({ targets: it.obj, scale: it.base * 1.65, duration: 350, yoyo: true, ease: 'Sine.inOut' });
    },
  };

  const quiz = createQuiz({
    dest, keys, missed, view,
    delay: (ms, fn) => scene.time.delayedCall(ms, fn), now: () => scene.time.now,
    play: (key) => audio.play(key), stopVoice: () => audio.stopVoice(),
  });
  scene.events.once('shutdown', () => quiz.stop());

  const total = keys.length * q.flagW + (keys.length - 1) * q.gap;
  keys.forEach((key, i) => {
    const x = 640 - total / 2 + q.flagW / 2 + i * (q.flagW + q.gap);
    const spr = addSprite(scene, bigFlag(scene, key), x, q.y, { w: q.flagW });
    const obj = spr || scene.add.rectangle(x, q.y, q.flagW, h, 0x999999).setStrokeStyle(8, 0xffffff);
    obj.setVisible(false).setDepth(FLAG_DEPTH);
    items.set(key, { obj, spr, base: obj.scale });
    input.onTapIn(input.hitZone(x, q.y, q.flagW + 20, h + 20), () => quiz.tap(key));
  });
  input.on('tap', (pt) => { if (quiz.next(pt)) onDone(quiz.firstTry); });

  quiz.start();
}
