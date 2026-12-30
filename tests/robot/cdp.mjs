// Spustenie Chrome (záložne Edge) s dočasným profilom a jednoduchý klient DevTools protokolu.
// Robot zatvára len proces, ktorý sám spustil (nikdy nie podľa mena: Paľo má Chrome otvorený).
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CALL_TIMEOUT_MS = 30000;
export const PROFILE_PREFIX = 'lietadla-robot-';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function findBrowser() {
  const pf = process.env.ProgramFiles || 'C:/Program Files';
  const pf86 = process.env['ProgramFiles(x86)'] || 'C:/Program Files (x86)';
  const local = process.env.LOCALAPPDATA || '';
  const list = [
    process.env.CHROME_PATH,
    join(pf, 'Google/Chrome/Application/chrome.exe'),
    join(pf86, 'Google/Chrome/Application/chrome.exe'),
    local && join(local, 'Google/Chrome/Application/chrome.exe'),
    join(pf86, 'Microsoft/Edge/Application/msedge.exe'),
    join(pf, 'Microsoft/Edge/Application/msedge.exe'),
    '/usr/bin/google-chrome', '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ];
  const found = list.find((p) => p && existsSync(p));
  if (!found) throw new Error('nenašiel som Chrome ani Edge (skús premennú CHROME_PATH)');
  return found;
}

// close() sa dá volať kedykoľvek (aj počas štartu, aj viackrát): zatvorí prehliadač a zmaže profil.
export function createBrowser({ show = false } = {}) {
  let proc = null, ws = null, profile = null, nextId = 0, closing = null;
  const pending = new Map();
  const listeners = [];

  const send = (method, params = {}, sessionId) => new Promise((done, fail) => {
    if (!ws || ws.readyState !== WebSocket.OPEN) { fail(new Error(`${method}: spojenie s prehliadačom nie je`)); return; }
    const id = ++nextId;
    const timer = setTimeout(() => { pending.delete(id); fail(new Error(`${method}: prehliadač neodpovedal do ${CALL_TIMEOUT_MS / 1000} s`)); }, CALL_TIMEOUT_MS);
    pending.set(id, { done, fail, timer, method });
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });

  const settle = (id, err, result) => {
    const p = pending.get(id);
    if (!p) return;
    pending.delete(id);
    clearTimeout(p.timer);
    if (err) p.fail(new Error(`${p.method}: ${err}`)); else p.done(result);
  };

  async function start() {
    if (closing) throw new Error('štart prerušený');
    const exe = findBrowser();
    profile = mkdtempSync(join(tmpdir(), PROFILE_PREFIX));
    const args = [
      `--user-data-dir=${profile}`, '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check',
      '--disable-extensions', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--window-size=1280,800',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
      // Veci na pozadí, ktoré hra nepotrebuje, len berú procesor pri štarte (6 prehliadačov naraz ho má na strope).
      '--disable-background-networking', '--disable-component-update', '--disable-sync', '--no-pings', '--disable-default-apps',
      // Jeden zoznam (Chrome berie len posledný prepínač). Bez BackForwardCache prehliadač po obnovení stránky
      // (dva prsty, potom reload) neposiela dotyky: letisko --url padá.
      '--disable-features=CalculateNativeWinOcclusion,Translate,OptimizationHints,MediaRouter,BackForwardCache',
      ...(show ? [] : ['--headless=new']), 'about:blank',
    ];
    proc = spawn(exe, args, { stdio: 'ignore' });
    let spawnError = null;
    proc.on('error', (e) => { spawnError = e; });

    const portFile = join(profile, 'DevToolsActivePort');
    let lines = null;
    for (let i = 0; i < 200 && !lines; i++) {
      if (spawnError) throw spawnError;
      if (proc.exitCode !== null) throw new Error(`prehliadač hneď skončil (kód ${proc.exitCode})`);
      try {
        const l = readFileSync(portFile, 'utf8').split('\n');
        if (l.length >= 2 && l[0] && l[1]) lines = l;
      } catch { /* súbor ešte nie je */ }
      if (!lines) await sleep(100);
    }
    if (!lines) throw new Error('prehliadač neotvoril ladiaci port do 20 s');

    ws = new WebSocket(`ws://127.0.0.1:${lines[0].trim()}${lines[1].trim()}`);
    ws.addEventListener('message', (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id) settle(m.id, m.error && m.error.message, m.result);
      else listeners.forEach((fn) => fn(m.method, m.params, m.sessionId));
    });
    ws.addEventListener('close', () => { [...pending.keys()].forEach((id) => settle(id, 'spojenie sa zavrelo')); });
    await new Promise((done, fail) => {
      ws.addEventListener('open', done, { once: true });
      ws.addEventListener('error', () => fail(new Error('nepodarilo sa pripojiť na prehliadač')), { once: true });
    });
    return exe;
  }

  const exited = (ms) => new Promise((done) => {
    if (!proc || proc.exitCode !== null || proc.signalCode !== null || !proc.pid) { done(true); return; }
    const t = setTimeout(() => done(false), ms);
    proc.once('exit', () => { clearTimeout(t); done(true); });
  });

  async function shutdown() {
    const connected = !!ws && ws.readyState === WebSocket.OPEN;
    if (connected) await Promise.race([send('Browser.close').catch(() => {}), sleep(3000)]);
    if (!(await exited(connected ? 5000 : 0))) {   // neposlúchol alebo ešte štartuje: ukonči len vlastný strom procesov
      if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
      else proc.kill('SIGKILL');
      await exited(5000);
    }
    if (ws) ws.close();
    if (!profile) return;
    // Windows drží súbory profilu ešte chvíľu po skončení procesu.
    for (let i = 0; i < 20; i++) {
      try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); return; } catch { await sleep(300); }
    }
    console.warn(`Pozor: dočasný profil sa nepodarilo zmazať: ${profile}`);
  }

  return {
    start, send,
    on(fn) { listeners.push(fn); },
    close() { closing ||= shutdown(); return closing; },
  };
}
