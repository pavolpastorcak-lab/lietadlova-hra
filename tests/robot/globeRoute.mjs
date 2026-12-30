// Trasa a potvrdenie na glóbuse (G2). globus-trasa: výber, zrušenie, prepnutie, dvojťuk, skryté mesto, tankovanie,
// kútik; globus-trasa-navrat: rozrobené odbavenie, prestávka, strata 3D. Vzhľad a rozpočet: globeRouteLook.mjs.
import { drive, readSave, timed, timedTaps, until, waitScene } from './drive.mjs';
import { PLAYERS, mapPin } from './play.mjs';
import { chosen, confirmFlight, freeSpot, globeStep, selectStep, turnGlobe } from './globeHands.mjs';
import { closePage, holdCoins, exists } from './parent.mjs';
import { atPort, goHome, record } from './pending.mjs';

/** Ťuká a otáča ako dieťa, kým nie je mesto vybraté. */
export async function select(game, id) {
  for (let i = 0; i < 14 && (await chosen(game)).id !== id; i++) await selectStep(game, id);
  return (await chosen(game)).id === id;
}
const onGlobe = async (game) => { const s = await game.snap(); return s.scene === 'Globe' && !s.going; };
const steer = (game) => game.run((R) => { const c = R.scene().steer; return { lon: c.view.lon, lat: c.view.lat, z: c.z }; });
const lastVoice = (game) => game.run((R) => R.played.filter((k) => !k.startsWith('sfx_')).pop());
// Kreslí sa oblúk? (viditeľnosť siete v 3D scéne)
const line = (game) => game.run(async () => (await import('./src/systems/globe.js')).scene3d().route.mesh.visible);
// Bod mesta na obrazovke (herné súradnice) a jeho značka, aj keď je skrytá.
const spot = (game, id) => game.run((R, id) => {
  const s = R.scene(), i = s.cities.findIndex((c) => c.id === id), r = R.game.canvas.getBoundingClientRect(), k = 1280 / r.width;
  return { x: (s.pts[i].x - r.left) * k, y: (s.pts[i].y - r.top) * k, level: s.level[i] };
}, id);

// Posunie glóbus tak, aby Berlín ležal presne tam, kde sa po výbere objaví tlačidlo.
async function cityUnderButton(game) {
  await game.run((R) => {
    const s = R.scene(), st = s.steer, b = s.cfg.route.button, geo = s.cities.find((d) => d.id === 'ber').geo;
    st.reset();
    st.z = s.cfg.zoom.open;
    st.view = { lon: geo.lon, lat: geo.lat + ((b.y - 400) / st.z) * (180 / Math.PI) };
  });
  await game.pause(300);
  return mapPin(game, 'ber');
}

