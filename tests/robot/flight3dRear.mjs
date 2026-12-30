// Medzihra „Pohľad zozadu“ (M5): let počas nej stojí, prst riadi hneď, hviezdy sa rátajú, po návrate sa pokračuje
// z toho istého miesta; skrytá hra, domov a strata grafiky uprostred. S ROBOT_SHOTS=1 ukladá out/let3d-zozadu-*.png.
import { readSave, waitScene } from './drive.mjs';
import { shot, startFlight } from './flight3dLook.mjs';
import { cost } from './hall.mjs';
import { atPort, goHome } from './pending.mjs';

const state = (game) => game.run((R) => {
  const s = R.scene();
  if (!s || s.sys.settings.key !== 'Flight3d') return { scene: s?.sys.settings.key };
  const m = s.mid, st = m.state, r = s.rules;
  return {
    scene: 'Flight3d', phase: m.phase, at: m.at, cover: !!s.cover, t: st?.t ?? 0, got: st ? st.stars.filter((o) => o.got).length : 0,
    plane: st && { x: st.plane.x, y: st.plane.y }, elapsed: r.elapsed, stars: r.stars, x: r.plane.x, y: r.plane.y,
    finger: R.finger, items: r.items.map((o) => `${o.kind} ${o.x.toFixed(1)} ${o.y.toFixed(1)}`).join(', '),
  };
});
const gpu = (game) => game.run((R) => { const i = R.scene().world.renderer.info; return `geometrie ${i.memory.geometries}, textúry ${i.memory.textures}, programy ${i.programs.length}`; });
const starsShown = (game) => game.run(() => Number(document.querySelector('#hall .flight b').textContent));
// Hodiny medzihry späť na začiatok a ďalej s čakaním na prst, po `stop` hviezdach postoja (pozri approach).
const hold = (game, stop) => game.run((R, stop) => { const st = R.scene().mid.state; st.t = Math.min(st.t, 1); R.stop = stop; }, stop);
const near = (p, x, y) => !!p && Math.abs(p.x - x) < 2 && Math.abs(p.y - y) < 2;
const wiped = (game) => game.run((R) => !document.getElementById('cloudWipe') && R.mods.audio.activeLoops() === 0);

async function until(game, fn, what) {
  let s;
  for (let i = 0; i < 600; i++) {
    s = await state(game);
    if (fn(s)) return s;
    await game.pause(50);
  }
  throw new Error(`medzihra: nedočkal som sa (${what}): ${JSON.stringify(s)}`);
}

/** Let do Zürichu tesne pred medzihrou, prst už ťahá; vráti stav pred ňou.
 *  Fáza s oblakom trvá len 0,35 s, preto sa začiatok a návrat zapisujú priamo v stránke (R.began, R.resumed);
 *  lose = stratiť grafiku hneď pri začiatku. */
