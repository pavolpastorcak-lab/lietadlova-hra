// Váženie kufrov (M2): začiatok stanice pri páse. Jednému cestujúcemu sa nafúkne kufor, kamera s ním prejde
// k váhe, dieťa vyberá veci do košíka (a vracia), kým sa rameno nevyrovná. Nič sa neukladá: po prerušení sa hrá
// to isté zadanie znova (systems/weigh.js zo semienka). Kreslí three/hall/weighView.js, čísla data/hall/weigh.json.
import * as audio from '../../systems/audio.js';
import { library } from '../../systems/xray.js';
import { plan, toggle, hint, stateOf, inCase } from '../../systems/weigh.js';
import { tiltOf, itemZone, caseSlot, basketSlot } from '../../three/hall/weighMath.js';
import { onFloor } from '../../three/hall/xrayMath.js';
import { PERSON, inZone } from '../../three/hall/math.js';

export const WEIGH_VOICES = ['weigh_heavy', 'weigh_ok', 'weigh_light'];
const Z = { case: 6, basket: 12, fly: 130 };   // hĺbka veci v px (bližšie ku kamere)

/** Zadanie tohto letu, alebo null. who = systems/hallPeople.crowd(). */
export const weighTask = (cfg, seed, who) => (cfg.weigh ? plan(cfg.weigh, seed, who.people.length) : null);

