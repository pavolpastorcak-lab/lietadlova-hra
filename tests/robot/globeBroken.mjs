// Pokazené dáta glóbusu (G1): hra ostane pri plochej mape.
import { until, waitScene } from './drive.mjs';
import { PLAYERS } from './play.mjs';

// Pokazený land.json alebo view.json: hra ostane pri plochej mape, chybu zapíše do konzoly, letisko funguje.
export const brokenServer = (file) => ({
  rewrite: (name, body) => (name === `/data/globe/${file}.json` ? Buffer.from('{"scale":100,"polys":[') : body),
});

export async function globusChyba(game, ctx) {
  await waitScene(game, 'Port');
  await game.pause(600);
  await until(game, (R) => R.snap().scene === 'Port' && !!R.scene().planePoint(), null, 'lietadlo na letisku');
  await PLAYERS.Port(game);
  await until(game, (R) => R.snap().scene === 'Map', null, 'plochá mapa');
  const logged = game.problems.filter((p) => p.includes('[glóbus]'));
  ctx.check(logged.length === 1, `chyba dát je v konzole (${logged.length}×), hra je na plochej mape`);
  logged.forEach((p) => game.problems.splice(game.problems.indexOf(p), 1));
  ctx.check(await game.run(() => !document.getElementById('globe')), 'vrstva glóbusu sa nevytvorila');
  await game.tap(76, 724);
  await until(game, (R) => R.snap().scene === 'Port', null, 'letisko z plochej mapy');
  ctx.check(true, 'letisko funguje ďalej');
}
