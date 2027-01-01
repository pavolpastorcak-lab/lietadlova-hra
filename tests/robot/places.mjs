// Letiská miest (D1b). `letisko-mesta`: mestá z každého typu cez mapu a späť, prestavba za oponou, vykreslenia
// proti dnešnej Bratislave, pamäť po 10 zmenách, lety BTS → LON → PAR, rozrobené odbavenie v cudzine,
// obnovenie stránky, strata grafiky, večer a sneh. Snímky (ROBOT_SHOTS=1) idú do tests/robot/out/mesto-*.png.
// Trojuholníky všetkých miest, trasu lietadla a kameru overuje tests/places.test.mjs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drive, readSave, until, waitScene } from './drive.mjs';
import { atPort, goHome, icon, pendingStore, tapTerminal } from './pending.mjs';
import { save5 } from './saves.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
// Domáci aj oddialený pohľad na Bratislavu pred D1b: 20 vykreslení, 56 587 trojuholníkov.
export const LIMIT = { calls: 22, tris: Math.round(56587 * 1.1) };
// Plná nádrž na 2000 km: po lete do Londýna ostane aj na krátky skok do Paríža.
export const placesSave = save5({ coins: 50, unlocked: ['bts', 'lon', 'par'], planes: { zelene: { capacity: 0, range: 4, engine: 0 } }, fuel: 2000 });
const ALBATROS = {
  activePlane: 'cervene', owned: ['zelene', 'cervene'],
  planes: { zelene: { capacity: 0, range: 3, engine: 0 }, cervene: { capacity: 0, range: 0, engine: 0 } },
};

const shot = async (game, name) => {
  if (!process.env.ROBOT_SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `mesto-${name}.png`), await game.screenshot());
};
const inWorld = (game, fn, arg) => game.run((R, a) => new Function('w', 'R', 'x', `return (${a.fn})(w, R, x)`)(R.scene().world || R.world, R, a.arg), { fn: String(fn), arg });

// Po (znovu)načítaní: svet si zapamätá a počíta prestavby aj to, či bola pri nich opona zatiahnutá.
async function hook(game) {
  await atPort(game);
  await game.run(async (R) => {
    await R.load();
    const w = R.world = R.scene().world, build = w.setPlace.bind(w);
    R.builds = [];
    w.setPlace = (place) => {
      const c = document.getElementById('portCurtain');
      R.builds.push(c.style.display === 'block' && Number(c.style.opacity) === 1);
      build(place);
    };
  });
}
const arrive = async (game) => {
  await atPort(game);
  await until(game, (R) => R.scene().building === false, null, 'letisko mesta stojí');
  await game.pause(700);
};
const setCity = (game, city) => game.run((R, c) => { R.mods.save.get().location = c; R.mods.save.save(); }, city);
// Cez mapu na letisko mesta, tak ako po lete.
async function visit(game, city) {
  await setCity(game, city);
  if ((await game.snap()).scene !== 'Map') await waitScene(game, 'Map');   // po strate grafiky už stojí na plochej mape
  await game.pause(300);
  const b = await game.run((R) => { const c = R.mods.data.get('port/game').mapButton; return { x: c.x, y: c.y }; });
  await game.tap(b.x, b.y);
  await arrive(game);
}

const state = (game) => inWorld(game, (w) => ({
  type: w.place.type, flag: w.flag.mesh.visible, rain: w.precip.mesh.visible ? w.place.precip.mode : null,
  calls: w.renderer.info.render.calls, tris: w.renderer.info.render.triangles,
}));
// Druhá dráha s cudzím lietadlom (K3) patrí len domácemu letisku.
const visitor = (game) => game.run((R) => !!R.scene().foreign);
// Postavené je presne toto mesto (kľúč mesto + počasie v port3d) a na plátne vlajky je jeho kresba.
const built = (game, city) => game.run(async (R, c) => {
  const port3d = await import(new URL('./src/systems/port3d.js', location.href).href);
  const map = R.scene().world.flag.mesh.material.map, { image, repeat } = map;
  const at = (x, y) => [...image.getContext('2d').getImageData(Math.round(x * repeat.x * image.width), Math.round(y * image.height), 1, 1).data].slice(0, 3);
  return { stale: port3d.stale(c), left: at(0.15, 0.5), mid: at(0.5, 0.5), right: at(0.85, 0.5) };
}, city);
const rgb = (p) => p.join(',');
const memory = (game) => inWorld(game, (w) => ({ ...w.renderer.info.memory, programs: w.renderer.info.programs.length, objects: w.scene.children.length }));
const zoomOut = async (game) => {
  await inWorld(game, (w) => w.rig.zoom(180 / w.rig.goal.dist));
  await game.pause(1500);
};

