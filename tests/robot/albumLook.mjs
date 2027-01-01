// Ručné zábery albumu (manual: true): node tests/robot/run.mjs --only=album-vzhlad
// Skutočná scéna albumu (prázdny, rozohraný, všetko bronz / striebro / zlato, detail) a skutočná výplata so suveníron
// cez deň a v noci, v troch oknách. Do výstupu píše aj merania (vykreslenia, trojuholníky, čas predstavenia).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { atPort } from './pending.mjs';
import { until, waitScene } from './drive.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
const shot = async (game, name) => {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `${name}.png`), await game.screenshot());
};
const CITIES = 'ber zur ams par rim ath ist tun lon dub mad lis sto fin mos alg rak cai tbs gyd ast uln dxb mct sll kef goh'.split(' ');
const all = (n) => Object.fromEntries(CITIES.map((c) => [c, n]));
// Rozohraný: plná bronzová polica (juh), plná zlatá (arábia), zvyšok rôzne a prázdny.
const SOME = { ber: 1, par: 3, rim: 1, ath: 3, ist: 1, tun: 6, lon: 6, lis: 1, fin: 3, alg: 1, ast: 1, dxb: 6, mct: 6, sll: 6, kef: 1, goh: 3 };

const state = (game) => game.run((R) => R.scene().robotState());
const ready = (game, key) => until(game, (R, k) => R.scene()?.sys.settings.key === k && !!R.scene().robotState().ready, key, key);
const setSave = (game, patch) => game.run((R, p) => { Object.assign(R.mods.save.get(), p); R.mods.save.save(); }, patch);
const restart = (game, scene) => game.run((R, s) => { R.scene().scene.start(s); }, scene);
async function home(game) {
  await restart(game, 'Port');
  await atPort(game);
}
async function openAlbum(game, visits) {
  await home(game);
  await setSave(game, { album: { visits } });
  await restart(game, 'Album');
  await ready(game, 'Album');
  await game.pause(700);
  return state(game);
}
const cell = (s, city) => s.cells.find((c) => c.city === city);
const turn = async (game, s) => {
  await game.tap(s.arrows[0].x, s.arrows[0].y);
  await game.pause(400);
};

export async function albumVzhlad(game, ctx) {
  await atPort(game);
  await game.pause(1500);
  await shot(game, 'letisko-s-tlacidlom');
  for (const [name, visits] of [['prazdny', {}], ['rozohrany', SOME], ['bronz', all(1)], ['striebro', all(3)], ['zlato', all(6)]]) {
    const s = await openAlbum(game, visits);
    ctx.log(`  album ${name}: ${JSON.stringify(s.drawn)}`);
    await shot(game, `album-${name}`);
    await turn(game, s);
    ctx.log(`  album ${name}, strana 2: ${JSON.stringify((await state(game)).drawn)}`);
    await shot(game, `album2-${name}`);
  }
  let s = await openAlbum(game, SOME);
  await game.tap(cell(s, 'lon').x, cell(s, 'lon').y);
  await game.pause(900);
  ctx.log(`  detail: ${JSON.stringify((await state(game)).drawn)}`);
  await shot(game, 'album-detail');
  for (const city of ['kef', 'goh']) {   // figúrky druhej strany zblízka v troch stupňoch
    for (const [tier, n] of [['bronz', 1], ['striebro', 3], ['zlato', 6]]) {
      await turn(game, await openAlbum(game, { [city]: n }));
      const page = await state(game);
      await game.tap(cell(page, city).x, cell(page, city).y);
      await game.pause(900);
      await shot(game, `album2-${city}-${tier}`);
    }
  }

  // Výplata: dlh do Londýna (prvá návšteva) a do Dubaja (tretia = striebro / šiesta = zlato).
  const payout = async (to, n, name, night) => {
    await home(game);
    if (night) { await game.goto({ cas: 'vecer', stoj: '1' }); await atPort(game); }
    await setSave(game, { album: { visits: { [to]: n - 1 } }, location: to, due: { from: 'bts', to, passengers: 6, smiles: 4, stars: 3 } });
    const from = Date.now();
    await restart(game, 'Port');
    await ready(game, 'Payout3d');
    await game.pause(1100);
    const at = await state(game);
    ctx.log(`  výplata ${name}: ${JSON.stringify(at.drawn)} skryté ${JSON.stringify(at.trimmed)} show ${JSON.stringify(at.show)}`);
    await shot(game, `vyplata-${name}`);
    return { at, from };
  };
  await payout('lon', 1, 'den', false);
  await payout('dxb', 6, 'noc', true);
  for (const [w, h] of [[1024, 900], [1600, 720]]) {
    await game.viewport(w, h);
    await openAlbum(game, SOME);
    await shot(game, `album-${w}x${h}`);
    await turn(game, await state(game));
    await shot(game, `album2-${w}x${h}`);
    await home(game);
    await shot(game, `letisko-${w}x${h}`);
    await payout('par', 3, `${w}x${h}`, false);
  }
  // Plná druhá strana (dve poličky naraz): skúšobné dáta len tu v teste, mestá sú požičané z prvej strany.
  await openAlbum(game, SOME);
  await game.run((R) => {
    const S = R.scene().cfg.souvenirs;
    S.collections.find((c) => c.id === 'atlantik').cities.push('par');
    S.collections.push({ id: 'dialky', cities: ['lon', 'rim', 'dxb'], tiers: [1, 2, 6] });
  });
  await restart(game, 'Album');
  await ready(game, 'Album');
  await game.pause(700);
  await turn(game, await state(game));
  for (const [w, h] of [[1280, 800], [1024, 900], [1600, 720]]) {
    await game.viewport(w, h);
    await game.pause(500);
    const s = await state(game), off = Math.max(...s.tops.map((t) => Math.abs(t.at - t.want)));
    ctx.check(s.shelves.length === 2 && s.cells.length === 6 && off < 1, `dve poličky ${w}×${h}: ${s.cells.length} miest, odchýlka dosiek ${off.toFixed(1)} px`);
    await shot(game, `album2-dve-policky-${w}x${h}`);
  }
  await game.viewport();
  ctx.check(!game.problems.length, `bez chýb: ${game.problems.join(' | ')}`);
}
