// Svetlo, počasie a zvuk dažďa na 3D ceste (L5): letisko → 3D vzlet → let → pristátie → Landing.
// Hrá ho scenár let3d-let (flight3dPlay.mjs); hodiny letiska sa pripnú do stredu prechodu, aby chyba o krivku bolo vidno.
import { drive } from './drive.mjs';
import { inFlight } from './flight3dLook.mjs';
import { pull, startTakeoff } from './takeoff3dLook.mjs';

/** Zastaví hodiny letiska na polohe 0 až 2 (skyClock.js) a vráti, aká „noc“ tam svieti. */
export const pin = (game, pos) => game.run(async (R, pos) => {
  const at = (path) => import(new URL(path, location.href).href);
  const [{ get }, { secondsOf }, { uniforms }] = await Promise.all(['./src/systems/port3d.js', './src/systems/skyClock.js', './src/three/material.js'].map(at));
  const day = get().world.day;
  day.t = secondsOf(pos, day.s);
  day.hold = true;
  day.apply();
  return uniforms.night.value;
}, pos);

const flying = (game) => game.run((R) => {
  const s = R.scene();
  if (s?.sys.settings.key !== 'Flight3d' || !s.live) return null;
  return { night: s.view.u.night.value, span: s.span, from: s.args.skyFrom, rain: s.sky.at(s.elapsed / s.flight.durationSec).rain,
    ends: [s.sky.at(0).rain, s.sky.at(s.flight.durationSec).rain], sounding: !!s.rain, loops: R.mods.audio.activeLoops() };
});
const landing = (game) => game.run(async (R) => {
  const s = R.scene();
  if (s?.sys.settings.key !== 'Touchdown3d' || !s.live) return null;   // až pripravené: dážď sa púšťa po zahriatí grafiky
  const { uniforms } = await import(new URL('./src/three/material.js', location.href).href);
  return { night: uniforms.night.value, pos: s.world.day.pos, sky: s.args.skyTo, wx: s.wx, sounding: !!s.rain };
});
const near = (a, b) => Math.abs(a - b) < 0.005;
const n = (v) => v?.toFixed(3);

/** Zapisovač do drive(): posledný obraz letu a prvý obraz pristátia. */
export function watch(game) {
  const seen = {};
  seen.hook = async () => {
    const f = await flying(game);
    if (f) { seen.end = f; seen.heard = seen.heard || (f.rain > 0 && f.sounding); }
    else if (!seen.down) seen.down = await landing(game) ?? undefined;
  };
  return seen;
}

/** Prvý obraz letu: to isté svetlo, aké bolo na letisku. */
export async function checkStart(game, { check }, port, pos, rain) {
  const f = await flying(game);
  check(near(f.night, port) && near(f.from, pos) && f.span[0] === f.from,
    `let začína vo svetle letiska (noc ${n(f.night)} = ${n(port)}, poloha ${n(f.from)})`);
  check(f.ends[0] === rain[0] && f.ends[1] === rain[1], `počasie letu: dážď na odlete ${f.ends[0]}, v cieli ${f.ends[1]}`);
  return f;
}

/** Koniec letu = prvý obraz pristátia = Landing. arrive = poloha po lete, look = obraz 2D pristátia. */
export function checkEnd({ check, entries }, seen, { arrive, look, rain }) {
  const { end, down } = seen, sky = entries.Landing?.data.skyTo;
  check(!!end && !!down && near(end.night, down.night) && near(down.pos, arrive) && near(down.sky, arrive),
    `pristátie pokračuje vo svetle z konca letu (noc ${n(end?.night)} → ${n(down?.night)}, poloha ${n(down?.pos)})`);
  const p = sky <= 2 ? sky / 2 : 3 - sky;
  check(near(sky, arrive) && (p < 0.25 ? 'day' : p < 0.75 ? 'dusk' : 'night') === look, `Landing dostane to isté svetlo (${n(sky)}, ${look})`);
  if (rain) check(seen.heard && down?.wx === 'rain' && down.sounding, 'v cieli prší: dážď je počuť v lete aj pri pristátí');
}

/** Vlajky po pristátí stoja na 3D letisku v tom istom svetle, v akom sa pristálo. */
export async function checkQuiz(game, { check, entries }) {
  const q = await game.run((R) => R.scene().robotState()), sky = entries.Landing?.data.skyTo;
  check(q.ready && near(q.day.pos, sky), `vlajky na 3D letisku svietia ako koniec letu (${n(q.day?.pos)} = ${n(sky)})`);
}

/** Po pristátí nesmie byť denná doba v žiadnom zápise. */
export async function checkSaved(game, { check }) {
  const found = await game.run(() => Object.keys(localStorage).filter((k) => /sky(From|To)/.test(localStorage.getItem(k))));
  check(found.length === 0, `denná doba nie je v save ani v rozrobenom lete${found.length ? ` (${found})` : ''}`);
}

/** Druhý, krátky let: z Londýna v noci v daždi. Dážď znie už pri 3D vzlete a nikdy nie dve slučky dažďa naraz. */
export async function rainNight(game, ctx) {
  const { check } = ctx;
  await startTakeoff(game, { from: 'lon', to: 'par' });
  const night = await pin(game, 2);
  await game.pause(800);
  const up = await game.run((R) => ({ rain: !!R.scene().rain, loops: R.mods.audio.activeLoops() }));
  check(night === 1 && up.rain && up.loops === 2, `3D vzlet v daždi: znie motor a dážď (slučky ${up.loops})`);
  await pull(game);
  await inFlight(game);
  await game.pause(500);
  const f = await checkStart(game, ctx, night, 2, [1, 1]);
  check(f.sounding && f.loops === 2, `v lete znie motor a jeden dážď (slučky ${f.loops})`);
  await game.run((R) => { const s = R.scene(); s.elapsed = s.flight.durationSec * 0.95; });
  const seen = watch(game);
  await drive(game, ctx, { to: 'Landing', hook: async () => { await seen.hook(); return false; } });
  checkEnd(ctx, seen, { arrive: 2, look: 'night', rain: true });
  await checkQuiz(game, ctx);
}