async function budget(game, ctx, name, want) {
  const home = await state(game);
  const near = await inWorld(game, (w) => w.rig.goal.dist);
  await shot(game, name);
  await zoomOut(game);
  const far = await state(game);
  const dist = await inWorld(game, (w) => w.rig.goal.dist);
  if (dist <= near * 1.1) ctx.check(false, `${name}: oddialenie sa neudialo (${near.toFixed(0)} → ${dist.toFixed(0)} m)`);
  await inWorld(game, (w) => w.rig.reset());
  await game.pause(300);
  const fits = [home, far].every((s) => s.calls <= LIMIT.calls && s.tris <= LIMIT.tris);
  const matches = (!want || Object.entries(want).every(([k, v]) => home[k] === v)) && (await visitor(game)) === name.startsWith('bts');
  ctx.check(fits && matches && home.flag, `${name}: ${home.type}, ${home.rain || 'jasno'}, vlajka ${home.flag ? 'je' : 'nie je'}; `
    + `doma ${home.calls}/${home.tris}, zďaleka ${far.calls}/${far.tris} (strop ${LIMIT.calls}/${LIMIT.tris})`);
}

const TOUR = {
  lon: { type: 'mierne', rain: 'rain' }, zur: { type: 'hory', rain: null }, sto: { type: 'sever', rain: 'rain' },
  rim: { type: 'stredomorie', rain: null }, cai: { type: 'pust', rain: null }, sll: { type: 'tropy', rain: 'rain' },
  uln: { type: 'step', rain: null }, dxb: { type: 'pust', rain: null }, mos: { type: 'sever', rain: 'rain' },
};

// Vlajka je na obrazovke celá a nezakrýva lietadlo, mince, tlačidlo ani ikonu nad terminálom.
const clearFlag = (game) => game.run((R) => {
  const w = R.world, s = R.scene(), mesh = w.flag.mesh, p = mesh.geometry.attributes.position;
  mesh.updateMatrixWorld();
  const pts = [];
  for (let i = 0; i < p.count; i++) pts.push(w.play.project(mesh.position.clone().fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld)));
  const f = { x0: Math.min(...pts.map((q) => q.x)), x1: Math.max(...pts.map((q) => q.x)), y0: Math.min(...pts.map((q) => q.y)), y1: Math.max(...pts.map((q) => q.y)) };
  const hit = (b) => !!b && b.x0 < f.x1 && b.x1 > f.x0 && b.y0 < f.y1 && b.y1 > f.y0;
  const rect = (q) => { const r = document.querySelector(q).getBoundingClientRect(); return { x0: r.left, x1: r.right, y0: r.top, y1: r.bottom }; };
  const plane = s.planePoint();
  return {
    w: Math.round(f.x1 - f.x0), h: Math.round(f.y1 - f.y0),
    inside: f.x0 >= 0 && f.y0 >= 0 && f.x1 <= innerWidth && f.y1 <= innerHeight,
    covers: [hit(rect('#port .coins')) && 'mince', hit(rect('#port button')) && 'tlačidlo', hit(s.overlay.icon.box) && 'ikonu',
      hit({ x0: plane.x - 40, x1: plane.x + 40, y0: plane.y - 30, y1: plane.y + 30 }) && 'lietadlo'].filter(Boolean),
  };
});

async function fly(game, ctx, to) {
  ctx.to = to;
  await drive(game, ctx, { to: 'Hangar' });
  await drive(game, ctx, { to: 'Port' });
  await arrive(game);
  const s = await readSave(game);
  ctx.check(s.location === to, `po pristátí a výplate stojí lietadlo v ${s.location}`);
}