export async function globusTrasa(game, ctx) {
  const { check } = ctx;
  await waitScene(game, 'Map');
  await game.run((R) => R.listen());
  const start = JSON.stringify(await readSave(game));

  // Výber: hlas, oblúk, tlačidlo najprv bledé, potom pripravené. Nikam sa neletí a nič sa nezapíše.
  let pin = await mapPin(game, 'ber');
  const fresh = await timed(game, async (wait) => {   // bledé tlačidlo trvá 0,7 s: presne 200 ms herného času po ťuku
    await game.tap(pin.x, pin.y);
    await wait(200);
    return chosen(game);
  });
  await game.pause(1300);
  let c = await chosen(game);
  check(fresh.id === 'ber' && fresh.shown && !fresh.ready && c.ready && await line(game), `ťuk vybral ${c.id}: oblúk sa kreslí, tlačidlo je najprv bledé (${!fresh.ready}) a potom pripravené (${c.ready})`);
  check(await onGlobe(game) && await lastVoice(game) === 'dest_ber' && JSON.stringify(await readSave(game)) === start && !(await record(game)), 'výber povedal mesto, ale nikam neletí a nič nezapísal');

  // Otáčanie a dva prsty výber nerušia, opakovaný ťuk na mesto nič nepotvrdí.
  await turnGlobe(game, 160, 60);
  await game.down(540, 400);
  await game.palm(740, 400);
  await game.move(500, 400);
  await game.palm(780, 400);
  await game.palmUp();
  await game.up();
  await game.pause(500);
  pin = await mapPin(game, 'ber');
  await game.tap(pin.x, pin.y);
  await game.pause(700);
  check((await chosen(game)).id === 'ber' && await onGlobe(game) && !(await record(game)), 'otáčanie, dva prsty ani ďalší ťuk na vybraté mesto výber nezrušia ani nepotvrdia');

  // Iné voľné mesto: vyberie sa ono, starý hlas skončí.
  check(await select(game, 'zur') && await lastVoice(game) === 'dest_zur' && await game.run((R) => R.mods.audio.activeSources()) <= 1, 'ťuk na iné voľné mesto prepol výber, hrá najviac jeden hlas');

  // Ťuk inam.
  await game.pause(800);
  let sea = await freeSpot(game);
  await game.tap(sea.x, sea.y);
  await game.pause(600);
  c = await chosen(game);
  check(c.id === null && !c.shown && !(await line(game)) && await onGlobe(game), 'ťuk inam zrušil výber, oblúk aj tlačidlo zmizli');

  // Dvojťuk na mesto, ktoré leží presne tam, kde sa objaví tlačidlo; aj búchanie prstom.
  const armMs = await game.run((R) => R.scene().cfg.route.armMs);
  for (const taps of [2, 4]) {
    pin = await cityUnderButton(game);
    const quick = await timedTaps(game, pin, taps, 90, () => chosen(game));
    ctx.log(`  ${taps} ťuky za ${quick.ms} ms hry, tlačidlo sa zapne po ${armMs} ms`);
    await game.pause(1500);
    c = await chosen(game);
    check(quick.ms < armMs && quick.seen.shown && !quick.seen.ready && Math.hypot(pin.x - 640, pin.y - 712) < 60 && c.id === 'ber' && await onGlobe(game) && !(await record(game)), `${taps} rýchle ťuky na mesto pod tlačidlom: vybraté ${c.id}, let sa nezačal`);
    sea = await freeSpot(game);
    await game.tap(sea.x, sea.y);
    await game.pause(300);
  }

  // Treba natankovať a zamknuté: výber sa zruší, mesto sa zachová ako predtým.
  const states = await game.run((R) => Object.fromEntries(R.scene().zones.map((z) => [z.d.id, z.state])));
  for (const [id, state] of [['lon', 'needFuel'], ['dxb', 'locked']]) {
    await select(game, 'ber');
    await game.pause(700);
    for (let i = 0; i < 14 && (await chosen(game)).id; i++) await globeStep(game, id);
    const ok = state === 'needFuel' ? await lastVoice(game) === 'st_fuel_need' : await game.run((R, x) => !!document.querySelector(`#globe .mark[data-id="${x}"] .in > .icon`) || R.scene().hint, id);
    check(states[id] === state && (await chosen(game)).id === null && ok && await onGlobe(game), `${id} (${state}): výber zrušený, mesto sa zachovalo ako predtým`);
    await game.pause(1500);
  }

  // Tankovanie výber neruší.
  await select(game, 'ber');
  const before = await readSave(game), tank = await game.run((R) => R.mods.data.get('economy').fuel.tank);
  await game.tap(tank.x, tank.y);
  await game.pause(1800);
  const after = await readSave(game);
  check(after.fuel > before.fuel && after.coins < before.coins && (await chosen(game)).id === 'ber' && await line(game), `tankovanie počas výberu: palivo ${before.fuel} → ${after.fuel}, vybraté ostalo mesto ber`);

  // Mesto skryté pod vlajkou trasy: ťuk na jeho miesto výber zruší a ukáže ho, ďalší ťuk ho vyberie.
  for (const id of ['ber', 'par']) {
    await select(game, 'lon');
    await game.pause(900);
    const gone = await spot(game, id);
    await game.tap(gone.x, gone.y);
    await game.pause(900);
    const back = await mapPin(game, id), none = (await chosen(game)).id;
    await game.tap(back.x, back.y);
    await game.pause(300);
    const now = await chosen(game);
    check(gone.level === null && none === null && back.front && back.level > 0 && now.id === id, `Londýn vybratý, ${id} skryté: prvý ťuk ho ukázal, druhý vybral (${now.id})`);
    await game.pause(900);
  }

  // Rodičovský kútik: výber ostane a dá sa potvrdiť.
  await select(game, 'lon');
  await holdCoins(game);
  await exists(game, '#parent-page');
  await closePage(game);
  await game.pause(400);
  check((await chosen(game)).id === 'lon' && await line(game) && await onGlobe(game), 'po rodičovskom kútiku výber ostal');
  await confirmFlight(game);
  await waitScene(game, 'Airport');
  await game.pause(500);
  const rec = await record(game);
  check(rec && rec.from === 'bts' && rec.to === 'lon', `až tlačidlo začalo let ${rec && `${rec.from} → ${rec.to}`}`);

  // Opačná strana: po armMs ten istý druhý ťuk na mesto pod tlačidlom let naozaj spustí.
  await goHome(game);
  await waitScene(game, 'Map');
  pin = await cityUnderButton(game);
  await game.tap(pin.x, pin.y);
  await game.pause(armMs + 300);
  await game.tap(pin.x, pin.y);
  await waitScene(game, 'Airport');
  await game.pause(500);
  const late = await record(game);
  check(late && late.to === 'ber', `po zapnutí tlačidla druhý ťuk na to isté miesto začal let ${late && `${late.from} → ${late.to}`}`);
}

