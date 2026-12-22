// Pomôcky pre pan.test.mjs: server, prehliadač s dotykmi a kontroly.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createBrowser } from '../../tests/robot/cdp.mjs';
import { startServer } from '../../tests/robot/server.mjs';

export const server = await startServer(fileURLToPath(new URL('../../', import.meta.url)));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const fails = []; export const notes = {};
export const check = (ok, what, value) => { if (!ok) fails.push(`${what}${value === undefined ? '' : `: ${JSON.stringify(value)}`}`); };
export const near = (v, max, what) => { check(v <= max, what, +v.toFixed(2)); return +v.toFixed(2); };

// Pomôcky v stránke. Bod zeme a jeho premietnutie sa počítajú zvlášť od kódu posunu.
const HELPERS = `window.T = {
  frames: (n = 2) => new Promise((r) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : r()); f(); }),
  ground(x, y) { const p = proto.play.ground(x, y); return { x: p.x, z: p.z }; },
  screen(x, z, y = 0) { const c = proto.rig.cam; c.updateMatrixWorld(); const p = c.position.clone().set(x, y, z).project(c);
    return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight }; },
  async pose(p) { const r = proto.rig; const h = r.c.home; r.follow = null; r.halt(); r.release(); r.push = 0; r.focused = false;
    const q = { x: h.x, y: h.y, z: h.z, dist: h.dist, yaw: h.yaw, pitch: h.pitch, ...p }; Object.assign(r.goal, q); Object.assign(r.now, q); await T.frames(40); },
  state() { const r = proto.rig; const g = r.goal; return { x: g.x, y: g.y, z: g.z, dist: g.dist, yaw: g.yaw, pitch: g.pitch, nx: r.now.x, ny: r.now.y, nyaw: r.now.yaw, follow: !!r.follow, focused: r.focused }; },
};`;

export const browsers = []; // na zavretie aj vtedy, keď scenár spadne
export async function open(name, width = 1280, height = 800) {
  const b = createBrowser(); browsers.push(b);
  await b.start();
  const { targetId } = await b.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId: s } = await b.send('Target.attachToTarget', { targetId, flatten: true });
  const errors = [];
  b.on((method, params) => {
    if (method === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails.exception?.description || params.exceptionDetails.text);
    if (method === 'Runtime.consoleAPICalled' && params.type === 'error') errors.push(params.args.map((a) => a.value ?? a.description).join(' '));
  });
  for (const m of ['Page.enable', 'Runtime.enable']) await b.send(m, {}, s);
  await b.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true }, s);
  await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }, s);
  await b.send('Page.navigate', { url: `${server.url}proto3d/?stoj=1&ratio=1` }, s);
  const run = async (expression) => {
    const r = await b.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, s);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  for (let i = 0; i < 300 && !(await run('!!window.proto').catch(() => false)); i++) await sleep(100);
  await run(HELPERS);
  // Body sú [x, y], poradie = číslo prsta. touchEnd so zoznamom zdvihne len vymenované prsty (null = ostáva).
  const touch = async (type, points = []) => {
    await b.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, id) => p && { x: p[0], y: p[1], id }).filter(Boolean) }, s);
    await run('T.frames(2)');
  };
  const drag = async (from, to, steps = 6, each) => {
    for (let i = 1; i <= steps; i++) {
      const at = [0, 1].map((k) => from[k] + (to[k] - from[k]) * i / steps);
      await touch('touchMove', [at]);
      if (each) await each(at);
    }
  };
  const tap = async (x, y) => { await touch('touchStart', [[x, y]]); await touch('touchEnd'); };
  const shot = async (label) => {
    if (!process.env.SHOTS) return;
    const r = await b.send('Page.captureScreenshot', { format: 'png' }, s);
    writeFileSync(`${process.env.SHOTS}/${label}.png`, Buffer.from(r.data, 'base64'));
  };
  const close = async () => { check(!errors.length, `${name}: chyby v konzole`, errors); await b.close(); };
  return { run, touch, drag, tap, shot, close, state: () => run('T.state()') };
}

/** Potiahne jedným prstom a vráti najväčšiu odchýlku (px) bodu zeme od prsta po chytení. */
export async function held(p, from, to) {
  await p.touch('touchStart', [from]);
  const first = [from[0] + Math.sign(to[0] - from[0]) * 14, from[1] + Math.sign(to[1] - from[1]) * 14];
  const a = await p.run(`T.ground(${first})`);
  await p.touch('touchMove', [first]);
  let worst = 0;
  await p.drag(first, to, 5, async (at) => {
    const s = await p.run(`T.screen(${a.x}, ${a.z})`);
    worst = Math.max(worst, Math.hypot(s.x - at[0], s.y - at[1]));
  });
  await p.touch('touchEnd');
  return worst;
}
