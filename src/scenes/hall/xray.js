// Kontrola kufrov röntgenom (D4): kufor vojde do tunela, na obrazovke svieti obsah, po kontrole vyjde k majiteľovi.
// Tri druhy úloh a náročnosť: systems/xray.js. Prst: xrayHands.js, miesta: xrayStage.js. Poradie kufra sa neukladá:
// po návrate sa stanica hrá od prvého kufra s rovnakými úlohami (semienko letu a počet kontrol sa nezmenili).
import * as data from '../../systems/data.js';
import * as audio from '../../systems/audio.js';
import * as hall from '../../systems/hall.js';
import * as stats from '../../systems/stats.js';
import { bagTask, goResult, helpTargets, levelFor, library } from '../../systems/xray.js';
import { freePoint } from '../../systems/xrayShapes.js';
import { frame } from '../../ui/hudParts.js';
import { createScreen } from '../../ui/hall/xrayScreen.js';
import { createXrayHud } from '../../ui/hall/xrayHud.js';
import { arrive, onBelt, snap, xraySpots } from './xrayStage.js';
import { voiceQueue } from './xrayVoice.js';
import { xrayHands } from './xrayHands.js';

const WALK_MS = 700;

export function xray(h, done) {
  const { xray: cfg, items } = hall.config();
  const lib = library(items), L = cfg.layout, V = L.screen, T = cfg.timing;
  const checks = stats.checks(Date.now()), level = levelFor(cfg, checks);
  const spots = xraySpots(cfg, h.seed, h.actors), { people, bags } = h.actors;
  arrive(h.actors, spots);
  snap(h.actors, spots);

  // hustota textúry: najviac 1,5-násobok zobrazenej veľkosti, v úspornom stupni 1
  const density = frame().k * Math.min(devicePixelRatio || 1, h.scene.world.lite ? 1 : 1.5);
  const screen = createScreen(lib, V, density);
  const hud = createXrayHud(h.layer.root, data.get('icons'), L, cfg.rings);
  const props = h.view.xray;
  const voice = voiceQueue(h.speaking);
  audio.preload(['st_xray_go', 'st_xray_ok', 'st_xray_help', 'sfx_bin']);
  props.light(0);

  const S = { cfg, lib, hud, props, bag: null, held: null, from: null };
  let no = -1, previous = null, goSaid = false, clock = 0, shaking = 0;
  h.cleanup(() => { voice.stop(); hud.destroy(); props.clear(); h.moving = false; });

  const tween = (targets, props_, ms, after) => h.scene.tweens.add({ targets, ...props_, duration: ms, onComplete: after });
  const walk = (i, toX, ms, after) => {
    const a = people[i], from = a.x, run = { t: 0 };
    h.scene.tweens.add({
      targets: run, t: 1, duration: ms,
      onUpdate: () => { a.x = from + (toX - from) * run.t; a.hop = Math.abs(Math.sin(run.t * 14)) * 0.2; a.yaw = toX > from ? 0.7 : -0.7; },
      onComplete: () => { a.x = toX; a.hop = 0; a.yaw = 0; a.home = { x: toX, z: a.z }; after?.(); },
    });
  };

  S.redraw = () => {
    screen.draw(S.bag.items, S.held ? S.bag.items.indexOf(S.held.item) : -1);
    props.show(screen.canvas);
  };
  S.follow = () => props.hold(lib.get(S.held.item.id).shape, S.held.x, S.held.y, S.held.item.a, 1.12, clock * 3);
  S.shake = () => { shaking = 4 * T.shakeMs / 1000; };
  S.mistake = () => { S.bag.mistakes += 1; S.bag.idle = 0; };
  S.showRings = () => { S.bag.rings = true; };
  S.clean = () => { if (S.bag.task.kind !== 'find') hud.go(true, checks < cfg.pulseUntil && goResult(lib, S.bag.items) === 'done'); };

  const sayTask = () => voice.say(S.bag.task.kind === 'find' ? `find_${S.bag.task.target}` : 'st_security');

  const light = (from, to, ms, after) => h.scene.tweens.addCounter({ from, to, duration: ms, onUpdate: (tw) => props.light(tw.getValue()), onComplete: () => { props.light(to); after?.(); } });

  const scan = () => {
    const bag = S.bag, { kind, target } = bag.task;
    h.moving = false;
    bag.phase = 'scan';
    S.redraw();
    if (kind === 'find') hud.bubble(lib.get(target).shape);
    S.clean();
    light(0, 1, T.scanMs, () => {
      bag.phase = 'play';
      // prvý pokyn stanice už hrá; ďalej len pri zmene úlohy
      if (kind === 'find') sayTask();
      else if (previous === 'find') sayTask();
      previous = kind;
    });
  };

  const start = () => {
    no += 1;
    const owner = spots.who[no], task = bagTask(cfg, lib, h.seed, no, checks);
    S.bag = {
      no, owner, task, phase: 'enter', busy: false, idle: 0, time: 0, mistakes: 0, helped: false, rings: false,
      items: task.items.map((o) => ({ ...o, gone: false })),
    };
    if (task.kind === 'find') audio.preload([`find_${task.target}`]);
    const a = people[owner];
    if (no > 0) {
      Object.assign(a, { x: spots.away, z: spots.owner.z, grow: spots.owner.grow });
      walk(owner, spots.owner.x, WALK_MS);
    }
    h.moving = true;
    spots.who.slice(no + 1).forEach((i, k) => {
      if (k >= L.wait.length) return;
      bags[i].scale = 1;
      tween(bags[i], { x: spots.wait(k).x }, T.rideMs);
    });
    tween(bags[owner], { x: spots.tunnel.x }, T.rideMs, scan);
  };

  // Kufor je v poriadku (alebo sa vec našla): vyjde z tunela, majiteľ si ho vezme a odíde.
  S.pass = () => {
    const bag = S.bag, owner = bag.owner, a = people[owner], b = bags[owner];
    bag.phase = 'out';
    hud.go(false);
    hud.lamp(false);
    hud.rings([]);
    hud.bubble(null);
    voice.drop();
    voice.say('st_xray_ok');
    if (!bag.mistakes) { a.smile = 1; h.smiled(); h.hop(owner); }
    light(1, 0, T.scanMs, () => {
      h.moving = true;
      tween(b, { x: spots.exit.x }, T.rideMs, () => {
        h.moving = false;
        h.scene.time.delayedCall(T.doneMs, () => {
          onBelt(b, { x: b.x, y: spots.exit.y, z: b.z });
          tween(b, { x: a.x - 1.7, y: 0, z: a.z, floor: 0.02 }, 300, () => {
            const away = spots.away, lead = a.x - b.x;
            const follow = h.frame(() => { b.x = a.x - lead; });
            walk(owner, away, WALK_MS * 1.4, () => {
              follow();
              b.scale = 0;
              a.scale = 0;
              a.smile = 0;
              if (no + 1 < spots.who.length) start(); else done();
            });
          });
        });
      });
    });
  };

  const ringList = () => helpTargets(lib, S.bag.task, S.bag.items).map((i) => {
    if (i === 'go') return { x: L.go.x, y: L.go.y, r: L.go.r + 16 };
    const o = S.bag.items[i], { x0, x1, y0, y1 } = lib.get(o.id).shape.box, held = S.held?.item === o;
    return { x: held ? S.held.x : V.x + o.x, y: held ? S.held.y : V.y + o.y, r: Math.max(62, Math.max(x1 - x0, y1 - y0) * 0.55) };
  });

  h.frame((dt) => {
    clock += dt;
    if (shaking > 0) shaking = Math.max(0, shaking - dt);
    props.nudge(shaking ? Math.sin(clock * 55) * 10 * Math.min(1, shaking * 6) : 0);
    const bag = S.bag;
    if (!bag || bag.phase !== 'play') return;
    if (S.held && !bag.busy) S.follow();
    if (bag.rings) hud.rings(ringList());
    if (bag.busy || voice.busy) return;
    bag.time += dt;
    bag.idle = S.held ? 0 : bag.idle + dt;
    if (!goSaid && bag.task.kind !== 'find' && bag.time >= T.goSec) { goSaid = true; voice.say('st_xray_go'); return; }
    if (!bag.helped && (bag.time >= T.helpSec || bag.mistakes >= T.helpMistakes)) {
      bag.helped = true;
      hud.lamp(true);
      voice.say('st_xray_help');
    } else if (bag.idle >= T.idleSec) { bag.idle = 0; sayTask(); }
  });

  xrayHands(h, S);

  // Pre robota: čo je na obrazovke a kde to chytiť (herné súradnice).
  h.robot(() => {
    const bag = S.bag, list = bag.items.map((o) => ({ ...o, shape: lib.get(o.id).shape }));
    return {
      bag: bag.no, kind: bag.task.kind, target: bag.task.target, checks, level: level.from,
      ready: bag.phase === 'play' && !bag.busy && !S.held, mistakes: bag.mistakes, time: bag.time,
      held: S.held ? { id: S.held.item.id, x: S.held.x, y: S.held.y } : null,
      items: bag.items.map((o, i) => {
        const p = o.gone ? null : freePoint(list, i);
        return { id: o.id, bad: !!lib.get(o.id).def.bad, gone: o.gone, x: V.x + o.x, y: V.y + o.y, grab: p && { x: V.x + p[0], y: V.y + p[1] } };
      }),
      hud: hud.state(), density,
    };
  });

  start();
}
