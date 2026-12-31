// Nová hra (O2, časť B; ručné: --only=nova-stavba): od prázdneho save po kúpu a postavenie prvej stavby, bez
// pridaných mincí a bez zásahu do save. Hráč ako dieťa: letí tam, kde bol najmenej, tankuje tlačidlom, domov
// ide, keď mu hra ukáže stavbu s domčekom, a stavia, keď je na kladivku odznak. Z vnútra hry číta len to, čo je
// aj na obrazovke: stav miest na glóbuse, počet suvenírov (album), rozletenú cestu a voľné miesta na stavbu.
import { drive, readSave, until, waitScene } from './drive.mjs';
import { confirmFlight } from './globeHands.mjs';
import { select } from './globeRoute.mjs';
import { NEXT, button, press, refuel } from './stops.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const HOME = 'bts', MAX_FLIGHTS = 25;
const NEXT_ALL = { ...NEXT, Payout: ['Port', 'Map', 'Rest'], Hangar: ['Rest'], Port: ['Rest'] };

const port = async (game) => {
  await waitScene(game, 'Port');
  await game.pause(900);
  await sleep(1200);   // tlačidlá na letisku berú ťuk až chvíľu po objavení (skutočný čas)
};
const badge = (game) => game.run(() => !!document.querySelector('#port .hammer .ready'));
const hasHammer = (game) => game.run(() => !!document.querySelector('#port .hammer'));

// Vyber a potvrď cieľ na glóbuse. `home` = hra ukázala stavbu s domčekom a sú na ňu mince.
// Keď má najmenej navštívené mesto kvapku (treba natankovať), ťukne na nádrž ako dieťa. NOVA_BEZ_TANKOVANIA=1:
// hráč, ktorý na nádrž nikdy neťukne (letí len tam, kde sa dá hneď).
async function depart(game, ctx, home, notes) {
  await waitScene(game, 'Map');
  const tanks = !process.env.NOVA_BEZ_TANKOVANIA;
  for (let attempt = 0; attempt < 4; attempt++) {
    const s = await readSave(game);
    const zones = await game.run((R) => R.scene().zones.map((z) => ({ id: z.d.id, state: z.state, legs: z.route ? z.route.length - 1 : 0 })));
    const can = zones.filter((z) => z.id !== s.location && z.legs && (z.state === 'open' || (tanks && z.state === 'needFuel' && s.coins > 0)));
    const seen = (z) => (z.id === HOME ? (home ? -1 : 99) : s.album.visits[z.id] || 0);
    const least = Math.min(...can.map(seen));
    let list = can.filter((z) => seen(z) === least);
    // Po tankovaní sa berie len to, čo sa dá; inak by sa na drahom mieste tankovalo dokola.
    if (attempt < 2 && list.every((z) => z.state === 'needFuel')) {
      notes.tanked++;
      const tank = await game.run((R) => R.mods.data.get('economy').fuel.tank);
      await game.tap(tank.x, tank.y);
      await game.pause(2500);
      continue;
    }
    list = list.filter((z) => z.state === 'open');
    if (!list.length) {
      const open = can.filter((z) => z.state === 'open');
      const next = Math.min(...open.map(seen));
      list = open.filter((z) => seen(z) === next);
      notes.stuck.push(`${s.location}: najmenej navštívené mesto sa nedá ani po tankovaní (mince ${s.coins}), letí sa inam`);
    }
    const legs = Math.min(...list.map((z) => z.legs));
    const short = list.filter((z) => z.legs === legs);
    const to = short[Math.floor(ctx.rng() * short.length)];
    if (!await select(game, to.id)) throw new Error(`mesto ${to.id} sa nedá vybrať ťukom`);
    await confirmFlight(game);
    return `${s.location} → ${to.id}${to.legs > 1 ? ` (${to.legs} úseky)` : ''}`;
  }
  throw new Error('nedá sa nikam odletieť');
}

async function build(game, ctx) {
  const before = await readSave(game);
  await game.run((R) => R.listen());
  await game.tapElement('#port .hammer');
  await game.pause(900);
  await sleep(800);
  const open = Object.keys(before.build.open).filter((id) => before.build.open[id] >= 1);
  let id = null;
  for (const k of open) if (await game.run((R, sel) => !!document.querySelector(sel), `#port .build button[data-id="${k}"]`)) { id = k; break; }
  if (!id) throw new Error(`kladivko je otvorené, ale karta odomknutej stavby (${open.join(', ')}) tu nie je`);
  await game.tapElement(`#port .build button[data-id="${id}"]`);
  await game.pause(600);
  const pins = await game.run((R) => R.scene().construction.state().pins);
  if (!pins.length) throw new Error(`stavba ${id} nemá svietiace miesto`);
  const box = await game.run((R) => { const r = R.game.canvas.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; });
  await game.tap(((pins[0].at[0] - box.l) * 1280) / box.w, ((pins[0].at[1] - box.t) * 800) / box.h);
  await game.pause(900);
  await sleep(1000);
  await game.tapElement('#port .build .big button');
  await game.pause(2500);
  const after = await readSave(game);
  const spots = Object.entries(after.build.spots);
  const heard = await game.run((R) => R.played.filter((k) => !k.startsWith('sfx_')));
  ctx.check(spots.length === 1 && spots[0][1] === id && after.build.got[id] === 1 && before.coins - after.coins === 120,
    `postavené: ${id} na mieste ${spots[0]?.[0]} za ${before.coins - after.coins} mincí (ostalo ${after.coins}), hlasy ${[...new Set(heard)].join(', ')}`);
  return { id, spot: spots[0]?.[0] };
}

