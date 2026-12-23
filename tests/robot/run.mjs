// Testovací robot: node tests/robot/run.mjs [--only=a,b] [--jobs=N] [--speed=N] [--seed=N] [--show] [--url=…] [--verbose] [--limit=minúty]
// Bez závislostí (Node ≥ 22). Hru nemení. Návratový kód: 0 = všetko OK, 1 = chyba, 2 = prekročený limit celého behu.
// Tento proces je strážca: beh (runner.mjs) pustí ako dieťa s tým istým výstupom. Keď nedobehne do limitu (predvolene
// 10 minút, pri menšom --jobs alebo --speed úmerne viac), ukončí ho, uprace jeho prehliadače a profily a vypíše,
// čo sa zaseklo (aj do out/limit-<čas>.txt). Funguje aj vtedy, keď beh stojí celý.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import { limitMinutes, options } from './options.mjs';
import { JOURNAL_ENV, readJournal } from './journal.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const OUT = join(HERE, 'out');
const GRACE_MS = 30000;      // po Ctrl+C má beh toľko času upratať sám
const DEADMAN_MS = 90000;    // poistka: ak by sa zaseklo aj upratovanie alebo výpis strážcu
const SILENT_SEC = 20;       // beh sa ozýva každé 2 s; dlhšie ticho = stál celý proces

// Ukončí proces aj s potomkami. Len podľa PID vlastných procesov, nikdy podľa mena.
function killTree(pid) {
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', timeout: 20000 });
  else try { process.kill(pid, 'SIGKILL'); } catch { /* už skončil */ }
}

// Zmaže priečinok behu so všetkými profilmi (Windows drží súbory ešte chvíľu po skončení procesov).
function removeDir(dir) {
  try { rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); return true; } catch { return false; }
}

// Správa po limite: čo dobehlo, čo bežalo a ako dlho, čo sa nezačalo.
function report(events, minutes, now) {
  const run = events.find((e) => e.type === 'run');
  const done = new Map(), running = new Map();
  let heard = null;
  for (const e of events) {
    if (e.type === 'start') running.set(e.name, e.t);
    if (e.type === 'end') { running.delete(e.name); done.set(e.name, e); }
    if (['run', 'alive', 'start', 'end'].includes(e.type)) heard = e.t;
  }
  const lines = [`ROBOT PREKROČIL LIMIT ${+minutes.toFixed(2)} min a bol ukončený (kód 2).`];
  if (!run) return [...lines, 'Beh sa ani nezačal (žiadny záznam).'];
  lines.push(`seed ${run.seed}, --jobs=${run.jobs}, --speed=${run.speed}`, `Dobehli (${done.size} z ${run.names.length}):`);
  done.forEach((e, name) => lines.push(`  ${e.ok ? 'OK   ' : 'CHYBA'} ${name} (${e.sec.toFixed(1)} s)`));
  lines.push('Bežali:');
  running.forEach((t, name) => lines.push(`  ${name} (už ${((now - t) / 1000).toFixed(0)} s)`));
  const waiting = run.names.filter((n) => !done.has(n) && !running.has(n));
  lines.push(`Nespustené: ${waiting.length ? waiting.join(', ') : 'žiadne'}`);
  const silent = Math.max(0, now - heard) / 1000;
  lines.push(silent > SILENT_SEC
    ? `Beh sa naposledy ozval pred ${silent.toFixed(0)} s: stál CELÝ proces (zablokovaný alebo pozastavený).`
    : `Beh sa ozýval (naposledy pred ${silent.toFixed(0)} s): stáli len scenáre.`);
  return lines;
}

function watch(argv) {
  const opt = options(argv);
  const minutes = limitMinutes(opt);
  // Všetko dočasné (profily prehliadačov, priečinky zálohy, denník) vznikne v jednom priečinku tohto behu.
  const dir = mkdtempSync(join(tmpdir(), 'lietadla-robot-beh-'));
  const journal = join(dir, 'dennik.jsonl');
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(temp|tmp|tmpdir)$/i.test(k)));
  Object.assign(env, { TEMP: dir, TMP: dir, TMPDIR: dir, [JOURNAL_ENV]: journal });
  // Na Windows sa potomkovia (beh a jeho prehliadače) ukončia aj sami, keď ich rodič zomrie (Node ich drží v „job object").
  const child = spawn(process.execPath, [join(HERE, 'runner.mjs'), ...argv], { stdio: 'inherit', env });

  let ended = false, grace = null;
  // Vynútené ukončenie (limit alebo Ctrl+C bez odozvy). Poradie: ukončiť, upratať, zapísať, až potom vypísať.
  const force = (code, head) => {
    if (ended) return;
    ended = true;
    new Worker(`setTimeout(() => process.kill(process.pid), ${DEADMAN_MS});`, { eval: true }).unref();
    const now = Date.now();
    killTree(child.pid);
    const lines = head(readJournal(journal), now);
    lines.push(`Upratané: beh (PID ${child.pid}) s potomkami; dočasný priečinok ${removeDir(dir) ? 'zmazaný' : `NEZMAZANÝ: ${dir}`}.`);
    if (code === 2) {
      try {
        mkdirSync(OUT, { recursive: true });
        const file = join(OUT, `limit-${new Date(now).toISOString().replace(/[:.]/g, '-')}.txt`);
        writeFileSync(file, `${lines.join('\n')}\n`);
        lines.push(`Správa: ${relative(ROOT, file)}`);
      } catch (e) { lines.push(`Správu sa nepodarilo uložiť: ${e.message}`); }
    }
    process.exitCode = code;
    process.stderr.write(`\n${lines.join('\n')}\n`, () => process.exit(code));
  };

  const timer = setTimeout(() => force(2, (events, now) => report(events, minutes, now)), minutes * 60000);
  // Ctrl+C z konzoly dostane aj beh a uprace sa sám; strážca naňho len počká.
  ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'].forEach((signal) => process.on(signal, () => {
    if (process.platform !== 'win32') child.kill(signal);
    grace ||= setTimeout(() => force(1, () => [`Prerušené (${signal}), beh neskončil do ${GRACE_MS / 1000} s.`]), GRACE_MS);
  }));

  const finish = (code) => {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    clearTimeout(grace);
    if (!removeDir(dir)) console.warn(`Pozor: dočasný priečinok sa nepodarilo zmazať: ${dir}`);
    process.exitCode = code;
  };
  child.on('error', (e) => { console.error(`Beh sa nepodarilo spustiť: ${e.message}`); finish(1); });
  child.on('exit', (code, signal) => {
    if (!ended && code !== 0 && code !== 1) console.error(`Beh skončil neočakávane (${signal || `kód ${code}`}).`);
    finish(code === 0 ? 0 : 1);
  });
}

try { watch(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; }
