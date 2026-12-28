// Skript vložený do stránky pred kódom hry (Page.addScriptToEvaluateOnNewDocument). Funkcia sa posiela
// ako text, preto nesmie používať nič z tohto modulu. Hru nemení: len seed, hodiny, pripravený save
// a odkaz na inštanciu Phaser.Game na čítanie stavu. Mimo offline scenára sa service worker neregistruje.

export function pageSetup(cfg) {
  // 1) Opakovateľná náhoda (mulberry32).
  let a = cfg.seed >>> 0;
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // Bez registrácie si každý prehliadač nesťahuje celý precache a hlasy (sw = offline scenár).
  if (!cfg.sw && navigator.serviceWorker) navigator.serviceWorker.register = () => Promise.resolve({});

  // 2) Pripravený save: len ak ešte žiadny nie je (obnovenie stránky ho neprepíše).
  if (cfg.save && location.protocol.startsWith('http') && !localStorage.getItem('lietadla.save')) {
    localStorage.setItem('lietadla.save', JSON.stringify(cfg.save));
  }

  // Ďalšie kľúče (nastavenia, prehľad, prestávka): tiež len ak ešte nie sú.
  if (cfg.store && location.protocol.startsWith('http')) {
    Object.entries(cfg.store).forEach(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); });
  }

  // 3) Zrýchlenie: virtuálne hodiny s pevným krokom 1/60 s. Hra vidí rovnaké snímky na každom počítači,
  //    `speed` určuje len koľko krokov prebehne za skutočnú sekundu. Pri speed = 1 sa nemení nič.
  if (cfg.speed !== 1) {
    const STEP = 1000 / 60;
    const realTimeout = window.setTimeout.bind(window);
    const realNow = performance.now.bind(performance);
    window.__realNow = realNow;   // pre merania výkonu
    let now = realNow();
    const epoch = Date.now() - now;
    const timers = new Map();   // id -> { at, fn, args, every }
    let frames = new Map();     // id -> callback ďalšej snímky
    let nextId = 1;
    const addTimer = (fn, ms, args, every) => {
      const id = nextId++;
      const wait = Math.max(0, Number(ms) || 0);
      timers.set(id, { at: now + wait, fn, args, every: every ? Math.max(1, wait) : 0 });
      return id;
    };
    window.setTimeout = (fn, ms, ...args) => addTimer(fn, ms, args, false);
    window.setInterval = (fn, ms, ...args) => addTimer(fn, ms, args, true);
    window.clearTimeout = window.clearInterval = (id) => { timers.delete(id); };
    window.requestAnimationFrame = (fn) => { const id = nextId++; frames.set(id, fn); return id; };
    window.cancelAnimationFrame = (id) => { frames.delete(id); };
    performance.now = () => now;
    Date.now = () => Math.round(epoch + now);

    // Chyba v callbacku sa nahlási ako neošetrená výnimka, ostatné callbacky bežia ďalej.
    const safely = (fn, args) => { try { if (typeof fn === 'function') fn(...args); } catch (e) { realTimeout(() => { throw e; }); } };
    const step = () => {
      now += STEP;
      const due = [...timers].filter(([, t]) => t.at <= now).sort((x, y) => x[1].at - y[1].at || x[0] - y[0]);
      for (const [id, t] of due) {
        if (!timers.has(id)) continue;
        if (t.every) t.at += t.every; else timers.delete(id);
        safely(t.fn, t.args);
      }
      const batch = frames;
      frames = new Map();
      batch.forEach((fn, id) => safely(fn, [now]));
    };
    // Viac krokov naraz: prehliadač neplánuje vnorené časovače častejšie ako raz za 4 ms.
    const perPump = Math.ceil(cfg.speed / 2);
    const interval = (STEP * perPump) / cfg.speed;
    let due = realNow(), held = false;
    // Riadené hodiny (každý ťuk, rýchle ťuky): hold zastaví samovoľný chod a vráti, či už stál, advance posunie herný čas po snímkach.
    window.__clock = { hold: (on) => { const was = held; held = on; return was; }, advance: (ms) => { for (let i = 0; i < Math.round(ms / STEP); i++) step(); } };
    const pump = () => {
      for (let i = 0; !held && i < perPump; i++) step();
      due = Math.max(due + interval, realNow());
      realTimeout(pump, due - realNow());
    };
    realTimeout(pump, interval);
  }

  // 4) Zapamätaj si inštanciu hry a AudioContexty (len na čítanie).
  const robot = window.__robot = { game: null, audio: [], mods: null };
  let phaser;
  Object.defineProperty(window, 'Phaser', {
    configurable: true,
    get: () => phaser,
    set: (value) => {
      value.Game = new Proxy(value.Game, {
        construct(target, args) { robot.game = Reflect.construct(target, args); return robot.game; },
      });
      phaser = value;
    },
  });
  const Ctx = window.AudioContext;
  if (Ctx) window.AudioContext = class extends Ctx { constructor(...args) { super(...args); robot.audio.push(this); } };

  // 5) Pomocníci pre robota.
  robot.scene = () => (robot.game ? robot.game.scene.getScenes(true).find((s) => s.sys.settings.status === 5) || null : null);
  robot.snap = () => {
    const s = robot.scene();
    return { scene: s ? s.sys.settings.key : null, going: !!(s && s.__going), now: performance.now(),
      frame: robot.game && robot.game.loop ? robot.game.loop.frame : 0 };
  };
  // Tie isté inštancie modulov, aké používa hra (rovnaká URL).
  robot.load = async () => {
    if (robot.mods) return;
    const get = (p) => import(new URL(p, document.baseURI).href);
    const [save, data, economy, routes, audio, board, season] = await Promise.all([
      'src/systems/save.js', 'src/systems/data.js', 'src/systems/economy.js', 'src/systems/routes.js',
      'src/systems/audio.js', 'src/scenes/apron/board.js', 'src/ui/season.js'].map(get));
    robot.mods = { save, data, economy, routes, audio, board, season };
  };
  // Zoznam naozaj prehratých zvukov (cez ladiaci log audio.js).
  robot.listen = async () => {
    await robot.load();
    robot.played = [];
    robot.mods.audio.onLog((m) => { if (m.startsWith('hrá ')) robot.played.push(m.slice(4)); });
  };
}