/** h = kontext haly, task = weighTask(). Po návrate kamery k pásu zavolá done(). */
export function weigh(h, cfg, task, gift, done) {
  const W = cfg.weigh, L = W.layout, T = W.timing;
  const { time, scene, people, bags: list, view } = h;
  const props = view.weigh, i = task.owner, person = people[i], bag = list[i];
  const n = task.items.length, weights = task.items.map((o) => o.w);
  const look = gift ? { color: gift.color, trim: gift.ribbon } : h.who.bags[i];
  const row = { x: person.x, z: person.z, grow: person.grow, bx: bag.x, bz: bag.z };
  const feet = onFloor(W.camera, L.owner.x, L.owner.y, 0);
  const spot = { x: feet.x, z: feet.z, grow: (L.owner.h * 0.92 * feet.unit) / (PERSON.h * 1.07 * person.height) };
  const state = { swell: 1, go: 0, d: 0, open: 1, idle: 0, on: false };
  let out = weights.map(() => false), phase = 'puff', warned = false, alive = true, tilt = null, help = -1, clock = 0;
  const fly = weights.map(() => ({ t: 1 })), shake = weights.map(() => 0);

  const lean = () => tiltOf(L, weights, task.target, inCase(weights, out));   // jediná výchylka: obraz, dotyk aj robot
  props.setup(task, look, library(cfg.items));
  const camera = h.aside(W.camera);
  h.cleanup(() => {
    alive = false;
    scene.tweens.killTweensOf([state, camera, person, ...fly]);
    h.aside(null);
    Object.assign(person, { x: row.x, z: row.z, grow: row.grow, hop: 0, smile: 0, yaw: 0 });
    Object.assign(bag, { x: row.bx, z: row.bz, scale: 1, grow: 1, roll: 0 });
    props.clear();
  });

  const tiltTo = () => {
    tilt?.stop();
    tilt = scene.tweens.add({ targets: state, d: lean(), duration: T.flyMs + T.settleMs, ease: 'Back.easeOut' });
  };

  // majiteľ s kufrom ide spolu s kamerou, takže ostáva v obraze
  const follow = () => {
    const u = state.go, at = (a, b) => a + (b - a) * u, moving = u > 0 && u < 1;
    camera.t = u;
    person.x = at(row.x, spot.x);
    person.z = at(row.z, spot.z);
    person.grow = at(row.grow, spot.grow);
    person.hop = moving ? Math.abs(Math.sin(u * 16)) * 0.22 : person.hop;
    bag.x = at(row.bx, spot.x - 2);
    bag.z = at(row.bz, spot.z);
    bag.scale = Math.max(0, 1 - u * 1.6);
  };
  const travel = (to, then) => scene.tweens.add({
    targets: state, go: to, duration: T.panMs, ease: 'Sine.easeInOut', onUpdate: follow,
    onComplete: () => { follow(); person.hop = 0; then(); },
  });

  state.d = lean();
  scene.tweens.add({
    targets: state, swell: 1.35, duration: T.puffMs, ease: 'Elastic.easeOut',
    onComplete: () => {
      phase = 'pan';
      props.show();   // až teraz: v rade sa váha nekreslí
      travel(1, () => {
        phase = 'play';
        state.idle = 0;
        audio.play('weigh_heavy');
      });
    },
  });

  const finish = () => {
    if (!alive) return;
    phase = 'back';
    person.smile = 0;
    state.swell = 1;   // kufor už váži, koľko má
    travel(0, done);
  };

  // kufor sa zavrie, lampa zasvieti, majiteľ sa usmeje
  const win = () => {
    if (!alive) return;
    phase = 'win';
    state.on = true;
    person.smile = 1;
    h.hop(i);
    scene.tweens.add({ targets: state, open: 0, duration: T.closeMs, ease: 'Bounce.easeOut' });
    let over = false;
    const go = () => { if (!over) { over = true; finish(); } };
    const short = new Promise((r) => time.delayedCall(T.okMs, r));
    Promise.all([audio.play('weigh_ok'), short]).then(go);
    time.delayedCall(T.okMaxMs, go);
  };

  h.on('tap', (pt) => {
    if (phase !== 'play') return;
    state.idle = 0;
    help = -1;
    const hit = out.map((o, k) => ({ k, z: itemZone(L, k, n, o, lean()) }))
      .filter((c) => inZone(c.z, pt.x, pt.y))
      .sort((a, b) => Math.hypot(a.z.x - pt.x, a.z.y - pt.y) - Math.hypot(b.z.x - pt.x, b.z.y - pt.y))[0];
    if (!hit || fly[hit.k].t < 1) return;
    const k = hit.k, next = toggle(out, k);
    if (!next) {   // posledná vec v kufri ostáva: len sa zatrasie
      scene.tweens.killTweensOf(fly[k]);
      shake[k] = 1;
      return;
    }
    out = next;
    fly[k].t = 0;
    scene.tweens.add({ targets: fly[k], t: 1, duration: T.flyMs, ease: 'Sine.easeInOut' });
    tiltTo();
    const now = stateOf(weights, task.target, out);
    if (now === 'ok') {
      phase = 'settle';
      time.delayedCall(T.flyMs + T.settleMs, win);
    } else if (now === 'light' && !warned) {
      warned = true;
      time.delayedCall(T.flyMs, () => { if (alive && phase === 'play') audio.play('weigh_light'); });
    }
  });

  h.frame((dt) => {
    clock += dt;
    if (phase === 'play') {
      state.idle += dt;
      if (help < 0 && state.idle >= T.idleSec) help = hint(weights, task.target, out);
    }
    bag.grow = state.swell;
    bag.roll = phase === 'puff' ? Math.sin(clock * 22) * 0.05 : 0;
    props.pose(state.d, state.open, state.on);
    weights.forEach((_, k) => {
      // poloha: medzi miestom v kufri (hýbe sa s miskou) a miestom v košíku, oblúkom
      const inside = caseSlot(L, k, n), away = basketSlot(L, k, n), u = out[k] ? fly[k].t : 1 - fly[k].t;
      const a = { x: inside.x, y: inside.y + state.d }, x = a.x + (away.x - a.x) * u;
      const y = a.y + (away.y - a.y) * u - Math.sin(u * Math.PI) * T.arc;
      const moving = fly[k].t < 1;
      shake[k] = Math.max(0, shake[k] - dt * 2.5);
      const pulse = (help === k ? 1 + 0.16 * Math.abs(Math.sin(clock * 5)) : 1) * (1 - 0.08 * u);   // v košíku o kúsok menšia
      const hidden = !out[k] && !moving && state.open < 0.5;   // zavreté veko veci zakryje
      props.item(k, x, y, moving ? Z.fly : out[k] ? Z.basket : Z.case, hidden ? 0 : pulse, Math.sin(clock * 30) * 0.16 * shake[k]);
    });
  });

  // Pre robota: plochy vecí v herných px, váha a nápoveda.
  h.robotWeigh(() => ({
    phase, sum: inCase(weights, out), target: task.target, owner: i, hint: help, warned, lid: state.open,
    tilt: lean(), items: out.map((o, k) => ({ ...itemZone(L, k, n, o, lean()), weight: weights[k], out: o, id: task.items[k].id })),
  }));
}
