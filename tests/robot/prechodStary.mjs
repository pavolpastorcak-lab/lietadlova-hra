// Spoločné ruky pre prechod zo zverejnenej verzie: jej strom z gitu (do dočasného priečinka behu), jej vlastný
// robot (ovláda stránky v66, dnešný drive.mjs importuje moduly, ktoré tam nie sú), service worker a porovnanie save.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { until, waitScene } from './drive.mjs';
import { PROBE } from './game.mjs';
import { readVoice } from '../voiceFiles.mjs';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const OLD_COMMIT = '3c2fe07';          // origin/master = zverejnená v66
export const OLD_CACHE = 'lietadla-v66';
export const NEW_CACHE = `lietadla-${/CACHE_VERSION = '([^']+)'/.exec(readFileSync(join(ROOT, 'sw.js'), 'utf8'))[1]}`;
const HELD = '/assets/icons/icon-512.png';    // súbor z PRECACHE: kým ho server drží, nová verzia sa nenainštaluje
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function run(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`${cmd}: ${r.stderr || r.error}`);
}

const trees = new Map();
/** Strom staršej verzie z gitu (predvolene zverejnenej) v dočasnom priečinku. */
export function oldTree(commit = OLD_COMMIT) {
  if (trees.has(commit)) return trees.get(commit);
  const dir = mkdtempSync(join(tmpdir(), `lietadla-${commit}-`));   // TEMP behu, maže ho strážca
  const tar = join(dir, 'strom.tar');
  run('git', ['-C', ROOT, 'archive', '--format=tar', '-o', tar, commit,
    'index.html', 'manifest.json', 'sw.js', 'src', 'data', 'assets', 'vendor', 'proto3d', 'tests']);
  // GNU tar z Gitu by „C:" bral ako vzdialený počítač.
  run(process.platform === 'win32' ? join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar', ['-xf', tar, '-C', dir]);
  rmSync(tar);
  trees.set(commit, dir);
  return dir;
}

/** Modul robota zo zverejnenej verzie. */
export const old = (name) => import(pathToFileURL(join(oldTree(), 'tests', 'robot', name)).href);

/** Server, ktorý začína so starou verziou (ako ostrá adresa: max-age=600). */
export const oldServer = { cacheControl: 'max-age=600', get root() { return oldTree(); } };

export const cacheNames = (game) => game.run(async () => (await caches.keys()).sort());
export const version = (game) => game.run(async (R) => { await R.load(); return R.mods.save.SAVE_VERSION; });

export const settled = (game, what = 'service worker nie je v pokoji') => until(game, async () => {
  const reg = await navigator.serviceWorker.getRegistration();
  return !!(reg && reg.active && reg.active.state === 'activated' && !reg.installing && !reg.waiting && navigator.serviceWorker.controller);
}, null, what, 120000);

// Len na overenie, že kontroly chytajú chybu: PRECHOD_ROZBI=save (nová verzia zahodí mince) alebo zvuk (jeden hlas
// sa stiahne poškodený; nestiahnutý by od v95 inštaláciu zhodil).
function sabotage(live) {
  const what = process.env.PRECHOD_ROZBI;
  if (what === 'save') {
    live.rewrite = (path, body) => (path === '/src/systems/save.js' ? String(body).replace('out.build = cleanBuild(out.build);', '$&\n  out.coins = 0;') : body);
  }
  if (what === 'zvuk') live.rewrite = (path, body) => (path.endsWith('/voice/sk/st_gate.mp3') ? Buffer.concat([body, Buffer.from('x')]) : body);
}

/** Prepne server na dnešnú verziu a podrží jej inštaláciu. release() ju pustí. */
export function switchToNew(server) {
  let open, asked = false;
  sabotage(server.live);
  const gate = new Promise((r) => { open = r; });
  server.live.root = ROOT;
  server.live.hold = (path) => {
    if (path !== HELD) return null;
    asked = true;
    return gate;
  };
  return {
    async waitHeld() {
      for (let i = 0; i < 1200 && !asked; i++) await sleep(50);
      if (!asked) throw new Error('prehliadač nezačal inštalovať novú verziu');
    },
    release() { server.live.hold = null; open(); },
  };
}

/** Počká, kým nová verzia prevezme cache (stará cache hry zmizne). */
export async function takeover(game) {
  await until(game, async (R, want) => {
    const names = (await caches.keys()).filter((k) => k.startsWith('lietadla-'));
    return names.length === 1 && names[0] === want;
  }, NEW_CACHE, 'nová verzia neprevzala cache', 150000);
  await settled(game, 'nová verzia sa neaktivovala');
}

/** Obnoví stránku, počká na letisko a vráti verziu save kódu, ktorý sa naozaj spustil. */
export async function openPort(game, q = {}) {
  await game.goto(q);
  await waitScene(game, 'Port');
  await game.pause(600);
  return version(game);
}

/** Surový obsah localStorage (nie pamäť hry). */
export const storage = (game) => game.run(() => Object.fromEntries(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));
export const saved = (store) => JSON.parse(store['lietadla.save']);

const parse = (v) => { try { return JSON.parse(v); } catch { return v; } };
const isObj = (v) => !!v && typeof v === 'object';
/** Všetky rozdiely dvoch hodnôt: ['cesta: pred → po']. Reťazce s JSON sa porovnajú po poliach. */
export function diff(a, b, path = '') {
  const x = typeof a === 'string' ? parse(a) : a, y = typeof b === 'string' ? parse(b) : b;
  if (isObj(x) && isObj(y)) {
    return [...new Set([...Object.keys(x), ...Object.keys(y)])].sort().flatMap((k) => diff(x[k], y[k], path ? `${path}.${k}` : k));
  }
  const show = (v) => (v === undefined ? '(nie je)' : JSON.stringify(v));
  return JSON.stringify(x) === JSON.stringify(y) ? [] : [`${path}: ${show(x)} → ${show(y)}`];
}

// Prázdny záznam hydroplánu (pribudne pri načítaní) nie je strata ani zmena postupu.
export const bezHydro = (planes) => Object.fromEntries(Object.entries(planes).filter(([id, p]) => id !== 'hydro' || p.capacity || p.range || p.engine));

// Jediné rozdiely, ktoré smie urobiť prechod save 6 → 12, a prečo.
const EMPTY_BUILD = { open: {}, got: {}, spots: {} };
export const MIGRATION = {
  'saveVersion': 'verzia save 6 → 12',
  'terminal': 'nový stupeň terminálu (K2) začína na 0',
  'album': 'nový album suvenírov (S1) začína prázdny',
  'pilot': 'nová úroveň pilota (S2) začína od nuly',
  'decor': 'nové ozdoby (S2) začínajú prázdne',
  'build': 'nové stavby (S3) začínajú prázdne',
};
/** Porovná celé úložisko pred a po prechode. Vypíše rozdiely s dôvodom, neznámy rozdiel je chyba. */
export function checkMigration(ctx, before, after, what = 'prechod') {
  const changed = diff(before, after);
  let unknown = 0;
  for (const line of changed) {
    const key = /^lietadla\.save\.(\w+)/.exec(line)?.[1];
    // Počítadlo času hry smie len rásť (hra medzi oboma odčítaniami bežala); počet letov sa meniť nesmie.
    const sec = /^lietadla\.stats\.(?:days\.[\d-]+|total)\.sec: (\d+) → (\d+)$/.exec(line);
    const counter = /^lietadla\.stats\.(checks|roads): \(nie je\) → 0$/.test(line);
    const hydro = /^lietadla\.save\.planes\.hydro: \(nie je\) → \{"capacity":0,"range":0,"engine":0\}$/.test(line);
    const why = sec && +sec[2] >= +sec[1] ? 'čas hrania beží ďalej' : counter ? 'nové počítadlo prehľadu začína od nuly'
      : hydro ? 'nové lietadlo (hydroplán) začína bez vylepšení' : key && MIGRATION[key];
    if (!why) unknown++;
    ctx.log(`    ${why ? 'rozdiel' : 'NEČAKANÝ ROZDIEL'} ${line}${why ? ` (${why})` : ''}`);
  }
  const s = saved(after);
  ctx.check(!unknown, `${what}: celé úložisko porovnané, ${changed.length} rozdielov, z toho neznámych ${unknown}`);
  ctx.check(s.saveVersion === 12 && s.terminal === 0 && diff(s.album, { visits: {}, kept: {} }).length === 0 && diff(s.pilot, { level: 0, step: 0 }).length === 0
    && diff(s.decor, {}).length === 0 && diff(s.build, EMPTY_BUILD).length === 0,
    `${what}: save verzie ${s.saveVersion}, album, úroveň, ozdoby a stavby od nuly`);
  ctx.check(!after['lietadla.save.bak'], `${what}: žiadny poškodený save v .bak`);
}

const sha = (buffer) => createHash('sha256').update(buffer).digest('hex');
/** Každý súbor z data/voice/ je v cache novej verzie a bajtovo sedí so stromom. Vráti { total, missing, different }. */
export async function voiceCache(game, cacheName = NEW_CACHE) {
  const files = Object.values(readVoice()).map((v) => v.file);
  const inCache = await game.run(async (R, a) => {
    const c = await caches.open(a.cacheName);
    const out = {};
    for (const f of a.files) {
      const hit = await c.match(`./assets/audio/${f}`);
      if (!hit) continue;
      const hash = await crypto.subtle.digest('SHA-256', await hit.arrayBuffer());
      out[f] = [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    return out;
  }, { cacheName, files });
  const missing = files.filter((f) => !inCache[f]);
  const different = files.filter((f) => inCache[f] && inCache[f] !== sha(readFileSync(join(ROOT, 'assets', 'audio', f))));
  return { total: files.length, unique: new Set(files).size, missing, different };
}

/** Zastaví server a overí, že sieť je naozaj preč. */
export async function goOffline(game, ctx) {
  ctx.server.close();
  const dead = await game.run(async (R, path) => { try { await fetch(path, { cache: 'no-store' }); return false; } catch { return true; } }, `./${PROBE}${Date.now()}`);
  ctx.check(dead, 'sieť je preč (server zastavený)');
}
