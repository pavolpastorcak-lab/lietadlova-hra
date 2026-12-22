// Testovací robot: node tests/robot/run.mjs [--speed=N] [--seed=N] [--show] [--url=…]
// Spustí hru v Chrome bez okna, odohrá celý let skutočnými dotykmi a povie OK alebo kde sa zasekol.
// Bez závislostí (Node ≥ 22). Hru nemení. Návratový kód: 0 = OK, 1 = chyba.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './server.mjs';
import { createBrowser } from './cdp.mjs';
import { openGame } from './game.mjs';
import { playFlight, checkFlight } from './flight.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const OUT = join(HERE, 'out');
const DEFAULT_SPEED = 4;

// Scenár: odkiaľ, kam a s akým save začať (null = úplne nová hra).
// Londýn je 1320 km, nové lietadlo doletí 900 km: pripravený save má dolet 1500 km a plnú nádrž.
const SCENARIO = {
  name: 'bts-lon', from: 'bts', to: 'lon',
  save: {
    saveVersion: 5, coins: 0, planes: { zelene: { capacity: 0, range: 3, engine: 0 } }, activePlane: 'zelene',
    owned: ['zelene'], location: 'bts', fuel: 1500, unlocked: ['bts', 'lon'], bestStars: {},
  },
};

function options(argv) {
  const o = { speed: DEFAULT_SPEED, seed: Math.floor(Math.random() * 1e9), show: false, url: null };
  for (const arg of argv) {
    const [key, ...rest] = arg.split('=');
    const value = rest.join('=');
    if (key === '--speed' && Number(value) >= 1 && Number(value) <= 16) o.speed = Number(value);
    else if (key === '--seed' && /^\d+$/.test(value)) o.seed = Number(value);
    else if (key === '--show' && !value) o.show = true;
    else if (key === '--url' && value) o.url = value;
    else throw new Error(`neznáma voľba "${arg}" (--speed=1..16, --seed=N, --show, --url=…)`);
  }
  return o;
}

const unique = (list) => [...new Set(list)];

async function main() {
  const opt = options(process.argv.slice(2));
  const sc = SCENARIO;
  const started = Date.now();
  let server = null, game = null;
  const browser = createBrowser({ show: opt.show });
  const cleanup = async () => { await browser.close(); if (server) server.close(); };

  // Profil a procesy sa upracú aj pri Ctrl+C a neošetrenej chybe.
  let stopping = false;
  const abort = (why) => {
    if (stopping) return;
    stopping = true;
    console.error(`\nPrerušené: ${why}`);
    cleanup().finally(() => process.exit(1));
  };
  ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'].forEach((s) => process.on(s, () => abort(s)));
  process.on('uncaughtException', (e) => abort(e.stack || e.message));
  process.on('unhandledRejection', (e) => abort((e && e.stack) || String(e)));

  let failure = null;
  try {
    if (!opt.url) server = await startServer(ROOT);
    const url = opt.url || server.url;
    const exe = await browser.start();
    console.log(`Robot: ${sc.from} → ${sc.to}, seed ${opt.seed}, rýchlosť ${opt.speed}×, ${exe.includes('msedge') ? 'Edge' : 'Chrome'}${opt.url ? `, ${opt.url}` : ''}`);
    game = await openGame(browser, { url, seed: opt.seed, speed: opt.speed, save: sc.save });
    const result = await playFlight(game, sc, (line) => console.log(line));
    console.log(`  spolu ${result.gameSec.toFixed(0)} s herného času za ${result.realSec.toFixed(0)} s (skutočné zrýchlenie ${(result.gameSec / result.realSec).toFixed(1)}×), vykresľovanie ${result.info.renderer === 2 ? 'WebGL' : 'Canvas'}`);
    console.log('Kontroly:');
    const checks = await checkFlight(game, sc, result);
    checks.forEach((c) => console.log(`  ${c.ok ? 'OK   ' : 'CHYBA'} ${c.text}`));
    const contexts = await game.run((R) => R.audio.map((c) => c.state));
    console.log(`  zvuk: AudioContext ${contexts.join(', ') || 'žiadny'}`);
    if (checks.some((c) => !c.ok)) failure = { scene: 'Map', message: 'kontroly po lete neprešli' };
    else if (game.problems.length) failure = { message: 'let prešiel, ale hra hlásila chyby' };
  } catch (e) {
    failure = { scene: e.scene, message: e.scene ? e.message : e.stack || e.message };
  }
  if (stopping) return;   // prerušenie: upratanie a kód 1 rieši abort()

  if (game) {
    unique(game.warnings).forEach((w) => console.log(`Varovanie: ${w}`));
    unique(game.problems).forEach((p) => console.log(`Problém: ${p}`));
  }
  if (failure) {
    console.log(`\nCHYBA${failure.scene ? ` v scéne ${failure.scene}` : ''}: ${failure.message}`);
    console.log(`Zopakuj: node tests/robot/run.mjs --seed=${opt.seed} --speed=${opt.speed}${opt.url ? ` --url=${opt.url}` : ''}`);
    if (game) {
      try {
        mkdirSync(OUT, { recursive: true });
        const file = join(OUT, `${sc.name}-${opt.seed}.png`);
        writeFileSync(file, await game.screenshot());
        console.log(`Snímka: ${relative(ROOT, file)}`);
      } catch (e) { console.log(`Snímku sa nepodarilo uložiť: ${e.message}`); }
    }
  }
  await cleanup();
  console.log(`${failure ? 'NEPREŠLO' : 'OK'} (${((Date.now() - started) / 1000).toFixed(1)} s)`);
  process.exitCode = failure ? 1 : 0;
}

main().catch((e) => { console.error(e.message); process.exitCode = 1; });
