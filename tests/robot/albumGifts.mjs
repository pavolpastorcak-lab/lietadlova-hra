// Ručné snímky a merania ozdôb za nové mestá (N6): node tests/robot/run.mjs --only=ozdoby  (CAST=letisko,plne,vyplata,album)
// letisko = šesť ozdôb zblízka cez deň a v noci, plne = letisko so všetkým (strop vykreslení a trojuholníkov),
// vyplata = karta ozdoby (aj so stupňom poličky), album = strana 2 s tieňmi aj získanými a krabica ozdôb.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { atPort } from './pending.mjs';
import { cost } from './hall.mjs';
import { LIMIT } from './places.mjs';
import { timed, until } from './drive.mjs';
import { covering } from './album.mjs';
import { save5 } from './saves.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
const PARTS = (process.env.CAST || 'letisko,plne,vyplata,album').split(',');
const WINDOWS = [[1280, 800], [1024, 900], [1600, 720]];
const GIFTS = { kef: 'snehuliak', goh: 'iglu', nyc: 'taxik', del: 'slon', nbo: 'zirafa', mle: 'slnecnik' };
const VISITED = Object.fromEntries(Object.keys(GIFTS).map((city) => [city, 1]));

export const giftSave = save5({
  saveVersion: 11, coins: 50, activePlane: 'cervene', owned: ['zelene', 'modre', 'cervene'],
  album: { visits: {}, kept: {} }, pilot: { level: 40, step: 1 }, decor: {}, build: { open: {}, got: {}, spots: {} },
});
const near = { ...giftSave, album: { visits: VISITED, kept: {} },
  build: { open: {}, got: {}, spots: { s1: 'snehuliak', s2: 'iglu', s4: 'taxik', s5: 'slon', s7: 'zirafa', s8: 'slnecnik' } } };

const shot = async (game, name) => {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `ozdoby-${name}.png`), await game.screenshot());
};
const port = async (game) => {
  await atPort(game);
  await game.run((R) => R.load());
  await until(game, (R) => R.scene().building === false, null, 'letisko stojí');
  await game.pause(900);
};
const look = async (game, view) => {
  await game.run((R, v) => { const { rig } = R.scene().world; Object.assign(rig.goal, v); Object.assign(rig.now, v); }, view);
  await game.pause(500);
};
// 0 = deň, 1 = noc.
const light = (game, phase) => game.run((R, p) => {
  const day = R.scene().world.day;
  Object.defineProperty(day, 'phase', { get: () => p, configurable: true });
  day.apply();
}, phase);

async function airport(game, ctx) {
  await game.goto({ stoj: '1', kvalita: '1' }, near);
  await port(game);
  const got = await game.run((R) => R.mods.save.get().decor);
  ctx.check(Object.values(GIFTS).every((id) => got[id] === 1), `za prvé návštevy je v zásobe po jednej: ${JSON.stringify(got)}`);
  const spots = await game.run((R) => {
    const cfg = R.mods.data.get('port/builds');
    return ['s1', 's2', 's4', 's5', 's7', 's8'].map((id) => cfg.spots.find((p) => p.id === id));
  });
  const home = await game.run((R) => ({ ...R.scene().world.rig.goal }));
  for (const [phase, time] of [[0, 'den'], [1, 'noc']]) {
    await light(game, phase);
    await look(game, { x: -82, y: 0, z: -22, dist: 80, yaw: 0.2, pitch: 0.75 });
    await shot(game, `letisko-${time}`);
    for (const [i, id] of Object.values(GIFTS).entries()) {
      await look(game, { x: spots[i].x, y: 2, z: spots[i].z, dist: 22, yaw: 0.35, pitch: 0.4 });
      await shot(game, `${id}-${time}`);
    }
  }
  await light(game, 0);
  await look(game, home);
  await shot(game, 'letisko-cele');
}

// Všetky stavby v tretej podobe, terminál na druhom stupni a 14 ozdôb: najťažšie pred N6 (14× balóny, 192 troj.) alebo
// mestské a zvyšok balóny.
const fullSpots = (game, withGifts) => game.run((R, on) => {
  const s = R.mods.save.get(), B = R.mods.data.get('port/builds');
  const gifts = on ? Object.values(R.mods.data.get('souvenirs').gifts) : [];
  const big = B.spots.filter((p) => p.size === 'big').map((p) => p.id), small = B.spots.filter((p) => p.size === 'small').map((p) => p.id);
  s.build = { open: {}, got: {}, spots: {} };
  for (const it of B.items) { s.build.open[it.id] = 3; s.build.got[it.id] = 3; s.build.spots[it.at || big.shift()] = it.id; }
  s.decor = {};
  small.forEach((spot, i) => { const id = gifts[i] || 'balony'; s.build.spots[spot] = id; s.decor[id] = (s.decor[id] || 0) + 1; });
  s.terminal = 2;
  R.mods.save.save();
  return Object.keys(s.build.spots).length;
}, withGifts);

