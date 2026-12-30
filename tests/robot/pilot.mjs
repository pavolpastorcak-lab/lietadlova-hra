// Úroveň pilota (S2), kontroly volané zo scenárov: odznak na letisku (letisko), oslava vo výplate (album)
// a miesto odznaku a ikony albumu vo výplate (album, tri okná a malé 1024×600).
import { atPort } from './pending.mjs';
import { stepUntil, timed, until } from './drive.mjs';

const UP = { level: 10, step: 7 };   // ďalší let = úroveň 11 (na odznaku 12) a ozdoba kvetináč
const WINDOWS = [[1024, 900], [1600, 720], [1024, 600], [1280, 800]];

const rects = (game) => game.run((R) => {
  const box = (sel) => { const b = document.querySelector(sel)?.getBoundingClientRect(); return b && b.width ? { x0: b.x, y0: b.y, x1: b.right, y1: b.bottom } : null; };
  return { badge: box('#port .pilot'), turn: box('[aria-label="Otočiť letisko"]'), album: box('[aria-label="Album suvenírov"]'),
    coins: box('#port .coins'), trip: box('#port .trip'), bubble: R.scene().overlay.icon.box,
    through: getComputedStyle(document.querySelector('#port .pilot')).pointerEvents };
});
const hit = (a, b) => !!a && !!b && a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/** Odznak vľavo hore vo všetkých oknách: nič neprekrýva a dotyk prepustí; bublina nad terminálom mu uhne. */
export async function badgeAirport(game, check) {
  for (const [w, h] of WINDOWS) {
    await game.viewport(w, h);
    await game.pause(400);
    const r = await rects(game), b = r.badge;
    check(b && b.x1 - b.x0 >= 96 && b.x0 < 40 && b.y0 < 40 && r.through === 'none' && !['turn', 'album', 'coins', 'trip', 'bubble'].some((id) => hit(b, r[id])),
      `odznak ${w}×${h}: ${b ? `${Math.round(b.x1 - b.x0)} px vľavo hore, nič neprekrýva` : 'chýba'}`);
  }
  // Bublina, ktorej hrot by vyšiel pod odznak, sa posunie vedľa.
  await game.run((R) => {
    const play = R.scene().world.play;
    R.rec = R.scene().rec;
    R.scene().rec = R.rec || {};   // bublina je vidieť len pri rozrobenom lete
    R.iconSpot = play.iconSpot;
    play.iconSpot = () => ({ tip: { x: 90, y: 190 }, avoid: null });
  });
  await game.pause(400);
  const r = await rects(game);
  check(r.bubble && !hit(r.badge, r.bubble), `bublina uhla odznaku (${r.bubble ? `${Math.round(r.bubble.x0)}, ${Math.round(r.bubble.y0)}` : 'chýba'})`);
  await game.run((R) => { R.scene().world.play.iconSpot = R.iconSpot; R.scene().rec = R.rec; });
}

/** Na mape a v ďalších scénach nad plátnom letiska odznak nie je. */
export const badgeHidden = async (game, check) => check(!(await game.run(() => [...document.querySelectorAll('.pilot')].some((n) => n.getClientRects().length))),
  'na mape odznak nie je');

/** Odznak a ikona albumu vo výplate: mimo mincí, kôpok, karty letu, domčeka a počítadla. */
export async function payoutPlaces(game, check, label) {
  const bad = await game.run(async (R) => {
    const { coinBoxes } = await import(new URL('./src/three/arrival/math.js', location.href).href);
    const s = R.scene(), k = Math.min(innerWidth / 1280, innerHeight / 800), ox = (innerWidth - 1280 * k) / 2, oy = (innerHeight - 800 * k) / 2;
    const css = (x, y, w, h) => ({ x0: ox + x * k, y0: oy + y * k, x1: ox + (x + w) * k, y1: oy + (y + h) * k });
    const hit = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
    const state = s.robotState(), badge = state.badge.box, dock = state.show?.dock;
    const coins = [...s.spots.values()].flatMap((p) => coinBoxes(s.shot, p, s.cfg, innerWidth, innerHeight));
    const zones = state.piles.map((z) => css(z.x - z.w / 2, z.y - z.h / 2, z.w, z.h));
    const card = state.card?.box, out = [];
    const others = [...coins.map((c) => ['mince', c]), ...zones.map((z) => ['kôpka', z]), ['domček', css(15, 15, 110, 110)], ['počítadlo', css(1070, 35, 200, 70)],
      ...(card ? [['karta', css(card.x - card.w / 2, card.y - card.h / 2, card.w, card.h)]] : [])];
    for (const [name, box] of others) if (hit(badge, box)) out.push(`odznak × ${name}`);
    if (!dock) return [...out, 'ikona albumu chýba'];
    // Ikona aj minca sú na obrazovke kruhy.
    const mid = (b) => [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, Math.max(b.x1 - b.x0, b.y1 - b.y0) / 2];
    const [x, y, r] = mid(dock);
    if (coins.some((c) => { const [cx, cy, cr] = mid(c); return Math.hypot(cx - x, cy - y) < r + cr; })) out.push('ikona albumu × mince');
    if (hit(dock, badge)) out.push('ikona albumu × odznak');
    return out;
  });
  check(!bad.length, `${label}: ${bad.length ? [...new Set(bad)].join(', ') : 'odznak a ikona albumu mimo mincí a ostatných prvkov'}`);
}

