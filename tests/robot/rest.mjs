// Prestávka a prehľad pre rodiča (T2c). `prestavka`: let → prestávka na mape → svitanie → ťuk.
// `prestavka-rodic`: bežiaca prestávka z úložiska, obnovenie stránky, rodič ju zruší, prehľad a nastavenie.
// Snímky pre architekta idú do tests/robot/out/.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drive, readSave, until, waitScene } from './drive.mjs';
import { closePage, holdCoins, openPage } from './parent.mjs';
import { save5 } from './saves.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
const shot = (name, png) => { mkdirSync(OUT, { recursive: true }); writeFileSync(join(OUT, name), png); };
const stored = (game, key) => game.run((R, k) => JSON.parse(localStorage.getItem(k)), key);
const scene = async (game) => (await game.snap()).scene;
const pageNow = (game) => game.run(() => Date.now());
const tapPlane = async (game) => {
  const z = await game.run((R) => { const r = R.scene().zone; return { x: r.centerX, y: r.centerY }; });
  await game.tap(z.x, z.y);
};

// Stav nočnej 3D prestávky, hodiny letiska a dosiahnutý stupeň kvality.
const nightState = (game) => game.run((R) => R.scene().robotState());
// Snímky aj čas jedným volaním: medzi dvoma volaniami by pri záťaži ubehol čas navyše.
const nightClock = (game) => game.run((R) => ({ ...R.scene().robotState(), at: R.snap().now }));
const port = (game) => game.run(async () => {
  const { world } = (await import(new URL('./src/systems/port3d.js', location.href).href)).get();
  return { phase: world.day.phase, hold: world.day.hold, step: world.perf.step };
});

export const restStore = { 'lietadla.settings': { version: 1, rest: { after: 1, minutes: 0.5 } } };

