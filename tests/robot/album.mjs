// Album suvenírov (S1): tlačidlo na letisku v troch oknách, album (tieň, získaný, otáčanie, druhá strana, domček, pamäť),
// predstavenie vo výplate (nový suvenír, zaplnená polička, vyšší stupeň, ťuk ho preskočí, mince sa dajú zbierať)
// a v album-cas skutočný čas, o ktorý sa odchod z výplaty predĺži (najviac 5 s).
import { atPort } from './pending.mjs';
import { albumPages, giftVisit } from './albumPages.mjs';
import { timed, until } from './drive.mjs';
import { portSave } from './port.mjs';
import { celebrations, payoutPlaces } from './pilot.mjs';

// Plná nie je žiadna polička; arábii chýba len Sll, Londýn je jednu návštevu pred striebrom.
// Paríž má zlato zapamätané (získal ho pri starých prahoch), z návštev by dnes vyšlo len striebro.
const VISITS = { dxb: 1, mct: 1, lon: 3, ber: 1, par: 6 };
const DECOR = { balony: 3, zahon: 1 };
export const albumSave = { ...portSave, saveVersion: 10, album: { visits: VISITS, kept: { par: 3 } }, pilot: { level: 10, step: 0 }, decor: DECOR };

const state = (game) => game.run((R) => R.scene().robotState());
const key = (game) => game.run((R) => R.scene().sys.settings.key);
const ready = (game, name) => until(game, (R, k) => R.scene()?.sys.settings.key === k && !!R.scene().robotState().ready, name, name);
const gone = (game, name) => until(game, (R, k) => R.scene().sys.settings.key !== k, name, `odchod z ${name}`, 20000);
const visits = (game) => game.run((R) => JSON.parse(JSON.stringify(R.mods.save.get().album.visits)));
const rects = (game) => game.run(() => Object.fromEntries([['album', '[aria-label="Album suvenírov"]'], ['turn', '[aria-label="Otočiť letisko"]'],
  ['coins', '#port .coins'], ['trip', '#port .trip']].map(([id, sel]) => {
  const el = document.querySelector(sel), r = el?.getBoundingClientRect();
  return [id, r && r.width ? { x: r.x, y: r.y, w: r.width, h: r.height } : null];
})));
const overlap = (a, b) => !!a && !!b && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
// Plochy kôpok a karta letu sú zadané stredom, box suveníru ľavým horným rohom; domček ako ui/hall/layer.js.
const corner = (z) => ({ x: z.x - z.w / 2, y: z.y - z.h / 2, w: z.w, h: z.h });
const HOME = { x: 15, y: 15, w: 110, h: 110 };
const covered = (s) => [...s.piles.map((p) => [p.id, corner(p)]), ['karta', s.card && corner(s.card)], ['domček', HOME]]
  .filter(([, zone]) => !zone || overlap(s.show.box, zone)).map(([id]) => id);
// Tlačidlo je HTML: poloha v CSS px okna sa prepočíta na herné px, ktoré berie ťuk robota.
async function tapButton(game) {
  const at = await game.run(() => {
    const r = document.querySelector('[aria-label="Album suvenírov"]').getBoundingClientRect(), k = Math.min(innerWidth / 1280, innerHeight / 800);
    return { x: (r.x + r.width / 2 - (innerWidth - 1280 * k) / 2) / k, y: (r.y + r.height / 2 - (innerHeight - 800 * k) / 2) / k };
  });
  await game.tap(at.x, at.y);
}
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
/** Dlh do mesta `to` a návrat na letisko → výplata. Úroveň pilota je ďaleko od ďalšej, kým patch nepovie inak. */
const start = (game, to, patch = {}) => game.run((R, a) => {
  const s = R.mods.save.get();
  Object.assign(s, { pilot: { level: 10, step: 0 } }, a.patch, { location: a.to, due: { from: a.to === 'lon' ? 'bts' : 'lon', to: a.to, passengers: 6, smiles: 4, stars: 2 } });
  R.mods.save.save();
  if (R.played) R.played.length = 0;
  R.scene().scene.start('Port');
}, { to, patch });
async function owe(game, to, patch = {}) {
  await start(game, to, patch);
  await ready(game, 'Payout3d');
  return state(game);
}
const takeAll = async (game, s) => { for (const p of s.piles) await game.tap(p.x, p.y); };