async function full(game, ctx) {
  for (const [withGifts, what] of [[false, 'bez nových'], [true, 's novými']]) {
    await game.goto({ stoj: '1', kvalita: '1' }, near);
    await port(game);
    const put = await fullSpots(game, withGifts);
    const patch = await game.run(() => JSON.parse(localStorage.getItem('lietadla.save')));
    for (const [query, time] of [[{}, 'den'], [{ cas: 'vecer' }, 'vecer']]) {
      for (const plane of ['cervene', 'zelene']) {
        await game.goto({ stoj: '1', kvalita: '1', ...query }, { ...patch, activePlane: plane });
        await port(game);
        const c = await cost(game);
        const hidden = await game.run((R) => Object.keys(R.scene().world.dropped || {}).join(', '));
        // Druhé háje (extra) poistka pri plnom letisku skrýva od skôr; mraky ostať musia.
        ctx.check(c.calls <= LIMIT.calls && c.triangles <= LIMIT.tris && !hidden.includes('clouds'),
          `plné letisko (${put} miest, ${what}) ${time}, ${plane}: ${c.calls} vykreslení, ${c.triangles} trojuholníkov (strop ${LIMIT.calls}/${LIMIT.tris}), poistka skryla: ${hidden || 'nič'}`);
        if (withGifts) await shot(game, `plne-${time}-${plane}`);
      }
    }
  }
}

const ready = (game, k) => until(game, (R, key) => R.scene()?.sys.settings.key === key && !!R.scene().robotState().ready, k, k);
const owe = async (game, to, visits) => {
  await game.goto({ stoj: '1' }, { ...giftSave, location: to, album: { visits, kept: {} },
    due: { from: 'lon', to, passengers: 6, smiles: 4, stars: 2 } });
  await ready(game, 'Payout3d');
};

// Karta ozdoby po giftMs; hodiny stoja, aby figúrka neodletela počas snímky.
async function payout(game, ctx) {
  for (const [w, h] of WINDOWS) {
    await game.viewport(w, h);
    // kef, nbo: prvá návšteva; goh ako posledné mesto Atlantiku: prvá návšteva a naraz bronzová polička.
    for (const [to, visits, name] of [['kef', {}, 'kef'], ['nbo', {}, 'nbo'], ['goh', { kef: 1, nyc: 1 }, 'goh-policka']]) {
      await owe(game, to, visits);
      const seen = await timed(game, async (wait) => {
        await wait(1600);
        await new Promise((done) => setTimeout(done, 700));   // vyskočenie je CSS animácia v skutočnom čase
        const s = await game.run((R) => R.scene().robotState());
        await shot(game, `vyplata-${name}-${w}x${h}`);
        return { s, over: s.show?.gift?.box ? await covering(game, true) : ['karta chýba'] };
      });
      const { show } = seen.s, shelf = name === 'goh-policka';
      ctx.check(show?.gift?.id === GIFTS[to] && !seen.over.length && (!shelf || (show.shelf && show.panel?.boxes.length > 0)),
        `výplata ${to} ${w}×${h}: karta ${show?.gift?.id || 'chýba'}, ${seen.over.length ? `zakrýva ${[...new Set(seen.over)].join(', ')}` : 'nič nezakrýva'}${shelf ? `, tabuľka poličky ${show?.panel?.boxes.length || 0}×` : ''}`);
    }
  }
  await game.viewport(1280, 800);
}

const album = (game) => game.run((R) => { R.scene().scene.start('Album'); return true; });

async function pages(game, ctx) {
  for (const [visits, name] of [[{}, 'tiene'], [VISITED, 'ziskane'], [{ kef: 3, nyc: 5, nbo: 1 }, 'cast']]) {
    await game.goto({ stoj: '1' }, { ...giftSave, album: { visits, kept: {} } });
    await port(game);
    await album(game);
    await ready(game, 'Album');
    await game.pause(900);
    let s = await game.run((R) => R.scene().robotState());
    await game.tap(s.arrows[0].x, s.arrows[0].y);
    await game.pause(500);
    for (const [w, h] of WINDOWS) {
      await game.viewport(w, h);
      await game.pause(500);
      await shot(game, `album2-${name}-${w}x${h}`);
    }
    await game.viewport(1280, 800);
    await game.pause(400);
    s = await game.run((R) => R.scene().robotState());
    const have = Object.keys(GIFTS).filter((c) => visits[c]).length;
    ctx.check(s.page === 1 && s.gifts.length === 6 && s.gifts.filter((g) => g.n > 0).length === have && s.drawn.calls <= 20,
      `album strana 2 (${name}): ${s.gifts.length} miest pre ozdoby, ${have} získaných, ${s.drawn.calls} vykreslení`);
  }
  // Krabica ozdôb na letisku: mestské ozdoby sú prvé.
  await game.goto({ stoj: '1' }, { ...giftSave, album: { visits: VISITED, kept: {} }, decor: { balony: 2, zahon: 1 } });
  await port(game);
  await until(game, (R) => !!R.scene().construction, null, 'kladivko');
  await game.tapElement('#port .hammer');
  await game.pause(900);
  await game.tapElement('#port .build button[data-tab="decor"]');
  await game.pause(600);
  const kinds = await game.run(() => [...document.querySelectorAll('#port .build .tray button[data-kind="decor"]')].map((n) => n.dataset.id));
  ctx.check(kinds.slice(0, 6).join() === Object.values(GIFTS).join(), `krabica: mestské ozdoby sú prvé (${kinds.join(', ')})`);
  for (const [w, h] of WINDOWS) {
    await game.viewport(w, h);
    await game.pause(500);
    await shot(game, `krabica-${w}x${h}`);
  }
  await game.viewport(1280, 800);
}

export async function ozdoby(game, ctx) {
  if (PARTS.includes('letisko')) await airport(game, ctx);
  if (PARTS.includes('plne')) await full(game, ctx);
  if (PARTS.includes('vyplata')) await payout(game, ctx);
  if (PARTS.includes('album')) await pages(game, ctx);
}
