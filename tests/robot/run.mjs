// Testovací robot: node tests/robot/run.mjs [--only=a,b] [--jobs=N] [--speed=N] [--seed=N] [--show] [--url=…] [--verbose]
// Pustí scenáre (scenarios.mjs) naraz, každý s vlastným prehliadačom, profilom a serverom, a vypíše tabuľku.
// Bez závislostí (Node ≥ 22). Hru nemení. Návratový kód: 0 = všetko OK, 1 = chyba.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './server.mjs';
import { createBrowser } from './cdp.mjs';
import { openGame } from './game.mjs';
import { SCENARIOS } from './scenarios.mjs';
import { LoadFail } from './netfail.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const OUT = join(HERE, 'out');
const DEFAULT_SPEED = 4;
const DEFAULT_JOBS = 4;

function options(argv) {
  const o = { speed: DEFAULT_SPEED, jobs: DEFAULT_JOBS, seed: Math.floor(Math.random() * 1e9), only: null, show: false, url: null, verbose: false };
  for (const arg of argv) {
    const [key, ...rest] = arg.split('=');
    const value = rest.join('=');
    if (key === '--speed' && Number(value) >= 1 && Number(value) <= 16) o.speed = Number(value);
    else if (key === '--jobs' && /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 14) o.jobs = Number(value);
    else if (key === '--seed' && /^\d+$/.test(value)) o.seed = Number(value);
    else if (key === '--only' && value) o.only = value.split(',');
    else if (key === '--show' && !value) o.show = true;
    else if (key === '--verbose' && !value) o.verbose = true;
    else if (key === '--url' && value) o.url = value;
    else throw new Error(`neznáma voľba "${arg}" (--only=a,b, --jobs=1..14, --speed=1..16, --seed=N, --show, --url=…, --verbose)`);
  }
  const names = SCENARIOS.map((s) => s.name);
  const bad = (o.only || []).filter((n) => !names.includes(n));
  if (bad.length) throw new Error(`neznámy scenár "${bad.join(', ')}" (${names.join(', ')})`);
  return o;
}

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
  let failed = 0, game = null, server = null, failure = null, thrown = null;
  const browser = createBrowser({ show: opt.show });
  const cleanup = async () => { await browser.close(); if (server) server.close(); };
  open.add(cleanup);
  try {
    if (!opt.url) server = await startServer(ROOT, sc.server && { ...sc.server });
    await browser.start();
    game = await openGame(browser, {
      url: opt.url || server.url, own: !opt.url, seed: opt.seed, speed: opt.speed, save: sc.save, season: sc.season, sw: sc.sw, query: sc.query, store: sc.store, block: sc.block,
    });
    const ctx = {
      log, server, entries: {}, gameSec: 0, realSec: 0, rng: random(opt.seed),
      check(ok, text) { if (!ok) failed++; log(`  ${ok ? 'OK   ' : 'CHYBA'} ${text}`); },
    };
    await sc.run(game, ctx);
    if (failed) failure = `neprešlo kontrol: ${failed}`;
    else if (game.problems.length) failure = 'scenár prešiel, ale hra hlásila chyby';
  } catch (e) {
    thrown = e;
    failure = e.scene ? `v scéne ${e.scene}: ${e.message}` : e.stack || e.message;
  }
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
  return { name: sc.name, ok: !failure, failure, outage, lines, sec: (Date.now() - started) / 1000 };
}

async function main() {
  const opt = options(process.argv.slice(2));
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

  const list = SCENARIOS.filter((s) => !opt.only || opt.only.includes(s.name)).sort((a, b) => b.weight - a.weight);
  const jobs = Math.min(opt.jobs, list.length);
  console.log(`Robot: ${list.length} scenárov, naraz ${jobs}, rýchlosť ${opt.speed}×, seed ${opt.seed}${opt.url ? `, ${opt.url}` : ''}`);

  const results = [];
  let next = 0;
  const worker = async () => {
    while (next < list.length && !stopping) {
      const sc = list[next++];
      let r = await runScenario(sc, opt);
      if (r.outage && !stopping) {   // jediné opakovanie: nový prehliadač aj server, rovnaký seed
        const first = r;
        console.log(`\n[výpadok] ${sc.name}: ${first.failure} → opakujem`);
        r = await runScenario(sc, opt);
        r = { ...r, retried: true, sec: r.sec + first.sec, lines: [...first.lines, '  --- opakovanie ---', ...r.lines] };
      }
      if (stopping) return;
      results.push(r);
      console.log(`\n[${status(r)}] ${r.name} (${r.sec.toFixed(1)} s)`);
      if (!r.ok || r.retried || opt.only || opt.verbose) r.lines.forEach((l) => console.log(l));
    }
  };
  await Promise.all(Array.from({ length: jobs }, worker));
  if (stopping) return;   // prerušenie: upratanie a kód 1 rieši abort()

  const order = SCENARIOS.map((s) => s.name);
  results.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
  const width = Math.max(10, ...results.map((r) => status(r).length + 2));
  console.log(`\n${'Scenár'.padEnd(18)}${'Výsledok'.padEnd(width)}Čas`);
  results.forEach((r) => console.log(`${r.name.padEnd(18)}${status(r).padEnd(width)}${r.sec.toFixed(1)} s`));
  const bad = results.filter((r) => !r.ok).length;
  const again = results.filter((r) => r.retried).length;
  console.log(`${bad ? `NEPREŠLO: ${bad} z ${results.length}` : `OK: ${results.length} z ${results.length}`}, spolu ${((Date.now() - started) / 1000).toFixed(1)} s, --jobs=${jobs}${again ? `, opakované pre sieť: ${again}` : ''}`);
  process.exitCode = bad ? 1 : 0;
}

main().catch((e) => { console.error(e.message); process.exitCode = 1; });
