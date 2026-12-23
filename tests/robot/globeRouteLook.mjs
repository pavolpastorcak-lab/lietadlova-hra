// Vzhľad trasy na glóbuse (G2): rozpočet vykreslení, pamäť po 10 výberoch, rozmery okna a snímky
// (ROBOT_SHOTS=1 → out/globus-trasa-*.png). Polohu proti HUD pre všetky dvojice overuje tests/route.test.mjs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { waitScene } from './drive.mjs';
import { mapPin } from './play.mjs';
import { freeSpot } from './globeHands.mjs';
import { select } from './globeRoute.mjs';
import { save5 } from './saves.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
const shot = async (game, name) => {
  if (!process.env.ROBOT_SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `globus-trasa-${name}.png`), await game.screenshot());
};
// Najväčší dolet v hre (3 200 km).
export const farSave = (location = 'bts') => save5({ location, coins: 300, fuel: 3200, activePlane: 'cervene', owned: ['zelene', 'cervene'],
  planes: { zelene: { capacity: 0, range: 3, engine: 0 }, cervene: { capacity: 0, range: 2, engine: 0 } } });

export const stats = (game) => game.run(async () => {
  const { renderer, route } = (await import('./src/systems/globe.js')).scene3d();
  const { calls, triangles } = renderer.info.render, { geometries, textures } = renderer.info.memory;
  return { calls, triangles, geometries, textures, line: route.mesh.visible };
});
// Vlajky oboch miest trasy v skutočnej stránke: sú vidno, na obrazovke a nezakrýva ich HUD.
export const flags = (game, ids) => game.run((R, ids) => {
  const hud = ['.coins', '.tank', '.airport', '.go'].map((q) => document.querySelector(`#globe ${q}`).getBoundingClientRect());
  return ids.filter((id) => {
    const f = document.querySelector(`#globe .mark[data-id="${id}"] .small .flag`).getBoundingClientRect();
    return !f.width || f.left < 0 || f.top < 0 || f.right > innerWidth || f.bottom > innerHeight
      || hud.some((h) => f.left < h.right && h.left < f.right && f.top < h.bottom && h.top < f.bottom);
  });
}, ids);

export async function globusTrasaVzhlad(game, ctx) {
  const { check, log } = ctx;
  const open = async (location) => {
    await game.goto({}, farSave(location));
    await waitScene(game, 'Map');
    await game.pause(900);
  };
  const fly = async (from, to, name) => {
    const ok = await select(game, to);
    await game.pause(1200);
    const s = await stats(game), bad = await flags(game, [from, to]);
    check(ok && s.line && !bad.length && s.calls <= 22 && s.triangles <= 62000,
      `${from}–${to}: obe vlajky mimo HUD${bad.length ? ` (nie: ${bad.join(', ')})` : ''}, ${s.calls} vykreslení, ${s.triangles} trojuholníkov`);
    await shot(game, name);
  };

  await waitScene(game, 'Map');
  await game.pause(900);
  const plain = await stats(game);
  await fly('bts', 'zur', 'kratka');
  const with1 = await stats(game);
  check(with1.calls - plain.calls <= 2, `trasa pridala vykreslení: ${with1.calls - plain.calls}`);
  await fly('bts', 'lon', 'stredna');
  for (const [w, h, name] of [[1280, 960, 'vyssie-okno'], [1920, 800, 'sirsie-okno'], [1280, 800, null]]) {
    await game.viewport(w, h);
    await game.pause(1200);
    const bad = await flags(game, ['bts', 'lon']);
    check(!bad.length, `okno ${w}×${h}: trasa sa prispôsobila${bad.length ? ` (nie: ${bad.join(', ')})` : ''}`);
    if (name) await shot(game, name);
  }
  const sea = await freeSpot(game);
  await game.tap(sea.x, sea.y);
  await game.pause(500);
  await shot(game, 'zrusena');
  const pin = await mapPin(game, 'zur');   // hneď po ťuku: tlačidlo je bledé, oblúk rastie
  await game.tap(pin.x, pin.y);
  await game.pause(300);
  await shot(game, 'caka');
  await game.pause(1000);

  // Desať výberov: žiadna nová geometria ani textúra.
  const base = await stats(game);
  const cities = ['ber', 'zur', 'lon', 'rim', 'par'];
  for (let i = 0; i < 10; i++) if (!await select(game, cities[i % 5])) check(false, `výber ${cities[i % 5]} sa nepodaril`);
  const end = await stats(game);
  check(end.geometries === base.geometries && end.textures === base.textures, `po 10 výberoch ${end.geometries} geometrií a ${end.textures} textúr (predtým ${base.geometries} a ${base.textures})`);
  log(`  trasa: ${end.calls} vykreslení, ${end.triangles} trojuholníkov`);

  await fly('bts', 'tun', 'na-juh');
  await open('uln');
  await fly('uln', 'bts', 'najdlhsia');
  await open('cai');
  await fly('cai', 'sll', 'pust');
  if (process.env.ROBOT_SHOTS) {   // cez ľad dnes žiadna trasa nevedie: len na posúdenie farieb
    await game.run(async (R) => {
      const { track } = await import('./src/three/globe/path.js'), s = R.scene();
      s.sel.legs = track([{ lon: -50, lat: 66 }, { lon: -28, lat: 74 }], s.cfg.route);
      s.steer.reset(); s.steer.view = { lon: -38, lat: 69 }; s.steer.z = 1350;
    });
    await game.pause(200);
    await shot(game, 'lad');
  }
}