async function approach(game, lose = false) {
  await startFlight(game, { to: 'zur', mid: true });
  await game.down(520, 380);
  await game.move(560, 420);
  await game.run((R, lose) => {
    const s = R.scene(), m = s.mid, r = s.rules, { start, touch, update } = m, drag = r.dragStart;
    R.began = R.resumed = R.lost = R.taken = R.finger = null;
    R.stop = 0;
    const F = R.game.scene.getScene('Flight'), create = F.create;   // čo preberá starý let po strate grafiky
    F.create = function (a) {
      if (a.carry) R.taken = { stars: a.carry.stars, elapsed: a.carry.elapsed, x: a.carry.plane.x, y: a.carry.plane.y };
      return create.call(this, a);
    };
    m.touch = (name, p) => { R.finger = name === 'dragEnd' ? null : { x: p.x, y: p.y }; touch(name, p); };
    // Dotyk z testu hra dostane až po návrate z game.move (o snímku, pod záťažou neskôr). Pri zbieraní preto hodiny
    // medzihry počkajú pred každou hviezdou, kým pri nej nie je prst, a po R.stop hviezdach úplne.
    m.update = (t, delta) => {
      if (R.stop && m.phase === 'play') {
        const st = m.state, c = st.stars.find((o) => !o.got), f = R.finger;
        if (st.stars.filter((o) => o.got).length >= R.stop) return;
        if (c && st.t > c.at - 0.5 && !(f && Math.abs(f.x - c.x) < 2 && Math.abs(f.y - c.y - 90) < 2)) return;
      }
      update(t, delta);
    };
    m.start = () => {
      start();
      R.began = { phase: m.phase, cover: !!s.cover, steering: r.steering, stars: r.stars, elapsed: r.elapsed, x: r.plane.x, y: r.plane.y };
      if (!lose) return;
      R.lost = { stars: r.stars, elapsed: r.elapsed, x: r.plane.x, y: r.plane.y };
      s.world.renderer.getContext().getExtension('WEBGL_lose_context').loseContext();
    };
    r.dragStart = (p) => {   // pri návrate (resume) volá pravidlá sama medzihra
      drag(p);
      if (m.phase === 'done') R.resumed ||= { finger: { x: p.x, y: p.y }, elapsed: r.elapsed, x: r.plane.x, y: r.plane.y, targetX: r.targetX, targetY: r.targetY, steering: r.steering, invuln: r.invuln };
    };
    r.invuln = 1e6;
    r.elapsed = m.at - 0.6;
  }, lose);
  if (lose) return null;
  await game.pause(200);
  return state(game);
}

// Prst ide za ďalšou hviezdou (lietadlo letí nad ním), kým medzihra trvá.
async function chase(game, limit = 8) {
  for (let i = 0; i < 400; i++) {
    const next = await game.run((R) => {
      const s = R.scene(), m = s.mid, st = m.state;
      if (m.phase !== 'play') return null;
      const c = st.stars.find((o) => !o.got && o.at + 0.3 >= st.t), lift = 90;
      return { x: c ? c.x : st.plane.x, y: (c ? c.y : st.plane.y) + lift, got: st.stars.filter((o) => o.got).length };
    });
    if (!next || next.got >= limit) return;
    await game.move(next.x, next.y);
    await game.pause(100);
  }
}

