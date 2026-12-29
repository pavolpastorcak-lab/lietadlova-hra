// Počasie medzi scénami (P1): vzlet → let → pristátie → Landing na trasách s rôznym počasím na koncoch.
// Trasa sa púšťa priamo od vzletu (bez letiska); let sa po kontrole začiatku posunie na 90 %.
// Snímky len s ROBOT_SHOTS=1 (50 obrázkov naraz): out/pocasie-<trasa>-{1-vzlet,2-let-zaciatok,3-let-koniec,4-pristatie,5-landing}.png
// Po jednom scenári (--only=pocasie, potom --only=pocasie-sneh): pri desiatkach prepísaných obrázkov naraz
// vie ochrana v počítači proces robota pozastaviť a beh zamrzne.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drive, waitScene, until } from './drive.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');

// [názov, odkiaľ, kam, počasie odletu, počasie cieľa]
const RAIN_ROUTES = [
  ['dazd-slnko', 'par', 'rim', 'rain', 'sun'],
  ['dazd-dazd', 'lon', 'par', 'rain', 'rain'],
  ['slnko-slnko', 'bts', 'rim', 'sun', 'sun'],
  ['noc-slnko', 'bts', 'dxb', 'sun', 'sun'],
  ['noc-dazd', 'dxb', 'mos', 'sun', 'rain'],
];
const SNOW_ROUTES = [
  ['sneh-slnko', 'bts', 'rim', 'snow', 'sun'],
  ['slnko-sneh', 'rim', 'bts', 'sun', 'snow'],
  ['sneh-dazd', 'bts', 'lon', 'snow', 'rain'],
  ['dazd-sneh', 'lon', 'zur', 'rain', 'snow'],
  ['noc-sneh', 'ast', 'uln', 'snow', 'snow'],
];

const read = (game) => game.run((R) => {
  const s = R.scene();
  if (s.sys.settings.key === 'Landing3d') {   // 3D letisko: čo sa naozaj kreslí a znie
    const q = s.robotState();
    return q.ready ? { rain: +(q.precip === 'rain'), snow: +(q.precip === 'snow'), sounding: q.raining, flakes: false } : null;
  }
  const w = s.wx || (s.weather && s.weather.look);
  return w ? { rain: w.rain, snow: w.snow, sounding: w.sounding, flakes: !!s.snow } : null;
});

const kind = (w) => (!w ? '?' : w.rain === 1 && w.snow === 0 ? 'rain' : w.snow === 1 && w.rain === 0 ? 'snow'
  : w.rain === 0 && w.snow === 0 ? 'sun' : `dážď ${w.rain.toFixed(2)} / sneh ${w.snow.toFixed(2)}`);

async function shot(game, name) {
  if (!process.env.ROBOT_SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `pocasie-${name}.png`), await game.screenshot());
}