export async function globusTrasaNavrat(game, ctx) {
  const { check } = ctx;
  await waitScene(game, 'Map');
  ctx.to = 'lon';
  await drive(game, ctx, { to: 'Airport' });
  for (let i = 0; i < 60 && !(await record(game)).done.length; i++) await PLAYERS.Airport(game);
  const rec = JSON.stringify(await record(game));
  await goHome(game);
  await waitScene(game, 'Map');
  await game.pause(800);
  check((await chosen(game)).id === null && !(await line(game)), 'nové otvorenie glóbusu: nič nie je vybraté');

  // Rozrobené odbavenie: samotný výber ho nemení, potvrdenie toho istého mesta v ňom pokračuje.
  await select(game, 'ber');
  await select(game, 'lon');
  check(JSON.stringify(await record(game)) === rec, 'výber iného mesta rozrobené odbavenie nezmazal');
  await confirmFlight(game);
  await waitScene(game, 'Airport');
  await game.pause(500);
  check(JSON.stringify(await record(game)) === rec, `potvrdenie toho istého mesta pokračuje v rozrobenom: ${rec}`);

  // Strata grafiky s výberom: plochá mapa bez zvyškov, po obnovení čistý glóbus.
  await goHome(game);
  await waitScene(game, 'Map');
  await select(game, 'ber');
  await game.run((R) => { R.ext = R.scene().world.renderer.getContext().getExtension('WEBGL_lose_context'); R.ext.loseContext(); });
  await until(game, (R) => R.snap().scene === 'Map', null, 'plochá mapa po strate grafiky');
  await game.pause(500);
  check(await game.run(() => getComputedStyle(document.querySelector('#globe .go')).display === 'none'), 'strata 3D s výberom: tlačidlo zmizlo, je plochá mapa');
  await game.run((R) => R.ext.restoreContext());
  await until(game, (R) => R.scene().children.list.some((o) => o.texture && o.texture.key.startsWith('ic_airport_') && o.visible), null, 'tlačidlo letiska po obnovení');
  const home = await game.run((R) => R.mods.data.get('port/game').mapButton);
  await game.tap(home.x, home.y);
  await atPort(game);
  await waitScene(game, 'Map');
  check(await select(game, 'ber') && await line(game), 'po obnovení 3D sa dá znova vybrať a oblúk sa kreslí');

  // Prestávka, ktorá príde na rad počas výberu, ho nepreruší; ukáže sa až pri ďalšom návrate na letisko.
  await game.run(() => {
    localStorage.setItem('lietadla.rest', JSON.stringify({ version: 1, after: 1, minutes: 0.5, flights: 1, last: Date.now(), rest: null }));
  });
  await game.pause(1500);
  check((await chosen(game)).id === 'ber' && await onGlobe(game), 'prestávka počas výberu ho nepreruší');
  await confirmFlight(game);
  await waitScene(game, 'Airport');
  await game.pause(500);
  const next = await record(game);
  check(next.to === 'ber' && !next.done.length, 'potvrdenie iného mesta nahradilo rozrobené odbavenie');
  await game.pause(300);
  await game.tap(70, 70);
  await waitScene(game, 'Rest');
  check(true, 'po odchode z odbavenia prišla prestávka podľa pravidiel');

  // Strata grafiky uprostred noci: pokračuje kreslená prestávka, hlas sa neopakuje, hodiny letiska sa pustia.
  await game.run(async (R) => {
    await R.listen();
    R.played.length = 0;
    R.world = R.scene().world;
    R.world.renderer.getContext().getExtension('WEBGL_lose_context').loseContext();
  });
  await until(game, (R) => R.snap().scene === 'Rest', null, 'kreslená prestávka po strate grafiky');
  await game.pause(800);
  const flat = await game.run((R) => ({
    dawn: R.scene().dawn, voices: R.played.filter((k) => k === 'st_rest').length, hold: R.world.day.hold, phase: R.world.day.phase,
  }));
  check(!flat.dawn && flat.voices === 0 && !flat.hold && flat.phase === 1, `strata grafiky v noci: kreslená noc, hlas ${flat.voices}×, hodiny letiska bežia od večera`);
}

