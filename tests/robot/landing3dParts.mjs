// Časti robota 3D pristátia: stráženie tlačidla klapiek a kolies pri hraní (landing3d.mjs) a snímky ovládania
// (súčasť ručného scenára pristatie3d-vzhlad v landing3dLook.mjs).
import { atPort, goHome } from './pending.mjs';
import { until as waitFor } from './drive.mjs';
import { advance, hold, put, startLanding, state, until } from './landing3dLook.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function tapPart(game) {
  const { part } = (await state(game)).buttons;
  await game.down(part.x, part.y);
  await game.up();
}

// Sleduje každú snímku: kedy sa tlačidlo rozsvietilo (čas pokusu) a či ho vtedy naozaj dostane prst, koľko vykreslení
// má snímka a koľko konfiet ostalo pri rolovaní na stojisko.
export const watch = (game) => game.run((R) => {
  const w = (R.watch = { lit: {}, blocked: 0, draws: 0, bits: 0 });
  const tick = () => {
    if (R.watch !== w) return;
    const s = R.scene();
    if (s?.sys.settings.key === 'Touchdown3d' && s.run) {
      const q = s.robotState(), el = document.querySelector('#steer .part'), css = el && getComputedStyle(el);
      if (css && css.display !== 'none' && css.opacity !== '0') {
        const r = el.getBoundingClientRect();
        if (el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) w.lit[`${q.attempt + 1}. pokus ${q.ask}`] ??= +s.run.t.toFixed(2);
        else w.blocked++;
      }
      w.draws = Math.max(w.draws, q.draws || 0);
      if (q.state === 'taxi' || q.state === 'done') w.bits = Math.max(w.bits, q.bits || 0);
    }
    requestAnimationFrame(tick);
  };
  tick();
});
// Pri ťuku 5 s po rozsvietení musí kolesám ostať 0,5 s: klapky najneskôr v 1,5 s pokusu.
export async function lit(game, ctx, what, key) {
  const w = await game.run((R) => R.watch);
  ctx.check(w.lit[key] <= 1.5 && !w.blocked, `${what}: tlačidlo svieti od ${w.lit[key]} s pokusu a hneď prijíma dotyk (nedostupné snímky: ${w.blocked})`);
  return w;
}


/** Tlačidlá, knipel a barany. Ťahá sa z landing3dLook.mjs, wants(časť) vyberá podľa LANDING_LOOK. */
export async function controlsLook(game, { check, wants, shot, measure }) {
  if (wants('pristroje')) await gaugesLook(game, { check, shot, measure });
  if (wants('ovladanie')) {
    await startLanding(game, { plane: 'modre', to: 'rim' });
    await hold(game, true);
    const B = (await state(game)).buttons;
    await put(game, -240, 12);
    await advance(game, 60);
    await shot(game, 'knipel-stred');
    for (const [side, d] of [['left', 12], ['right', -12]]) {
      await put(game, -235, d);
      await game.down(B[side].x, B[side].y);
      await advance(game, 450);
      await shot(game, `knipel-${side === 'left' ? 'vlavo' : 'vpravo'}`);
      await game.up();
      await advance(game, 500);
    }
    await put(game, -240, 13, { idle: 2.9 });
    await advance(game, 400);
    check((await state(game)).hint === -1, 'mimo zeleného pásu bez dotyku pulzuje šípka k osi');
    await sleep(350);
    await shot(game, 'napoveda-pulzuje-lava-sipka');
    await put(game, -213, 2);
    await shot(game, 'klapky-1-zasunute');
    await until(game, (s) => s.ask === 'flaps', 'klapky');
    await shot(game, 'klapky-2-tlacidlo');
    await game.down(B.part.x, B.part.y);
    await game.up();
    await advance(game, 1100);
    await put(game, -190, 2);
    await advance(game, 60);
    await shot(game, 'klapky-3-vysunute');
    await until(game, (s) => s.ask === 'gear', 'kolesá');
    await shot(game, 'kolesa-1-tlacidlo');
    await game.down(B.part.x, B.part.y);
    await game.up();
    await advance(game, 1100);
    await shot(game, 'kolesa-2-vysunute');
    // Tretí pokus: tlačidlá blikajú výrazne a ťuká na ne ruka.
    await put(game, -240, 2, { attempt: 2, ask: null, out: { flaps: false, gear: false }, flap: 0, gear: 0, gearFrom: 6.5 });
    await until(game, (s) => s.ask === 'flaps' && s.urge === 2, 'klapky na tretí pokus');
    await sleep(250);
    await shot(game, 'klapky-4-treti-pokus');
    await tapPart(game);
    await put(game, -169, 2);
    await until(game, (s) => s.ask === 'gear' && s.urge === 2, 'kolesá na tretí pokus');
    await sleep(250);
    await shot(game, 'kolesa-3-treti-pokus');
    await hold(game, false);
    await goHome(game);
  }
  // Knipel alebo barany podľa lietadla: vľavo, v strede, vpravo.
  if (wants('barany')) {
    const day = { from: 'bts', to: 'rim' }, night = { from: 'dxb', to: 'sto' }, wide = [1600, 720], tall = [1024, 900];
    for (const [name, o, win] of [
      ['lastovicka-den', { plane: 'modre', ...day }], ['albatros-den', { plane: 'cervene', ...day }], ['vrabcek-den', { plane: 'zelene', ...day }],
      ['lastovicka-noc-dazd', { plane: 'modre', ...night }], ['albatros-noc-dazd', { plane: 'cervene', ...night }],
      ['lastovicka-okno-1024x900', { plane: 'modre', ...day }, tall], ['albatros-okno-1024x900', { plane: 'cervene', ...day }, tall],
      ['lastovicka-okno-1600x720', { plane: 'modre', ...day }, wide], ['albatros-okno-1600x720', { plane: 'cervene', ...day }, wide],
    ]) {
      if (win) await game.viewport(...win);
      await startLanding(game, o);
      await game.pause(700);
      await hold(game, true);
      const B = (await state(game)).buttons;
      for (const [part, side, d] of [['1-vlavo', 'left', 7], ['2-stred', null, 1], ['3-vpravo', 'right', -7]]) {
        if (part !== '2-stred' && o.plane === 'zelene') continue;
        await put(game, -170, d);
        if (side) await game.down(B[side].x, B[side].y);
        await advance(game, 450);
        const { control } = await state(game);
        check(Math.abs(control.lean - ({ left: -1, right: 1 }[side] || 0)) < 0.03, `${name}: ${control.kind} natočené ${control.lean.toFixed(2)}`);
        await measure(`${name} ${part}`);
        await shot(game, `ovladanie-${name}-${part}`);
        await game.up();
        await advance(game, 600);
      }
      await hold(game, false);
      await goHome(game);
      if (win) await game.viewport(1280, 800);
    }
  }
}

