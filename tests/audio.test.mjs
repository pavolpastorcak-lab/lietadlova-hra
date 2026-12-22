// Node test audio.js s mockom AudioContext a fetch: node tests/audio.test.mjs
import assert from 'node:assert/strict';

let state = 'running', ctxCount = 0, resumeMode = 'ok', fetchFail = {}, fetchCalls = {};
function link(from, to) { assert.equal(to.ctx, from.ctx, 'uzly z rôznych kontextov'); from.to = to; }
class Src { constructor(ctx) { this.ctx = ctx; this.playbackRate = {}; } connect(to) { link(this, to); } addEventListener(e, f) { if (e === 'ended') this.end = f; }
  start() { started.push(this); } stop() { this.stopped = true; this.end && this.end(); } }
let last = null, started = [];
class Ctx {
  constructor() { last = this; ctxCount += 1; this.destination = { ctx: this }; this.id = ctxCount; this.state = state; }
  resume() { if (resumeMode === 'ok') { this.state = 'running'; return Promise.resolve(); } return new Promise(() => {}); }
  close() { this.state = 'closed'; }
  decodeAudioData(b) { return Promise.resolve({ b }); }
  createBufferSource() { return new Src(this); }
  createGain() { return { ctx: this, gain: {}, connect(to) { link(this, to); }, disconnect() {} }; }
}
globalThis.window = { AudioContext: Ctx, addEventListener() {} };
globalThis.fetch = (url) => {
  fetchCalls[url] = (fetchCalls[url] || 0) + 1;
  if (fetchFail[url] > 0) { fetchFail[url] -= 1; return Promise.reject(new Error('sieť')); }
  return Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(4)) });
};
const audio = await import('../src/systems/audio.js');
const voice = { sfx_a: { file: 'a.mp3', volume: 0.7 }, sfx_b: { file: 'b.mp3' }, loop_x: { file: 'x.mp3' } };
for (let i = 0; i < 60; i++) voice['v' + i] = { file: `v${i}.mp3` };
audio.init(voice);
const u = (f) => `./assets/audio/${f}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Reťaz zdroja: gain kľúča → spoločný gain (hlasy / sfx) → výstup svojho kontextu.
const chain = (src) => {
  const key = src.to, bus = key.to;
  assert.equal(bus.to, src.ctx.destination, 'spoločný gain ide na výstup');
  return { key: key.gain.value, bus: bus.gain.value, node: bus };
};
const playNow = async (key) => { started = []; audio.play(key); await wait(30); assert.equal(started.length, 1, key); return chain(started[0]); };

// 0) hlasitosti sa dajú nastaviť pred prvým zvukom a AudioContext tým nevznikne
assert.deepEqual(audio.masterVolumes(), { voice: 1, sfx: 1 });
audio.setMasterVolumes({ voice: 1, sfx: 1 });
assert.equal(ctxCount, 0);

// 1) zlyhanie 2x (aj retry) sa nekešuje, ďalší play skúsi znova a uspeje
fetchFail[u('v0.mp3')] = 2;
assert.equal(await audio.has('v0'), false);
assert.equal(fetchCalls[u('v0.mp3')], 2);
assert.equal(await audio.has('v0'), true);
assert.equal(fetchCalls[u('v0.mp3')], 3);
// 1b) jedno zlyhanie: interný retry to zachráni
fetchFail[u('v1.mp3')] = 1;
assert.equal(await audio.has('v1'), true);

// 2) LRU: max MAX_VOICES hlasov, sfx ostane
await audio.has('sfx_a');
for (let i = 2; i < 60; i++) await audio.has('v' + i);
const keys = audio.cachedKeys();
assert.equal(keys.filter((k) => !k.startsWith('sfx_')).length, audio.MAX_VOICES);
assert.ok(keys.includes('sfx_a'));
assert.ok(!keys.includes('v0') && keys.includes('v59'));
// vyhodený hlas sa dá znova načítať
assert.equal(await audio.has('v0'), true);

// 3) slučka drží buffer, kým hrá (aj nie-sfx kľúč)
const lp = audio.loop('loop_x'); await wait(20);
assert.equal(audio.activeLoops(), 1);
for (let i = 1; i < 60; i++) await audio.has('v' + i);
assert.ok(audio.cachedKeys().includes('loop_x'));
lp.stop(); assert.equal(audio.activeLoops(), 0);

// 4) suspended: play počká na resume a potom zahrá
last.state = 'suspended'; resumeMode = 'ok'; started = [];
audio.play('v5'); await wait(30);
assert.equal(started.length, 1); assert.equal(last.state, 'running');
// interrupted sa berie ako suspended
last.state = 'interrupted'; started = [];
audio.play('v6'); await wait(30);
assert.equal(started.length, 1); assert.equal(last.state, 'running');

// 5) resume sa nesplní: po limite aj tak zahrá (a po 2 zlyhaniach vznikne nový kontext, cache sa vyčistí)
resumeMode = 'never'; const c1 = last; c1.state = 'suspended'; started = [];
const n0 = ctxCount;
audio.play('v7'); await wait(600);
assert.equal(started.length, 1); assert.equal(ctxCount, n0);          // 1. zlyhanie: hrá, kontext ostal
audio.play('v8'); await wait(600);
assert.equal(c1.state, 'closed'); assert.equal(ctxCount, n0 + 1);      // 2. zlyhanie: nový kontext
assert.deepEqual(audio.cachedKeys().filter((k) => k !== 'v8'), []);    // cache vyčistená
// 6) closed kontext sa nahradí novým a hlas zahrá
resumeMode = 'ok'; last.state = 'closed'; started = [];
audio.play('v9'); await wait(40);
assert.equal(started.length, 1); assert.equal(ctxCount, n0 + 2);
// 7) starší hlas po novšom nezačne (seq guard) a stopVoice zruší načítavaný hlas
started = []; audio.play('v10'); audio.play('v11'); await wait(40);
assert.equal(started.length, 1);
started = []; audio.play('v12'); audio.stopVoice(); await wait(40);
assert.equal(started.length, 0);

// 8) 100 % = ako doteraz: gain kľúča podľa voice.json, spoločný gain 1; hlasy a sfx majú každý svoj
const v100 = await playNow('v13'), a100 = await playNow('sfx_a');
assert.deepEqual([v100.key, v100.bus, a100.key, a100.bus], [1, 1, 0.7, 1]);
assert.notEqual(v100.node, a100.node);
assert.equal((await playNow('v14')).node, v100.node, 'hlasy majú jeden spoločný gain');
assert.equal((await playNow('sfx_b')).node, a100.node, 'efekty majú jeden spoločný gain');

// 9) 0 % = zosilnenie 0, platí hneď a len pre svoj druh; medzi tým druhá mocnina; mimo rozsahu sa oreže
audio.setMasterVolumes({ voice: 0 });
assert.deepEqual([v100.node.gain.value, a100.node.gain.value], [0, 1]);
assert.equal((await playNow('v15')).bus, 0);
audio.setMasterVolumes({ sfx: 0.5 });
assert.deepEqual([v100.node.gain.value, a100.node.gain.value], [0, 0.25]);
audio.setMasterVolumes({ voice: 7, sfx: -1 });
assert.deepEqual(audio.masterVolumes(), { voice: 1, sfx: 0 });
audio.setMasterVolumes({ voice: NaN, sfx: undefined });
assert.deepEqual(audio.masterVolumes(), { voice: 1, sfx: 0 });

// 10) bežiaca slučka: posuvník platí hneď, setVolume slučky sa s ním násobí
audio.setMasterVolumes({ sfx: 1 });
started = [];
const run = audio.loop('sfx_b'); await wait(30);
const src = started[0];
audio.setMasterVolumes({ sfx: 0.6 });
assert.ok(Math.abs(chain(src).bus - 0.36) < 1e-9);
assert.equal(chain(src).key, 1);
run.setVolume(0.4);
assert.equal(chain(src).key, 0.4);
assert.ok(Math.abs(chain(src).bus - 0.36) < 1e-9);
run.stop();

// 11) nový AudioContext: spoločné gainy vzniknú nanovo s uloženou hlasitosťou
audio.setMasterVolumes({ voice: 0.5, sfx: 0 });
last.state = 'closed';
const fresh = await playNow('v16');
assert.equal(ctxCount, n0 + 3);
assert.equal(fresh.bus, 0.25);
assert.equal((await playNow('sfx_a')).bus, 0);
audio.setMasterVolumes({ voice: 1 });
assert.equal(fresh.node.gain.value, 1, 'po resete mení posuvník nové uzly');
resumeMode = 'never'; last.state = 'suspended';
audio.play('v17'); await wait(600);
started = []; audio.play('v18'); await wait(600);
assert.equal(ctxCount, n0 + 4);                       // resetCtx po dvoch zlyhaných resume
assert.equal(chain(started[0]).bus, 1);
resumeMode = 'ok';

// 12) ukážka: stíši sa efekt aj hlas, aj keď sa ešte len načítava
audio.setMasterVolumes({ voice: 1, sfx: 1 });
last.state = 'running';
for (const key of ['sfx_a', 'v19']) {
  started = [];
  let stopSample = audio.sample(key); await wait(30);
  assert.equal(started.length, 1, key);
  assert.equal(chain(started[0]).bus, 1);
  stopSample();
  assert.equal(started[0].stopped, true, key);
  started = [];
  stopSample = audio.sample(key); stopSample(); await wait(30);
  assert.equal(started.length, 0, key + ' stíšený pred štartom');
}
console.log('OK: audio.test.mjs');
process.exit(0);
