// Jedna stránka s hrou: otvorenie, zber chýb, čítanie stavu a skutočné dotyky (Input.dispatchTouchEvent).
import { pageSetup } from './inject.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const AUDIO_404 = /\/assets\/audio\/[^?]*\.mp3(\?|$)/;   // chýbajúci mp3 = ticho, hra to dovoľuje

export async function openGame(browser, { url, seed, speed, save }) {
  const { targetInfos } = await browser.send('Target.getTargets');
  const target = targetInfos.find((t) => t.type === 'page');
  const targetId = target ? target.targetId : (await browser.send('Target.createTarget', { url: 'about:blank' })).targetId;
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => browser.send(method, params, sessionId);

  const problems = [];   // zlyhania: výnimky, console.error, zlé odpovede
  const warnings = [];   // chýbajúce mp3
  const requests = new Map();
  const badFile = (u, why) => {
    if (AUDIO_404.test(u) && why === '404') warnings.push(`chýba zvuk: ${u}`);
    else problems.push(`${why}: ${u}`);
  };
  browser.on((method, p, sid) => {
    if (sid !== sessionId) return;
    if (method === 'Runtime.exceptionThrown') {
      const d = p.exceptionDetails;
      problems.push(`výnimka: ${(d.exception && d.exception.description) || d.text}`);
    } else if (method === 'Runtime.consoleAPICalled' && (p.type === 'error' || p.type === 'assert')) {
      problems.push(`console.${p.type}: ${p.args.map((x) => x.description ?? x.value).join(' ')}`);
    } else if (method === 'Log.entryAdded' && p.entry.level === 'error' && p.entry.source !== 'network') {
      problems.push(`chyba prehliadača: ${p.entry.text} ${p.entry.url || ''}`);
    } else if (method === 'Network.requestWillBeSent') {
      requests.set(p.requestId, p.request.url);
    } else if (method === 'Network.responseReceived' && p.response.status >= 400) {
      badFile(p.response.url, String(p.response.status));
    } else if (method === 'Network.loadingFailed' && !p.canceled) {
      badFile(requests.get(p.requestId) || '?', `sieťová chyba ${p.errorText}`);
    }
  });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Network.enable');
  await send('Network.setBypassServiceWorker', { bypass: true });   // testuje sa aktuálny kód, offline rieši T1b
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${pageSetup})(${JSON.stringify({ seed, speed, save })});` });
  const nav = await send('Page.navigate', { url });
  if (nav.errorText) throw new Error(`stránka sa nenačítala: ${nav.errorText} (${url})`);

  // Spustí funkciu v stránke: fn(robot, arg). Výsledok musí ísť do JSON.
  async function run(fn, arg) {
    const r = await send('Runtime.evaluate', {
      expression: `(${fn})(window.__robot, ${JSON.stringify(arg ?? null)})`, awaitPromise: true, returnByValue: true,
    });
    if (r.exceptionDetails) throw new Error(`čítanie stavu: ${(r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text}`);
    return r.result.value;
  }

  const snap = () => run((R) => (R ? R.snap() : { scene: null, going: false, now: 0, frame: 0 }));

  // Herné súradnice (1280×800) → body stránky podľa skutočnej polohy plátna.
  let rect = null;
  async function point(x, y) {
    rect ||= await run((R) => { const r = R.game.canvas.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; });
    return { x: rect.l + (x * rect.w) / 1280, y: rect.t + (y * rect.h) / 800 };
  }

  let touching = false;
  const touch = async (type, x, y) => {
    const touchPoints = type === 'touchEnd' ? [] : [{ ...(await point(x, y)), id: 1 }];
    await send('Input.dispatchTouchEvent', { type, touchPoints });
    touching = type !== 'touchEnd';
  };
  const down = (x, y) => touch('touchStart', x, y);
  const move = (x, y) => touch('touchMove', x, y);
  const up = () => (touching ? touch('touchEnd') : Promise.resolve());

  // Počká `ms` herného času (pri zrýchlení kratšie v skutočnosti).
  async function pause(ms) {
    const from = (await snap()).now;
    for (let i = 0; i < 2000; i++) {
      if ((await snap()).now - from >= ms) return;
      await sleep(10);
    }
  }

  return {
    problems, warnings, run, snap, pause, down, move, up,
    get touching() { return touching; },
    async tap(x, y) { await down(x, y); await up(); },
    async drag(x1, y1, x2, y2, steps = 8) {
      await down(x1, y1);
      for (let i = 1; i <= steps; i++) await move(x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps);
      await up();
    },
    async screenshot() {
      const r = await send('Page.captureScreenshot', { format: 'png' });
      return Buffer.from(r.data, 'base64');
    },
  };
}
