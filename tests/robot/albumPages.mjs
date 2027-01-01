// Druhá strana (N2): šípka a potiahnutie prstom, ťuk berie len bunky otvorenej strany.
import { until } from './drive.mjs';

export async function albumPages(game, check, state) {
  const first = await state(game);
  check(first.page === 0 && first.pages === 2 && first.arrows.length === 1 && first.arrows[0].dir === 1 && first.arrows[0].size >= 96,
    `album má ${first.pages} strany, šípka ďalej ${first.arrows[0]?.size} px`);
  await game.tap(first.arrows[0].x, first.arrows[0].y);
  await game.pause(300);
  let s = await state(game);
  check(s.page === 1 && s.cells.map((c) => c.city).join() === 'kef,goh,nyc,del,nbo,mle' && s.arrows.length === 1 && s.arrows[0].dir === -1 && !s.decor,
    `šípka: strana 2 s mestami ${s.cells.map((c) => c.city).join(', ')}`);
  const marks = await game.run(() => document.querySelectorAll('.albumArrow').length);
  check(marks === 1 && s.drawn.calls <= 20, `strana 2: jedna šípka, ${s.drawn.calls} vykreslení, ${s.drawn.triangles} trojuholníkov`);
  for (const [w, h] of [[1024, 900], [1600, 720], [1280, 800]]) {
    await game.viewport(w, h);
    await game.pause(400);
    const off = Math.max(...(await state(game)).tops.map((t) => Math.abs(t.at - t.want)));
    check(off < 1, `strana 2 ${w}×${h}: dosky sedia pod figúrkami (odchýlka ${off.toFixed(1)} px)`);
  }
  const spoken = (await state(game)).said.length;
  // Miesto bunky zo strany 1, kde na strane 2 nič nie je: tej najďalej od všetkých buniek otvorenej strany.
  const gap = (c) => Math.min(...s.cells.map((d) => Math.hypot(c.x - d.x, c.y - d.y)));
  const old = first.cells.reduce((a, b) => (gap(b) > gap(a) ? b : a));
  await game.tap(old.x, old.y);
  s = await state(game);
  check(!s.open && s.said.length === spoken, `ťuk na miesto mesta ${old.city} zo strany 1 na strane 2 nič neotvorí`);
  await game.tap(s.cells[0].x, s.cells[0].y);
  await game.pause(300);
  s = await state(game);
  const heard = s.said.at(-1);
  if (s.open) await game.tap(1150, 400);
  check(heard === 'alb_missing' || heard === 'sou_kef', `ťuk na Reykjavík: ${heard}`);
  // Maldivy (N5): korytnačka je len tieň a namiesto „ešte ho nemáš“ povie, že tam zatiaľ lieta iba hydroplán.
  await until(game, (R) => !R.scene().asking, null, 'predošlá veta dohrala', 20000);   // hlasy sa neprekrývajú
  const turtle = s.cells.find((c) => c.city === 'mle');
  await game.tap(turtle.x, turtle.y);
  await game.pause(300);
  s = await state(game);
  check(!s.open && s.said.at(-1) === 'need_hydro', `ťuk na tieň korytnačky: ${s.said.at(-1)}`);
  await game.drag(300, 500, 700, 500);
  await game.pause(300);
  s = await state(game);
  check(s.page === 0 && !s.open && s.cells.length === 25, 'potiahnutie doprava: späť na stranu 1');
  await game.drag(700, 380, 300, 380);
  await game.pause(300);
  s = await state(game);
  check(s.page === 1 && !s.open, 'potiahnutie doľava: strana 2, nič sa neotvorilo');
  await game.tap(s.arrows[0].x, s.arrows[0].y);
  await game.pause(300);
  check((await state(game)).page === 0, 'šípka späť: strana 1');
}
