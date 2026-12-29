// node tests/gauges.test.mjs
// Prístroje pri pristátí (ui/gauges.js): smer a doraz horizontu, rozsah výškomera a celé oblety zo skutočných pravidiel.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { FLYING, horizon, needle } from '../src/ui/gauges.js';
import { createRun } from '../src/three/landing/math.js';
import { checkGauges, checkLanding } from '../src/systems/flight3d.js';

const cfg = JSON.parse(readFileSync(new URL('../data/port/landing.json', import.meta.url), 'utf8'));
checkLanding(cfg);
checkGauges(cfg.gauges);
// Pokazené dáta prístrojov sa nájdu, ale nie sú dôvodom zahodiť 3D pristátie.
for (const bad of [undefined, { ...cfg.gauges, on: 1 }, { ...cfg.gauges, size: 'veľký' }, { ...cfg.gauges, colors: {} }]) assert.throws(() => checkGauges(bad), /landing\.gauges/);
checkLanding({ ...cfg, gauges: undefined });
const G = cfg.gauges, deg = 180 / Math.PI, [low, high] = G.sweep;
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a} namiesto ${b}`);

// Náklon presne podľa lietadla a opačným smerom: bank + = pravé krídlo dole → horizont doľava (CSS záporný uhol).
for (const bank of [0, 0.1, cfg.steer.bank, -cfg.steer.bank, cfg.around.bank]) near(horizon(G, bank, 0).roll, -bank * deg, `náklon ${bank}`);
assert.ok(horizon(G, 0.3, 0).roll < 0 && horizon(G, -0.3, 0).roll > 0, 'náklon doprava nakloní horizont doľava');
assert.ok(horizon(G, 0, cfg.around.pitch).shift > 0 && horizon(G, 0, cfg.approach.pitch).shift < 0, 'nos hore posunie horizont dole');
// Doraz horizontu: bežné hodnoty sa nestretnú s dorazom, prehnané ostanú na ňom.
assert.ok(G.bankMax >= Math.max(cfg.steer.bank, cfg.around.bank) && G.pitchMax >= Math.max(cfg.around.pitch, cfg.approach.flarePitch, -cfg.approach.pitch), 'doraz horizontu neorezáva hru');
near(horizon(G, 9, 9).roll, -G.bankMax * deg, 'doraz náklonu');
near(horizon(G, -9, -9).shift, -G.pitchMax * G.pitchUnits, 'doraz stúpania');

// Výškomer: nula pri dotyku, najvyššia hodnota, doraz z oboch strán, pásik tesne nad zemou.
near(needle(G, 0), low, 'výška 0');
near(needle(G, G.heightMax), high, 'najvyššia výška');
near(needle(G, G.heightMax * 3), high, 'horný doraz');
near(needle(G, -5), low, 'dolný doraz');
assert.ok(high - low < 360 && high > low, 'ručička nejde dookola');
assert.ok(G.strip > 0 && G.strip < cfg.approach.yDecide && G.heightMax > cfg.approach.y0, 'pásik tesne nad zemou, rozsah nad začiatkom priblíženia');

// Celé pristátie po 1/60 s: oblet aj dosadnutie. Ručička ani horizont neskáču a ručička nenarazí na doraz.
function fly(land) {
  const run = createRun(cfg, { level: 2, gearFixed: false, runwayZ: 0, taxiZ: 20, rnd: () => 0.9 });
  let top = 0, last = null, jump = 0, roll = 0, cloud = false;
  const phases = new Set();
  for (let i = 0; i < 60 * 60 && !cloud && run.phase !== 'roll'; i++) {
    if (land && run.ask) run.extend();
    run.step(1 / 60, land ? -Math.sign(run.d) : 0);
    cloud = run.events.splice(0).some((e) => e.type === 'cloud');
    if (!FLYING.includes(run.phase)) break;
    phases.add(run.phase);
    const a = needle(G, run.y), h = horizon(G, run.bank, run.pitch);
    if (last) { jump = Math.max(jump, Math.abs(a - last.a)); roll = Math.max(roll, Math.abs(h.roll - last.roll)); }
    last = { a, roll: h.roll };
    top = Math.max(top, run.y);
  }
  return { run, top, jump, roll, phases: [...phases], cloud, end: last };
}

const around = fly(false);
assert.ok(around.phases.join() === 'approach,around' && around.cloud, `oblet: ${around.phases}`);
assert.ok(around.end.a > needle(G, cfg.approach.yDecide), 'pri oblete ručička stúpa');
const down = fly(true);
assert.ok(down.phases.join() === 'approach,flare' && down.run.phase === 'roll', `dosadnutie: ${down.phases}`);
near(needle(G, down.run.y), low, 'po dotyku nula');
assert.ok(down.end.a - low < 3, `tesne pred dotykom je ručička pri nule (${(down.end.a - low).toFixed(1)}°)`);
// Cloud sa pri obleti zatvára ešte chvíľu (takeoff.json → cloud.closeSec): aj vtedy ostane ručička pod dorazom.
const { cloud: C } = JSON.parse(readFileSync(new URL('../data/port/takeoff.json', import.meta.url), 'utf8'));
const later = around.top + cfg.around.climb * C.closeSec;
assert.ok(later < G.heightMax, `najvyššie pri oblete ${later.toFixed(1)} z ${G.heightMax}`);
for (const [what, r] of [['oblet', around], ['dosadnutie', down]]) assert.ok(r.jump < 3 && r.roll < 3, `${what}: ručička ani horizont neskáču (${r.jump.toFixed(2)}°, ${r.roll.toFixed(2)}° za snímku)`);

console.log(`OK: horizont a výškomer (oblet vystúpi na ${around.top.toFixed(1)}, pod oblakom najviac ${later.toFixed(1)} z ${G.heightMax}; skok ručičky najviac ${Math.max(around.jump, down.jump).toFixed(2)}° za snímku).`);