// Snímky prístrojov: náklon vľavo a vpravo (s tlačidlom klapiek a kolies), tesne nad zemou a oblet, v dvoch oknách.
async function gaugesLook(game, { check, shot, measure }) {
  const take = async (name) => {
    const g = await gauges(game);
    check(g.shown && g.values && !g.over.length, `${name}: horizont ${g.roll?.toFixed(0)}°, ručička ${g.angle?.toFixed(0)}° (${g.over?.join(' ')})`);
    await measure(name);
    await shot(game, `pristroje-${name}`);
  };
  for (const [plane, type] of [['zelene', 'vrabcek'], ['modre', 'lastovicka'], ['cervene', 'albatros']]) {
    for (const win of [[1024, 900], [1600, 720]]) {
      const name = (what) => `${type}-${win[0]}x${win[1]}-${what}`;
      await game.viewport(...win);
      await startLanding(game, { plane, to: 'rim' });
      await hold(game, true);
      const B = (await state(game)).buttons;
      for (const [what, side, x, d] of [['1-vlavo', 'left', -215, 9], ['2-vpravo', 'right', -150, -9]]) {
        await put(game, x, d);
        await game.down(B[side].x, B[side].y);
        await advance(game, 500);
        await take(name(what));
        await game.up();
        if (what === '1-vlavo') await tapPart(game);
        await advance(game, 700);
      }
      await put(game, -95, 0.5, { out: { flaps: true, gear: true } });
      await until(game, (s) => s.phase === 'flare' && s.y < 1.5, 'tesne nad zemou');
      await take(name('3-nad-zemou'));
      await hold(game, false);
      await goHome(game);
      await goAround(game, plane);
      await advance(game, 1900);
      await take(name('4-oblet'));
      await hold(game, false);
      await goHome(game);
    }
    // Od úplného kraja vpravo sa dráha pri oblete posunie najviac k prístrojom: tri okná, od začiatku po oblak.
    for (const win of [[1024, 900], [1600, 720], [1280, 800]]) {
      await game.viewport(...win);
      await goAround(game, plane);
      const bad = [];
      for (const ms of [300, 700, 500, 500, 400]) {
        await advance(game, ms);
        const g = await gauges(game), s = await state(game);
        if (s.phase !== 'around' || !g.shown || !g.values || g.over.length) bad.push(`${s.phase} d ${s.d.toFixed(0)}: ${g.over?.join(' ')}`);
      }
      const { d } = await state(game);
      check(!bad.length, `${type}-${win[0]}x${win[1]} oblet od kraja (d ${d.toFixed(0)}): prístroje nič neprekrývajú (${bad.join('; ')})`);
      await until(game, (s) => s.phase === 'approach' && !s.cloud, 'ďalší pokus');   // oblak by ťuk domov pohltil
      await hold(game, false);
      await goHome(game);
    }
  }
  await game.viewport(1280, 800);
}

