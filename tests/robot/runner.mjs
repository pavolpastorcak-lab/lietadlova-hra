// Samotný beh robota (púšťa ho strážca run.mjs): scenáre (scenarios.mjs) naraz, každý s vlastným prehliadačom,
// profilom a serverom, a tabuľka. Scenár, ktorý neskončí v limite, je CHYBA a ostatné dobehnú.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './server.mjs';
import { createBrowser } from './cdp.mjs';
import { openGame } from './game.mjs';
import { SCENARIOS } from './scenarios.mjs';
import { LoadFail } from './netfail.mjs';
import { DEFAULT_SPEED, options } from './options.mjs';
import { note } from './journal.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const OUT = join(HERE, 'out');
const SCENARIO_LIMIT_SEC = 300;   // jeden pokus pri rýchlosti 4×; najdlhšie scenáre trvajú sami asi 1,5 minúty
const ALIVE_MS = 2000;

// Len na skúšanie stráženia: ROBOT_TEST=visi:<scenár> (nikdy neskončí) alebo blok:<scenár> (zablokuje celý proces),
// ROBOT_TEST_SEC = kratší limit na scenár.
const [testKind, testName] = (process.env.ROBOT_TEST || '').split(':');
const STUCK = {
  visi: () => new Promise(() => {}),
  blok: () => new Promise((r) => setTimeout(r, 5000)).then(() => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0)),
};

// Generátor náhody pre náhodné ťukanie (mulberry32), rovnaký seed = rovnaké ťuky.
function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const unique = (list) => [...new Set(list)];
const REPEATED = ' (opakované: sieť Windows)';
const status = (r) => `${r.ok ? 'OK' : 'CHYBA'}${r.retried ? REPEATED : ''}`;
const open = new Set();   // upratanie rozbehnutých scenárov (prehliadač + server)

// Jeden pokus o scenár. outage = skončil len na výpadku siete Windows a smie sa zopakovať.
async function runScenario(sc, opt) {
  const started = Date.now();
  const lines = [];
  const log = (line) => lines.push(line);
  let failed = 0, game = null, server = null, failure = null, thrown = null, hung = false;
  const browser = createBrowser({ show: opt.show });
  const cleanup = async () => { await browser.close(); if (server) server.close(); };
  open.add(cleanup);
  const play = async () => {
    if (!opt.url) server = await startServer(ROOT, sc.server && { ...sc.server });
    await browser.start();
    game = await openGame(browser, {
      url: opt.url || server.url, own: !opt.url, seed: opt.seed, speed: sc.speed || opt.speed, save: sc.save, season: sc.season, sw: sc.sw, query: sc.query, store: sc.store, block: sc.block,
    });
    game.short = !!sc.short;   // krátke lety (playFlight.mjs)
    const ctx = {
      log, server, entries: {}, gameSec: 0, realSec: 0, rng: random(opt.seed),
      check(ok, text) { if (!ok) failed++; log(`  ${ok ? 'OK   ' : 'CHYBA'} ${text}`); },
    };
    await ((sc.name === testName && STUCK[testKind]) || sc.run)(game, ctx);
  };
  const limit = Number(process.env.ROBOT_TEST_SEC) || (sc.limitSec || SCENARIO_LIMIT_SEC) * Math.max(1, DEFAULT_SPEED / opt.speed);
  let timer;
  const late = new Promise((_, fail) => {
    timer = setTimeout(() => { hung = true; fail(new Error(`scenár neskončil do ${limit} s (limit na scenár)`)); }, limit * 1000);
  });
  try {
    await Promise.race([play(), late]);   // opustený play() spadne na zavretom prehliadači, race jeho chybu prevezme
    // expect = chyba v konzole, ktorú scenár sám vyvoláva (staré odbavenie cez nenačítané dáta haly).
    if (sc.expect) for (let i = game.problems.length - 1; i >= 0; i--) if (game.problems[i].includes(sc.expect)) game.problems.splice(i, 1);
    if (failed) failure = `neprešlo kontrol: ${failed}`;
    else if (game.problems.length) failure = 'scenár prešiel, ale hra hlásila chyby';
  } catch (e) {
    thrown = e;
    failure = hung ? e.message : e.scene ? `v scéne ${e.scene}: ${e.message}` : e.stack || e.message;
  }
  clearTimeout(timer);
  // Zlyhané načítanie je príčina: má prednosť pred tým, čo spadlo po ňom.
  const fatal = (game && game.fatal) || (thrown instanceof LoadFail ? thrown : null);
  if (fatal) failure = fatal.message;
  const outage = !!fatal && fatal.outage && fatal.clean !== false && !failed;
  if (game) {
    unique(game.warnings).forEach((w) => log(`  Varovanie: ${w}`));
    unique(game.problems).forEach((p) => log(`  Problém: ${p}`));
  }
  if (failure) {
    log(`  CHYBA ${failure}`);
    log(`  Zopakuj: node tests/robot/run.mjs --only=${sc.name} --seed=${opt.seed} --speed=${opt.speed}${opt.url ? ` --url=${opt.url}` : ''}`);
    if (game && !outage) {
      try {
        mkdirSync(OUT, { recursive: true });
        const file = join(OUT, `${sc.name}-${opt.seed}.png`);
        writeFileSync(file, await game.screenshot());
        log(`  Snímka: ${relative(ROOT, file)}`);
      } catch (e) { log(`  Snímku sa nepodarilo uložiť: ${e.message}`); }
    }
  }
  await cleanup();
  open.delete(cleanup);
  return { name: sc.name, ok: !failure, failure, outage, hung, lines, sec: (Date.now() - started) / 1000 };
}

