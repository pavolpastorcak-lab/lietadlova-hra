// Scenáre glóbusu (G1): každé mesto prstom, zhluk a ťah z vlajky nič nevyberú, dva prsty a dvojťuk, medze,
// stavy miest, časy otvorenia (globus-cas), iný rozmer okna, strata grafiky a ?fps=1. Snímky (ROBOT_SHOTS=1) idú do out/globus-*.png.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drive, readSave, timedTaps, until, waitScene } from './drive.mjs';
import { mapPin } from './play.mjs';
import { freeSpot, globeStep, turnGlobe } from './globeHands.mjs';
import { save5 } from './saves.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
const shot = async (game, name) => {
  if (!process.env.ROBOT_SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `globus-${name}.png`), await game.screenshot());
};

export const globeSave = save5({ coins: 300, fuel: 900 });
const startSave = save5({ coins: 0, fuel: 600, planes: { zelene: { capacity: 0, range: 0, engine: 0 } } });

// Pohľad nastaví priamo (ďalej už hrá len prst).
const look = async (game, lon, lat, z) => {
  await game.run((R, a) => { const c = R.scene().steer; c.reset(); c.view = { lon: a.lon, lat: a.lat }; c.z = a.z; }, { lon, lat, z });
  await game.pause(250);
};
const steer = (game) => game.run((R) => { const c = R.scene().steer; return { lon: c.view.lon, lat: c.view.lat, z: c.z }; });
const mapButton = (game) => game.run((R) => { const c = R.mods.data.get('port/game').mapButton; return { x: c.x, y: c.y }; });
// Tlačidlom na letisko a ťukom na lietadlo späť na glóbus.
const reopen = async (game) => {
  const b = await mapButton(game);
  await game.tap(b.x, b.y);
  await waitScene(game, 'Port');
  await game.pause(800);
  await waitScene(game, 'Map');
};
const cfgOf = (game) => game.run((R) => {
  const s = R.scene(), cities = R.mods.data.get('destinations');
  const lons = cities.map((d) => d.geo.lon), margin = s.cfg.limits.margin;
  return { zoom: s.cfg.zoom, control: s.cfg.control, zMax: s.zMax, lonMin: Math.min(...lons) - margin, lonMax: Math.max(...lons) + margin,
    latMax: s.cfg.limits.latCap[1], cities: cities.map((d) => ({ id: d.id, ...d.geo })) };
});
const picked = (game) => game.run((R) => R.picked);
// Časy otvorenia skutočnými hodinami (robot má herné zrýchlené).
const timeOpens = (game) => game.run((R) => {
  const s = R.game.scene.getScene('Globe'), now = () => (window.__realNow || performance.now.bind(performance))();
  const create = s.create, open = s.open;
  R.opens = [];
  s.create = function timed(...args) { R.t0 = now(); create.apply(this, args); };
  s.open = function timed() { open.apply(this); R.opens.push(Math.round(now() - R.t0)); };
});

