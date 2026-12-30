// Turbulencie v 3D lete (M4): pri varovaní len čiary vetra, v poryve sa obraz lietadla naozaj hýbe (poloha pre pravidlá nie),
// po poryve je pokoj, hlas raz za let a rozpočet bez zmeny. Snímky (len s ROBOT_SHOTS=1): out/let3d-turb-*.png.
// Volá ho scenár let3d-vzhlad (flight3dLook.mjs). Čas letu sa pri tom drží na mieste, takže záťaž poryv neprepasie.
import { until } from './drive.mjs';
import { pose, shot, startFlight } from './flight3dLook.mjs';

// Obraz lietadla a kamery v tejto chvíli. Posun kamery je podiel šírky okna bez stáleho posunu záberu.
const look = (game) => game.run((R) => {
  const s = R.scene(), v = s.view, t = v.plane.tilt, c = v.camera.view, fx = v.effects;
  return {
    roll: t.rotation.x, pitch: t.rotation.z, bob: t.position.y,
    camX: c.offsetX / v.win.w, camY: (c.offsetY + (v.shot.shift / 0.1) * v.win.k) / v.win.w,
    off: Math.hypot(v.plane.root.position.x - (s.plane.x - 640) * 0.1, v.plane.root.position.y - (400 - s.plane.y) * 0.1),
    lines: fx.lines.visible, wisps: fx.list.filter((p) => p.soft).length, env: v.turb.env,
  };
});
async function samples(game, n = 14) {
  const out = [];
  for (let i = 0; i < n; i++) { out.push(await look(game)); await game.pause(70); }
  return out;
}
const span = (list, key) => Math.max(...list.map((s) => s[key])) - Math.min(...list.map((s) => s[key]));
const still = (list) => list.every((s) => s.pitch === 0 && s.bob === 0 && s.camX === 0 && Math.abs(s.camY) < 1e-9 && s.env === 0);
// n-tý poryv letu, čas zastavený: kedy = 'pred' (varovanie), 'vrchol' alebo 'po'. Časy sa berú z pravidiel letu,
// lebo lepší motor ich skracuje (robot letí s rôznymi lietadlami).
const at = async (game, n, when, more = {}) => {
  const { durationSec, wind: w } = await game.run((R) => R.scene().rules.flight);
  const start = n * w.every + (n - 1) * w.durationSec;
  const t = { pred: start - 0.5, vrchol: start + w.durationSec / 2, po: start + w.durationSec + 1 }[when];
  await pose(game, { share: t / durationSec, hold: true, ...more });
};

export async function turbulencie(game, { check }, measure) {
  // bts → ath: 1260 km, dva poryvy podľa dĺžky úseku (mesto vlastný vietor nemá).
  await startFlight(game, { from: 'bts', to: 'ath', plane: 'modre' });
  await game.run((R) => R.listen());
  await at(game, 1, 'pred', { ms: 500 });
  const warn = await samples(game, 4);
  check(still(warn) && warn.at(-1).lines, 'turbulencie: pri varovaní blikajú čiary vetra a obraz je ešte pokojný');
  await shot(game, 'turb-varovanie');
  await until(game, (R) => R.played.includes('fly_turb'), null, 'hlas fly_turb');

  await at(game, 1, 'vrchol', { ms: 900 });
  const peak = await samples(game);
  const roll = span(peak, 'roll'), pitch = span(peak, 'pitch'), bob = span(peak, 'bob'), camY = span(peak, 'camY');
  check(roll > 0.08 && pitch > 0.025 && bob > 0.3 && camY > 0.002,
    `v poryve sa obraz hýbe: náklon ${roll.toFixed(2)}, nos ${pitch.toFixed(2)} rad, pohup ${bob.toFixed(2)}, kamera ${(camY * 100).toFixed(2)} % šírky`);
  const cam = Math.max(...peak.map((s) => Math.hypot(s.camX, s.camY)));
  check(cam > 0 && cam <= 0.01, `posun kamery najviac ${(cam * 100).toFixed(2)} % šírky (strop 1 %)`);
  check(peak.every((s) => s.off < 1e-6), 'poloha lietadla pre pravidlá sa chvením nemení');
  check(peak.at(-1).wisps > 0, `okolo letia útržky mrakov (${peak.at(-1).wisps} bodov)`);
  await measure('poryv');
  await shot(game, 'turb-vrchol');
  await game.pause(120);
  await shot(game, 'turb-vrchol-2');

  await at(game, 1, 'po', { ms: 1800 });
  const calm = await samples(game, 5);
  check(still(calm) && !calm.at(-1).lines && calm.at(-1).wisps === 0, 'po poryve je obraz pokojný, čiary aj útržky sú preč');
  await shot(game, 'turb-po');

  await at(game, 2, 'vrchol', { ms: 900 });
  const said = await game.run((R) => [R.played.filter((k) => k === 'fly_turb').length, R.played.filter((k) => k === 'sfx_wind').length]);
  check(said[0] === 1 && said[1] >= 2, `„Pozor, turbulencie" raz za let (${said[0]}×), poryv počuť pri každom (${said[1]}×)`);

  // Búrka (Londýn, druhý poryv) a noc (Dubaj, tretí poryv).
  for (const [name, to, plane, n, items] of [
    ['burka', 'lon', 'zelene', 2, [['stormCloud', 780, 180], ['stormCloud', 1130, 640], ['star', 880, 470]]],
    ['noc', 'dxb', 'cervene', 3, [['cloud', 800, 180], ['star', 690, 520], ['bird', 960, 620]]],
  ]) {
    await startFlight(game, { from: 'bts', to, plane });
    await at(game, n, 'vrchol', { ms: 900, items });
    check((await look(game)).env > 0.5, `turbulencie (${name}): poryv je naplno`);
    await measure(`poryv ${name}`);
    await shot(game, `turb-${name}`);
  }
}