async function button(game, check) {
  for (const [w, h] of [[1024, 900], [1600, 720], [1280, 800]]) {
    await game.viewport(w, h);
    await game.pause(300);
    const r = await rects(game), a = r.album;
    check(a && a.w >= 96 && a.x >= 0 && a.y + a.h <= h && !['turn', 'coins', 'trip'].some((id) => overlap(a, r[id])),
      `tlačidlo albumu ${w}×${h}: ${a ? `${Math.round(a.w)} px vľavo dole, nič neprekrýva` : 'chýba'}`);
  }
}

async function inside(game, check) {
  await sleep(900);   // prvých 700 ms ťuk neberie
  await tapButton(game);
  await ready(game, 'Album');
  await game.pause(600);
  let s = await state(game);
  const at = (city) => s.cells.find((c) => c.city === city);
  check(s.cells.length === 25 && at('par').tier === 3 && at('lon').tier === 1 && at('sll').tier === 0 && s.said[0] === 'alb_open',
    `album: ${s.cells.length} miest, Paríž zlatý, Londýn bronzový, Sll tieň, hlas ${s.said[0]}`);
  check(s.drawn.calls <= 20, `album: ${s.drawn.calls} vykreslení, ${s.drawn.triangles} trojuholníkov`);
  for (const [w, h] of [[1024, 900], [1600, 720], [1280, 800]]) {
    await game.viewport(w, h);
    await game.pause(400);
    const off = Math.max(...(await state(game)).tops.map((t) => Math.abs(t.at - t.want)));
    check(off < 1, `album ${w}×${h}: dosky sedia pod figúrkami a vlajkami (odchýlka ${off.toFixed(1)} px)`);
  }
  await game.tap(at('sll').x, at('sll').y);
  await game.tap(at('sll').x, at('sll').y);
  s = await state(game);
  check(!s.open && s.said.filter((k) => k === 'alb_missing').length === 1, `tieň: zatrasie sa a hlas zaznie raz (${s.said.join(', ')})`);
  await game.tap(at('par').x, at('par').y);
  await game.pause(300);
  s = await state(game);
  check(s.open === 'par' && s.said.at(-1) === 'sou_par' && s.drawn.calls <= 20, `ťuk na Paríž: zväčšený, ${s.said.at(-1)}, ${s.drawn.calls} vykreslení`);
  const before = s.yaw;
  await game.drag(640, 380, 940, 380);
  s = await state(game);
  check(s.open === 'par' && Math.abs(s.yaw - before) > 1, `prstom sa otočil o ${(s.yaw - before).toFixed(1)} rad`);
  await game.tap(1150, 400);
  s = await state(game);
  check(!s.open, 'ťuk vedľa zavrel zväčšený suvenír');
  await albumPages(game, check, state);
  const memory = s.drawn;
  for (let i = 0; i < 4; i++) {
    await game.tap(70, 70);
    await atPort(game);
    await sleep(800);
    await tapButton(game);
    await ready(game, 'Album');
  }
  s = await state(game);
  check(s.drawn.geometries <= memory.geometries && s.drawn.textures <= memory.textures,
    `5× album: geometrie ${memory.geometries} → ${s.drawn.geometries}, textúry ${memory.textures} → ${s.drawn.textures}`);
  await game.tap(70, 70);
  await atPort(game);
  check(JSON.stringify(await visits(game)) === JSON.stringify(VISITS), 'album nič v save nezmenil');
}

