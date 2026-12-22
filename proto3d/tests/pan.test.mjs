// Ovládanie 3D letiska skutočnými dotykmi v Chrome bez okna. Spustenie: node proto3d/tests/pan.test.mjs
// Snímky obrazovky: premenná SHOTS=<priečinok>. Tri prehliadače bežia naraz.
import { server, sleep, fails, notes, check, near, open, held, browsers } from './pan-page.mjs';

async function oneFinger() {
  const p = await open('posun');
  await p.shot('1-domov');
  let worst = 0; let n = 0;
  for (const yaw of [0.52, 2.1, -1.3, 3.6]) {
    for (const dist of [25, 70, 152, 180]) {
      await p.run(`T.pose({ x: -10, z: -5, dist: ${dist}, yaw: ${yaw}, pitch: proto.rig.pitchFor(${dist}) })`);
      worst = Math.max(worst, await held(p, [640, 560], [n % 2 ? 560 : 720, n % 3 ? 500 : 640])); n++;
    }
  }
  notes.posunPx = near(worst, 1.5, 'bod pod prstom pri posune (px)');

  // Dobehnutie po pustení, a žiadne, keď prst pred pustením stojí
  const glide = async (wait) => {
    await p.run('T.pose({ x: -10, z: -5 })');
    await p.touch('touchStart', [[800, 500]]);
    await p.drag([800, 500], [620, 500], 6);
    await sleep(wait);
    const a = await p.state();
    await p.touch('touchEnd'); await sleep(1200);
    const b = await p.state();
    return Math.hypot(b.x - a.x, b.z - a.z);
  };
  const g1 = await glide(0); const g2 = await glide(700);
  check(g1 > 1 && g1 < 35, 'jemné dobehnutie (m)', g1); check(g2 < 0.5, 'po zastavení prsta nedobieha (m)', g2);
  notes.dobehM = +g1.toFixed(1);

  // Hranice: veľa potiahnutí jedným smerom
  const B = await p.run('proto.rig.c.pan');
  const out = [];
  for (const [from, to] of [[[1100, 500], [200, 500]], [[200, 500], [1100, 500]], [[640, 750], [640, 330]], [[640, 330], [640, 750]]]) {
    await p.run('T.pose({ dist: 180, yaw: 0, pitch: 0.5 })');
    const track = [];
    for (let i = 0; i < 3; i++) {
      await p.touch('touchStart', [from]);
      await p.drag(from, to, 5, async () => { const s = await p.state(); track.push(s); });
      await p.touch('touchEnd');
    }
    for (const s of track) check(s.x >= B.x0 && s.x <= B.x1 && s.z >= B.z0 && s.z <= B.z1, 'cieľ v hraniciach', [s.x, s.z]);
    const e = await p.state(); out.push([+e.x.toFixed(1), +e.z.toFixed(1)]);
    // Späť od okraja ide hneď
    await p.touch('touchStart', [to]); await p.drag(to, [to[0] + (from[0] - to[0]) * 0.2, to[1] + (from[1] - to[1]) * 0.2], 3); await p.touch('touchEnd');
    const r = await p.state();
    check(Math.hypot(r.x - e.x, r.z - e.z) > 8, 'od okraja sa dá hneď vrátiť (m)', Math.hypot(r.x - e.x, r.z - e.z));
  }
  notes.okraje = out;
  await p.shot('2-okraj');

  // Pri pomalom ťahu k okraju posun plynulo slabne (nie tvrdý náraz)
  await p.run('T.pose({ x: 50, z: -5, dist: 120, yaw: 0, pitch: 0.5 })');
  const xs = [];
  await p.touch('touchStart', [[1200, 500]]);
  await p.drag([1200, 500], [200, 500], 20, async () => xs.push((await p.state()).x));
  await p.touch('touchEnd');
  const steps = xs.slice(1).map((x, i) => x - xs[i]);
  const inZone = steps.filter((_, i) => xs[i] > B.x1 - B.soft);
  check(inZone.length >= 4 && inZone.every((d, i) => i === 0 || d < inZone[i - 1]) && inZone.at(-1) < steps[1] * 0.4, 'pri okraji spomaľuje', steps.map((d) => +d.toFixed(2)));

  // Koliesko myši (počítač): miesto pod kurzorom ostáva
  await p.run('T.pose({ x: -10, z: -5 })');
  const w = await p.run('T.ground(800, 560)');
  await p.run("proto.canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -300, clientX: 800, clientY: 560, cancelable: true })), T.frames(30)");
  const ws = await p.run(`T.screen(${w.x}, ${w.z})`);
  check((await p.state()).dist < 120 && Math.hypot(ws.x - 800, ws.y - 560) < 8, 'koliesko približuje k miestu pod kurzorom', ws);

  // Potiahnutie pri horizonte (až z oblohy) neodskočí ďaleko
  await p.run('T.pose({ x: -10, z: -5 })');
  const a = await p.state();
  await p.touch('touchStart', [[640, 40]]); await p.drag([640, 40], [640, 140], 5);
  const b = await p.state(); await p.touch('touchEnd');
  notes.horizontMnaPx = near(Math.hypot(b.x - a.x, b.z - a.z) / 85, 2, 'skok pri horizonte (m na px)');
  check(Math.hypot(b.x - a.x, b.z - a.z) > 10, 'ťahanie z oblohy niečo robí');

  // Po posune ťuk do trávy vráti celé letisko
  await p.run('T.pose({ x: -10, z: -5 })');
  await held(p, [640, 600], [600, 570]);
  check((await p.state()).focused, 'po posune pohľad nie je domovský');
  await p.tap(1050, 700); await sleep(1500);
  const h = await p.state();
  check(!h.focused && Math.abs(h.x + 29) < 0.01 && h.dist === 152 && Math.abs(h.pitch - 0.33) < 0.001, 'ťuk do trávy po posune = domov', h);
  await p.close();
}

