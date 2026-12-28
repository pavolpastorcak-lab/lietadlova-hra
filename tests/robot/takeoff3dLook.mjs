// Vzhľad a rozpočet 3D vzletu (L2). Hodiny hry sa posúvajú po krokoch, aby bol každý záber presný.
// Scenár vzlet3d-vzhlad v celom behu nejde (len --only=): bez ROBOT_SHOTS len meria, s ROBOT_SHOTS=1 ukladá out/vzlet3d-*.png.
// TAKEOFF_LOOK=a,b = len tieto časti; TAKEOFF_LOOK=fps s --speed=1 meria snímky za sekundu.
// Najhoršie zábery rozpočtu a bliknutie pri prechode strážia hrané scenáre (worstBudget, watchTakeoff).
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { until as waitFor, waitScene } from './drive.mjs';
import { cost } from './hall.mjs';
import { LIMIT } from './places.mjs';
import { atPort, goHome } from './pending.mjs';
import { inFlight } from './flight3dLook.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
const SHOTS = !!process.env.ROBOT_SHOTS;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const state = (game) => game.run((R) => { const s = R.scene(); return s && s.sys.settings.key === 'Takeoff3d' ? s.robotState() : null; });

/** Počká, kým 3D vzlet prijíma dotyky. */
export async function inTakeoff(game) {
  for (let i = 0; i < 1200; i++) {
    if ((await state(game))?.live) return state(game);
    await sleep(30);
  }
  throw new Error(`3D vzlet nenabehol (scéna ${(await game.snap()).scene})`);
}

/** Spustí vzlet z bežiacej scény tak, ako ho spúšťa hra (cez scénu Takeoff). plane len v pamäti. */
export async function startTakeoff(game, { from = 'bts', to = 'zur', plane = 'zelene', route } = {}) {
  await game.run((R, o) => {
    const s = R.mods.save.get();
    s.activePlane = o.plane;
    if (!s.owned.includes(o.plane)) s.owned.push(o.plane);
    s.location = o.from;
    const now = R.scene();
    now.live = false;
    now.scene.start('Takeoff', { from: o.from, to: o.to, passengers: 4, smiles: 2, ...(o.route && { route: o.route }) });
  }, { from, to, plane, route });
  return inTakeoff(game);
}

/** Potiahne rúčku páky na `share` (0 = dole, 1 = hore; viac prejde až za koniec). */
export async function pull(game, share = 1.15) {
  const { lever } = await inTakeoff(game);
  await game.drag(lever.x, lever.y, lever.x, lever.bottom - share * (lever.bottom - lever.top));
}

/** Najhoršie zábery rozpočtu: Vrábček v daždi (najviac vykreslení) a Albatros v zasneženej Bratislave (trojuholníky). */
export async function worstBudget(game, ctx) {
  await game.goto({ let3d: '1', season: 'xmas' });
  await atPort(game);
  await game.run((R) => R.load());
  const snow = await game.run(async () => (await import(new URL('./src/ui/season.js', location.href).href)).snowIn('bts'));
  ctx.check(snow, 'v Bratislave sneží (Vianoce)');
  for (const [what, from, plane] of [['Vrábček v daždi (Štokholm)', 'sto', 'zelene'], ['Albatros v snehu (Bratislava)', 'bts', 'cervene']]) {
    await startTakeoff(game, { from, plane });
    await game.pause(500);
    await pull(game);
    await waitFor(game, (R) => R.scene().robotState().speed > 0.6, null, 'rozbeh');
    const c = await cost(game);
    ctx.check(c.calls <= LIMIT.calls && c.triangles <= LIMIT.tris, `vzlet ${what}: ${c.calls} vykreslení, ${c.triangles} trojuholníkov (strop ${LIMIT.calls} a ${LIMIT.tris})`);
    await goHome(game);
  }
}

