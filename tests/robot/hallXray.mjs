// Kontrola kufrov röntgenom (D4, ?hala=1). Úlohu určuje semienko letu a počet hotových kontrol, preto si ich
// scenár pripraví vopred (systems/xray.js beží aj v Node) a nezávisí od náhody. Snímky: out/rontgen-*.png.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { kinds } from '../../src/systems/xray.js';
import { atPort, tapIcon } from './pending.mjs';
import { cost, inHall } from './hall.mjs';
import { XRAY, center, solveBag, state, wanted, xrayReady } from './hallXrayPlay.mjs';
import { itemSheet } from './hallXraySheet.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
const L = XRAY.layout;

export async function shot(game, name) {
  if (!process.env.ROBOT_SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `rontgen-${name}.png`), await game.screenshot());
}

/** Prvé semienko, pri ktorom majú kufre požadované druhy (null = ľubovoľný). */
export function seedFor(checks, want) {
  for (let seed = 1; seed < 5000; seed++) {
    const k = kinds(XRAY, seed, checks);
    if (want.every((w, i) => !w || k[i] === w)) return seed;
  }
  throw new Error(`žiadne semienko pre ${want.join()} pri ${checks} kontrolách`);
}

/** Nastaví počítadlo kontrol a rozrobený let tesne pred kontrolou, obnoví hru a otvorí halu. */
export async function toXray(game, { seed, checks, to = 'lon', query = {} }) {
  await game.run(async (R, o) => {
    await R.load();
    const save = R.mods.save.get(), plane = R.mods.data.get('planes').find((p) => p.id === save.activePlane);
    const capacity = plane.capacity[save.planes[plane.id].capacity].value;
    localStorage.setItem('lietadla.stats', JSON.stringify({ version: 1, since: '2026-01-01', days: {}, total: { flights: 0, sec: 0 }, checks: o.checks }));
    localStorage.setItem('lietadla.pending', JSON.stringify({
      version: 1, from: save.location, to: o.to, plane: plane.id, capacity, done: ['checkin', 'bags'], smiles: 0, seed: o.seed,
    }));
  }, { seed, checks, to });
  await game.goto({ stoj: '1', hala: '1', ...query });
  await atPort(game);
  await game.run((R) => R.listen());
  await tapIcon(game);
  await inHall(game, 'security');
  return xrayReady(game);
}

// Snímky na posúdenie čitateľnosti: ľahká a najťažšia úloha, vec v ruke, pomoc, hľadanie, okná, počty ľudí.
export async function rontgenVzhlad(game, ctx) {
  await atPort(game);
  let x = await toXray(game, { seed: seedFor(0, ['bad']), checks: 0 });
  await game.pause(300);
  await shot(game, 'lahka');
  ctx.log(`  ľahká: ${x.items.map((o) => o.id).join(', ')}; textúra ${x.density}×; ${JSON.stringify(await cost(game))}`);
  const first = wanted(x);
  await game.down(first.grab.x, first.grab.y);
  await game.move(first.grab.x + 40, first.grab.y + 40);
  await game.move(620, 330);
  await game.pause(250);
  await shot(game, 'ruka');
  await game.up();

  x = await toXray(game, { seed: seedFor(40, ['bad']), checks: 40 });
  await game.pause(300);
  await shot(game, 'tazka');
  ctx.log(`  najťažšia: ${x.items.map((o) => `${o.id}${o.bad ? '!' : ''}`).join(', ')}`);
  for (let i = 0; i < 2; i++) { await game.tap(L.go.x, L.go.y); await game.pause(500); }
  await xrayReady(game, (s) => s.hud.lamp);
  await game.tap(L.lamp.x, L.lamp.y);
  await game.pause(400);
  await shot(game, 'pomoc');

  x = await toXray(game, { seed: seedFor(6, ['bad', 'find']), checks: 6 });
  await solveBag(game);
  x = await xrayReady(game);
  ctx.check(x.kind === 'find' && x.hud.bubble === x.target && !x.hud.go, `hľadanie: bublina ${x.hud.bubble}, tlačidlo skryté`);
  await game.pause(400);
  await shot(game, 'hladanie');
  const item = wanted(x), to = center(L.owner);
  await game.down(item.grab.x, item.grab.y);
  await game.move(to.x - 90, to.y);
  await game.pause(250);
  await shot(game, 'hladanie-ruka');
  await game.up();

  for (const [w, h] of [[1600, 720], [1024, 900]]) {
    await game.viewport(1280, 800);
    await toXray(game, { seed: seedFor(20, ['bad']), checks: 20 });
    await game.viewport(w, h);
    await game.pause(500);
    const l = await places(game);
    ctx.check(l.out === 0 && l.home === 0, `okno ${w}×${h}: mimo okna ${l.out}, pod tlačidlom domov ${l.home}`);
    await shot(game, `okno-${w}x${h}`);
  }
  // ostrý displej: textúra obrazovky najviac 1,5-násobok, v úspornom stupni 1
  for (const [query, density] of [[{}, 1.5], [{ kvalita: '4' }, 1]]) {
    await game.viewport(1280, 800, 2);
    x = await toXray(game, { seed: seedFor(20, ['bad']), checks: 20, query });
    ctx.check(x.density === density, `dpr 2 ${query.kvalita ? 'úsporne' : 'plná kvalita'}: textúra ${x.density}×`);
    if (!query.kvalita) await shot(game, 'dpr2');
  }
  await game.viewport(1280, 800);
  await itemSheet(game, shot);
  ctx.check((await state(game)).station === 'security', 'po snímkach beží kontrola');
}

// Obrazovka, kôš, majiteľ, bublina a tlačidlá v bodoch okna: nič netrčí a nič nie je pod tlačidlom domov.
const places = (game) => game.run((R, L) => {
  const k = Math.min(innerWidth / 1280, innerHeight / 800), x0 = (innerWidth - 1280 * k) / 2, y0 = (innerHeight - 800 * k) / 2;
  const home = document.querySelector('#hall .home').getBoundingClientRect();
  const round = (c) => ({ x: c.x - c.r, y: c.y - c.r, w: 2 * c.r, h: 2 * c.r });
  const all = [L.screen, L.bin, L.owner, L.bubble, round(L.go), round(L.lamp)]
    .map((z) => ({ l: x0 + z.x * k, r: x0 + (z.x + z.w) * k, t: y0 + z.y * k, b: y0 + (z.y + z.h) * k }));
  return {
    out: all.filter((z) => z.l < -1 || z.r > innerWidth + 1 || z.t < -1 || z.b > innerHeight + 1).length,
    home: all.filter((z) => z.l < home.right && z.r > home.left && z.t < home.bottom && z.b > home.top).length,
  };
}, L);