async function route(game, ctx, [name, from, to, a, b]) {
  const seen = {};
  await game.run((R, args) => { R.played.length = 0; R.scene().scene.start('Takeoff', args); },
    { from, to, passengers: 4, smiles: 0 });
  await waitScene(game, 'Takeoff');
  const hook = async (scene) => {
    if (scene === 'Takeoff') {
      if (!seen.takeoff) { await game.pause(900); seen.takeoff = await read(game); await shot(game, `${name}-1-vzlet`); }
      seen.takeoffEnd = await read(game) || seen.takeoffEnd;
    }
    if (scene === 'Flight' && !seen.flight) {
      await game.pause(500);
      seen.flight = await read(game);
      seen.p0 = await game.run((R) => R.scene().elapsed / R.scene().flight.durationSec);
      await shot(game, `${name}-2-let-zaciatok`);
      await game.run((R) => { const s = R.scene(); s.elapsed = s.flight.durationSec * 0.9; });
      await game.pause(700);
      seen.flightEnd = await read(game);
      await shot(game, `${name}-3-let-koniec`);
    }
    if (scene === 'Touchdown') {
      if (!seen.touchdown) seen.touchdown = await read(game);
      // aj 'taxi': pod záťažou hráč ťukne na stojisko skôr, než sem príde stav 'stand' (počasie je rovnaké)
      if (!seen.stand && await game.run((R) => ['stand', 'taxi'].includes(R.scene().state))) {
        await game.pause(700);
        seen.stand = await read(game);
        await shot(game, `${name}-4-pristatie`);
      }
    }
    return false;
  };
  await drive(game, ctx, { to: 'Landing', hook });
  const flag = await game.run((R) => R.mods.data.destination(R.scene().sys.settings.data.to).flag);
  await until(game, (R, k) => {
    const s = R.scene();
    if (s.sys.settings.key === 'Landing3d') { const q = s.robotState(); return q.ready && q.shown && q.flags.some((f) => f.key === k); }
    return s.children.list.some((o) => o.texture && o.texture.key === k && o.visible);
  }, flag, `vlajka ${flag}`);
  await game.pause(500);
  const landing = await read(game);
  const info = await game.run((R) => {
    const s = R.scene();
    return {
      look: s.sys.settings.key === 'Landing3d' ? s.robotState().day.look : null,
      sky: s.sys.settings.data.skyTo ?? null,
      sunPicture: s.children.list.some((o) => o.texture && o.texture.key === 'bg_pristatie_den'),
      time: R.mods.routes.flight(s.sys.settings.data.from, s.sys.settings.data.to).time,
      loops: R.mods.audio.activeLoops(),
    };
  });
  await shot(game, `${name}-5-landing`);
  const voice = b === 'snow' ? `land_${to}_snow` : `land_${to}`;
  await until(game, (R, k) => R.played.includes(k), voice, `hlas ${voice}`);
  const times = await game.run((R, k) => R.played.filter((p) => p === k).length, voice);
  ctx.check(times === 1, `${name}: hlas po pristátí zaznel práve raz (${times}×)`);

  const start = [seen.takeoff, seen.takeoffEnd, seen.flight].map(kind);
  const end = [seen.flightEnd, seen.touchdown, seen.stand, landing].map(kind);
  ctx.check(start.every((k) => k === a), `${name}: vzlet, koniec vzletu, začiatok letu = ${a} (${start.join(', ')}; p=${(seen.p0 || 0).toFixed(2)})`);
  ctx.check(end.every((k) => k === b), `${name}: koniec letu, pristátie, stojiská, Landing = ${b} (${end.join(', ')})`);
  const rainy = [seen.takeoff, seen.flight].every((w) => w && w.sounding === (a === 'rain'))
    && [seen.flightEnd, seen.touchdown, landing].every((w) => w && w.sounding === (b === 'rain'));
  ctx.check(rainy, `${name}: zvuk dažďa len pri daždi`);
  const flakes = [[seen.takeoff, a], [seen.touchdown, b]].every(([w, k]) => w && w.flakes === (k === 'snow'))
    && !!seen.flight && seen.flight.flakes === (a === 'snow' || b === 'snow');
  ctx.check(flakes, `${name}: vločky len pri snehu`);
  // 3D letisko: noc práve pri nočnom lete; dážď a sneh overuje kontrola vyššie (čo sa naozaj kreslí).
  if (info.look) ctx.check((info.look === 'night') === (info.time === 'night'), `${name}: 3D letisko má svetlo letu (${info.look}, let ${info.time}, sky ${info.sky})`);
  else ctx.check(info.sunPicture === (b === 'sun' && info.time !== 'night'), `${name}: Landing ${info.sunPicture ? 'obrázok so slnkom' : 'kreslené bez slnka'} (${b}, ${info.time})`);
  ctx.check(info.loops === (b === 'rain' ? 1 : 0), `${name}: na Landing beží ${info.loops} slučiek`);
}

async function routes(game, ctx, list) {
  await waitScene(game, 'Map');
  await game.run((R) => R.listen());
  for (const r of list) await route(game, ctx, r);
  // Vzlety skočené rovno do scény končia na pristátí: nevyplatený let by namiesto mapy otvoril výplatu (Z2).
  await game.run((R) => { R.mods.save.get().due = null; R.mods.save.save(); });
  await game.run((R, k) => { R.scene().scene.start(k); }, game.flat ? 'Map' : 'Globe');
  await waitScene(game, 'Map');
  await game.pause(800);
  const loops = await game.run((R) => R.mods.audio.activeLoops());
  ctx.check(loops === 0, `po odchode na mapu nič nehrá (slučky: ${loops})`);
}

export const pocasie = (game, ctx) => routes(game, ctx, RAIN_ROUTES);
export const pocasieSneh = (game, ctx) => routes(game, ctx, SNOW_ROUTES);