async function twoFingers() {
  const p = await open('dva prsty');
  const mid = async (from, to, steps = 8) => {
    for (let i = 1; i <= steps; i++) await p.touch('touchMove', from.map((f, j) => [0, 1].map((k) => f[k] + (to[j][k] - f[k]) * i / steps)));
  };
  const around = (c, r, deg) => [180 + deg, deg].map((d) => [c[0] + r * Math.cos(d * Math.PI / 180), c[1] + r * Math.sin(d * Math.PI / 180)]);
  const off = async (a, at) => { const s = await p.run(`T.screen(${a.x}, ${a.z})`); return Math.hypot(s.x - at[0], s.y - at[1]); };

  let worst = 0;
  for (const [yaw, dist] of [[0.52, 152], [2.4, 80], [-1.1, 45]]) {
    await p.run(`T.pose({ x: -10, z: -5, dist: ${dist}, yaw: ${yaw}, pitch: proto.rig.pitchFor(${dist}) })`);
    const c = [700, 520]; const a = await p.run(`T.ground(${c})`); const before = await p.state();
    await p.touch('touchStart', around(c, 120, 0));
    await mid(around(c, 120, 0), around(c, 200, 0));
    const zoomed = await p.state(); worst = Math.max(worst, await off(a, c));
    check(Math.abs(zoomed.dist - Math.max(20, dist * 0.6)) < 1, 'priblíženie podľa roztiahnutia', [dist, zoomed.dist]);
    check(zoomed.pitch <= before.pitch + 1e-6, 'zblízka nižšie', [before.pitch, zoomed.pitch]);
    await mid(around(c, 200, 0), around([620, 560], 200, 0)); // obidva prsty sa posunú
    worst = Math.max(worst, await off(a, [620, 560]));
    await mid(around([620, 560], 200, 0), around([620, 560], 200, 45), 12); // pootočenie po smere hodín
    worst = Math.max(worst, await off(a, [620, 560]));
    const turned = await p.state();
    check(Math.abs((turned.yaw - before.yaw) * 180 / Math.PI - 35) < 1.5, 'pootočenie 45° − prah 10°', (turned.yaw - before.yaw) * 180 / Math.PI);
    await p.touch('touchEnd');
  }
  notes.dvaPrstyPx = near(worst, 1.5, 'bod medzi prstami ostáva medzi nimi (px)');

  // Smer: bod vpravo od stredu ide pri pootočení po smere hodín dole
  await p.run('T.pose({ x: -10, z: -5, dist: 80 })');
  const c = [640, 520]; const right = await p.run('T.ground(860, 520)');
  await p.touch('touchStart', around(c, 150, 0)); await mid(around(c, 150, 0), around(c, 150, 40));
  const s = await p.run(`T.screen(${right.x}, ${right.z})`);
  check(s.y > 560, 'letisko sa točí s prstami', s);
  await p.shot('3-otocene-prstami');
  await p.touch('touchEnd');

  // Malé pootočenie pri priblížení sa neráta
  await p.run('T.pose({ x: -10, z: -5 })');
  const y0 = (await p.state()).yaw;
  await p.touch('touchStart', around(c, 100, 0)); await mid(around(c, 100, 0), around(c, 220, 8));
  check((await p.state()).yaw === y0, '8° pootočenie sa ignoruje');

  // Priblíženie zblízka a zďaleka: sklon podľa priblíženia
  await mid(around(c, 220, 8), around(c, 20, 8));
  const far = await p.state();
  check(far.dist === 180 && Math.abs(far.pitch - 0.5) < 0.001, 'zďaleka vyššie', [far.dist, far.pitch]);
  await p.shot('4-zdaleka');
  await p.touch('touchEnd');

  // 2 → 1 prst: nič neskočí a zvyšný prst posúva ďalej
  await p.run('T.pose({ x: -10, z: -5, dist: 100 })');
  const two = [[520, 520], [780, 560]];
  await p.touch('touchStart', two); await mid(two, [[480, 500], [800, 580]], 5);
  const mark = await p.run('T.ground(480, 500)');
  await p.touch('touchEnd', [null, [800, 580]]); // druhý prst sa zdvihol
  await p.run('T.frames(30)');
  notes.skok2na1Px = near(await off(mark, [480, 500]), 1, 'po zdvihnutí prsta obraz neskočí (px)');
  await p.drag([480, 500], [486, 504], 2);
  near(await off(mark, [480, 500]), 1, 'chvenie zvyšného prsta nehýbe (px)');
  const a = await p.run('T.ground(500, 500)'); await p.touch('touchMove', [[500, 500]]);
  let rest = 0;
  await p.drag([500, 500], [640, 640], 6, async (at) => { rest = Math.max(rest, await off(a, at)); });
  near(rest, 1.5, 'posun po 2 → 1 drží bod (px)');
  await p.touch('touchEnd');

  // Posledný pohyb a zdvihnutie prsta v tej istej snímke sa nestratia
  await p.run('T.pose({ x: -10, z: -5 })');
  await p.touch('touchStart', two);
  const last = await p.run('T.ground(650, 540)');
  await p.run('proto.stop()');
  await p.touch('touchMove', [[560, 580], [820, 620]]); await p.touch('touchEnd', [null, [820, 620]]);
  near(await off(last, [690, 600]), 1.5, 'pohyb tesne pred zdvihnutím (px)');
  await p.touch('touchEnd'); await p.run('proto.start()');
  await p.close();

  const q = await open('na výšku', 800, 1280);
  await q.run('T.pose({ x: -10, z: -5 })');
  notes.naVyskuPx = near(await held(q, [400, 900], [250, 800]), 1.5, 'na výšku (px)');
  await q.shot('5-na-vysku');
  await q.close();
}