// Polička ozdôb: v zákryte s policami, ukazuje zásobu a na ťuk povie, čo to je (raz).
async function garden(game, check) {
  await game.run(async (R) => { await R.listen(); });
  await sleep(900);
  await tapButton(game);
  await ready(game, 'Album');
  await game.pause(600);
  let s = await state(game);
  const shelf = (id) => s.shelves.find((q) => q.id === id), d = s.decor.box, up = shelf('arabia'), low = shelf('azia');
  check(d.x === up.x && d.w === up.w && d.y - (up.y + up.h) === up.y - (shelf('pust').y + shelf('pust').h) && d.y + d.h === low.y + low.h,
    `polička ozdôb je v zákryte: x ${d.x}–${d.x + d.w}, y ${d.y}–${d.y + d.h}`);
  check(s.decor.cells.length === 12 && s.decor.cells[0].n === 3 && s.decor.cells[1].n === 1 && s.decor.cells[2].n === 0
    && await game.run(() => [...document.querySelectorAll('.decorCount')].map((n) => n.textContent).join()) === '×3' && s.drawn.calls <= 20,
    `ozdoby: ${s.decor.cells.length} druhov, počet len pri dvoch a viac, ${s.drawn.calls} vykreslení, ${s.drawn.triangles} trojuholníkov`);
  await game.tap(d.x + d.w / 2, d.y + d.h / 2);
  await game.tap(d.x + 30, d.y + 30);
  s = await state(game);
  check(!s.open && s.said.filter((k) => k === 'deco_open').length === 1, `ťuk na poličku ozdôb: hlas raz (${s.said.join(', ')})`);
  await game.tap(70, 70);
  await atPort(game);
}

const played = (game, k) => game.run((R, x) => R.played.includes(x), k);

async function payouts(game, check) {
  await game.run(async (R) => { await R.listen(); });
  // Zaplnená polička: nový suvenír do Sll.
  let s = await owe(game, 'sll');
  const coins = s.before;
  check(s.show?.tier === 1 && s.show.shelf && s.drawn.calls <= 22, `výplata Sll: bronz, zaplnila poličku, ${s.drawn.calls} vykreslení, ${s.drawn.triangles} trojuholníkov`);
  await takeAll(game, s);
  await game.pause(1200);   // prvá minca doletí po 520 ms
  const mid = await state(game);
  check(mid.counter > coins && mid.show && !mid.show.done, `mince sa dali zbierať počas predstavenia (${coins} → ${mid.counter})`);
  check(mid.drawn.calls <= 22, `počas letu mincí ${mid.drawn.calls} vykreslení`);
  await until(game, (R) => R.scene().sys.settings.key !== 'Payout3d' || R.scene().robotState().show.said.includes('alb_shelf'), null, 'hlas o poličke');
  await gone(game, 'Payout3d');
  check((await visits(game)).sll === 1, 'návšteva Sll je zapísaná raz');
  // Vyšší stupeň a preskočenie ťukom.
  s = await owe(game, 'lon');
  check(s.show?.tier === 2 && s.show.up === 2 && s.show.said[0] === 'alb_silver', `štvrtý Londýn: striebro, ${s.show?.said.join(', ')}`);
  await takeAll(game, s);
  await game.pause(2200);
  if (await key(game) === 'Payout3d') await game.tap(1100, 500);
  await gone(game, 'Payout3d');
  check((await visits(game)).lon === 4, 'návšteva Londýna je zapísaná raz');
  // Kto mince ešte nevzal, vetu po mene počuje.
  s = await owe(game, 'rim');
  await until(game, (R) => R.played.includes('pay_time'), null, 'veta o karte letu po mene', 20000);
  await takeAll(game, s);
  await gone(game, 'Payout3d');
  check(true, 'mince nepozbierané: po mene zaznie veta o karte letu');
  // Domček počas predstavenia: letisko, návšteva ostáva.
  s = await owe(game, 'par');
  await game.tap(70, 70);
  await atPort(game);
  check((await visits(game)).par === 7 && !await game.run(() => document.querySelector('.amarks, .aspark')), 'domček počas predstavenia: letisko, značky zmizli');
}

// Suvenír nesmie zakryť kôpky, kartu letu ani domček: najnižšia (Rím), najvyššia (Dubaj) figúrka, tri okná.
async function windows(game, check) {
  for (const [w, h] of [[1280, 800], [1024, 900], [1600, 720], [1024, 600]]) {
    await game.viewport(w, h);
    await game.pause(300);
    for (const to of ['rim', 'dxb']) {
      const s = await owe(game, to), over = s.show ? covered(s) : ['chýba predstavenie'];
      check(!over.length, `výplata ${to} ${w}×${h}: ${over.length ? `zakrýva ${over.join(', ')}` : `nezakrýva kôpky, kartu ani domček (šírka ${Math.round(s.show.box.w)})`}`);
      await payoutPlaces(game, check, `výplata ${to} ${w}×${h}`);
      await game.tap(70, 70);
      await atPort(game);
    }
  }
  await game.viewport(1280, 800);
}