async function main() {
  const opt = options(process.argv.slice(2));
  const names = SCENARIOS.map((s) => s.name);
  const unknown = (opt.only || []).filter((n) => !names.includes(n));
  if (unknown.length) throw new Error(`neznámy scenár "${unknown.join(', ')}" (${names.join(', ')})`);
  const started = Date.now();

  // Profily a procesy sa upracú aj pri Ctrl+C a neošetrenej chybe.
  let stopping = false;
  const abort = (why) => {
    if (stopping) return;
    stopping = true;
    console.error(`\nPrerušené: ${why}`);
    Promise.allSettled([...open].map((c) => c())).finally(() => process.exit(1));
  };
  ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'].forEach((s) => process.on(s, () => abort(s)));
  process.on('uncaughtException', (e) => abort(e.stack || e.message));
  process.on('unhandledRejection', (e) => abort((e && e.stack) || String(e)));

  // Pravidelné „žijem": strážca podľa neho rozlíši zaseknuté scenáre od zaseknutého procesu.
  setInterval(() => note('alive'), ALIVE_MS).unref();

  const list = SCENARIOS.filter((s) => (opt.only ? opt.only.includes(s.name) : !s.byName && (!s.manual || process.env.ROBOT_SHOTS))).sort((a, b) => b.weight - a.weight);
  const jobs = Math.min(opt.jobs, list.length);
  console.log(`Robot: ${list.length} scenárov, naraz ${jobs}, rýchlosť ${opt.speed}×, seed ${opt.seed}${opt.url ? `, ${opt.url}` : ''}`);
  note('run', { seed: opt.seed, jobs, speed: opt.speed, names: list.map((s) => s.name) });

  const results = [];
  let next = 0;
  // alone = scenár, ktorý meria skutočný čas: beží až po ostatných a sám.
  const queue = list.filter((s) => !s.alone);
  const take = async (sc) => {
    note('start', { name: sc.name });
    let r = await runScenario(sc, opt);
    if (r.outage && !stopping) {   // jediné opakovanie: nový prehliadač aj server, rovnaký seed
      const first = r;
      console.log(`\n[výpadok] ${sc.name}: ${first.failure} → opakujem`);
      r = await runScenario(sc, opt);
      r = { ...r, retried: true, hung: r.hung || first.hung, sec: r.sec + first.sec, lines: [...first.lines, '  --- opakovanie ---', ...r.lines] };
    }
    if (stopping) return;
    results.push(r);
    note('end', { name: sc.name, ok: r.ok, sec: r.sec });
    console.log(`\n[${status(r)}] ${r.name} (${r.sec.toFixed(1)} s)`);
    if (!r.ok || r.retried || opt.only || opt.verbose) r.lines.forEach((l) => console.log(l));
  };
  const worker = async () => { while (next < queue.length && !stopping) await take(queue[next++]); };
  await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, worker));
  for (const sc of list.filter((s) => s.alone)) if (!stopping) await take(sc);
  if (stopping) return;   // prerušenie: upratanie a kód 1 rieši abort()

  results.sort((a, b) => names.indexOf(a.name) - names.indexOf(b.name));
  const width = Math.max(10, ...results.map((r) => status(r).length + 2));
  console.log(`\n${'Scenár'.padEnd(18)}${'Výsledok'.padEnd(width)}Čas`);
  results.forEach((r) => console.log(`${r.name.padEnd(18)}${status(r).padEnd(width)}${r.sec.toFixed(1)} s`));
  const bad = results.filter((r) => !r.ok).length;
  const again = results.filter((r) => r.retried).length;
  console.log(`${bad ? `NEPREŠLO: ${bad} z ${results.length}` : `OK: ${results.length} z ${results.length}`}, spolu ${((Date.now() - started) / 1000).toFixed(1)} s, --jobs=${jobs}${again ? `, opakované pre sieť: ${again}` : ''}`);
  process.exitCode = bad ? 1 : 0;
  // Po zaseknutom scenári mohli ostať jeho časovače, proces by inak neskončil.
  if (results.some((r) => r.hung)) process.stdout.write('', () => process.exit());
}

main().catch((e) => { console.error(e.message); process.exitCode = 1; });
