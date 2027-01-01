// Plochá mapa (bez 3D) s lietadlom v meste bez špendlíka (N2, N3; stojí v New Yorku): nič nespadne, domov je dosiahnuteľný a
// dá sa odletieť. Mesto bez `maps` je len na glóbuse.
import { until, waitScene } from './drive.mjs';

export async function atlantikBez3d(game, ctx) {
  await waitScene(game, 'Map');
  await game.pause(800);
  const at = await game.run((R) => {
    const s = R.scene();
    return { view: s.viewName, pins: s.zones.map((z) => z.d.id), open: s.zones.filter((z) => z.state === 'open').map((z) => z.d.id) };
  });
  ctx.check(!['kef', 'goh', 'nyc'].some((id) => at.pins.includes(id)), `mapa ${at.view}: Reykjavík, Nuuk ani New York špendlík nemajú (${at.pins.length} miest)`);
  ctx.check(at.open.includes('bts') || at.pins.includes('bts'), `Bratislava je na mape (voľné: ${at.open.join(', ')})`);
  // Let domov: ťuk na špendlík Bratislavy.
  const pin = await game.run((R) => {
    const s = R.scene(), z = s.zones.find((q) => q.d.id === 'bts'), cam = s.cameras.main;
    s.cameras.main.centerOn(z.cx, z.cy);
    cam.preRender();
    return { x: z.cx - cam.scrollX, y: z.cy - cam.scrollY, state: z.state };
  });
  ctx.check(pin.state === 'open', `špendlík Bratislavy je voľný (${pin.state})`);
  await game.pause(300);
  await game.tap(pin.x, pin.y);
  await until(game, (R) => R.scene().sys.settings.key !== 'Map', null, 'odlet domov', 20000);
  ctx.check(!game.problems.length, `bez chýb: ${game.problems.join(' | ')}`);
}
