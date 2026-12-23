// Kontrola kufrov (D4) v robotovi: všetky tri druhy úloh s výplatou, chyby a pomoc, odchod a návrat, strata
// grafiky, dlaň, pokazené dáta a najviac cestujúcich (spotreba kreslenia a pamäť).
import { checkFlight, drive, readSave, waitScene } from './drive.mjs';
import { atPort, goHome, record, tapIcon } from './pending.mjs';
import { cost, inHall } from './hall.mjs';
import { seedFor, shot, toXray } from './hallXray.mjs';
import { XRAY, center, solveBag, state, throwOut, wanted, xrayReady } from './hallXrayPlay.mjs';

const L = XRAY.layout;
const checksDone = (game) => game.run(() => JSON.parse(localStorage.getItem('lietadla.stats')).checks);
// S čím prešla hala na letisko (nástup).
const carried = async (game) => {
  await waitScene(game, 'Airport');
  return game.run((R) => R.scene().sys.settings.data.carry);
};
const at = (x, id) => x.items.find((o) => o.id === id);
const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 2;
// Miesto na obrazovke čo najďalej od ostatných vecí.
function emptySpot(items) {
  const S = L.screen, spots = [];
  for (let i = 1; i < 8; i++) for (let j = 1; j < 5; j++) spots.push({ x: S.x + (S.w * i) / 8, y: S.y + (S.h * j) / 5 });
  const room = (p) => Math.min(...items.filter((o) => !o.gone).map((o) => Math.hypot(o.x - p.x, o.y - p.y)));
  return spots.sort((a, b) => room(b) - room(a))[0];
}

// Celý let cez kontrolu so všetkými tromi druhmi: hlasy, úsmevy, výplata a počítadlo.
export async function rontgenDruhy(game, ctx) {
  const { check } = ctx;
  await atPort(game);
  const before = await readSave(game), seed = seedFor(20, ['bad', 'ok', 'find']);
  await toXray(game, { seed, checks: 20 });
  const kinds = [], targets = [], pulse = [];
  // chvíľu nič nerobí, aby zaznela výzva na tlačidlo
  await xrayReady(game, (s) => s.time >= XRAY.timing.goSec + 1);
  for (let i = 0; i < 3; i++) {
    const x = await xrayReady(game);
    if (x.target) targets.push(x.target);
    if (x.kind === 'ok') pulse.push(x.hud.go, x.hud.pulse);
    kinds.push(await solveBag(game));
  }
  check(kinds.join() === 'bad,ok,find', `druhy úloh: ${kinds.join()}`);
  check(pulse.join() === 'true,false', `čistý kufor pri ťažkej úrovni: tlačidlo je, nebliká (${pulse.join()})`);
  const rec = await carried(game), heard = await game.run((R) => R.played);
  check(rec.done.join() === 'checkin,bags,security' && rec.smiles === 3, `po kontrole: hotové ${rec.done.join()}, úsmevy ${rec.smiles}`);
  check(await checksDone(game) === 21, 'počítadlo kontrol stúplo o jednu');
  const want = ['st_security', 'st_xray_go', 'st_xray_ok', ...targets.map((t) => `find_${t}`)];
  check(want.every((k) => heard.includes(k)), `zazneli ${want.join(', ')} (počuté ${[...new Set(heard)].join(', ')})`);
  await drive(game, ctx, { to: 'Hangar' });
  const after = ctx.entries.Hangar.save, payout = ctx.entries.Payout.data;
  await drive(game, ctx, { to: 'Map' });
  await checkFlight(game, ctx, { from: before.location, to: 'lon', before, after, payout });
}

