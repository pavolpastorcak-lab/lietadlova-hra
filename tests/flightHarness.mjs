// Let bez prehliadača: skutočný src/scenes/Flight.js so zástupným Phaserom. Slúži na porovnanie s letom vo v70
// (tests/data/flight-v70.json, zaznamenaný z kódu pred oddelením pravidiel). Záznam znova: node tests/flightHarness.mjs --zaznam
// (len keď sa pravidlá letu menia zámerne). Obraz tu náhodu neberie (počty čiar, hviezd a kvapiek sú 0), takže poradie čísel
// z Math.random je len poradie pravidiel.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);
export const RECORD = new URL('./data/flight-v70.json', import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8');

class Emitter {
  constructor() { this.m = {}; }
  on(e, f) { (this.m[e] ||= []).push(f); return this; }
  once(e, f) { return this.on(e, f); }
  off() { return this; }
  emit(e, ...a) { (this.m[e] || []).forEach((f) => f(...a)); }
  removeAllListeners() { this.m = {}; }
}

let journal = [];   // čo let nakreslil, zahral a rozhýbal, v poradí
const flat = (args) => JSON.stringify(args, (k, v) => (typeof v === 'function' ? 'fn' : typeof v === 'number' ? Number(v.toFixed(4)) : v && v.isStub ? `#${v.type}` : v));
const DEG = Math.PI / 180;
const QUIET = /^(clear|fill|line|stroke|begin|arc|setPosition)/;

// Objekt Phasera: polohy a uhol naozaj drží, volania zapíše.
function stub(type, x = 0, y = 0) {
  const o = { isStub: true, type, x, y, list: [], scale: 1, alpha: 1, width: 10, height: 10, scene: {}, rot: 0 };
  Object.defineProperty(o, 'angle', { get: () => o.rot / DEG, set: (v) => { o.rot = v * DEG; } });
  return new Proxy(o, {
    get(t, k, p) {
      if (k in t) return t[k];
      if (typeof k === 'symbol' || k === 'then' || k === 'toJSON') return undefined;
      if (k === 'setTint') return (v) => { journal.push(`tint ${type} ${v}`); return p; };
      if (!/^(set|clear|fill|line|stroke|begin|arc|destroy|once|on|play|stop|add)/.test(k)) return undefined;
      return (...a) => {
        if (k === 'setPosition') { t.x = a[0]; t.y = a[1]; }
        if (k === 'setX') t.x = a[0];
        if (k === 'add') t.list.push(...a.flat());
        if (!QUIET.test(k)) journal.push(`${k} ${type} ${flat(a)}`);
        return p;
      };
    },
  });
}
const make = new Proxy({}, { get: (_, k) => (...a) => {
  journal.push(`new ${k} ${flat(a)}`);
  const s = stub(k, typeof a[0] === 'number' ? a[0] : 0, typeof a[1] === 'number' ? a[1] : 0);
  if (Array.isArray(a[2])) s.list.push(...a[2]);
  return s;
} });

function fakePhaser() {
  const col = { r: 0, g: 0, b: 0, color: 0 };
  globalThis.Phaser = {
    Scene: class {}, Events: { EventEmitter: Emitter },
    Math: { Clamp: (v, a, b) => Math.max(a, Math.min(b, v)), Between: (a) => a, Linear: (a, b, t) => a + (b - a) * t, Distance: { Between: (a, b, c, d) => Math.hypot(c - a, d - b) } },
    Geom: { Rectangle: class {
      constructor(x, y, w, h) { Object.assign(this, { x, y, width: w, height: h }); }
      contains(x, y) { return x >= this.x && x <= this.x + this.width && y >= this.y && y <= this.y + this.height; }
    } },
    Utils: { Array: { GetRandom: (a) => a[0] } },
    Display: { Color: Object.assign(class {}, { IntegerToColor: () => col, HexStringToColor: () => col, ValueToColor: () => col, GetColor: () => 0, Interpolate: { ColorWithColor: () => col } }) },
  };
}

let data, save, Flight, rulesFor, createInput;
/** Načíta hru a jej dáta. Vráti moduly, ktoré testy potrebujú. */
export async function boot() {
  Object.assign(globalThis, { window: globalThis, location: { search: '?season=none', href: 'http://localhost/' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } });
  const any = () => new Proxy({}, { get: () => () => ({}), set: () => true });
  globalThis.Path2D = class { constructor() { return any(); } };
  globalThis.document = { createElement: () => ({ getContext: any }) };
  fakePhaser();
  const imp = (p) => import(new URL(p, ROOT).href);
  data = await imp('src/systems/data.js');
  save = await imp('src/systems/save.js');
  const { warn } = console;
  console.warn = () => {};   // zoznam chýbajúcich hlasov sem nepatrí
  const errors = data.collect({ cache: { json: { get: (k) => JSON.parse(read(`data/${k}.json`)) }, text: { get: () => read('data/port/places.json') } } });
  console.warn = warn;
  if (errors?.length) throw new Error(errors.join('\n'));
  // Pevné dáta záznamu: vo v70 mali poryvy len mestá (destinations[].wind), nie stupne podľa km (pribudli v M4,
  // strážia ich tests/turbulence.test.mjs). Inak by sa lety do stredne a dlho vzdialených miest nedali porovnať.
  data.get('flights').byKm.forEach((t) => delete t.wind);
  save.load({ planes: data.get('planes'), flights: data.get('flights'), economy: data.get('economy'), destinations: data.get('destinations') });
  const fx = data.get('sprites').fx;
  fx.wind.lines = fx.time.stars.count = fx.season.xmas.snow.max = fx.storm.rain.max = 0;
  (await imp('src/systems/audio.js')).onLog((m) => journal.push(`zvuk ${m}`));
  ({ default: Flight, rulesFor } = await imp('src/scenes/Flight.js'));
  ({ createInput } = await imp('src/systems/input.js'));
  return { data, save, Flight, economy: await imp('src/systems/economy.js'), routes: await imp('src/systems/routes.js') };
}

export function mulberry(a) {
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Ruky: posielajú surové udalosti pointera ako obrazovka.
const at = (x, y, id = 1) => ({ id, isDown: true, x, y });
const wave = (n) => [640 + 400 * Math.sin(n / 70), 420 + 260 * Math.sin(n / 41)];
export const HANDS = {
  vlna(input, n) { const p = at(...wave(n)); if (!n) input.emit('pointerdown', { ...p }); input.emit('pointermove', p); },
  kraje(input, n) {
    if (!n) input.emit('pointerdown', at(640, 400));
    input.emit('pointermove', at(n % 240 < 120 ? 20 : 1270, n % 300 < 150 ? 5 : 795));
  },
  // púšťanie a nové ťahy, každý druhý začne na ikone domov (neriadi), druhý prst sa ignoruje
  pustanie(input, n) {
    const k = n % 200, home = n % 400 >= 200;
    if (k === 10) input.emit('pointerdown', home ? at(70, 70) : at(500, 300));
    if (k > 10 && k < 150) { input.emit('pointermove', at(...wave(n))); input.emit('pointermove', at(900, 650, 2)); }
    if (k === 150) input.emit('pointerup', { ...at(...wave(n)), isDown: false });
  },
  bezdotyku() {},
};
export const STEPS = { pevny: () => 1000 / 60, zmiesany: (n) => (n % 97 === 50 ? 200 : [8, 16, 33][n % 3]) };
const PASSENGERS = { 5: 6, 11: 14, 37: 0 };

export function cases() {
  const out = [];
  for (const to of ['ber', 'zur', 'lon', 'ath', 'dub', 'mad', 'uln']) for (const engine of [1, 0.7]) for (const seed of [5, 11, 37]) {
    for (const hand of Object.keys(HANDS)) for (const step of Object.keys(STEPS)) out.push({ to, engine, seed, hand, step });
  }
  return out;
}
export const idOf = (c) => [c.to, c.engine, c.seed, c.hand, c.step].join('/');

/** Lietadlo s motorom 1 alebo 0,7 a semienko náhody; vráti argumenty letu. */
export function prepare(c) {
  save.get().activePlane = c.engine === 1 ? 'zelene' : 'cervene';
  save.get().planes.cervene = { capacity: 0, range: 0, engine: 1 };
  Math.random = mulberry(c.seed);
  return { from: 'bts', to: c.to, passengers: PASSENGERS[c.seed], smiles: 2 };
}

/** Odtlačok letu po sekundách. sample = { plane, elapsed, stars, invuln, wind, smiling, returning, items } po každom kroku. */
export function tracer() {
  const h = createHash('sha1');
  let sec = 0, marks = '';
  return {
    add(s, end) {
      h.update(JSON.stringify([s.plane.x, s.plane.y, s.plane.angle.toFixed(6), s.elapsed, s.stars, s.invuln, s.wind, s.smiling, s.returning,
        ...s.items.flatMap((o) => [o.kind, o.x, o.y])]));
      if (Math.floor(s.elapsed) > sec || end) { sec = Math.floor(s.elapsed); marks += h.copy().digest('hex').slice(0, 6); }
    },
    get marks() { return marks; },
  };
}

/** Jeden let skutočnou scénou. carryAt = koľko krokov odletia samé pravidlá, kým ich scéna prevezme (výpadok 3D letu). */
export function flyScene(c, { carryAt = 0 } = {}) {
  const args = prepare(c), s = new Flight(), input = new Emitter(), trace = tracer();
  let end = null, n = 0, t = 0;
  if (carryAt) {
    const before = new Emitter(), rules = args.carry = rulesFor(args);
    const touch = createInput({ input: before, events: new Emitter() });
    touch.on('dragStart', rules.dragStart);
    touch.on('drag', rules.drag);
    for (; n < carryAt; n++) {
      HANDS[c.hand](before, n);
      rules.step(STEPS[c.step](n));
      trace.add({ ...rules, wind: rules.wind.offset, smiling: rules.faces.smiling() }, null);
    }
    input.once('ready', () => input.emit('pointerdown', { id: 1, isDown: true, x: 640, y: 400 }));   // prst treba položiť znova
  }
  journal = [];
  Object.assign(s, {
    add: make, make, events: new Emitter(), input, scale: { width: 1280, height: 800 },
    cameras: { main: { setBackgroundColor() {}, shake(...a) { journal.push(`shake ${a}`); }, once() {}, fadeOut() {} } },
    tweens: { add: (o) => { journal.push(`tween ${flat(o)}`); return stub('tween'); }, killTweensOf() {} },
    time: { addEvent: () => ({ remove() {} }), delayedCall: () => ({ remove() {} }) },
    textures: { exists: () => true, get: () => ({}), getPixel: () => null }, game: { canvas: {} }, sys: {},
    scene: { start: (key, a) => { end = { key, args: a }; }, get: () => null },
  });
  s.create(args);
  input.emit('ready');
  const items = s.items.length, shown = s.items.filter((o) => s.views.has(o)).length;
  while (!end && n < 12000) {
    HANDS[c.hand](input, n);
    const d = STEPS[c.step](n);
    s.update(t, d);
    t += d; n++;
    trace.add({ plane: s.plane, elapsed: s.elapsed, stars: s.stars, invuln: s.rules.invuln, wind: s.rules.wind.offset, smiling: s.rules.faces.smiling(), returning: s.returning, items: s.items }, end);
  }
  s.events.emit('shutdown');
  return { id: idOf(c), n, end, marks: trace.marks, look: createHash('sha1').update(journal.join('\n')).digest('hex').slice(0, 10), journal, init: args, items, shown };
}

/** Ten istý let len pravidlami, bez scény a kreslenia. */
export function flyRules(c) {
  const rules = rulesFor(prepare(c)), input = new Emitter(), trace = tracer();
  const touch = createInput({ input, events: new Emitter() });
  touch.on('dragStart', rules.dragStart);
  touch.on('drag', rules.drag);
  touch.on('dragEnd', rules.dragEnd);
  let end = null, n = 0;
  while (!end && n < 12000) {
    HANDS[c.hand](input, n);
    end = rules.step(STEPS[c.step](n)).find((e) => e.type === 'finish') || null;
    n++;
    trace.add({ ...rules, wind: rules.wind.offset, smiling: rules.faces.smiling() }, end);
  }
  return { id: idOf(c), n, end, marks: trace.marks };
}

if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv.includes('--zaznam')) {
  await boot();
  const all = cases().map((c) => { const { id, n, end, marks, look } = flyScene(c); return { id, n, end, marks, look }; });
  writeFileSync(RECORD, '[\n' + all.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n');
  console.log(`zaznamenaných ${all.length} letov, rôznych ${new Set(all.map((r) => r.marks)).size}, vzhľadov ${new Set(all.map((r) => r.look)).size}`);
}