// Oslava úrovne pri stojacich hodinách (vnútri `timed`): ťuky a stav sú v presnom hernom čase, záťaž ich neposunie.
const celebrating = (game, wait) => stepUntil(game, wait, (R) => {
  const s = R.scene(), st = s?.sys.settings.key === 'Payout3d' && s.robotState();
  return !!st && st.ready && st.show?.level?.ms > 0;
}, null, 'oslava úrovne', 60000);
// Posunie hodiny, kým oslava nemá aspoň `ms`.
const age = async (game, wait, h, ms) => {
  const now = (await h.state(game)).show.level.ms;
  if (now < ms) await wait(ms - now);
};

/** h = pomocníci scenára album: owe (dlh a výplata), start (to isté bez čakania), takeAll, gone (odchod zo scény), state. */
export async function celebrations(game, check, h) {
  const stored = () => game.run((R) => JSON.parse(JSON.stringify({ pilot: R.mods.save.get().pilot, decor: R.mods.save.get().decor, due: R.mods.save.get().due })));
  const rest = () => game.run(() => document.querySelectorAll('.confetti, .albumDock').length);
  const played = () => game.run((R) => [...R.played]);

  // Nové mesto a úroveň: bez „nový suvenír“, najprv suvenír, potom oslava; veta o lete až po nej.
  let s = await h.owe(game, 'ast', { pilot: UP, album: { visits: {} }, decor: {} });
  check(s.show?.level?.number === 12 && s.badge.number === 11 && s.badge.part === 1 && !s.show.said.includes('alb_new'),
    `úroveň v tomto lete: odznak ešte ${s.badge.number} s plným krúžkom, pri suveníre zaznie ${s.show?.said.join(', ')}`);
  await timed(game, async (wait) => {
    await celebrating(game, wait);
    await age(game, wait, h, 300);
    s = await h.state(game);
    check(s.show.done === false && s.badge.number === 12 && s.show.level.said[0] === 'lvl_up' && s.show.level.decor === 'kvetinac' && s.drawn.calls <= 22
      && !(await played()).includes('pay_time') && await rest() === 2,
      `oslava: odznak ${s.badge.number}, ${s.show.level.decor}, konfety a ikona albumu, ${s.drawn.calls} vykreslení, ${s.drawn.triangles} trojuholníkov`);
  });
  await until(game, (R) => R.played.includes('pay_time'), null, 'veta o karte letu po oslave', 20000);
  s = await h.state(game);
  check(s.show.done && !(await played()).includes('alb_new'), 'veta o karte letu zaznela až po oslave');
  await h.takeAll(game, s);
  await h.gone(game, 'Payout3d');
  let now = await stored();
  check(now.pilot.level === 11 && now.pilot.step === 0 && now.decor.kvetinac === 1 && await rest() === 0,
    `po výplate: úroveň ${now.pilot.level}, ozdoby ${JSON.stringify(now.decor)}, konfety uprataté`);

  // Let domov (bez suveníru): ozdoba je v rozpočte, ťuk ju pošle až po sekunde.
  const tales = async () => (await played()).filter((k) => k === 'pay_time').length;
  await timed(game, async (wait) => {
    await h.start(game, 'bts', { pilot: UP, decor: {} });
    await celebrating(game, wait);
    s = await h.state(game);
    check(!!s.show?.level && s.show.tier === undefined && s.drawn.calls <= 22, `let domov: len úroveň, ${s.drawn.calls} vykreslení`);
    for (const p of s.piles) {
      await game.tap(p.x, p.y);
      await wait(50);
    }
    await age(game, wait, h, 200);
    await game.tap(1100, 500);
    await wait(100);
    const early = (await h.state(game)).show.level;
    await age(game, wait, h, 1100);
    s = await h.state(game);
    check(s.drawn.calls <= 22 && early.ms < 1000 && !early.flying && !s.show.level.flying,
      `počas oslavy ${s.drawn.calls} vykreslení, ťuk po ${Math.round(early.ms)} ms nič neurobil`);
    await game.tap(1100, 500);
    await wait(100);
    check((await h.state(game)).show?.level.flying === true, 'ťuk po sekunde poslal ozdobu do albumu');
  });
  await h.gone(game, 'Payout3d');
  check(await tales() === 0, 'mince pozbierané pred koncom oslavy: veta o karte letu nezaznie useknutá');

  // Obnovenie stránky: oslava sa nezopakuje a nič nepribudne.
  const before = await stored();
  await game.goto({});
  await atPort(game);
  await game.pause(800);
  now = await stored();
  check(before.due === null && JSON.stringify(now) === JSON.stringify(before), `po obnovení: ${JSON.stringify(now)}`);
  await game.run(async (R) => { await R.listen(); });

  // Domček uprostred oslavy.
  await timed(game, async (wait) => {
    await h.start(game, 'bts', { pilot: UP, decor: {} });
    await celebrating(game, wait);
    await age(game, wait, h, 300);
    await game.tap(70, 70);
  });
  await atPort(game);
  now = await stored();
  check(now.pilot.level === 11 && now.decor.kvetinac === 1 && await rest() === 0, 'domček počas oslavy: úroveň aj ozdoba ostali, na letisku nič nevisí');
}