export async function novaStavba(game, ctx) {
  await port(game);
  const start = await readSave(game);
  ctx.check(start.coins === 0 && !Object.keys(start.album.visits).length && start.pilot.level === 0 && !Object.keys(start.build.spots).length,
    `nová hra: ${start.coins} mincí, prázdny album, úroveň 0, nič postavené, v ${start.location}`);
  const notes = { stuck: [], tanked: 0 };
  let flights = 0, hint = false, built = null, seenProblems = 0;
  while (flights < MAX_FLIGHTS) {
    const s = await readSave(game);
    if (s.location === HOME && !s.trip && await badge(game)) {
      ctx.log(`  na kladivku je odznak po ${flights}. lete`);
      built = await build(game, ctx);
      break;
    }
    await game.run((R) => R.listen());
    let leg;
    if (s.trip) {
      const b = await button(game);
      if (b.state === 'fuel') { notes.tanked++; await refuel(game, ctx); }
      leg = `zastávka v ${s.location}, ďalší úsek`;
      await press(game, 'go');
      await waitScene(game, 'Takeoff');
    } else {
      leg = await depart(game, ctx, hint && s.location !== HOME, notes);
    }
    let panel = null;
    const hook = async (scene) => {
      if (scene === 'Payout3d' || scene === 'Payout') {
        panel = await game.run(() => (document.querySelector('.shelfPanel.build') ? 'stavba s domčekom' : document.querySelector('.shelfPanel') ? 'polička' : null)) || panel;
      }
      return false;
    };
    await drive(game, ctx, { to: 'Payout', next: NEXT_ALL, hook });
    await drive(game, ctx, { to: 'Port', next: NEXT_ALL, hook });
    flights++;
    await port(game);
    const a = await readSave(game);
    hint ||= panel === 'stavba s domčekom';
    const got = Object.keys(a.album.visits).filter((c) => !s.album.visits[c] || a.album.visits[c] > s.album.visits[c]);
    const open = Object.entries(a.build.open).map(([k, v]) => `${k}:${v}`).join(' ');
    const voices = await game.run((R) => [...new Set(R.played.filter((k) => !k.startsWith('sfx_')))]);
    ctx.log(`LET ${String(flights).padStart(2)} ${leg}, pristál v ${a.location}: mince ${a.coins}, palivo ${a.fuel}, suvenír ${got.join(', ') || 'žiadny'} (miest ${Object.keys(a.album.visits).length}), úroveň ${a.pilot.level}${a.pilot.level > s.pilot.level ? ' NOVÁ' : ''}${panel ? `, výplata ukázala: ${panel}` : ''}${open ? `, odomknuté ${open}` : ''}, kladivko ${await hasHammer(game) ? (await badge(game) ? 's odznakom' : 'bez odznaku') : 'nie je (mimo Bratislavy)'}`);
    ctx.log(`       hlasy po pristátí: ${voices.filter((k) => /^(alb|sou|st_build|pil|st_level|up_)/.test(k)).join(', ') || '—'}`);
    [...new Set(game.problems.slice(seenProblems))].forEach((p) => ctx.log(`       CHYBA V KONZOLE: ${p.split('\n')[0]}`));
    seenProblems = game.problems.length;
  }
  notes.stuck.forEach((x) => ctx.log(`  hráč nevedel ďalej: ${x}`));
  ctx.log(`  ťukov na nádrž (tankovaní): ${notes.tanked}${process.env.NOVA_BEZ_TANKOVANIA ? ' (beh bez tankovania)' : ''}`);
  ctx.check(!!built, built ? `prvá stavba po ${flights} letoch` : `ani po ${flights} letoch nie je postavená stavba`);
  if (!built) return;
  await game.goto();
  await port(game);
  const s = await readSave(game);
  ctx.check(s.build.spots[built.spot] === built.id && await until(game, (R) => R.scene().world?.built?.shown.length === 1, null, 'stavba na letisku', 30000),
    'po zatvorení a otvorení stavba stojí na letisku');
}