// Chyba z každého druhu (kufor bez úsmevu, hrá sa ďalej), odsúvanie vecí a pomoc po chybách aj po čase.
export async function rontgenChyby(game, ctx) {
  const { check } = ctx;
  await atPort(game);
  let x = await toXray(game, { seed: seedFor(20, ['bad', 'find', 'bad']), checks: 20 });
  await game.tap(L.go.x, L.go.y);
  x = await xrayReady(game, (s) => s.mistakes === 1);
  check(x.bag === 0 && x.items.every((o) => !o.gone) && !x.hud.lamp, 'tlačidlo so zakázanou vecou v kufri: nič nezmizlo, ešte bez lampy');

  const good = x.items.find((o) => !o.bad && o.grab);
  await throwOut(game, good);
  x = await xrayReady(game, (s) => s.mistakes === 2 && s.hud.lamp);
  check(near(at(x, good.id), good) && !at(x, good.id).gone, `povolená vec (${good.id}) sa z koša vrátila na miesto`);
  await game.tap(L.lamp.x, L.lamp.y);
  await game.pause(200);
  const bad = x.items.filter((o) => o.bad).length;
  check((await state(game)).xray.hud.rings === bad, `lampa zakrúžkuje ${bad} zakázané veci`);

  const spot = emptySpot(x.items), first = x.items.find((o) => o.grab && !o.bad);
  await game.drag(first.grab.x, first.grab.y, spot.x + first.grab.x - first.x, spot.y + first.grab.y - first.y);
  x = await xrayReady(game);
  check(Math.hypot(at(x, first.id).x - spot.x, at(x, first.id).y - spot.y) < 60, `odsunutá vec ${first.id} ostala na novom mieste`);
  const g = at(x, first.id).grab;
  await game.drag(g.x, g.y, 60, 500);
  x = await xrayReady(game);
  const edge = at(x, first.id), S = L.screen;
  check(edge.x > S.x && edge.x < S.x + 160 && edge.y > S.y && edge.y < S.y + S.h && !edge.gone, `mimo obrazovky: vec sa vrátila na okraj (${Math.round(edge.x)}, ${Math.round(edge.y)})`);

  // jednu vec polož na druhú a potom vytiahni spodnú
  const [low, high] = x.items.filter((o) => o.grab);
  await game.drag(high.grab.x, high.grab.y, low.x + high.grab.x - high.x, low.y + high.grab.y - high.y);
  x = await xrayReady(game);
  const under = at(x, low.id);
  check(!!under.grab, `vec ${low.id} pod inou sa dá stále chytiť`);
  const away = emptySpot(x.items), top = at(x, high.id);
  await game.drag(under.grab.x, under.grab.y, away.x + under.grab.x - under.x, away.y + under.grab.y - under.y);
  x = await xrayReady(game);
  check(!near(at(x, low.id), under) && near(at(x, high.id), top), 'spodná vec sa vytiahla, vrchná ostala');
  await solveBag(game);

  x = await xrayReady(game);
  check(x.kind === 'find' && x.smiles === 0, `kufor s chybami bez úsmevu (úsmevy ${x.smiles})`);
  const wrong = x.items.find((o) => o.id !== x.target && o.grab), to = center(L.owner);
  await game.drag(wrong.grab.x, wrong.grab.y, to.x, to.y);
  x = await xrayReady(game, (s) => s.mistakes === 1);
  check(near(at(x, wrong.id), wrong) && !at(x, wrong.id).gone, `nesprávna vec (${wrong.id}) sa od majiteľa vrátila`);
  await game.tap(L.go.x, L.go.y);
  await game.pause(300);
  check((await xrayReady(game)).mistakes === 1, 'pri hľadaní tlačidlo nie je a ťuk na jeho miesto nič neurobí');
  await solveBag(game);

  x = await xrayReady(game);
  check(x.smiles === 0 && !x.hud.lamp, 'hľadanie s chybou bez úsmevu; nový kufor bez lampy');
  // v robotovi trvá hlas v hernom čase štyrikrát dlhšie a počas neho čas pomoci stojí
  x = await xrayReady(game, (s) => s.hud.lamp, 1500);
  check(x.time >= XRAY.timing.helpSec && x.mistakes === 0, `lampa po ${Math.round(x.time)} s bez chyby`);
  await game.tap(L.lamp.x, L.lamp.y);
  await game.pause(200);
  check((await state(game)).xray.hud.rings > 0, 'krúžky po ťuku na lampu');
  await solveBag(game);
  const rec = await carried(game);
  check(rec.smiles === 1, `pomoc úsmev neberie, chyby áno: úsmevy ${rec.smiles}`);
  check((await game.run((R) => R.played)).includes('st_xray_help'), 'zaznel st_xray_help');
}

const items = (x) => x.items.map((o) => `${o.id}@${Math.round(o.x)},${Math.round(o.y)}`).join(' ');
const lose = (game) => game.run((R) => { R.ext = R.scene().world.renderer.getContext().getExtension('WEBGL_lose_context'); R.ext.loseContext(); });

