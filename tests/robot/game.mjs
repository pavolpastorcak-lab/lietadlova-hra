// Jedna stránka s hrou: otvorenie, zber chýb, čítanie stavu, skutočné dotyky (Input.dispatchTouchEvent)
// vrátane druhého prsta (dlaň), obnovenie stránky a vypnutie siete.
import { pageSetup } from './inject.mjs';
import { LoadFail, loadFail } from './netfail.mjs';
import { still } from './still.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Chýbajúci mp3 = ticho, hra to dovoľuje. Výnimka pre st_bridge.wav (nahrávka K1 ešte nie je) zmizne po jej dodaní.
const AUDIO_404 = /\/assets\/audio\/([^?]*\.mp3|voice\/sk\/st_bridge\.wav)(\?|$)/;
export const PROBE = 'robot-sonda-';                      // zámerne necachovaná cesta: jej zlyhanie nie je chyba
const OFFLINE = { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 };

// season = hodnota ?season= (aby výsledok nezávisel od dátumu), sw = nechať bežať service worker,
// own = server na adrese `url` spustil robot.
// block = adresy, ktoré sa schválne nenačítajú (scenár bez 3D): ich zlyhanie nie je chyba.
export async function openGame(browser, { url, own = true, seed, speed, save, season = 'none', sw = false, query = {}, store, block = [] }) {
  const { targetInfos } = await browser.send('Target.getTargets');
  const target = targetInfos.find((t) => t.type === 'page');
  const targetId = target ? target.targetId : (await browser.send('Target.createTarget', { url: 'about:blank' })).targetId;
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => browser.send(method, params, sessionId);

  const problems = [];    // zlyhania: výnimky, console.error, zlé odpovede
  const warnings = [];    // chýbajúce mp3
  const responses = [];   // { url, sw } – či odpoveď prišla zo service workera
  const requests = new Map();
  let fatal = null;       // zlyhané načítanie, po ktorom scenár nemá čo robiť (netfail.mjs)
  let chooser = null;     // posledný otvorený výber súboru
  let outage = false;     // scenár schválne kazí sieť: zlyhané načítanie ho nezastaví
  const stopOn = (u, why, type) => {
    const f = fatal || outage || u.includes(PROBE) ? null : loadFail(u, why, { base: url, own, type });
    if (f) fatal = Object.assign(f, { clean: !problems.length });   // clean = predtým nebola iná chyba
  };
  const badFile = (u, why, type) => {
    if (u.includes(PROBE) || block.some((b) => u.includes(b.replaceAll('*', '')))) return;
    if (AUDIO_404.test(u) && why === '404') warnings.push(`chýba zvuk: ${u}`);
    else { stopOn(u, why, type); problems.push(`${why}: ${u}`); }
  };
  // Service worker (offline scenár) sťahuje sám: jeho zlyhania stránka nevidí. Ostatné (mp3) sa mu tolerujú.
  const workers = new Set();
  const workerEvent = (method, p, sid) => {
    const key = sid + p.requestId;
    if (method === 'Network.requestWillBeSent') requests.set(key, p.request.url);
    else if (method === 'Network.responseReceived' && p.response.status >= 400) stopOn(p.response.url, String(p.response.status), p.type);
    else if (method === 'Network.loadingFailed' && !p.canceled) stopOn(requests.get(key) || '?', `sieťová chyba ${p.errorText}`, p.type);
  };
  browser.on((method, p, sid) => {
    if (sw && method === 'Target.attachedToTarget' && p.targetInfo.type === 'service_worker') {
      workers.add(p.sessionId);
      const toWorker = (m) => browser.send(m, {}, p.sessionId).catch(() => {});
      toWorker('Network.enable');                     // bez čakania: zastavený worker odpovie až po spustení
      toWorker('Runtime.runIfWaitingForDebugger');
    }
    if (workers.has(sid)) workerEvent(method, p, sid);
    if (sid !== sessionId) return;
    if (method === 'Page.fileChooserOpened') chooser = p;
    if (method === 'Runtime.exceptionThrown') {
      const d = p.exceptionDetails;
      problems.push(`výnimka: ${(d.exception && d.exception.description) || d.text}`);
    } else if (method === 'Runtime.consoleAPICalled' && (p.type === 'error' || p.type === 'assert')) {
      problems.push(`console.${p.type}: ${p.args.map((x) => x.description ?? x.value).join(' ')}`);
    } else if (method === 'Log.entryAdded' && p.entry.level === 'error' && p.entry.source !== 'network') {
      problems.push(`chyba prehliadača: ${p.entry.text} ${p.entry.url || ''}`);
    } else if (method === 'Network.requestWillBeSent') {
      requests.set(p.requestId, p.request.url);
    } else if (method === 'Network.responseReceived') {
      responses.push({ url: p.response.url, sw: !!p.response.fromServiceWorker });
      if (p.response.status >= 400) badFile(p.response.url, String(p.response.status), p.type);
    } else if (method === 'Network.loadingFailed' && !p.canceled) {
      badFile(requests.get(p.requestId) || '?', `sieťová chyba ${p.errorText}`, p.type);
    }
  });

  if (sw) {
    await browser.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true, filter: [{ type: 'service_worker' }] });
  }
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Network.enable');
  if (block.length) await send('Network.setBlockedURLs', { urls: block });
  if (!sw) await send('Network.setBypassServiceWorker', { bypass: true });   // testuje sa aktuálny kód
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${pageSetup})(${JSON.stringify({ seed, speed, save, sw, store })});` });

  const address = (q) => {
    const u = new URL(url);
    u.searchParams.set('season', season);
    Object.entries(q).forEach(([k, v]) => u.searchParams.set(k, v));
    return u.href;
  };

  // Po zlyhanom načítaní skončí každé čítanie hry, takže scenár nečaká do stropu.
  const guard = () => { if (fatal) throw fatal; };

  // Spustí funkciu v stránke: fn(robot, arg). Výsledok musí ísť do JSON.
  async function run(fn, arg) {
    guard();
    const r = await send('Runtime.evaluate', {
      expression: `(${fn})(window.__robot, ${JSON.stringify(arg ?? null)})`, awaitPromise: true, returnByValue: true,
    });
    guard();
    if (r.exceptionDetails) throw new Error(`čítanie stavu: ${(r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text}`);
    return r.result.value;
  }

  let started = false, loadFrom = 0;   // hra sa po načítaní dostala na hernú scénu; problémy od načítania
  async function snap() {
    const s = await run((R) => (R ? R.snap() : { scene: null, going: false, now: 0, frame: 0 }));
    if (s.scene && s.scene !== 'Boot' && s.scene !== 'Preload') started = true;
    return s;
  }

  // Herné súradnice (1280×800) → body stránky podľa skutočnej polohy plátna.
  let rect = null;
  async function point(x, y) {
    rect ||= await run((R) => { const r = R.game.canvas.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; });
    return { x: rect.l + (x * rect.w) / 1280, y: rect.t + (y * rect.h) / 800 };
  }

  // Prsty na obrazovke: 1 = hrajúci, 2 = dlaň. CDP dostáva vždy všetky aktívne body.
  const fingers = new Map();
  const dispatch = (type) => send('Input.dispatchTouchEvent', {
    type, touchPoints: type === 'touchEnd' ? [] : [...fingers].map(([id, p]) => ({ ...p, id })),
  });
  const press = async (id, x, y) => {
    const fresh = !fingers.has(id);
    fingers.set(id, await point(x, y));
    await dispatch(fresh ? 'touchStart' : 'touchMove');
  };
  const up = async () => { if (!fingers.size) return; fingers.clear(); await dispatch('touchEnd'); };
  const down = (x, y) => press(1, x, y);
  const move = (x, y) => press(1, x, y);
  const palm = (x, y) => press(2, x, y);
  const palmUp = async () => { if (fingers.delete(2)) await dispatch(fingers.size ? 'touchMove' : 'touchEnd'); };

  // Počká `ms` herného času (pri zrýchlení kratšie v skutočnosti).
  async function pause(ms) {
    const from = (await snap()).now;
    for (let i = 0; i < 2000; i++) {
      if ((await snap()).now - from >= ms) return;
      await sleep(10);
    }
  }

  async function navigate(q) {
    started = false;
    loadFrom = problems.length;
    const nav = await send('Page.navigate', { url: address(q) });
    if (nav.errorText) stopOn(address(q), `sieťová chyba ${nav.errorText}`, 'Document');
    guard();
    if (nav.errorText) throw new Error(`stránka sa nenačítala: ${nav.errorText} (${address(q)})`);
  }

  // Obnovenie stránky (iná URL alebo iný save). save: objekt = zapíše sa, undefined = ostáva.
  async function goto(q = {}, newSave) {
    await run((R, s) => {
      window.__stara = true;
      if (!s) return;
      localStorage.removeItem('lietadla.save.bak');
      localStorage.setItem('lietadla.save', JSON.stringify(s));
    }, newSave ?? null);
    rect = null;
    fingers.clear();
    await navigate(q);
    await waitFresh();
  }

  // Počká na novú stránku (stará má značku __stara).
  async function waitFresh() {
    for (let i = 0; i < 1000; i++) {
      try { if (await run(() => !window.__stara && !!window.__robot)) return; } catch (e) {
        if (e instanceof LoadFail) throw e;   // inak: stránka sa práve mení
      }
      await sleep(10);
    }
    throw new Error('stránka sa po obnovení neozvala');
  }

  // Obnovenie, ktoré spustí sama hra (napr. tlačidlom): action ho vyvolá.
  async function reloadBy(action) {
    await run(() => { window.__stara = true; });
    rect = null;
    fingers.clear();
    await action();
    await waitFresh();
  }

  // Ťuk na HTML prvok (stránka pre rodiča). Zlyhá, keď prvok nie je alebo ho niečo prekrýva.
  async function tapElement(selector) {
    const at = await run((R, sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      el.scrollIntoView({ block: 'nearest' });
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      return el.contains(document.elementFromPoint(x, y)) ? { x, y } : null;
    }, selector);
    if (!at) throw new Error(`prvok ${selector} sa nedá ťuknúť`);
    await still(run, async () => {
      fingers.set(1, at);
      await dispatch('touchStart');
      fingers.clear();
      await dispatch('touchEnd');
    });
  }

  // Ťah po vodorovnom posuvníku: prst chytí gombík (52 px, kit.js) a pustí ho na `to` (0 = vľavo, 1 = vpravo,
  // mimo rozsahu = za krajom). Zlyhá, keď gombík niečo prekrýva.
  async function dragSlider(selector, to) {
    const s = await run((R, sel) => {
      const el = document.querySelector(sel);
      el.scrollIntoView({ block: 'nearest' });
      const r = el.getBoundingClientRect(), left = r.left + 26, width = r.width - 52, y = r.top + r.height / 2;
      const x = left + (width * (el.value - el.min)) / (el.max - el.min);
      return document.elementFromPoint(x, y) === el ? { x, y, left, width } : null;
    }, selector);
    if (!s) throw new Error(`posuvník ${selector} sa nedá chytiť`);
    const end = s.left + s.width * to;
    for (let i = 0; i <= 8; i++) {
      fingers.set(1, { x: s.x + ((end - s.x) * i) / 8, y: s.y });
      await dispatch(i ? 'touchMove' : 'touchStart');
    }
    fingers.clear();
    await dispatch('touchEnd');
  }

  // Sťahované súbory idú do priečinka `dir`, nie do Stiahnutých súborov používateľa.
  const downloadsTo = (dir) => browser.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir });

  // Ťukne na tlačidlo, ktoré otvára výber súboru, a „vyberie" v ňom súbor `path`.
  async function chooseFile(selector, path) {
    await send('Page.setInterceptFileChooserDialog', { enabled: true });
    chooser = null;
    await tapElement(selector);
    for (let i = 0; i < 500 && !chooser; i++) await sleep(10);
    if (!chooser) throw new Error(`po ťuku na ${selector} sa neotvoril výber súboru`);
    await send('DOM.setFileInputFiles', { files: [path], backendNodeId: chooser.backendNodeId });
  }

  // Vypne sieť stránke aj service workeru (pre --url, kde server zastaviť nejde).
  async function cutNetwork() {
    await send('Network.emulateNetworkConditions', OFFLINE);
    const { targetInfos: all } = await browser.send('Target.getTargets');
    const workers = all.filter((t) => t.type === 'service_worker' && t.url.startsWith(new URL(url).origin));
    for (const t of workers) {
      const { sessionId: sid } = await browser.send('Target.attachToTarget', { targetId: t.targetId, flatten: true });
      await browser.send('Network.enable', {}, sid);
      await browser.send('Network.emulateNetworkConditions', OFFLINE, sid);
    }
    return workers.length;
  }

  await navigate(query);

  return {
    flat: block.some((b) => b.includes('three')),   // bez 3D sa cieľ vyberá na plochej mape
    problems, warnings, responses, run, snap, pause, down, move, up, palm, palmUp, goto, cutNetwork,
    reloadBy, tapElement, dragSlider, downloadsTo, chooseFile,
    get touching() { return fingers.has(1); },
    tolerate(on) { outage = on; }, send,   // send = príkaz protokolu pre zvláštne scenáre
    get fatal() { return fatal; },
    // Výnimka skôr, než sa hra vôbec rozbehla (zlý skript alebo dáta).
    get loadError() { return started ? null : problems.slice(loadFrom).find((p) => p.startsWith('výnimka:')) || null; },
    tap: (x, y) => still(run, async () => { await down(x, y); await up(); }),
    async drag(x1, y1, x2, y2, steps = 8) {
      await down(x1, y1);
      for (let i = 1; i <= steps; i++) await move(x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps);
      await up();
    },
    // Ako keď sa hra úplne zatvorí: stránka preč a všetky service workery zastavené.
    async closeApp() {
      await run(() => { location.href = 'about:blank'; return true; });
      await new Promise((r) => setTimeout(r, 1000));
      await send('ServiceWorker.enable');
      await send('ServiceWorker.stopAllWorkers');
    },
    async screenshot() {
      const r = await send('Page.captureScreenshot', { format: 'png' });
      return Buffer.from(r.data, 'base64');
    },
    // Iný rozmer okna (širší displej); volanie bez hodnôt ho vráti na 1280×800.
    async viewport(width = 1280, height = 800, dpr = 1) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile: false });
      await sleep(400);
      rect = null;
    },
    // Celá výška stránky pre rodiča: na chvíľu sa zväčší emulované okno.
    async fullShot(height) {
      const size = (h) => send('Emulation.setDeviceMetricsOverride', { width: 1280, height: h, deviceScaleFactor: 1, mobile: false });
      await size(height);
      await sleep(400);
      const shot = await this.screenshot();
      await size(800);
      rect = null;
      return shot;
    },
  };
}