// Vrstva značiek a 3D sedia na sebe aj po zmene okna: značka leží na svojom meste a more je na pixeli, kde ho čaká premietanie.
const aligned = (game) => game.run(async (R) => {
  const [math, globe] = await Promise.all([import('./src/three/globe/math.js'), import('./src/systems/globe.js')]);
  const s = R.scene(), gl = s.world.renderer.getContext();
  const at = (lon, lat) => math.project({ lon, lat }, s.steer.view, s.steer.s, innerWidth, innerHeight);
  const bad = [], px = new Uint8Array(4);
  globe.scene3d().render();
  const ratio = gl.drawingBufferWidth / innerWidth;
  const blue = (lon, lat) => {
    const p = at(lon, lat);
    if (p.x < 0 || p.y < 0 || p.x >= innerWidth || p.y >= innerHeight) bad.push(`bod ${lon},${lat} mimo okna`);   // mimo plátna by ostala stará farba
    gl.readPixels(Math.round(p.x * ratio), Math.round(gl.drawingBufferHeight - p.y * ratio), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return px[2] - px[0] > 40;
  };
  if (!blue(51, 42)) bad.push('Kaspické more');
  if (!blue(62, 21)) bad.push('Arabské more');
  if (blue(47, 23)) bad.push('Arábia');
  if (blue(54, 33)) bad.push('Irán');
  if (Math.abs(s.world.canvas.getBoundingClientRect().width - innerWidth) > 1) bad.push('plátno');
  for (const d of R.mods.data.get('destinations')) {
    const node = document.querySelector(`#globe .mark[data-id="${d.id}"]`);
    if (node.style.display === 'none') continue;
    const r = node.getBoundingClientRect(), p = at(d.geo.lon, d.geo.lat);
    if (Math.hypot(r.left - p.x, r.top - p.y) > 2) bad.push(d.id);
  }
  return { bad, width: innerWidth };
});

async function resized(game, ctx, cfg) {
  await look(game, 52, 32, cfg.zoom.open);
  for (const [w, h] of [[1920, 800], [1280, 960], [1280, 800]]) {
    await game.viewport(w, h);
    await game.pause(400);
    const r = await aligned(game);
    ctx.check(r.width === w && !r.bad.length, `okno ${w}×${h}: značky aj zemeguľa sedia${r.bad.length ? ` (nie: ${r.bad.join(', ')})` : ''}`);
    if (h === 960) await shot(game, 'vyssie-okno');
  }
}

// Strata grafiky na glóbuse: plochá mapa, ktorá počúva prst; po obnovení sa glóbus otvorí znova.
async function lost(game, ctx, cfg) {
  await game.run((R) => {
    R.listen();
    R.ext = R.scene().world.renderer.getContext().getExtension('WEBGL_lose_context');
    R.ext.loseContext();
  });
  await until(game, (R) => R.snap().scene === 'Map', null, 'plochá mapa po strate grafiky');
  await game.pause(800);
  const dry = await game.run((R) => { R.played.length = 0; return R.scene().zones.find((z) => z.state === 'needFuel').d.id; });
  const pin = await mapPin(game, dry);
  await game.tap(pin.x, pin.y);
  await game.pause(500);
  ctx.check(await game.run((R) => R.snap().scene === 'Map' && R.played.includes('st_fuel_need') && document.getElementById('globe').style.display === 'none'),
    'strata grafiky na glóbuse: plochá mapa reaguje na ťuk, vrstva glóbusu je skrytá');
  await game.run((R) => R.ext.restoreContext());
  await until(game, (R) => R.scene().children.list.some((o) => o.texture && o.texture.key.startsWith('ic_airport_') && o.visible), null, 'tlačidlo letiska po obnovení');
  await reopen(game);
  await look(game, 52, 32, cfg.zoom.open);
  const r = await aligned(game);
  ctx.check(!r.bad.length, `po obnovení grafiky sa glóbus otvorí a kreslí${r.bad.length ? ` (nie: ${r.bad.join(', ')})` : ''}`);
}

// Časy otvorenia sú v skutočnom čase, preto tento scenár beží na konci sám (alone): pri šiestich prehliadačoch naraz
// ich naťahuje záťaž, nie hra.
export async function globusCas(game, ctx) {
  const { check, log } = ctx;
  await waitScene(game, 'Port');
  await timeOpens(game);
  await waitScene(game, 'Map');
  await game.pause(1500);
  await reopen(game);
  const opens = await game.run((R) => R.opens);
  log(`  glóbus: prvé postavenie ${opens[0]} ms, ďalšie otvorenie ${opens[1]} ms (skutočný čas, bez opony)`);
  check(opens[0] <= 1000 && opens[1] <= 300, `prvé postavenie do 1 s (${opens[0]} ms), otvorenie do 300 ms (${opens[1]} ms)`);
}

export async function globus(game, ctx) {
  const { check, log } = ctx;
  await waitScene(game, 'Map');
  await game.run((R) => R.listen());
  await game.pause(1500);
  await shot(game, 'bratislava');
  check(await game.run(() => [...document.querySelectorAll('#globe .mark')].every((n) => n.querySelectorAll('canvas.flag').length === 2)), 'každé mesto má vlajku na špendlíku aj malú');
  const cfg = await cfgOf(game);
  const first = await steer(game);
  const bts = cfg.cities.find((d) => d.id === 'bts');
  check(Math.abs(first.lon - bts.lon) < 0.5 && Math.abs(first.lat - bts.lat) < 0.5 && Math.abs(first.z - cfg.zoom.open) < 1,
    `otvorí sa nad miestom, kde stojí lietadlo (${first.lon.toFixed(1)}, ${first.lat.toFixed(1)})`);
  await look(game, 25, 40, cfg.zoom.globe);
  await shot(game, 'cely');

  // Maldivy (W2a): bez hydroplánu zamknuté. Ťuk nevyberie mesto, povie prečo a ukáže hydroplán.
  await look(game, 73.5, 4.2, cfg.zoom.open);
  await game.run((R) => { R.played.length = 0; });
  const island = await mapPin(game, 'mle');
  await game.tap(island.x, island.y);
  await game.pause(500);
  await shot(game, 'maldivy');
  const heard = await game.run((R) => ({ said: R.played.filter((k) => !k.startsWith('sfx_')).join(', '), chosen: R.scene().selected }));
  check(heard.said === 'need_water' && !heard.chosen, `ťuk na Maldivy: ${heard.said || 'ticho'}, nič sa nevybralo`);

  // Ťah začatý na vlajke otáča glóbus a nič nevyberie.
  await look(game, bts.lon, bts.lat, cfg.zoom.open);
  await game.run((R) => { const s = R.scene(); R.picked = []; s.pick = (i) => R.picked.push(s.cities[i].id); });
  const flag = await mapPin(game, 'rim');
  await game.drag(flag.x, flag.y, flag.x - 240, flag.y + 60);
  await game.pause(300);
  const moved = await steer(game);
  check(flag.level > 0 && moved.lon - bts.lon > 4 && (await picked(game)).length === 0,
    `ťah z vlajky Ríma otočil glóbus (${bts.lon.toFixed(0)}° → ${moved.lon.toFixed(0)}°) a nič nevybral`);

  // Ťuk na zhluk len priblíži.
  await look(game, 10, 48, cfg.zoom.globe);
  const before = JSON.stringify(await readSave(game));
  const cluster = await mapPin(game, 'par');
  await game.tap(cluster.x, cluster.y);
  await game.pause(1500);
  const zoomed = await steer(game);
  check((await picked(game)).length === 0 && (await game.snap()).scene === 'Globe' && zoomed.z > cfg.zoom.globe * 1.5
    && JSON.stringify(await readSave(game)) === before, `ťuk na zhluk priblížil (${cfg.zoom.globe} → ${zoomed.z.toFixed(0)}) a nič nevybral`);

  // Dva prsty a dvojťuk približujú.
  await look(game, 17, 48, 600);
  await game.down(540, 400);
  await game.palm(740, 400);
  await game.move(440, 400);
  await game.palm(840, 400);
  await game.pause(200);
  await game.palmUp();
  await game.up();
  await game.pause(300);
  const pinched = await steer(game);
  check(Math.abs(pinched.z / 600 - 2) < 0.2, `dva prsty od seba priblížili ${(pinched.z / 600).toFixed(2)}×`);
  await look(game, -40, 40, 600);
  const spot = await freeSpot(game);
  await timedTaps(game, spot, 2);
  await game.pause(1500);
  const doubled = await steer(game);
  check(Math.abs(doubled.z / 600 - cfg.zoom.double) < 0.1, `dvojťuk priblížil ${(doubled.z / 600).toFixed(2)}×`);
  await look(game, -40, 40, 600);
  const apart = cfg.control.doubleTapMs + 100;
  await timedTaps(game, await freeSpot(game), 2, apart);
  await game.pause(1500);
  const single = await steer(game);
  check(Math.abs(single.z / 600 - 1) < 0.1, `dva ťuky ${apart} ms od seba glóbus nepriblížili (${(single.z / 600).toFixed(2)}×)`);

  // Pri najväčšom priblížení sa žiadne dve plochy na ťuk neprekrývajú a sú aspoň 48 px.
  const bad = [];
  for (const d of cfg.cities) {
    await look(game, d.lon, d.lat, cfg.zMax);
    bad.push(...await game.run((R) => {
      const list = R.scene().markers().filter((o) => o.front && o.x > 0 && o.x < innerWidth && o.y > 0 && o.y < innerHeight);
      const out = [];
      list.forEach((a, i) => {
        if (!a.level || Math.min(a.box.x1 - a.box.x0, a.box.y1 - a.box.y0) < 47.9) out.push(a.id);
        list.slice(i + 1).forEach((b) => {
          if (a.box.x0 < b.box.x1 && b.box.x0 < a.box.x1 && a.box.y0 < b.box.y1 && b.box.y0 < a.box.y1) out.push(`${a.id}+${b.id}`);
        });
      });
      return out;
    }));
  }
  check(!bad.length, `najväčšie priblíženie: žiadne prekrytie ani bodka${bad.length ? ` (${[...new Set(bad)].join(', ')})` : ''}`);

  // Každé mesto sa dá vybrať prstom: z pohľadu na guľu sa k nemu dotočí a doťuká.
  const missed = [];
  for (const d of cfg.cities) {
    await look(game, 25, 45, cfg.zoom.globe);
    await game.run((R) => { R.picked = []; });
    let got = [];
    for (let step = 0; step < 14 && !got.length; step++) {
      await globeStep(game, d.id);
      got = await picked(game);
    }
    if (got.join() !== d.id) missed.push(`${d.id}→${got.join() || 'nič'}`);
    if (d.id === 'mct') await shot(game, 'oman-dubaj');
  }
  check(!missed.length, `všetkých ${cfg.cities.length} miest sa dá vybrať prstom${missed.length ? ` (nie: ${missed.join(', ')})` : ''}`);
  await game.run((R) => { delete R.scene().pick; });
  await look(game, 56.5, 24.5, cfg.zMax);
  await shot(game, 'oman-dubaj-zblizka');
  await look(game, 1, 50.2, cfg.zMax);
  await shot(game, 'londyn-pariz');

  // Stavy: kvapka (treba natankovať) a zámok s nádržou, hlas.
  await look(game, bts.lon, bts.lat, cfg.zMax);
  const states = await game.run((R) => Object.fromEntries(R.scene().zones.map((z) => [z.d.id, z.state])));
  const dry = Object.keys(states).find((id) => states[id] === 'needFuel'), shut = Object.keys(states).find((id) => states[id] === 'locked');
  for (const [id, what] of [[dry, 'natankovať'], [shut, 'zamknuté']]) {
    const at = cfg.cities.find((d) => d.id === id);
    await look(game, at.lon, at.lat, cfg.zMax);
    const pin = await mapPin(game, id);
    await game.tap(pin.x, pin.y);
    await game.pause(300);
    await shot(game, `stav-${what === 'zamknuté' ? 'zamknute' : 'natankovat'}`);
    check((await game.snap()).scene === 'Globe', `${id} (${what}): ťuk nikam neodletí`);
  }
  check(!!dry && await game.run((R) => R.played.includes('st_fuel_need')), 'treba natankovať: zaznel hlas');
  check(!!shut && await game.run((R, id) => !!document.querySelector(`#globe .mark[data-id="${id}"] .in > .icon`), shut), 'zamknuté: nad mestom sa ukázala nádrž');

  // Medze: dá sa roztočiť aj k Amerike, po pustení sa vráti k okraju; sever ostáva hore.
  for (const [name, dir, edge] of [['vlavo', 1, cfg.lonMin], ['vpravo', -1, cfg.lonMax]]) {
    await look(game, 25, 40, cfg.zoom.globe);
    for (let i = 0; i < 24 && dir * ((await steer(game)).lon - edge) > -22; i++) await turnGlobe(game, dir * 90, 0);   // po malých krokoch: s Vancouverom ostáva cez Tichý oceán len ~100°, za polovicou sa vracia k druhému okraju
    const out = await steer(game);
    await shot(game, `${name}-za-medzou`);
    await game.pause(5000);
    const back = await steer(game);
    check(dir * (out.lon - edge) < -20 && Math.abs(back.lon - edge) < 1.5, `${name}: ${out.lon.toFixed(0)}° sa vrátilo na ${back.lon.toFixed(0)}° (medza ${edge.toFixed(0)}°)`);
    await shot(game, name);
  }
  await look(game, 25, 40, cfg.zoom.globe);
  for (let i = 0; i < 5; i++) await turnGlobe(game, 0, 300);
  const north = await steer(game);
  check(north.lat <= cfg.latMax + 0.01 && north.lat > 55, `zvislá medza drží (${north.lat.toFixed(1)}°)`);
  await look(game, -155, 0, cfg.zoom.globe);
  await shot(game, 'odvratena');

  await resized(game, ctx, cfg);
  check(await game.run(() => getComputedStyle(document.querySelector('#globe .touch')).touchAction === 'none'), 'prehliadač na glóbuse sám nepribližuje ani neposúva stránku');

  // Tlačidlo letiska a druhé otvorenie (časy oboch otvorení meria globus-cas).
  await reopen(game);

  await lost(game, ctx, cfg);

  // ?fps=1: meranie beží aj na glóbuse a tlačidlo ho nezakrýva.
  await game.goto({ fps: '1' }, globeSave);
  await waitScene(game, 'Map');
  await game.pause(4000);
  const fps = await game.run(() => {
    const p = document.querySelector('#port pre'), r = p.getBoundingClientRect(), a = document.querySelector('#globe .airport').getBoundingClientRect();
    return { text: p.textContent, shown: r.width > 0, free: r.bottom < a.top || r.left > a.right };
  });
  await shot(game, 'fps');
  check(fps.shown && fps.free && /fps/.test(fps.text) && /vykreslení/.test(fps.text), `?fps=1 na glóbuse: ${fps.text.split('\n')[0]}`);

  // Začiatok hry: malý dolet, veľa zamknutých miest; let z glóbusu funguje.
  await game.goto({}, startSave);
  await waitScene(game, 'Map');
  await game.pause(1000);
  await shot(game, 'zaciatok');
  const open = await game.run((R) => R.scene().zones.find((z) => z.state === 'open' && z.d.id !== 'bts').d.id);
  ctx.to = open;
  await drive(game, ctx, { to: 'Airport' });
  check(ctx.entries.Airport.data.to === open && ctx.entries.Airport.data.from === 'bts', `z glóbusu sa letí bts → ${open}`);
}