// Odchod domov uprostred kontroly, dlaň, pošmyknutie na tlačidle a strata grafiky.
export async function rontgenDomov(game, ctx) {
  const { check } = ctx;
  await atPort(game);
  // úsporný stupeň, ľahká úroveň, druhý kufor v poriadku
  let x = await toXray(game, { seed: seedFor(6, ['bad', 'ok']), checks: 6, query: { kvalita: '4' } });
  check(await game.run((R) => R.scene().world.lite), 'úsporný stupeň');
  const original = items(x);
  await solveBag(game);
  await xrayReady(game);
  await goHome(game);
  let rec = await record(game);
  check(rec.done.join() === 'checkin,bags' && rec.smiles === 0 && await checksDone(game) === 6, `domov uprostred kontroly: hotové ${rec.done.join()}, úsmevy ${rec.smiles}`);
  await tapIcon(game);
  await inHall(game, 'security');
  x = await xrayReady(game);
  check(x.bag === 0 && x.smiles === 0 && items(x) === original, 'po návrate ten istý prvý kufor s tou istou úlohou');

  const item = wanted(x);
  await game.down(640, 780);                       // dlaň leží prvá
  await game.palm(item.grab.x, item.grab.y);
  await game.palm(...Object.values(center(L.bin)));
  await game.palmUp();
  await game.up();
  check(items(await xrayReady(game)) === original, 'prst po dlani sa neráta');
  await game.down(item.grab.x, item.grab.y);
  await game.palm(L.go.x, L.go.y);
  await game.move(...Object.values(center(L.bin)));
  await game.palmUp();
  await game.up();
  x = await xrayReady(game, (s) => s.items.find((o) => o.id === item.id).gone);
  check(x.mistakes === 0, 'druhý prst počas ťahu neurobí nič, vec je v koši');
  for (let o = wanted(x); o; o = wanted(x)) {
    await throwOut(game, o);
    x = await xrayReady(game, (s) => s.items.filter((i) => !i.gone).length < x.items.filter((i) => !i.gone).length);
  }
  await game.drag(L.go.x - 20, L.go.y, L.go.x + 20, L.go.y + 10);
  x = await xrayReady(game, (s) => s.bag === 1);
  check(x.smiles === 1, 'pošmyknutie prsta na tlačidle platí ako ťuk');
  check(x.kind === 'ok' && x.hud.go && x.hud.pulse, 'čistý kufor na ľahkej úrovni: tlačidlo jemne bliká');
  await shot(game, 'cisty');

  await lose(game);
  await waitScene(game, 'Airport');
  await game.pause(900);
  rec = await record(game);
  check(rec.done.join() === 'checkin,bags' && await game.run(() => !document.querySelector('#hall .xray') && document.getElementById('hall').style.display === 'none'),
    'strata grafiky: staré letisko od kontroly, z haly nič neostalo');
  await game.run((R) => R.ext.restoreContext());
  await game.pause(1500);
  await game.tap(70, 70);
  await atPort(game);
  await tapIcon(game);
  await inHall(game, 'security');
  x = await xrayReady(game);
  const c = await cost(game);
  check(x.bag === 0 && items(x) === original && c.triangles > 10000, `po obnovení grafiky hala znova kreslí (${c.triangles} trojuholníkov) tú istú úlohu`);
  await solveBag(game);
  check((await xrayReady(game)).smiles === 1, 'po obnovení sa dá hrať ďalej');
}

// Najviac cestujúcich a Vianoce: spotreba kreslenia a pamäť po 10 návštevách.
export async function rontgenPlna(game, ctx) {
  const { check } = ctx;
  await atPort(game);
  let x = await toXray(game, { seed: seedFor(40, ['bad']), checks: 40 });
  check((await inHall(game)).people.length === 14, '14 cestujúcich');
  await game.pause(500);
  await shot(game, '14');
  const still = await cost(game), item = wanted(x);
  await game.down(item.grab.x, item.grab.y);
  await game.move(item.grab.x + 60, item.grab.y + 40);
  await game.pause(200);
  const held = await cost(game);
  await game.up();
  ctx.log(`  kontrola, 14 cestujúcich + Vianoce: stojí ${JSON.stringify(still)}, vec v ruke ${JSON.stringify(held)}`);
  check([still, held].every((c) => c.calls <= 20 && c.triangles <= 56000), 'najviac 20 vykreslení a 56 000 trojuholníkov');
  await solveBag(game);
  check((await xrayReady(game)).smiles === 1, 'kufor najťažšej úrovne sa dá celý vyriešiť');
  const memory = [];
  for (let i = 0; i < 10; i++) {
    await goHome(game);
    await tapIcon(game);
    await inHall(game, 'security');
    x = await xrayReady(game);
    const o = wanted(x);
    await game.down(o.grab.x, o.grab.y);
    await game.move(o.grab.x + 60, o.grab.y + 40);
    await game.pause(100);
    memory.push(await cost(game));
    await game.up();
  }
  const g = memory.map((m) => m.geometries), t = memory.map((m) => m.textures);
  check(g[9] === g[0] && t[9] === t[0], `po 10 návštevách pamäť grafiky nerastie: geometrie ${g[0]} → ${g[9]}, textúry ${t[0]} → ${t[9]}`);
  await goHome(game);
  check(await game.run(() => !document.querySelector('#hall .xray')), 'po odchode nie sú na stránke prvky kontroly');
}