export async function letiskoMesta(game, ctx) {
  const { check } = ctx;
  await game.goto({ stoj: '1', kvalita: '1' });
  await hook(game);
  await budget(game, ctx, 'bts', { type: 'mierne', rain: null });

  // Mestá: prestavba za zatiahnutou oponou, rozpočet, pamäť.
  await visit(game, 'bts');
  check((await game.run((R) => R.builds.length)) === 0, 'rovnaké mesto a počasie: nič sa neprestavuje');
  await visit(game, 'lon');
  await visit(game, 'bts');
  const before = await memory(game);
  for (const [city, want] of Object.entries(TOUR)) {
    await visit(game, city);
    await budget(game, ctx, city, want);
  }
  await visit(game, 'bts');
  const after = await memory(game);
  const builds = await game.run((R) => R.builds);
  check(builds.length >= 12 && builds.every(Boolean), `${builds.length} prestavieb, všetky za zatiahnutou oponou`);
  check(JSON.stringify(before) === JSON.stringify(after), `pamäť po ${builds.length - 2} zmenách mesta: ${JSON.stringify(before)} → ${JSON.stringify(after)}`);

  // Čas prestavby (skutočný): postavenie mesta s najviac trojuholníkmi (Moskva) a prvá snímka. Robot beží naraz s inými, strop je voľný.
  const started = Date.now();
  await game.run(async () => {
    const port3d = await import(new URL('./src/systems/port3d.js', location.href).href);
    const { world } = port3d.get();
    port3d.setPlace('mos');
    world.step(0.016);
    world.renderer.getContext().finish();
  });
  const ms = Date.now() - started;
  check(ms < 3000, `prestavba na Moskvu s prvou snímkou: ${ms} ms`);
  await visit(game, 'mos');
  await visit(game, 'bts');

  // Lety BTS → LON → PAR; v Londýne rozrobené odbavenie s ikonou vedľa vlajky.
  // Prvý let začína po hale (rozrobený záznam), halu hrá a záznam v cudzine zapisuje druhý, v Londýne.
  await waitScene(game, 'Map');
  await game.run((R, x) => { for (const [k, v] of Object.entries(x)) localStorage.setItem(k, JSON.stringify(v)); }, pendingStore());
  await fly(game, ctx, 'lon');
  let now = await state(game);
  let drawn = await built(game, 'lon');
  check(now.type === 'mierne' && now.rain === 'rain' && now.flag && !drawn.stale && rgb(drawn.mid) === '200,16,46',
    `po lete do Londýna: postavený Londýn, dážď, na vlajke v strede červený kríž (${rgb(drawn.mid)})`);
  ctx.to = 'par';
  await waitScene(game, 'Map');
  await drive(game, ctx, { to: 'Airport' });
  await goHome(game);
  await arrive(game);
  const flag = await clearFlag(game);
  check(!!(await icon(game)) && flag.inside && !flag.covers.length,
    `rozrobený let v Londýne: ikona nad terminálom, vlajka ${flag.w}×${flag.h} px celá a nezakrýva ${flag.covers.join(', ') || 'nič dôležité'}`);
  await shot(game, 'lon-ikona');
  await tapTerminal(game);
  await waitScene(game, 'Airport');
  check(true, 'ťuk na terminál v Londýne pokračuje v odbavení');
  await fly(game, ctx, 'par');
  now = await state(game);
  drawn = await built(game, 'par');
  const london = await built(game, 'lon');
  const french = (d) => d.left[2] > d.left[0] && d.mid.every((v) => v > 230) && d.right[0] > d.right[2];
  check(now.flag && !drawn.stale && london.stale && french(drawn),
    `po lete do Paríža: postavený Paríž, vlajka modrá-biela-červená (${rgb(drawn.left)} | ${rgb(drawn.mid)} | ${rgb(drawn.right)})`);
  await shot(game, 'par');
  await game.goto({ stoj: '1' });
  await hook(game);
  const again = await built(game, 'par');
  check(!again.stale && french(again) && (await state(game)).rain === now.rain, 'po obnovení stránky to isté mesto, vlajka aj počasie');

  // Hangár v cudzine a návrat.
  const H = await inWorld(game, (w) => w.play.project(w.hero.pos.clone().set(w.layout.hangar.x - 9, 5, w.layout.hangar.z + 9)));
  await game.tap(Math.min(1240, H.x), H.y);
  await waitScene(game, 'Hangar');
  await game.tap(70, 70);
  await arrive(game);
  check((await game.run((R) => R.builds.length)) === 0, 'hangár v cudzine funguje a po návrate sa nič neprestavuje');

  // Strata grafiky v cudzine: po obnovení to isté mesto, vlajka aj dážď.
  await visit(game, 'mos');
  const lost = await state(game);
  await inWorld(game, (w, R) => { R.ext = w.renderer.getContext().getExtension('WEBGL_lose_context'); R.ext.loseContext(); });
  await waitScene(game, 'Map');
  await game.run((R) => R.ext.restoreContext());
  await until(game, (R) => R.scene().children.list.some((o) => o.texture && o.texture.key.startsWith('ic_airport_') && o.visible), null, 'tlačidlo letiska po obnovení grafiky');
  await visit(game, 'mos');
  const back = await state(game);
  drawn = await built(game, 'mos');
  check(JSON.stringify(lost) === JSON.stringify(back) && !drawn.stale && back.flag && back.rain === 'rain',
    `po obnovení grafiky stále Moskva s vlajkou a dažďom: ${JSON.stringify(back)}`);
  await shot(game, 'mos-po-obnove');

  // Veľké letiská (K4) s najväčším lietadlom: vyššia strecha, dominanta a zasunutý rukáv sa zmestia do stropu.
  for (const city of ['lon', 'dxb']) {
    await game.goto({ stoj: '1', kvalita: '1' }, { ...placesSave, location: city, ...ALBATROS });
    await hook(game);
    await budget(game, ctx, `${city}-albatros`, null);
  }

  // Večer: rozpočet ako cez deň.
  for (const city of ['bts', 'sll', 'dxb']) {
    await game.goto({ stoj: '1', kvalita: '1', cas: 'vecer' }, { ...placesSave, location: city });
    await hook(game);
    await budget(game, ctx, `${city}-vecer`, null);
  }

  // Zima: sneh v Bratislave a Zürichu.
  for (const city of ['bts', 'zur']) {
    await game.goto({ stoj: '1', kvalita: '1', season: 'xmas' }, { ...placesSave, location: city });
    await hook(game);
    await budget(game, ctx, `${city}-sneh`, { rain: 'snow' });
  }
}