// Tabuľka poličky (S4): pri stúpnutí police je vidno po bokoch figúrky a nič nezakrýva. Hlasy bežia v skutočnom čase,
// preto sa meria pri stojacich hodinách a rozsvietenie pri alb_shelf sa overuje v album-cas (rýchlosť 1×).
// Najširšia polička so stavbou (stred: 4 suveníry, most) a strieborná so stavbou (sever: 9 bodiek, hasiči).
const PANELS = [['zur', { ber: 1, ams: 1, par: 1 }, 'bridge', 1], ['sto', { sto: 4, fin: 5, mos: 5 }, 'fire', 2],
  ['zur', { ber: 7, ams: 7, par: 7, zur: 6 }, 'bridge', 3]];   // zlatá má aj iskry okolo figúrky
// S gift = true sa namiesto tabuliek meria karta ozdoby (tabuľky sú vtedy medzi ostatnými).
export const covering = (game, gift = false) => game.run(async (R, card_) => {
  const { coinBoxes } = await import(new URL('./src/three/arrival/math.js', location.href).href);
  const s = R.scene(), state = s.robotState(), k = Math.min(innerWidth / 1280, innerHeight / 800);
  const css = (x, y, w, h) => ({ x0: (innerWidth - 1280 * k) / 2 + x * k, y0: (innerHeight - 800 * k) / 2 + y * k,
    x1: (innerWidth - 1280 * k) / 2 + (x + w) * k, y1: (innerHeight - 800 * k) / 2 + (y + h) * k });
  const mid = (z) => css(z.x - z.w / 2, z.y - z.h / 2, z.w, z.h), b = state.show.box, card = state.card?.box;
  const panels = state.show.panel?.boxes || [];
  const marks = [...document.querySelectorAll('.amarks, .aspark')].map((n) => ['značky suveníru', ((r) => ({ x0: r.left, y0: r.top, x1: r.right, y1: r.bottom }))(n.getBoundingClientRect())]);
  const others = [...marks, ['domček', css(15, 15, 110, 110)], ['počítadlo', css(1070, 35, 200, 70)], ['suvenír', css(b.x, b.y, b.w, b.h)],
    ['odznak', state.badge?.box], ['ikona albumu', state.show.dock], ...state.piles.map((z) => ['kôpka', mid(z)]), ...(card ? [['karta', mid(card)]] : []),
    ...[...s.spots.values()].flatMap((p) => coinBoxes(s.shot, p, s.cfg, innerWidth, innerHeight)).map((c) => ['mince', c]),
    ...(card_ ? panels.map((p) => ['tabuľka poličky', p]) : [])];
  const hit = (a, z) => !!z && a.x0 < z.x1 && z.x0 < a.x1 && a.y0 < z.y1 && z.y0 < a.y1;
  return (card_ ? [state.show.gift.box] : panels).flatMap((p) => [...others.filter(([, z]) => hit(p, z)).map(([name]) => name),
    ...(p.x0 < 0 || p.y0 < 0 || p.x1 > innerWidth || p.y1 > innerHeight ? ['okraj okna'] : [])]);
}, gift);
async function panels(game, check) {
  for (const [w, h] of [[1280, 800], [1024, 900], [1600, 720], [1024, 600]]) {
    await game.viewport(w, h);
    await game.pause(300);
    for (const [to, visits, build, row] of PANELS) {
      await owe(game, to, { album: { visits: { ...visits }, kept: {} }, build: { open: {}, got: {}, spots: {} } });
      await until(game, (R) => !!R.scene().robotState().show?.panel?.boxes.length, null, 'tabuľka poličky');
      const [s, over] = await timed(game, async (wait) => {
        await wait(600);
        await sleep(600);   // vyskočenie tabuľky je CSS animácia v skutočnom čase
        return [await state(game), await covering(game)];
      });
      const p = s.show.panel;
      check(p.build === build && p.row === row && p.boxes.length === 2 && !over.length && s.drawn.calls <= 22,
        `polička ${to} ${w}×${h}: stupeň ${p.row}, stavba ${p.build}, ${p.boxes.length} tabuľky, ${over.length ? `zakrýva ${[...new Set(over)].join(', ')}` : 'nič nezakrýva'}, ${s.drawn.calls} vykreslení`);
      await game.tap(70, 70);
      await atPort(game);
    }
  }
  await game.viewport(1280, 800);
}