async function playing() {
  const p = await open('hra');
  // Zber parkovného: kamera stojí, mince pribúdajú
  await p.run('T.pose({ x: -62, y: 3, z: -25, dist: 60, pitch: 0.6 })');
  const cars = await p.run('proto.lots[0].cars.filter((c) => c.ready).map((c) => T.screen(c.x, c.z, 1.1))');
  const before = await p.state(); const ready = cars.length;
  await p.touch('touchStart', [[cars[0].x, cars[0].y]]);
  for (const c of cars) await p.touch('touchMove', [[c.x, c.y]]);
  await p.touch('touchEnd');
  const left = await p.run('proto.lots[0].cars.filter((c) => c.ready).length');
  const after = await p.state();
  check(ready === 10 && left === 0, 'zber parkovného potiahnutím', { ready, left });
  check(after.x === before.x && after.z === before.z, 'pri zbere sa kamera nehýbe');

  // Ťuk na terminál a na stavbu ako doteraz
  await p.run('T.pose({})');
  const t = await p.run('(() => { const T0 = proto.layout.terminal; return T.screen(T0.x, T0.z, 6); })()');
  await p.tap(t.x, t.y);
  let s = await p.state();
  check(s.focused && s.dist === 66 && s.pitch === 0.42, 'ťuk na terminál', s);
  await p.run('T.pose({})');
  const site = await p.run('(() => { const b = proto.builds.sites.find((x) => !x.done); return { ...T.screen(b.m.position.x, b.m.position.z, b.m.position.y), id: b.id, w: b.w }; })()');
  await p.tap(site.x, site.y);
  s = await p.state();
  check(s.focused && Math.abs(s.dist - Math.max(46, site.w * 1.35)) < 0.01, 'ťuk na stavbu', { site, s });

  // Tlačidlo otáčania
  await p.run('T.pose({})');
  const ui = await p.run(`(() => { const r = (id) => document.getElementById(id).getBoundingClientRect();
    const a = r('turn'); const b = r('coins'); return { w: a.width, h: a.height, x: a.x + a.width / 2, y: a.y + a.height / 2,
    over: a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom, inside: a.right <= innerWidth && a.bottom <= innerHeight }; })()`);
  check(ui.w >= 96 && ui.h >= 96 && !ui.over && ui.inside, 'tlačidlo ≥ 96 px a nič neprekrýva', ui);
  const yaw = (await p.state()).yaw;
  await p.tap(ui.x, ui.y);
  const moving = await p.state();
  await sleep(1500);
  s = await p.state();
  check(Math.abs(s.yaw - yaw - Math.PI / 4) < 1e-6 && Math.abs(s.nyaw - s.yaw) < 0.01, 'ťuk = 45°', [yaw, s.yaw, s.nyaw]);
  check(moving.nyaw > yaw && moving.nyaw < s.yaw - 0.02, 'otáča sa plynulo', [yaw, moving.nyaw]);
  await p.tap(ui.x, ui.y); await p.tap(ui.x, ui.y); await p.tap(ui.x, ui.y);
  s = await p.state();
  check(Math.abs(s.yaw - yaw - Math.PI) < 1e-6 && s.x === -29, 'rýchle ťuky sa sčítajú a nič iné nerobia', s.yaw - yaw);
  await sleep(1500); await p.shot('6-po-tlacidle');

  // Sledovanie lietadla
  await p.run('T.pose({})');
  const plane = await p.run('T.screen(proto.hero.pos.x, proto.hero.pos.z, proto.hero.pos.y + 2)');
  await p.tap(plane.x, plane.y);
  s = await p.state();
  check(s.follow && (await p.run('proto.hero.state')) === 'fly', 'ťuk na lietadlo ho sleduje', s);
  await sleep(1500);
  const d0 = (await p.state()).dist; const y1 = (await p.state()).yaw;
  await p.touch('touchStart', [[500, 450], [780, 450]]);
  await p.touch('touchMove', [[470, 390], [810, 510]]);
  await p.touch('touchMove', [[430, 340], [850, 560]]);
  s = await p.state();
  check(s.follow && s.dist < d0 * 0.8 && s.yaw > y1 + 0.1, 'dva prsty pri sledovaní približujú a otáčajú', [d0, s.dist, s.yaw - y1]);
  await p.touch('touchEnd', [null, [850, 560]]); await p.drag([430, 340], [436, 344], 2);
  s = await p.state();
  check(s.follow, 'zdvihnutie prsta sledovanie neskončí');
  await p.touch('touchEnd');
  await sleep(600);
  check(Math.abs((await p.state()).dist - s.dist) < 0.01, 'priblíženie pri sledovaní vydrží');
  await p.tap(ui.x, ui.y);
  check((await p.state()).follow, 'tlačidlo sledovanie neskončí');
  await sleep(5000);
  await p.shot('7-sledovanie');
  const f = await p.state();
  await p.touch('touchStart', [[640, 500]]); await p.drag([640, 500], [760, 560], 6); await p.touch('touchEnd');
  s = await p.state();
  check(!s.follow && s.focused, 'posun jedným prstom sledovanie ukončí', s);
  await sleep(2500);
  s = await p.state();
  const B = await p.run('proto.rig.c.pan');
  check(Math.abs(s.ny - 5) < 0.3 && s.x >= B.x0 - 0.5 && s.x <= B.x1 + 0.5 && s.z >= B.z0 - 0.5 && s.z <= B.z1 + 0.5, 'po sledovaní sa cieľ vráti na zem a do hraníc', [f.x, f.y, f.z, s.x, s.ny, s.z]);
  notes.poSledovani = [f.x, f.y, f.z].map(Math.round);
  await p.tap(300, 700); await sleep(200);
  check((await p.state()).dist === 152, 'ťuk do trávy = celé letisko');

  // Posun počas sledovania ďaleko za letiskom a vo výške: bez skoku, potom sa cieľ sám vráti
  await p.run('proto.rig.followPlane({ view: () => ({ x: 220, y: 40, z: 150, dist: 90 }) })');
  await sleep(4000);
  const a = await p.state();
  await p.touch('touchStart', [[640, 500]]);
  const under = await p.run('T.ground(660, 500)');
  await p.touch('touchMove', [[660, 500]]);
  let slip = 0; // kamera klesá z výšky na zem, miesto pod prstom pritom ostáva
  for (let i = 0; i < 10; i++) {
    const at = await p.run(`T.frames(3).then(() => T.screen(${under.x}, ${under.z}))`);
    slip = Math.max(slip, Math.hypot(at.x - 660, at.y - 500));
  }
  notes.zoSledovaniaPx = near(slip, 3, 'posun zo sledovania vo výške drží miesto pod prstom (px)');
  check(a.x > 150 && !(await p.state()).follow, 'sledovanie ďaleko sa posunom ukončí', a.x);
  await p.touch('touchEnd'); await sleep(3500);
  s = await p.state();
  check(s.x <= B.x1 + 1 && s.z <= B.z1 + 1 && Math.abs(s.ny - 5) < 0.3, 'z diaľky sa vráti do hraníc', [s.x, s.z, s.ny]);
  await p.close();
}

const t0 = Date.now();
try {
  const done = await Promise.allSettled([oneFinger(), twoFingers(), playing()]);
  for (const d of done) if (d.status === 'rejected') fails.push(d.reason.stack || String(d.reason));
} finally { await Promise.all(browsers.map((b) => b.close())); server.close(); }
console.log(JSON.stringify(notes));
console.log(fails.length ? `CHYBA (${fails.length}):\n- ${fails.join('\n- ')}` : 'OK');
console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s`);
process.exit(fails.length ? 1 : 0); // prehliadače, ktoré tento test spustil, sú už zavreté