/** Sleduje každú snímku od hádanky po otvorený vzlet: kým opona nezakrýva všetko, smie byť vidno len hádanku alebo nastavený záber vzletu. */
export const watchTakeoff = (game) => game.run((R) => {
  const log = (R.flash = { frames: 0, covered: 0, bad: [], done: false });
  const tick = () => {
    const sm = R.game.scene, curtain = document.getElementById('portCurtain'), port = document.getElementById('port');
    const op = curtain.style.display === 'none' ? 0 : Number(curtain.style.opacity);
    const scene = sm.getScene('Takeoff3d'), takeoff = sm.isActive('Takeoff3d') && scene.live && !!scene.world.beforeRender;
    const apron = sm.isActive('Apron3d');
    const shown = port.style.display === 'block' && R.game.canvas.style.visibility === 'hidden';   // 3D letisko bez plátna 2D hry
    log.frames++;
    if (op >= 0.999) log.covered++;
    else if (!((apron || takeoff) && shown) && log.bad.length < 5) log.bad.push({ op, apron, takeoff, canvas: R.game.canvas.style.visibility, port: port.style.display });
    if (takeoff && op === 0) log.done = true;
    else requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);   // až po snímke hry, takže vidí stav, ktorý prehliadač nakreslí
});
export async function checkFlash(game, ctx) {
  const f = await game.run((R) => R.flash);
  ctx.check(f.done && f.covered > 0 && !f.bad.length, `hádanka → vzlet: ${f.frames} snímok, z toho ${f.covered} pod oponou, mimo nej nič prázdne (${JSON.stringify(f.bad)})`);
}