/** Oblet z úplného kraja vpravo (bez klapiek); hodiny ostanú stáť na jeho začiatku. */
async function goAround(game, plane) {
  await startLanding(game, { plane, to: 'rim' });
  const max = await game.run((R) => R.scene().cfg.steer.max);
  await hold(game, true);
  await put(game, -95, max);
  await until(game, (s) => s.phase === 'around', 'oblet');
}

// Prístroje (L7): či sedia s run, kam je horizont naklonený oproti krídlam na obraze a čo prekrývajú.
export const gauges = (game) => game.run(async (R) => {
  const at = (path) => import(new URL(path, location.href).href);
  const [G, THREE, { frame }] = await Promise.all(['./src/ui/gauges.js', './src/three/three.js', './src/ui/hudParts.js'].map(at));
  const s = R.scene(), { run, cfg, world } = s, f = frame(), cam = world.rig.cam, node = document.getElementById('gauges');
  if (!node || node.style.display === 'none') return { shown: false };
  const read = (q, re) => +re.exec(node.querySelector(q).style.transform)?.[1];
  const h = G.horizon(cfg.gauges, run.bank, run.pitch), angle = read('.needle', /rotate\((.+?)deg/);
  const values = [[read('.world', /rotate\((.+?)deg/), h.roll], [read('.world', /translateY\((.+?)%/), h.shift / 2], [angle, G.needle(cfg.gauges, run.y)]].every(([a, b]) => Math.abs(a - b) < 0.02);
  const circles = [...node.children].map((n) => { const r = n.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, r: r.width / 2 }; });
  const over = new Set(), v = new THREE.Vector3();
  const screen = (x, y, z) => { v.set(x, y, z).applyMatrix4(cam.matrixWorldInverse); if (v.z > -cam.near) return null; v.applyMatrix4(cam.projectionMatrix); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
  const point = (name, q) => { if (q && circles.some((c) => Math.hypot(q[0] - c.x, q[1] - c.y) < c.r + 4)) over.add(name); };
  const box = (name, x0, y0, x1, y1) => { if (circles.some((c) => Math.hypot(Math.max(x0 - c.x, 0, c.x - x1), Math.max(y0 - c.y, 0, c.y - y1)) < c.r)) over.add(name); };
  const hud = (name, x, y, size) => box(name, f.x + (x - size / 2) * f.k, f.y + (y - size / 2) * f.k, f.x + (x + size / 2) * f.k, f.y + (y + size / 2) * f.k);
  const B = cfg.buttons, Y = cfg.controls[s.stage.control.kind];
  hud('ľavá šípka', B.left.x, B.left.y, B.size * 1.13);   // aj so zväčšením pri pulzovaní
  hud('pravá šípka', B.right.x, B.right.y, B.size * 1.13);
  hud('tlačidlo klapiek', B.part.x, B.part.y, B.part.size * 1.17);
  hud('riadidlo', Y.x, Y.y, Y.width * 1.1);
  const L = world.layout.runway, P = cfg.guide;
  for (let x = L.x0; x <= L.x1; x += 1) for (let z = -L.width / 2; z <= L.width / 2; z += 1) point('dráha', screen(x, 0, L.z + z));
  for (let x = P.x0; x <= P.x1; x += 0.5) for (const z of [-1, 0, 1]) for (const y of [0, P.lift]) point('pás', screen(x, y, L.z + z * P.half));
  const q = s.stage.outline(run);
  box('lietadlo', f.x + q.x0 * f.k, f.y + q.y0 * f.k, f.x + q.x1 * f.k, f.y + q.y1 * f.k);
  if ([...document.querySelectorAll('#hall > .smile')].some((n) => n.style.display !== 'none')) over.add('smajlíky');
  if (circles.some((c) => c.x - c.r < 0 || c.y - c.r < 0 || c.x + c.r > innerWidth || c.y + c.r > innerHeight)) over.add('kraj okna');
  if (circles.some((c) => node.contains(document.elementFromPoint(c.x, c.y)))) over.add('dotyk');
  // Konce krídel na obraze (miestne +x je ľavé krídlo): + = pravé je nižšie, lietadlo sa nakláňa doprava.
  const k = world.hero.cur, tip = (side) => { v.set(side * k.P.wing.span / 2, k.P.gear + k.P.radius, 0); k.g.localToWorld(v); return screen(v.x, v.y, v.z); };
  const l = tip(1), r = tip(-1);
  return { shown: true, values, roll: h.roll, angle, bank: run.bank, tilt: Math.atan2(r[1] - l[1], r[0] - l[0]) * 180 / Math.PI, over: [...over] };
});

/** Porucha prístrojov: zmiznú len ony, pristáva sa ďalej v 3D. */
export async function gaugesBroken(game, { check }) {
  await game.goto({ let3d: '1' });
  await atPort(game);
  await game.run((R) => R.load());
  await startLanding(game);
  await game.run(() => Object.defineProperty(document.querySelector('#gauges .needle'), 'style', { get() { throw new Error('skúšobná chyba prístrojov'); } }));
  await game.pause(600);
  const on = await state(game);
  await game.pause(600);
  const later = await state(game), shown = (await gauges(game)).shown;
  const logged = game.problems.filter((q) => q.includes('[prístroje]'));
  logged.forEach((q) => game.problems.splice(game.problems.indexOf(q), 1));
  check(later?.live && later.x > on.x && !shown && logged.length === 1, `porucha prístrojov: zmizli, lietadlo v 3D letí ďalej, chyba je v konzole raz (${logged.length}×)`);
  await goHome(game);
}

/** Od kraja po kraj dráhy v troch oknách: prístroje sedia s run a nič neprekrývajú. */
export async function gaugesClear(game, { check }, what) {
  const bad = [], { max, near } = await game.run((R) => ({ max: R.scene().cfg.steer.max, near: R.scene().cfg.approach.xDecide - 1.5 }));
  await hold(game, true);
  for (const win of [[1024, 900], [1600, 720], [1280, 800]]) {
    await game.viewport(...win);
    await sleep(200);
    for (const x of [-235, -150, near]) {
      for (const d of [-max, max]) {
        await put(game, x, d);
        await advance(game, 50);
        const g = await gauges(game);
        if (!g.shown || !g.values || g.over.length) bad.push(`${win[0]} × ${win[1]} x ${x} d ${d}: ${g.shown ? g.over.join(' ') || 'nesedia' : 'skryté'}`);
      }
    }
  }
  await hold(game, false);
  check(!bad.length, `${what}: prístroje sedia s run a nič neprekrývajú (${bad.slice(0, 5).join('; ') || 'tri okná, od kraja po kraj dráhy'})`);
}

/** Skladanie čísla stojiska: zlá číslica sa len zatrasie, ťuk na okienko povie číslo, dvojťuk nevloží dvakrát. */
export async function composeStand(game, { check }) {
  await waitFor(game, (R) => R.scene().robotState().stand?.active, null, 'číslice stojiska', 20000);
  await game.pause(900);
  let s = await state(game);
  const { n, want } = s.stand, said = () => game.run((R, k) => R.played.filter((q) => q === k).length, `num_${n}`);
  check(s.busy !== s.target && s.nums[s.busy] === null && s.nums[s.target] === n && s.nums.filter((q) => q === '').length === 1, `jedno stojisko obsadené, ostatné tmavé, číslo ${n} čaká na správnom (${JSON.stringify(s.nums)})`);
  check(s.stand.tiles.length === want.length + 2 && s.stand.boxes.length === want.length && s.stand.tiles.every((q) => q.size >= 120), `okienka ${s.stand.boxes.length}, číslice ${s.stand.tiles.map((q) => q.digit).join(' ')}`);
  const wrong = s.stand.tiles.find((q) => q.digit !== want[0]);
  await game.tap(wrong.x, wrong.y);
  await game.pause(300);
  s = await state(game);
  check(s.state === 'stand' && s.stand.filled === 0 && s.stand.tiles.every((q) => !q.used), 'zlá číslica sa len zatrasie');
  await game.pause(2500);   // veta o stojisku aj číslo dohrajú
  const before = await said();
  await game.tap(s.stand.boxes[0].x, s.stand.boxes[0].y);
  await game.pause(600);
  check(await said() === before + 1, `ťuk na okienko povie číslo (num_${n}: ${before} → ${await said()})`);
  for (let i = 0; i < want.length; i++) {
    s = await state(game);
    const tile = s.stand.tiles.find((q) => !q.used && q.digit === want[i]);
    await game.tap(tile.x, tile.y);
    await game.tap(tile.x, tile.y);
    check((await state(game)).stand.filled === i + 1, `dvojťuk vloží číslicu ${want[i]} raz (${i + 1} z ${want.length})`);
  }
}
