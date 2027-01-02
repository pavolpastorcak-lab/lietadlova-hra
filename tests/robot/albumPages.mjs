// Druhá a tretia strana (N2, W3): šípky a potiahnutie prstom, ťuk berie len bunky otvorenej strany.
import { timed, until } from './drive.mjs';
import { atPort } from './pending.mjs';

// Ozdoba za prvú návštevu mesta (N6): karta vo výplate len prvý raz, potom je v albume a na ťuk povie, čo to je.
export async function giftVisit(game, check, { owe, takeAll, gone, state, ready }) {
  await game.run(async (R) => { await R.listen(); });
  let s = await owe(game, 'kef');
  const card = await timed(game, async (wait) => { await wait(1600); return (await state(game)).show?.gift; });
  await takeAll(game, s);
  await gone(game, 'Payout3d');
  const got = () => game.run((R) => R.mods.save.get().decor.snehuliak);
  check(card?.id === 'snehuliak' && !!card.box && await got() === 1, `prvý Reykjavík: karta ${card?.id || 'chýba'}, v zásobe ${await got()}`);
  s = await owe(game, 'kef');
  const again = await timed(game, async (wait) => { await wait(1600); return (await state(game)).show?.gift; });
  await takeAll(game, s);
  await gone(game, 'Payout3d');
  check(!again && await got() === 1, 'druhý Reykjavík: bez karty, v zásobe ostala jedna');
  await game.run((R) => { R.scene().scene.start('Album'); return true; });
  await ready(game, 'Album');
  await game.pause(900);
  await game.tap((s = await state(game)).arrows[0].x, s.arrows[0].y);
  await game.pause(500);
  s = await state(game);
  const snow = s.gifts.find((g) => g.city === 'kef');
  await game.tap(snow.x, snow.y);
  await game.pause(300);
  s = await state(game);
  check(snow.n === 1 && !s.open && s.said.at(-1) === 'deco_open', `album: snehuliak je získaný, ťuk: ${s.said.at(-1)}`);
  await game.tap(70, 70);
  await atPort(game);
}

export async function albumPages(game, check, state) {
  const first = await state(game);
  check(first.page === 0 && first.pages === 3 && first.arrows.length === 1 && first.arrows[0].dir === 1 && first.arrows[0].size >= 96,
    `album má ${first.pages} strany, šípka ďalej ${first.arrows[0]?.size} px`);
  await game.tap(first.arrows[0].x, first.arrows[0].y);
  await game.pause(300);
  let s = await state(game);
  const arrow = (st, dir) => st.arrows.find((a) => a.dir === dir);
  check(s.page === 1 && s.cells.map((c) => c.city).join() === 'kef,goh,nyc,del,nbo,mle' && s.arrows.length === 2 && !!arrow(s, 1) && !!arrow(s, -1) && !s.decor,
    `šípka: strana 2 s mestami ${s.cells.map((c) => c.city).join(', ')}`);
  const marks = await game.run(() => document.querySelectorAll('.albumArrow').length);
  check(marks === 2 && s.drawn.calls <= 20, `strana 2: dve šípky, ${s.drawn.calls} vykreslení, ${s.drawn.triangles} trojuholníkov`);
  for (const [w, h] of [[1024, 900], [1600, 720], [1280, 800]]) {
    await game.viewport(w, h);
    await game.pause(400);
    const off = Math.max(...(await state(game)).tops.map((t) => Math.abs(t.at - t.want)));
    check(off < 1, `strana 2 ${w}×${h}: dosky sedia pod figúrkami (odchýlka ${off.toFixed(1)} px)`);
  }
  const spoken = (await state(game)).said.length;
  // Miesto bunky zo strany 1, kde na strane 2 nič nie je: tej najďalej od všetkých buniek otvorenej strany.
  const gap = (c) => Math.min(...[...s.cells, ...s.gifts].map((d) => Math.hypot(c.x - d.x, c.y - d.y)));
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
  // Maldivy (W2a): bez hydroplánu je korytnačka len tieň a namiesto „ešte ho nemáš“ povie, že tam letí hydroplán.
  await until(game, (R) => !R.scene().asking, null, 'predošlá veta dohrala', 20000);   // hlasy sa neprekrývajú
  const turtle = s.cells.find((c) => c.city === 'mle');
  await game.tap(turtle.x, turtle.y);
  await game.pause(300);
  s = await state(game);
  check(!s.open && s.said.at(-1) === 'need_water', `ťuk na tieň korytnačky: ${s.said.at(-1)}`);
  // Ozdoby za mestá (N6, W2b): šesť tieňov pri poličkách, ťuk na neznámu povie, že ju ešte nemá.
  await until(game, (R) => !R.scene().asking, null, 'predošlá veta dohrala', 20000);
  const snow = s.gifts.find((g) => g.city === 'kef'), told = s.said.filter((k) => k === 'alb_missing').length;
  await game.tap(snow.x, snow.y);
  await game.pause(300);
  s = await state(game);
  check(s.gifts.length === 6 && s.gifts.every((g) => g.n === 0) && !s.open && s.said.filter((k) => k === 'alb_missing').length === told + 1,
    `strana 2: ${s.gifts.length} tieňov ozdôb, ťuk na snehuliaka: ${s.said.at(-1)}`);
  // Tretia strana (W3): jazerá, len šípka späť; bez hydroplánu tieň loďky povie, že tam letí hydroplán.
  await game.tap(arrow(s, 1).x, arrow(s, 1).y);
  await game.pause(400);
  s = await state(game);
  check(s.page === 2 && s.cells.map((c) => c.city).join() === 'bled,ness,baj,gei,vik,van' && s.arrows.length === 1 && s.arrows[0].dir === -1 && s.drawn.calls <= 20,
    `strana 3: ${s.cells.map((c) => c.city).join(', ')}, ${s.drawn.calls} vykreslení, ${s.drawn.triangles} trojuholníkov`);
  await until(game, (R) => !R.scene().asking, null, 'predošlá veta dohrala', 20000);
  await game.tap(s.cells[0].x, s.cells[0].y);
  await game.pause(300);
  s = await state(game);
  check(!s.open && s.said.at(-1) === 'need_water', `ťuk na tieň loďky z Bledu: ${s.said.at(-1)}`);
  await game.tap(arrow(s, -1).x, arrow(s, -1).y);
  await game.pause(300);
  await game.drag(300, 500, 700, 500);
  await game.pause(300);
  s = await state(game);
  check(s.page === 0 && !s.open && s.cells.length === 25, 'potiahnutie doprava: späť na stranu 1');
  await game.drag(700, 380, 300, 380);
  await game.pause(300);
  s = await state(game);
  check(s.page === 1 && !s.open, 'potiahnutie doľava: strana 2, nič sa neotvorilo');
  await game.tap(arrow(s, -1).x, arrow(s, -1).y);
  await game.pause(300);
  check((await state(game)).page === 0, 'šípka späť: strana 1');
}