export async function let3dZozadu(game, ctx) {
  const { check } = ctx;
  await atPort(game);
  await game.run((R) => R.load());
  await game.run((R) => R.listen());

  const { at } = await approach(game);
  await until(game, (s) => s.phase !== 'wait', 'začiatok');
  await shot(game, 'zozadu-oblak');
  const a = await game.run((R) => R.began);
  check(a.phase === 'in' && a.cover && at > 0 && a.elapsed >= at && !a.steering, `medzihra začína oblakom v ${a.elapsed.toFixed(1)} s letu`);
  const b = await until(game, (s) => s.phase === 'play' && !s.cover, 'pohľad zozadu');
  await game.run((R) => { R.scene().rules.invuln = 0; });   // nech je vidno, že ochranu dá až návrat
  const before = await gpu(game);
  // Prst, ktorý ťahal už pred oblakom, riadi aj zozadu: netreba ho znova položiť.
  await game.move(300, 700);
  const c = await until(game, (s) => s.plane.x < 420 && s.plane.y > 500, 'lietadlo ide za prstom');
  check(c.plane.y > 500, `zozadu ide lietadlo za prstom (${c.plane.x.toFixed(0)}, ${c.plane.y.toFixed(0)})`);
  check(c.elapsed === a.elapsed && c.items === b.items && c.x === a.x && c.y === a.y, `let stojí: čas ${c.elapsed.toFixed(2)} s, prekážky a lietadlo na mieste`);

  // Skrytá hra zastaví aj medzihru.
  await game.run((R) => {
    const raf = window.requestAnimationFrame, held = [];
    window.requestAnimationFrame = (fn) => held.push(fn);
    R.show = () => { window.requestAnimationFrame = raf; held.forEach((fn) => raf(fn)); R.game.events.emit('visible'); };
    R.game.events.emit('hidden');
  });
  await game.pause(100);
  const hidden = await state(game);
  await game.pause(2000);
  const still = await state(game);
  await game.run((R) => { R.show(); });
  check(still.t === hidden.t, `skrytá hra: medzihra stojí na ${still.t.toFixed(1)} s`);

  await hold(game, 8);
  await chase(game, 2);
  await shot(game, 'zozadu-hviezdy');
  const view = await cost(game);
  check(view.calls <= 22 && view.triangles <= 62246, `pohľad zozadu: ${view.calls} vykreslení, ${view.triangles} trojuholníkov`);
  await chase(game);
  const d = await state(game);   // po ôsmej hviezde medzihra stojí
  check(d.got === 8 && d.stars === a.stars + 8 && await starsShown(game) === d.stars, `zozbierané hviezdy ${d.got} z 8, počítadlo ${d.stars}`);
  await game.move(700, 300);
  await until(game, (s) => near(s.finger, 700, 300), 'hra má nový prst');
  await game.run((R) => { R.stop = 0; });
  const e = await until(game, (s) => s.phase === 'done', 'návrat');
  const back = await game.run((R) => R.resumed) || {};
  check(back.elapsed === a.elapsed && back.x === a.x && back.y === a.y, `let pokračuje z toho istého miesta (${a.elapsed.toFixed(2)} → ${back.elapsed?.toFixed(2)} s)`);
  check(back.steering && near(back.finger, 700, 300) && near({ x: back.targetX, y: back.targetY }, 560, 300) && back.invuln >= 1800,
    `držaný prst riadi hneď po návrate (cieľ ${back.targetX?.toFixed(0)}, ${back.targetY?.toFixed(0)}, ochrana ${back.invuln} ms)`);
  const f = await until(game, (s) => s.elapsed > e.elapsed + 1.5, 'let ide ďalej');
  check(f.phase === 'done' && Math.abs(f.x - 560) < 40, `medzihra už nepríde, lietadlo doletelo za prstom (${f.x.toFixed(0)})`);
  check(await gpu(game) === before, `medzihra nič nevytvorila navyše: ${before}`);
  await shot(game, 'zozadu-navrat');
  const heard = await game.run((R) => R.played);
  check(['fly_rear', 'sfx_star'].every((k) => heard.includes(k)), 'zaznel pokyn medzihry aj hviezda');
  await game.up();
  await goHome(game);

  // Domov uprostred: nič sa neúčtuje, oblak ani slučky neostanú.
  const save = await readSave(game);
  await approach(game);
  await until(game, (s) => s.phase === 'play' && !s.cover, 'pohľad zozadu');
  await game.up();
  await game.pause(200);
  await goHome(game);
  await game.pause(1500);
  const now = await readSave(game);
  check(now.coins === save.coins && now.location === save.location && now.fuel === save.fuel && await wiped(game), 'domov počas medzihry: nič sa neúčtuje, nič neostalo');

  // Strata grafiky uprostred: starý let pokračuje s hviezdami, bez medzihry.
  for (const phase of ['play', 'in']) {
    if (phase === 'in') { await game.goto({ let3d: '1' }); await atPort(game); await game.run((R) => R.load()); }
    await approach(game, phase === 'in');
    let g;
    if (phase === 'play') {
      await until(game, (s) => s.phase === 'play' && !s.cover, phase);
      await hold(game, 3);
      await chase(game, 3);
      g = await state(game);
      await game.run((R) => { R.scene().world.renderer.getContext().getExtension('WEBGL_lose_context').loseContext(); });
    }
    await waitScene(game, 'Flight2d');
    g ||= await game.run((R) => R.lost);
    const h = await game.run((R) => R.taken) || {};
    check(h.stars === g.stars && h.elapsed === g.elapsed && h.x === g.x && h.y === g.y && await game.run(() => !document.getElementById('cloudWipe')),
      `strata grafiky (${phase}): starý let preberá ${h.elapsed?.toFixed(1)} s a ${h.stars} hviezd z toho istého miesta`);
    await game.up();
    await game.pause(300);
    await game.tap(70, 70);
    await waitScene(game, 'Map', 15000);
  }
}
