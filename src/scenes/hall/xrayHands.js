// Prst na stanici kontroly (D4): vziať vec z obrazovky, odsunúť ju, dať do koša alebo majiteľovi, stlačiť zelené
// tlačidlo a lampu. Pravidlá sú v systems/xray.js, tu je len pohyb a to, čo je vidno.
import * as audio from '../../systems/audio.js';
import { clampPose, dropResult, goResult, inRect } from '../../systems/xray.js';
import { pickAt } from '../../systems/xrayShapes.js';

const REACH_OUT = 40;   // o toľko px vedľa obrazovky ešte prst vezme vec pri okraji

const inCircle = (c, pt, more = 0) => Math.hypot(pt.x - c.x, pt.y - c.y) <= c.r + more;

/** S = stav stanice zo scenes/hall/xray.js. */
export function xrayHands(h, S) {
  const { cfg, lib, hud, props } = S, L = cfg.layout, V = L.screen, T = cfg.timing;
  const asList = () => S.bag.items.map((o) => ({ ...o, shape: lib.get(o.id).shape }));
  const free = () => S.bag?.phase === 'play' && !S.bag.busy;

  const press = (pt) => {
    if (S.bag.task.kind !== 'find' && inCircle(L.go, pt, 8)) {
      hud.press('go');
      if (goResult(lib, S.bag.items) === 'done') S.pass();
      else { hud.shakeGo(T.shakeMs); S.shake(); S.mistake(); }
      return true;
    }
    if (S.bag.helped && inCircle(L.lamp, pt, 8)) { hud.press('lamp'); S.showRings(); return true; }
    return false;
  };

  const tween = (ms, ease, step, after) => {
    const run = { t: 0 };
    h.scene.tweens.add({ targets: run, t: 1, duration: ms, ease, onUpdate: () => step(run.t), onComplete: () => { step(1); after(); } });
  };
  const lerp = (a, b, t) => a + (b - a) * t;

  // Vec letí z miesta pustenia do cieľa a zmenší sa; na obrazovke už nie je.
  const fly = (held, to, size, ms, after) => {
    const { item, x, y } = held;
    tween(ms, 'Quad.easeIn', (t) => props.hold(lib.get(item.id).shape, lerp(x, to.x, t), lerp(y, to.y, t) - Math.sin(Math.PI * t) * 60, item.a, lerp(1.12, size, t)), () => {
      props.drop();
      S.held = null;
      after();
    });
  };

  // Chyba: vec sa po viditeľnej dráhe vráti na miesto, odkiaľ ju prst vzal, a zatrasie sa.
  const back = (held) => {
    const { item, x, y } = held, bag = S.bag, shape = lib.get(item.id).shape;
    bag.busy = true;
    const home = { x: V.x + item.x, y: V.y + item.y };
    S.mistake();
    tween(T.backMs, 'Sine.easeInOut', (t) => props.hold(shape, lerp(x, home.x, t), lerp(y, home.y, t) - Math.sin(Math.PI * t) * 50, item.a), () => {
      S.shake();
      tween(4 * T.shakeMs, 'Linear', (t) => props.hold(shape, home.x + Math.sin(t * Math.PI * 4) * 18, home.y, item.a), () => {
        props.drop();
        S.held = null;
        bag.busy = false;
        S.redraw();
      });
    });
  };

  h.on('tap', (pt) => {
    if (!free() || S.held) return;
    S.bag.idle = 0;
    press(pt);
  });

  h.on('dragStart', (pt) => {
    S.from = pt;
    if (!free() || S.held) return;
    S.bag.idle = 0;
    if (!inRect({ x: V.x - REACH_OUT, y: V.y - REACH_OUT, w: V.w + 2 * REACH_OUT, h: V.h + 2 * REACH_OUT }, pt.x, pt.y)) return;
    const i = pickAt(asList(), pt.x - V.x, pt.y - V.y, cfg.reach);
    if (i < 0) return;
    const [item] = S.bag.items.splice(i, 1);
    S.bag.items.push(item);   // chytená vec ide navrch
    const dx = V.x + item.x - pt.x, dy = V.y + item.y - pt.y;
    S.held = { item, dx, dy, x: V.x + item.x, y: V.y + item.y, moved: true };
    S.redraw();
    S.follow();
  });

  h.on('drag', (pt) => {
    const held = S.held;
    if (!held || !free()) return;
    S.bag.idle = 0;
    held.x = pt.x + held.dx;
    held.y = pt.y + held.dy;
    S.follow();
  });

  h.on('dragEnd', (pt) => {
    const held = S.held, bag = S.bag;
    if (!free()) return;
    // Prst, ktorý sa na tlačidle len pošmykol, je ťuk.
    if (!held) { if (S.from && inCircle(L.go, S.from, 8) && inCircle(L.go, pt, 8)) press(pt); else if (S.from && inCircle(L.lamp, S.from, 8) && inCircle(L.lamp, pt, 8)) press(pt); return; }
    bag.idle = 0;
    const { item } = held, def = lib.get(item.id).def;
    const result = dropResult(L, bag.task, def, pt.x, pt.y);
    if (result === 'mistake') { back(held); return; }
    if (result === 'stay') {
      Object.assign(item, clampPose(V, lib.get(item.id).shape, { x: held.x - V.x, y: held.y - V.y, a: item.a }));
      S.held = null;
      props.drop();
      S.redraw();
      return;
    }
    item.gone = true;
    bag.busy = true;
    if (result === 'binned') {
      audio.play('sfx_bin');
      fly(held, { x: L.bin.x + L.bin.w / 2, y: L.bin.y + 30 }, 0.35, T.binMs, () => { bag.busy = false; S.redraw(); S.clean(); });
    } else fly(held, { x: L.owner.x + L.owner.w / 2, y: L.owner.y + L.owner.h * 0.55 }, 0.6, T.binMs, () => { bag.busy = false; S.pass(); });
  });
}