// Snímky za sekundu počas rozbehu a stúpania s Albatrosom v snehu (skutočné hodiny, preto --speed=1).
async function frameRate(game, ctx) {
  await game.goto({ let3d: '1', season: 'xmas' });
  await atPort(game);
  await game.run((R) => R.load());
  for (let round = 1; round <= 3; round++) {
    await startTakeoff(game, { plane: 'cervene' });
    await game.pause(1500);
    await game.run((R) => {
      const log = (R.frames = []);
      const tick = (t) => {
        const s = R.scene();
        if (s.sys.settings.key !== 'Takeoff3d') return;
        const st = s.robotState();
        if (st.speed > 0.05 && !st.cloud) log.push(t);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await pull(game);
    await inFlight(game);
    await waitFor(game, () => !document.getElementById('cloudWipe'), null, 'oblak sa rozostúpil');
    const r = await game.run((R) => {
      const t = R.frames, gaps = t.slice(1).map((v, i) => v - t[i]);
      const gl = R.scene().world.renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
      return { n: gaps.length, fps: (gaps.length * 1000) / (t[t.length - 1] - t[0]), worst: Math.max(...gaps), slow: gaps.filter((g) => g > 20).length, gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '?' };
    });
    ctx.check(r.fps >= 55, `${round}. rozbeh a stúpanie: ${r.fps.toFixed(1)} snímok/s z ${r.n}, najdlhšia ${r.worst.toFixed(1)} ms, nad 20 ms ${r.slow} (${r.gpu})`);
    await goHome(game);
  }
}

// Hodiny stoja, posúva ich len advance.
const hold = (game, on) => game.run((R, x) => !!window.__clock && (window.__clock.hold(x), true), on);
const advance = (game, ms) => game.run((R, x) => window.__clock.advance(x), ms);

/** Posúva hru po 1/30 s, kým cond(stav) neplatí; scéna mimo vzletu vráti null. */
async function until(game, cond, what, max = 400) {
  for (let i = 0; i < max; i++) {
    const s = await game.run((R) => {
      const sc = R.scene(), key = sc?.sys.settings.key;
      return { key, live: !!sc?.live, view: !!sc?.view, ...(key === 'Takeoff3d' ? sc.robotState() : {}) };
    });
    if (cond(s)) return s;
    await advance(game, 33);
    await sleep(10);
  }
  throw new Error(`nedočkal som sa: ${what}`);
}

let cleared = !!process.env.TAKEOFF_LOOK;   // pri časti ostanú ostatné snímky
async function shot(game, name) {
  if (!SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  if (!cleared) readdirSync(OUT).filter((f) => f.startsWith('vzlet3d-') && f.endsWith('.png')).forEach((f) => rmSync(join(OUT, f)));
  cleared = true;
  await sleep(150);   // prehliadač nakreslí poslednú snímku a CSS
  writeFileSync(join(OUT, `vzlet3d-${name}.png`), await game.screenshot());
}

export async function vzlet3dVzhlad(game, ctx) {
  const { check } = ctx, worst = { calls: 0, triangles: 0 };
  const only = (process.env.TAKEOFF_LOOK || '').split(',').filter(Boolean);
  // Celý robot meria a kontroluje; časti len na pozeranie (počasie, noc, páka) bežia so snímkami alebo na vyžiadanie.
  const wants = (part) => (only.length ? only.includes(part) : SHOTS || !['pocasie', 'noc', 'paka'].includes(part));
  const gpu = () => game.run((R) => { const i = R.scene().world.renderer.info; return `${i.memory.geometries}/${i.memory.textures}/${i.programs.length}`; });
  await waitScene(game, 'Port');
  await game.run((R) => R.load());

  const measure = async (what) => {
    const c = await cost(game);
    worst.calls = Math.max(worst.calls, c.calls); worst.triangles = Math.max(worst.triangles, c.triangles);
    const info = `${what}: ${c.calls} vykreslení, ${c.triangles} trojuholníkov`;
    ctx.log(`  ${info}`);
    check(c.calls <= LIMIT.calls && c.triangles <= LIMIT.tris, `${info} (strop ${LIMIT.calls} a ${LIMIT.tris})`);
  };
  // Lietadlo celé na obraze a mimo páky.
  const framed = async (s, what) => {
    const box = await game.run(() => {
      const r = document.querySelector('#throttle rect')?.getBoundingClientRect();
      return { w: innerWidth, h: innerHeight, lever: r ? r.left : innerWidth };
    });
    const p = s.plane;
    check(p && p.x0 >= 0 && p.y0 >= 0 && p.y1 <= box.h && p.x1 <= box.lever, `${what}: lietadlo ${Math.round(p.x0)}–${Math.round(p.x1)} × ${Math.round(p.y0)}–${Math.round(p.y1)} px, páka od ${Math.round(box.lever)}, okno ${box.w}×${box.h}`);
  };

  /** Jeden vzlet: zábery pred plynom, pri rozbehu, odlepení, v stúpaní, s oblakom a prvý obraz letu. */
  const run = async (name, o, { window = null, phases = ['start', 'rozbeh', 'odlepenie', 'oblak', 'let'], fromEnd = false } = {}) => {
    if (window) await game.viewport(...window);
    await startTakeoff(game, o);
    await game.pause(900);   // opona
    await hold(game, true);
    if (fromEnd) {   // neskorý štart (po viacerých prerušených rozbehoch): lietadlo stojí na brzde, najďalej ako smie
      await game.run((R) => { const s = R.scene(); s.run.x = s.cfg.run.xLimit; });
      await advance(game, 100);
    }
    let s = await state(game);
    await framed(s, `${name} štart`);
    await measure(`${name} štart`);
    if (phases.includes('start')) await shot(game, `${name}-1-start`);
    const built = await gpu();
    await pull(game);
    s = await until(game, (q) => q.speed > 0.6, 'rozbeh');
    await framed(s, `${name} rozbeh`);
    await measure(`${name} rozbeh`);
    if (phases.includes('rozbeh')) await shot(game, `${name}-2-rozbeh`);
    s = await until(game, (q) => q.phase === 'climb' && q.y > 1, 'odlepenie');
    await framed(s, `${name} odlepenie`);
    await measure(`${name} odlepenie`);
    if (phases.includes('odlepenie')) await shot(game, `${name}-3-odlepenie`);
    s = await until(game, (q) => q.cloud, 'oblak');
    await framed(s, `${name} stúpanie`);
    await measure(`${name} stúpanie`);
    const now = await gpu();
    check(now === built, `${name}: počas rozbehu a stúpania na grafike nič nevzniklo (geometrie/textúry/programy ${built} → ${now})`);
    await advance(game, 170);
    if (phases.includes('oblak')) await shot(game, `${name}-4-oblak`);
    await until(game, (q) => q.key === 'Flight3d' && q.view, 'let pod oblakom', 900);
    await measure(`${name} prvý obraz letu`);
    await hold(game, false);
    for (let i = 0; i < 300 && !(await game.run((R) => R.scene().live && !document.getElementById('cloudWipe'))); i++) await sleep(30);
    if (phases.includes('let')) await shot(game, `${name}-5-let`);
    if (window) await game.viewport(1280, 800);
  };

  if (only.includes('fps')) await frameRate(game, ctx);
  if (wants('lietadla')) {
    await run('male-den', { plane: 'zelene' });
    await run('stredne', { plane: 'modre' }, { phases: ['start', 'odlepenie'] });
    await run('velke', { plane: 'cervene' }, { phases: ['start', 'rozbeh', 'odlepenie', 'oblak'] });
  }
  if (wants('pocasie')) {
    await run('dazd', { from: 'lon', plane: 'modre' }, { phases: ['rozbeh', 'oblak'] });
    await run('tropy-velke', { from: 'sll', plane: 'cervene' }, { phases: ['start', 'odlepenie'] });
    await run('pust', { from: 'dxb' }, { phases: ['rozbeh', 'odlepenie'] });
    await run('hory', { from: 'zur', plane: 'modre' }, { phases: ['start'] });
  }
  // Čas dňa letiska (nezávisí od hry): t = sekundy v cykle z data/port/day.json.
  const dayAt = (at) => game.run(async (R, x) => {
    const port = await import(new URL('./src/systems/port3d.js', location.href).href);
    const d = port.get().world.day;
    d.t = x === null ? 0 : d.s.day + d.s.toEvening * x;
    d.hold = x !== null;
    d.apply();
  }, at);
  if (wants('noc')) {
    await dayAt(0.5);
    await run('zapad', { plane: 'modre', to: 'lon' }, { phases: ['odlepenie', 'oblak'] });
    await dayAt(1.2);
    await run('noc', { plane: 'modre', to: 'dxb' }, { phases: ['start', 'rozbeh', 'odlepenie', 'oblak', 'let'] });
    await dayAt(null);
  }
  if (wants('okna')) {
    await run('okno-1280x752', { plane: 'cervene' }, { window: [1280, 752], phases: ['start', 'odlepenie'] });
    await run('okno-1600x720', { from: 'sll', plane: 'cervene' }, { window: [1600, 720], phases: ['start', 'odlepenie'], fromEnd: true });
    await run('okno-1024x900', { from: 'sll', plane: 'cervene' }, { window: [1024, 900], phases: ['start', 'odlepenie'], fromEnd: true });
  }
  // Páka zblízka: v pokoji, uprostred a pri cieli; obrátená (brzda, L3) je tá istá so začiatkom hore a cieľom dole.
  if (wants('paka')) {
    await startTakeoff(game);
    await game.pause(900);
    await hold(game, true);
    await shot(game, 'paka-plyn-1-dole');
    await pull(game, 0.5);
    await shot(game, 'paka-plyn-2-stred');
    await pull(game);
    await shot(game, 'paka-plyn-3-ciel');
    for (const [name, start] of [['1-hore', 1], ['2-stred', 0.5], ['3-ciel', 0]]) {
      await game.run(async (R, v) => {
        const { createThrottle } = await import(new URL('./src/ui/throttle.js', location.href).href);
        const scene = R.scene(), root = document.getElementById('hall');
        scene.lever.remove();
        scene.lever = createThrottle(root, { on() {} }, scene.cfg.lever, { goal: 'bottom', start: v });
      }, start);
      await shot(game, `paka-brzda-${name}`);
    }
    await hold(game, false);
  }
  // Rozpočet na štarte vzletu (najdrahší záber): všetkých sedem typov letiska, malé a veľké lietadlo, dážď; potom sneh.
  const sweep = async (cities, planes, what) => {
    for (const from of cities) for (const plane of planes) {
      await startTakeoff(game, { from, plane });
      await game.pause(500);
      await measure(`${what} ${from} ${plane}`);
    }
  };
  if (wants('rozpocet')) {
    await sweep(['bts', 'rim', 'zur', 'sto', 'ast', 'dxb', 'sll'], ['zelene', 'cervene'], 'typ');
    await sweep(['lon', 'fin', 'mos'], ['zelene'], 'dážď');
  }
  if (wants('sneh')) {
    await game.goto({ let3d: '1', season: 'xmas' });
    await waitScene(game, 'Port');
    await game.run((R) => R.load());
    await run('sneh', { plane: 'zelene' }, { phases: ['start', 'rozbeh', 'oblak', 'let'] });
    await sweep(['bts', 'zur', 'ast'], ['zelene'], 'sneh');
  }
  if (worst.calls) ctx.log(`  najhoršie: ${worst.calls} vykreslení, ${worst.triangles} trojuholníkov`);
}