export async function prestavka(game, ctx) {
  await waitScene(game, 'Map');
  await game.run((R) => R.listen());
  // Začiatok merania = od kedy ráta hra (nie prvá mapa: pomalý štart by zjedol toleranciu).
  const began = await game.run(async () => (await import(new URL('./src/systems/stats.js', location.href).href)).startedAt());
  ctx.to = 'lon';
  await drive(game, ctx, { to: 'Boarding' });   // halu preskočí rozrobený záznam (store), skúšajú ju iné scenáre
  const before = ctx.entries.Boarding.save;
  await drive(game, ctx, { to: 'Hangar' });
  const payout = ctx.entries.Payout.data;
  ctx.check((await stored(game, 'lietadla.rest')).rest === null, 'po lete v hangári prestávka ešte nebeží');
  // Koľko objektov mala mapa v každej nakreslenej snímke od tejto chvíle (nemá preblesknúť).
  await game.run((R) => {
    const root = document.getElementById('globe');
    R.mapDraws = 0;
    new MutationObserver(() => { if (root.style.display !== 'none') R.mapDraws += 1; }).observe(root, { attributes: true });
  });
  // Ani letisko: jeho plátno s otvorenou oponou smie ukázať len hangár (odkiaľ sa ide) a nočnú 3D prestávku.
  await game.run((R) => {
    const root = document.getElementById('port'), curtain = document.getElementById('portCurtain');
    R.portShown = [];
    const look = () => {
      if (root.style.display !== 'block' || (curtain.style.display === 'block' && Number(curtain.style.opacity) >= 1)) return;
      const sc = R.scene(), key = sc?.sys.settings.key, rest = key === 'Rest3d' && sc.robotState();
      if (key !== 'Hangar3d' && !(rest && rest.ready && !rest.dawn && rest.day.phase === 1)) R.portShown.push(key);
    };
    const watch = new MutationObserver(look);
    for (const node of [root, curtain]) watch.observe(node, { attributes: true });
  });
  const quality = (await port(game)).step;
  await drive(game, ctx, { to: 'Rest', next: { Hangar: ['Rest'], Port: ['Rest'] } });
  const resting = await pageNow(game);

  const pay = await game.run((R, p) => {
    const f = R.mods.routes.flight('bts', 'lon');
    return R.mods.economy.payout(p.passengers, p.smiles, p.stars, f.payMult, !!p.quizFirstTry).total;
  }, payout);
  const now = await readSave(game);
  ctx.check(now.coins - before.coins === pay && now.location === 'lon', `prestávka až po výplate: mince ${before.coins} → ${now.coins}`);
  const state = await stored(game, 'lietadla.rest');
  ctx.check(!!state.rest && state.flights === 0 && state.rest.ms === 30000, 'prestávka beží, počítadlo letov je od nuly');
  const shown = await game.run((R) => R.portShown.join(' '));
  ctx.check(await game.run((R) => R.mapDraws) === 0 && shown === '', `glóbus ani letisko pred prestávkou nepreblesli ${shown}`);
  await until(game, (R) => R.played.includes('st_rest'), null, 'hlas st_rest');
  await game.pause(1500);
  shot('prestavka-noc.png', await game.screenshot());
  const night = await nightClock(game);
  ctx.check(night.day.phase === 1 && night.day.hold && night.moon && !night.sun && !night.lamps && !night.cars && !night.home,
    `noc: hodiny stoja, mesiac, lietadlo zhasnuté, bez áut a domčeka`);
  ctx.check(night.drawn.calls <= 22 && night.drawn.triangles <= 62246, `noc: ${night.drawn.calls} vykreslení, ${night.drawn.triangles} trojuholníkov`);
  await game.pause(3000);
  const later = await nightClock(game), sec = (later.at - night.at) / 1000, frames = later.frames - night.frames;
  ctx.check(frames > 0 && frames <= 15 * sec + 1, `v noci najviac 15 snímok za sekundu (${(frames / sec).toFixed(1)})`);

  await tapPlane(game);
  await game.pause(1000);
  const heard = await game.run((R) => R.played.filter((k) => k === 'st_rest').length);
  ctx.check(await scene(game) === 'Rest3d' && heard === 1, `v noci ťuk na lietadlo nepustí ďalej, hlas zaznel ${heard}×`);
  ctx.check(!(await game.run((R) => R.scene().dawn)), 'ešte je noc');

  // Od začiatku uloženého v priebehu: stavba 3D za oponou sa do 30 s ráta.
  const start = (await stored(game, 'lietadla.rest')).rest.start;
  await until(game, (R) => R.scene().dawn, null, 'svitanie', 40000);
  const woke = await pageNow(game);
  ctx.check(woke - start >= 27000 && woke - start < 40000, `svitá po ${((woke - start) / 1000).toFixed(1)} s z 30`);
  await game.pause(2300);
  shot('prestavka-polovica.png', await game.screenshot());
  await game.pause(3200);
  ctx.check(await scene(game) === 'Rest3d', 'po svitaní sa čaká na ťuk');
  shot('prestavka-svitanie.png', await game.screenshot());
  const morning = await nightState(game);
  ctx.check(morning.day.phase < 0.01 && morning.sun && !morning.moon && morning.lamps && morning.drawn.calls <= 22,
    `ráno: slnko, svetlá lietadla svietia, ${morning.drawn.calls} vykreslení`);
  const left = await pageNow(game);
  await tapPlane(game);
  await waitScene(game, 'Port');
  const after = await stored(game, 'lietadla.rest');
  ctx.check(after.rest === null && after.flights === 0, 'ťuk na lietadlo vrátil na letisko, prestávka je preč');
  await game.pause(1000);
  shot('prestavka-navrat.png', await game.screenshot());
  const home = await port(game);
  ctx.check(home.phase < 0.1 && !home.hold && home.step === quality, `letisko je ráno, hodiny bežia, kvalita ${quality + 1} ostala`);
  await waitScene(game, 'Map');
  ctx.check(await game.run((R) => R.scene().zones.length > 0 && R.mods.audio.activeLoops() === 0), 'mapa funguje');

  // Prehľad: jeden let a čas hrania bez prestávky (otvorenie stránky zapíše aktuálne čísla).
  await openPage(game);
  const total = (await stored(game, 'lietadla.stats')).total;
  const played = (resting - began + ((await pageNow(game)) - left)) / 1000;
  ctx.check(total.flights === 1 && total.sec <= played + 3 && total.sec >= (resting - began) / 1000 - 8,
    `prehľad: ${total.flights} let, ${total.sec} s z ${Math.round(played)} s hrania (prestávka ${Math.round((left - resting) / 1000)} s sa neráta)`);
  await closePage(game);

  // Druhá prestávka bez obnovenia stránky: scéna Rest sa použije znova.
  const count = () => game.run((R) => R.played.filter((k) => k === 'st_rest').length);
  const voicesBefore = await count();
  await waitScene(game, 'Map');
  await game.run((R) => {
    const now = Date.now();
    localStorage.setItem('lietadla.rest', JSON.stringify({ version: 1, after: 1, minutes: 0.5, flights: 0, last: now, rest: { start: now, seen: now, ms: 30000 } }));
    R.scene().scene.restart();
  });
  await waitScene(game, 'Rest');
  await game.pause(1500);
  const again = await count() - voicesBefore;
  ctx.check(!(await game.run((R) => R.scene().dawn)) && again === 1, `druhá prestávka bez obnovenia: je noc, hlas ${again}×`);
  await holdCoins(game);
  await waitScene(game, 'Map');
  ctx.check((await stored(game, 'lietadla.rest')).rest === null, 'aj druhú skončí podržanie');
}

