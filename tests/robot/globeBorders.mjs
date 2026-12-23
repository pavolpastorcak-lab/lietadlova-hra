// Hranice štátov a vlajky voľných miest na glóbuse. Snímky (ROBOT_SHOTS=1) idú do out/globus-hranice-*.png.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { waitScene } from './drive.mjs';
import { save5 } from './saves.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
const shot = async (game, name) => {
  if (!process.env.ROBOT_SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `globus-hranice-${name}.png`), await game.screenshot());
};

// Začiatočné lietadlo (dolet 900 km) na štyroch letiskách.
const at = (location) => save5({ coins: 0, fuel: 600, location, planes: { zelene: { capacity: 0, range: 0, engine: 0 } } });

// Pohľad nastaví priamo a prečíta, čo glóbus kreslí.
const look = async (game, lon, lat, z) => {
  await game.run((R, a) => { const c = R.scene().steer; c.reset(); c.view = { lon: a.lon, lat: a.lat }; c.z = a.z; }, { lon, lat, z });
  await game.pause(300);
  return game.run(async () => {
    const view = (await import('./src/systems/globe.js')).scene3d();
    view.render();
    const { calls, triangles } = view.renderer.info.render;
    return { on: view.borders.visible, opacity: view.borders.material.opacity, calls, triangles };
  });
};

// Voľné mestá v dolete na obrazovke, ktoré ostali len bodkou (bez vlajky). Mesto so zastávkou (G3) smie byť v zhluku
// bodkou: glóbus sa kvôli nemu neotvára bližšie, bodka sa ťukom priblíži.
const dotted = (game) => game.run((R) => {
  const s = R.scene(), box = R.game.canvas.getBoundingClientRect(), k = box.width / 1280;
  return s.markers().filter((o, i) => o.front && s.zones[i].state === 'open' && s.zones[i].route.length === 2 && s.zones[i].d.id !== s.here
    && o.level === 0 && s.pts[i].x >= 0 && s.pts[i].x <= 1280 * k && s.pts[i].y >= 0 && s.pts[i].y <= 800 * k).map((o) => o.id);
});

export async function globusHranice(game, ctx) {
  const { check, log } = ctx;
  for (const here of ['bts', 'lon', 'dxb', 'tbs']) {
    await game.goto({}, at(here));
    await waitScene(game, 'Port');
    await waitScene(game, 'Map');
    await game.pause(1200);
    const dots = await dotted(game);
    check(!dots.length, `otvorenie z ${here}: každé voľné mesto v dolete na obrazovke má vlajku${dots.length ? ` (bodky: ${dots.join(', ')})` : ''}`);
    await shot(game, `start-${here}`);
  }

  await game.goto({}, save5({ coins: 300, fuel: 900 }));
  await waitScene(game, 'Port');
  await waitScene(game, 'Map');
  await game.pause(1200);
  const zoom = await game.run((R) => ({ ...R.scene().cfg.zoom, zMax: R.scene().zMax }));
  await shot(game, 'bratislava');   // hneď po otvorení, tak ako to uvidí dieťa
  const globe = await look(game, 25, 40, zoom.globe);
  check(!globe.on, `pri celej guli sa hranice nekreslia (${globe.calls} vykreslení, ${globe.triangles} trojuholníkov)`);
  await shot(game, 'cely');
  const open = await look(game, 17.2, 48.2, zoom.open);
  check(open.on && open.opacity > 0.3 && open.opacity < 1, `nad Bratislavou sú hranice jemné (krytie ${open.opacity.toFixed(2)})`);
  check(open.calls <= 22 && open.triangles <= 62000,
    `rozpočet pri otvorení: ${open.calls} vykreslení, ${open.triangles} trojuholníkov`);
  const near = await look(game, 19.2, 48.7, zoom.zMax);
  check(near.on && near.opacity === 1, 'pri najväčšom priblížení sú hranice naplno');
  check(near.calls <= 22 && near.triangles <= 62000, `rozpočet zblízka: ${near.calls} vykreslení, ${near.triangles} trojuholníkov`);
  log(`hranice: celá guľa ${globe.calls} / ${globe.triangles}, otvorenie ${open.calls} / ${open.triangles}, zblízka ${near.calls} / ${near.triangles}`);
  await shot(game, 'slovensko');
  await look(game, 47, 24, zoom.open);
  await shot(game, 'arabia');
  await look(game, 33, 48, 1800);
  await shot(game, 'ukrajina');
}
