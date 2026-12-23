// Vzhľad cesty so zastávkami (G3): trasa s jednou a dvoma zastávkami na glóbuse (HUD, rozpočet, rozmery okna) a tlačidlo
// na letisku zastávky so všetkými lietadlami. Snímky (ROBOT_SHOTS=1) idú do out/cesta-*.png.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { until, waitScene } from './drive.mjs';
import { select } from './globeRoute.mjs';
import { flags, stats } from './globeRouteLook.mjs';
import { atPort } from './pending.mjs';
import { button, press, twoSave } from './stops.mjs';
import { save5 } from './saves.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
export const shot = async (game, name) => {
  if (!process.env.ROBOT_SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `cesta-${name}.png`), await game.screenshot());
};
const PLANES = { zelene: 3, modre: 0, cervene: 0 };   // stupeň doletu, ktorým sa dá z Atén do Káhiry
const stopSave = (plane, fuel, over = {}) => ({ ...save5({ location: 'ath', coins: 40, fuel, activePlane: plane, owned: Object.keys(PLANES),
  planes: Object.fromEntries(Object.entries(PLANES).map(([id, range]) => [id, { capacity: 0, range, engine: 0 }])) }),
saveVersion: 6, trip: { route: ['bts', 'ath', 'cai'], at: 1, plane, passengers: 4, smiles: 0 }, due: null, ...over });

// Čo zakrýva tlačidlo cesty s vlajkou a nádržou (body obrazovky) a či je celé na obrazovke.
const covered = (game) => game.run((R) => {
  const rect = (el) => { const r = el.getBoundingClientRect(); return { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom }; };
  const parts = [...document.querySelectorAll('#port .trip > *')].map(rect).filter((r) => r.x1 > r.x0);
  const hit = (b) => !!b && parts.some((p) => b.x0 < p.x1 && b.x1 > p.x0 && b.y0 < p.y1 && b.y1 > p.y0);
  const w = R.scene().world, T = w.layout.terminal, t = w.play.screen(w.hero.pos.clone().set(T.x + 20, 5, T.z + 6));
  return {
    parts: parts.length,
    out: parts.some((p) => p.x0 < 0 || p.y0 < 0 || p.x1 > innerWidth || p.y1 > innerHeight),
    covers: [hit(w.play.planeRect()) && 'lietadlo', hit(rect(document.querySelector('#port .coins'))) && 'mince',
      hit(rect(document.querySelector('#port > button'))) && 'otočenie', hit({ x0: t.x, y0: t.y, x1: t.x + 1, y1: t.y + 1 }) && 'terminál'].filter(Boolean),
  };
});

const SIZES = [[1280, 960, 'vyssie-okno'], [1920, 800, 'sirsie-okno'], [1280, 800, null]];

export const lookSave = twoSave;
export async function cestaVzhlad(game, ctx) {
  const { check, log } = ctx;
  await waitScene(game, 'Map');
  await game.pause(900);
  for (const [route, name] of [[['bts', 'tbs', 'dxb'], '1-zastavka'], [['bts', 'tbs', 'dxb', 'sll'], '2-zastavky'], [['bts', 'mos', 'ast', 'uln'], '2-zastavky-sever']]) {
    const goal = route[route.length - 1], ok = await select(game, goal);
    await game.pause(1500);
    const got = await game.run((R) => { const s = R.scene(); return { ids: s.sel.route.map((i) => s.cities[i].id), level: s.sel.route.map((i) => s.level[i]) }; });
    const s = await stats(game), big = route.filter((id, i) => got.level[i] > 0), bad = await flags(game, big);
    check(ok && got.ids.join() === route.join() && s.line && !bad.length && got.level[0] > 0 && got.level[route.length - 1] > 0 && got.level.every((l) => l !== null) && s.calls <= 22 && s.triangles <= 62000,
      `${route.join('–')}: vlajky mimo HUD${bad.length ? ` (nie: ${bad.join(', ')})` : ''}, zastávky ${got.level.slice(1, -1).map((l) => (l > 0 ? 'vlajka' : 'bodka')).join(', ')}, ${s.calls} vykreslení, ${s.triangles} trojuholníkov`);
    await shot(game, name);
  }
  for (const [w, h, name] of SIZES) {
    await game.viewport(w, h);
    await game.pause(1200);
    const bad = await flags(game, ['bts', 'uln']);
    check(!bad.length, `okno ${w}×${h}: trasa s dvoma zastávkami sa prispôsobila${bad.length ? ` (nie: ${bad.join(', ')})` : ''}`);
    if (name) await shot(game, `2-zastavky-${name}`);
  }

  // Letisko zastávky: tri lietadlá, obe podoby tlačidla.
  for (const plane of Object.keys(PLANES)) {
    await game.goto({ stoj: '1' }, stopSave(plane, 300));
    await atPort(game);
    await until(game, (R) => R.scene().overlay.trip.ready, null, 'pripravené tlačidlo');
    await game.pause(400);
    const c = await covered(game);
    check(c.parts === 3 && !c.out && !c.covers.length && (await button(game)).state === 'fuel', `letisko Atény, ${plane}: tlačidlo, vlajka a nádrž nič nezakrývajú${c.covers.length ? ` (${c.covers.join(', ')})` : ''}`);
    await shot(game, `letisko-${plane}-tankovat`);
    if (plane !== 'zelene') continue;
    await press(game, 'fuel');
    await game.pause(400);
    await shot(game, 'letisko-tankuje');
    await until(game, (R) => R.scene().overlay.trip.state === 'go' && R.scene().overlay.trip.ready, null, 'tlačidlo letíme ďalej');
    await game.pause(300);
    check(!(await covered(game)).covers.length, 'letíme ďalej: nič nezakryté');
    await shot(game, 'letisko-letiet');
    for (const [w, h, name] of SIZES) {
      await game.viewport(w, h);
      await game.pause(500);
      const v = await covered(game);
      check(!v.out && !v.covers.length, `okno ${w}×${h}: tlačidlo je celé a nič nezakrýva${v.covers.length ? ` (${v.covers.join(', ')})` : ''}`);
      if (name) await shot(game, `letisko-${name}`);
    }
  }
  const info = await game.run((R) => ({ ...R.scene().world.renderer.info.render }));
  log(`  letisko zastávky: ${info.calls} vykreslení, ${info.triangles} trojuholníkov`);
}