// Záznam hodín letiska pre správu o páde: koľko ukazujú pri čítaní a či ich medzitým niekto preskočil.
const watchClock = (game) => game.run(async () => {
  const { world } = (await import(new URL('./src/systems/port3d.js', location.href).href)).get();
  const day = world.day, seen = window.__hodiny = { day, jumps: [] };
  let t = day.t;
  Object.defineProperty(day, 't', {
    configurable: true, enumerable: true, get: () => t,
    set: (v) => { if (Math.abs(v - t) > 1) seen.jumps.push(`${t.toFixed(1)}→${v.toFixed(1)}`); t = v; },
  });
});
const clockTrace = (game) => game.run(async () => {
  const { world } = (await import(new URL('./src/systems/port3d.js', location.href).href)).get(), seen = window.__hodiny;
  return `hodiny letiska ${world.day.t.toFixed(1)} s${world.day === seen.day ? '' : ' (iné letisko ako pri zázname)'}, skoky: ${seen.jumps.join(' ') || 'žiadne'}`;
});

// Vymyslený prehľad a bežiaca 10-minútová prestávka (pripravia sa v úložisku pred štartom hry). Sú to gettery: openGame si
// ich prečíta až pri spustení scenára, inak by z prestávky pri celom behu ubehlo niekoľko minút ešte pred scenárom.
const day = (back) => {
  const d = new Date();
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() - back);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
const DAYS = [[0, 3, 720], [1, 5, 1500], [3, 2, 480], [4, 8, 2400], [5, 1, 200], [6, 4, 900], [9, 6, 1800]];
export const parentSave = save5({ coins: 230, location: 'par', bestStars: { 'bts-lon': 3, 'lon-par': 2 } });
export const parentStore = {
  'lietadla.settings': { version: 1, rest: { after: 3, minutes: 10 } },
  get 'lietadla.rest'() {
    const now = Date.now();
    return { version: 1, after: 3, minutes: 10, flights: 0, last: now, rest: { start: now, seen: now, ms: 600000 } };
  },
  get 'lietadla.stats'() {
    return {
      version: 1, since: day(20), total: { flights: 57, sec: 15000 },
      days: Object.fromEntries(DAYS.map(([back, flights, sec]) => [day(back), { flights, sec }])),
    };
  },
};