export async function album(game, ctx) {
  await atPort(game);
  await button(game, ctx.check);
  await inside(game, ctx.check);
  await garden(game, ctx.check);
  await payouts(game, ctx.check);
  await giftVisit(game, ctx.check, { owe, takeAll, gone, state, ready });
  await windows(game, ctx.check);
  await panels(game, ctx.check);
  await celebrations(game, ctx.check, { owe, start, takeAll, gone, state });
}

// Skutočný čas (rýchlosť 1×): výplata bez suveníru (Bratislava) a s najdlhším predstavením (zaplnená polička).
export async function albumCas(game, ctx) {
  await atPort(game);
  await game.tap(1135, 70);   // prvý dotyk prebudí zvuk
  await game.run(async (R) => { await R.listen(); });
  const time = async (to, patch, during) => {
    const from = Date.now(), s = await owe(game, to, patch);
    const open = Date.now();
    await during?.();
    await takeAll(game, s);
    await gone(game, 'Payout3d');
    const all = Date.now() - open;
    await atPortOrHangar(game);
    return { ms: all, show: s.show, built: open - from };
  };
  const plain = await time('bts');
  const shelf = await time('sll', {}, () => until(game, (R) => { const p = R.scene().robotState().show?.panel; return !!p?.lit && p.boxes.length > 0; },
    null, 'tabuľka sa rozsvieti pri vete o poličke', 8000));
  const spoken = await game.run((R) => [...R.played]);
  // Bez preskočenia a v skutočnom čase hlasy suveníru dohrajú ešte pred odchodom; mince sú vtedy už pozbierané.
  const heard = spoken;
  ctx.check(heard.includes('alb_shelf') && !heard.includes('pay_time'), `mince pozbierané počas mena: veta o karte letu nezaznie useknutá (${heard.filter((k) => !k.startsWith('sfx_')).join(', ')})`);
  const extra = (shelf.ms - plain.ms) / 1000;
  ctx.check(!plain.show && !!shelf.show && extra <= 5.3, `výplata bez suveníru ${(plain.ms / 1000).toFixed(1)} s, so zaplnenou poličkou ${(shelf.ms / 1000).toFixed(1)} s: o ${extra.toFixed(1)} s dlhšie (najviac 5)`);
  // Najdlhšie čakanie: strieborný suvenír a po ňom nová úroveň.
  const both = await time('ast', { pilot: { level: 10, step: 7 }, album: { visits: { ast: 1 }, kept: {} } });
  const all = (both.ms - plain.ms) / 1000;
  ctx.check(both.show?.tier === 2 && both.show.level?.number === 12 && all <= 8.3, `strieborný suvenír a úroveň: o ${all.toFixed(1)} s dlhšie (najviac 8)`);
  // S tabuľkou poličky a úrovňou naraz.
  const full = await time('zur', { pilot: { level: 10, step: 7 }, album: { visits: { ber: 3, ams: 3, par: 3, zur: 2 }, kept: {} } });
  const most = (full.ms - plain.ms) / 1000;
  ctx.check(!!full.show?.panel && full.show.level?.number === 12 && most <= 8.3, `polička a úroveň: o ${most.toFixed(1)} s dlhšie (najviac 8)`);
  // Prvá návšteva mesta s ozdobou (N6): figúrka aj karta dokopy.
  const first = await time('kef', { album: { visits: {}, kept: {} } });
  const gift = (first.ms - plain.ms) / 1000;
  ctx.check(first.show?.gift?.id === 'snehuliak' && gift <= 5.3, `suvenír a ozdoba: o ${gift.toFixed(1)} s dlhšie (najviac 5)`);
}
const atPortOrHangar = async (game) => {
  await until(game, (R) => ['Port', 'Hangar3d', 'Hangar'].includes(R.scene().sys.settings.key), null, 'po výplate', 20000);
  await game.pause(800);
};
