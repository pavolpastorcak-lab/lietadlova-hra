// node tests/precache.test.mjs
// PRECACHE v sw.js: každý súbor existuje (aj veľkosťou písmen) a nechýba žiadny kód, dáta ani sprite z dát.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(ROOT, path), 'utf8');

const block = read('sw.js').match(/const PRECACHE = \[([\s\S]*?)\n\];/);
const listed = [...block[1].matchAll(/'([^']+)'/g)].map((m) => m[1].replace(/^\.\//, ''));
const precache = new Set(listed);

// Presná zhoda veľkosti písmen: na Windows by existsSync prešiel aj pri zlej, na serveri nie.
function exact(path) {
  let dir = ROOT;
  for (const part of path.split('/')) {
    if (!existsSync(dir) || !readdirSync(dir).includes(part)) return false;
    dir = join(dir, part);
  }
  return true;
}

const walk = (dir, ext) => readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (
  e.isDirectory() ? walk(`${dir}/${e.name}`, ext) : e.name.endsWith(ext) ? [`${dir}/${e.name}`] : []
));

// Sprity podľa tej istej cesty ako hra: data.collect → queueSprites a queuePlaneSprites (vianočné vždy).
async function spritePaths() {
  globalThis.location = { search: '?season=xmas' };
  const data = await import('../src/systems/data.js');
  const sprites = await import('../src/systems/sprites.js');
  const paths = [];
  const scene = {
    cache: { json: { get: (key) => JSON.parse(read(`data/${key}.json`)) } },
    textures: { exists: () => false },
    load: { image: (key, path) => paths.push(path) },
  };
  data.collect(scene);
  sprites.queueSprites(scene);
  sprites.queuePlaneSprites(scene, data.get('planes'));
  return [...new Set(paths.map((p) => p.replace(/^\.\//, '')))];
}

const manifest = JSON.parse(read('manifest.json'));
const sprites = await spritePaths();
const needed = [
  'index.html', 'manifest.json', 'vendor/phaser.min.js', ...walk('vendor/three', '.js'),
  ...manifest.icons.map((i) => i.src.replace(/^\.\//, '')),
  ...walk('src', '.js'), ...walk('data', '.json'), ...sprites,
];

const problems = [
  ...listed.filter((p, i) => listed.indexOf(p) !== i).map((p) => `v PRECACHE dvakrát (inštalácia by zlyhala): ${p}`),
  ...listed.filter((p) => p && !exact(p)).map((p) => `v PRECACHE, ale súbor neexistuje: ${p}`),
  ...needed.filter((p) => !precache.has(p)).map((p) => `chýba v PRECACHE: ${p}`),
];

if (sprites.length < 100) problems.push(`podozrivo málo spritov z dát: ${sprites.length}`);
if (problems.length) {
  problems.forEach((p) => console.error(`CHYBA ${p}`));
  process.exitCode = 1;
} else {
  console.log(`OK: PRECACHE má ${listed.length} položiek, všetky existujú; kód, dáta a ${sprites.length} spritov z dát sú v ňom.`);
}