export async function prestavkaRodic(game, ctx) {
  await waitScene(game, 'Rest');
  await game.pause(3000);
  const elapsed = async () => { const r = (await stored(game, 'lietadla.rest')).rest; return r ? r.seen - r.start : null; };
  const first = await elapsed();
  await game.goto();
  await waitScene(game, 'Rest');
  const second = await elapsed();
  ctx.check(first !== null && second >= first - 1500 && !(await game.run((R) => R.scene().dawn)),
    `prestávka trvá aj po obnovení stránky (uplynulo ${Math.round(second / 1000)} s z 600)`);

  // Hlas na ťuk: najviac raz za 20 s. (Najprv nech dobehne hlas zo vstupu do scény.)
  await game.pause(2500);
  await game.run((R) => R.listen());
  const voices = () => game.run((R) => R.played.filter((k) => k === 'st_rest').length);
  await tapPlane(game);
  await game.pause(500);
  ctx.check(await voices() === 0, 'ťuk krátko po vstupe hlas neopakuje');
  await game.pause(20000);
  await tapPlane(game);
  await until(game, (R) => R.played.includes('st_rest'), null, 'zopakovaný hlas');
  await tapPlane(game);
  await game.pause(1000);
  ctx.check(await voices() === 1, 'po 20 s ho zopakuje, hneď ďalší ťuk už nie');

  await holdCoins(game, 1000);
  await game.pause(800);
  ctx.check(await scene(game) === 'Rest3d', 'podržanie 1 s prestávku neskončí');
  await watchClock(game);
  await holdCoins(game);
  await waitScene(game, 'Map');
  ctx.check((await stored(game, 'lietadla.rest')).rest === null, 'podržanie 3 s na mieste mincí ju skončí');
  const evening = await port(game);
  ctx.log(`  ${await clockTrace(game)}`);
  ctx.check(evening.phase === 1 && !evening.hold,   // hodnoty v správe; kedysi padalo, lebo po konci ešte svitlo (rules.js, done)
    `po ukončení v noci je na letisku večer a hodiny bežia (jas ${evening.phase}, hodiny stoja: ${evening.hold}, kvalita ${evening.step + 1})`);

  await openPage(game);
  // Po prestávke sa čas znova ráta a pod záťažou ho pribudne viac: očakávanie vychádza zo záznamu (otvorenie stránky ho zapísalo).
  const { lines, stats } = await game.run(() => ({
    lines: ['play-today', 'play-week', 'play-total', 'play-places'].map((id) => document.getElementById(id).textContent),
    stats: JSON.parse(localStorage.getItem('lietadla.stats')),
  }));
  const today = stats.days[day(0)]?.sec ?? 0, extra = today - 720;   // hranie od konca prestávky
  ctx.check(extra >= 0 && stats.total.sec === 15000 + extra && stats.total.flights === 57,
    `záznam: k nasadeným číslam pribudlo ${extra} s hrania, lety nie`);
  const min = (sec) => { const m = Math.floor(sec / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
  const want = [`Dnes: 3 lety, ${min(today)}`, `Za 7 dní: 23 letov, ${min(6200 + extra)}`, `Spolu: 57 letov, ${min(15000 + extra)}`, `Navštívené miesta: 3 z ${await game.run((R) => R.mods.data.get('destinations').filter((d) => !d.closed).length)}`];   // zatvorené mesto sa neráta (od W2a sú otvorené všetky)
  ctx.check(JSON.stringify(lines) === JSON.stringify(want), `prehľad sedí: ${lines.join(' | ')}`);
  const bars = await game.run(() => [...document.querySelectorAll('#play .bar span:first-child')].map((e) => e.textContent).join(', '));
  ctx.check(bars === `15 min, 3 min, 40 min, 8 min, 0 min, 25 min, ${Math.floor(today / 60)} min`, `stĺpce 7 dní: ${bars}`);

  const pressed = () => game.run(() => [...document.querySelectorAll('#rest button[aria-pressed=true]')].map((b) => b.id).join(' '));
  ctx.check(await pressed() === 'rest-after-3 rest-minutes-10', 'vybrané je 3 letov a 10 minút');
  await game.tapElement('#rest-after-5');
  await game.tapElement('#rest-minutes-20');
  const set = (await stored(game, 'lietadla.settings')).rest;
  ctx.check(set.after === 5 && set.minutes === 20 && await pressed() === 'rest-after-5 rest-minutes-20', 'nová voľba sa uložila a je označená');

  // Posun stránky prstom (na okraji mimo tlačidiel).
  const top = () => game.run(() => document.getElementById('parent-page').scrollTop);
  await game.run(() => { document.getElementById('parent-page').scrollTop = 0; });
  await game.drag(80, 650, 80, 150, 12);
  await game.pause(1500);
  ctx.check(await top() > 200, `stránka sa posúva prstom (${Math.round(await top())} px)`);

  await game.run(() => { document.getElementById('parent-page').scrollTop = 0; });
  const height = await game.run(() => document.getElementById('parent-page').scrollHeight);
  shot('kutik-cely.png', await game.fullShot(height));

  await game.tapElement('#rest-after-0');
  ctx.check((await stored(game, 'lietadla.settings')).rest.after === 0 && await stored(game, 'lietadla.rest') === null,
    '„Vypnutá" sa uložila a priebeh sa zmazal');
  await closePage(game);
  await game.goto();
  await waitScene(game, 'Port');
  ctx.check(await scene(game) === 'Port', 'vypnutá prestávka: hra ide rovno na letisko');
}
