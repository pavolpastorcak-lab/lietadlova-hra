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
    targetX: r.targetX, targetY: r.targetY, steering: r.steering, invuln: r.invuln,
    items: r.items.map((o) => `${o.kind} ${o.x.toFixed(1)} ${o.y.toFixed(1)}`).join(', '),
  };
});
const gpu = (game) => game.run((R) => { const i = R.scene().world.renderer.info; return `geometrie ${i.memory.geometries}, textúry ${i.memory.textures}, programy ${i.programs.length}`; });
const starsShown = (game) => game.run(() => Number(document.querySelector('#hall .flight b').textContent));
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
    const s = R.scene(), m = s.mid, r = s.rules, start = m.start, drag = r.dragStart;
    R.began = R.resumed = R.lost = null;
    m.start = () => {
      start();
      R.began = { phase: m.phase, cover: !!s.cover, steering: r.steering, elapsed: r.elapsed, x: r.plane.x, y: r.plane.y };
      if (!lose) return;
      R.lost = { stars: r.stars, elapsed: r.elapsed, x: r.plane.x, y: r.plane.y };
      s.world.renderer.getContext().getExtension('WEBGL_lose_context').loseContext();
    };
    r.dragStart = (p) => { if (m.phase === 'done' && !R.resumed) R.resumed = { invuln: r.invuln }; return drag(p); };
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
  // Hodiny medzihry späť: pod záťažou nech nezmešká prvé hviezdy.
  await game.run((R) => { const st = R.scene().mid.state; st.t = Math.min(st.t, 1); R.show(); });
  check(still.t === hidden.t, `skrytá hra: medzihra stojí na ${still.t.toFixed(1)} s`);

  await chase(game, 2);
  await shot(game, 'zozadu-hviezdy');
  const view = await cost(game);
  check(view.calls <= 22 && view.triangles <= 62246, `pohľad zozadu: ${view.calls} vykreslení, ${view.triangles} trojuholníkov`);
  await chase(game);
  const d = await until(game, (s) => s.phase !== 'play', 'koniec pohľadu zozadu');
  check(d.got === 8 && d.stars === b.stars + 8 && await starsShown(game) === d.stars, `zozbierané hviezdy ${d.got} z 8, počítadlo ${d.stars}`);
  await game.move(700, 300);
  const e = await until(game, (s) => s.phase === 'done', 'návrat');
  check(e.elapsed >= a.elapsed && e.elapsed - a.elapsed < 1 && Math.hypot(e.x - a.x, e.y - a.y) < 200, `let pokračuje z toho istého miesta (${a.elapsed.toFixed(2)} → ${e.elapsed.toFixed(2)} s)`);
  const back = await game.run((R) => R.resumed);
  check(e.steering && Math.abs(e.targetX - 560) < 2 && Math.abs(e.targetY - 300) < 2 && back?.invuln > 0, `držaný prst riadi hneď po návrate (cieľ ${e.targetX.toFixed(0)}, ${e.targetY.toFixed(0)})`);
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
      await chase(game, 3);
      g = await state(game);
      await game.run((R) => { R.scene().world.renderer.getContext().getExtension('WEBGL_lose_context').loseContext(); });
    }
    await waitScene(game, 'Flight2d');
    g ||= await game.run((R) => R.lost);
    const h = await game.run((R) => { const s = R.scene(); return { stars: s.stars, elapsed: s.elapsed, x: s.plane.x, y: s.plane.y }; });
    check(h.stars >= g.stars && h.elapsed >= g.elapsed && h.elapsed - g.elapsed < 1.5 && Math.hypot(h.x - g.x, h.y - g.y) < 60 && await game.run(() => !document.getElementById('cloudWipe')),
      `strata grafiky (${phase}): starý let pokračuje na ${h.elapsed.toFixed(1)} s s ${h.stars} hviezdami`);
    await game.up();
    await game.pause(300);
    await game.tap(70, 70);
    await waitScene(game, 'Map', 15000);
  }
}
