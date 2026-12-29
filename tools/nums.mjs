// Nahrávky čísel 10 až 99: kópia z assets-raw/num/ (len na Paľovom PC) do assets/audio/voice/sk/, vyrovnaná na hlasitosť
// reči num_1 až num_9 (RMS), špička najviac 0,95 bez orezania. Originály nemení. Vypíše aj ticho na začiatku num_1 až
// num_9 a na konci st_stand. mp3 dekóduje prehliadač robota. Spustenie: node tools/nums.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createBrowser } from '../tests/robot/cdp.mjs';

const ROOT = new URL('../', import.meta.url), VOICE = new URL('assets/audio/voice/sk/', ROOT), PEAK = 0.95;

/** Hlasitosť reči (RMS okien po 20 ms nad 10 % najhlasnejšieho), špička a ticho na začiatku a konci (pod 3 % špičky). */
function measure(samples, rate) {
  const step = Math.round(rate / 50), frames = [];
  for (let i = 0; i + step <= samples.length; i += step) {
    let sum = 0;
    for (let k = i; k < i + step; k++) sum += samples[k] ** 2;
    frames.push(Math.sqrt(sum / step));
  }
  const top = Math.max(...frames), speech = frames.filter((f) => f > top * 0.1);
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  let a = 0, z = samples.length - 1;
  while (a < z && Math.abs(samples[a]) < peak * 0.03) a++;
  while (z > a && Math.abs(samples[z]) < peak * 0.03) z--;
  return { rms: Math.sqrt(speech.reduce((s, f) => s + f * f, 0) / speech.length), peak, lead: a / rate, tail: (samples.length - 1 - z) / rate, sec: samples.length / rate };
}

async function decodeMp3(names) {
  const browser = createBrowser();
  try {
    await browser.start();
    const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
    const out = {};
    for (const name of names) {
      const b64 = readFileSync(new URL(`${name}.mp3`, VOICE)).toString('base64');
      const expression = `(async () => { const raw = Uint8Array.from(atob('${b64}'), (c) => c.charCodeAt(0)); const buf = await new OfflineAudioContext(1, 1, 24000).decodeAudioData(raw.buffer); return Array.from(buf.getChannelData(0)); })()`;
      const { result } = await browser.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
      out[name] = measure(result.value, 24000);
    }
    return out;
  } finally {
    await browser.close();
  }
}

const old = await decodeMp3([...Array(9).keys()].map((i) => `num_${i + 1}`).concat('st_stand'));
for (const [name, m] of Object.entries(old)) console.log(`${name.padEnd(9)} ${m.sec.toFixed(2)} s, ticho ${m.lead.toFixed(2)} / ${m.tail.toFixed(2)} s, RMS ${m.rms.toFixed(3)}, špička ${m.peak.toFixed(2)}`);
const sorted = Object.keys(old).filter((k) => k !== 'st_stand').map((k) => old[k].rms).sort((a, b) => a - b), target = sorted[4];

const done = [];
for (let n = 10; n <= 99; n++) {
  const wav = Buffer.from(readFileSync(new URL(`assets-raw/num/num_${n}.wav`, ROOT)));
  let at = 12;
  while (wav.toString('ascii', at, at + 4) !== 'data') at += 8 + wav.readUInt32LE(at + 4) + (wav.readUInt32LE(at + 4) & 1);
  if (wav.readUInt16LE(22) !== 1 || wav.readUInt16LE(34) !== 16) throw new Error(`num_${n}: čakám mono 16 bit`);
  const rate = wav.readUInt32LE(24), count = wav.readUInt32LE(at + 4) / 2;
  const samples = Float64Array.from({ length: count }, (_, i) => wav.readInt16LE(at + 8 + i * 2) / 32768);
  const m = measure(samples, rate), gain = Math.min(target / m.rms, PEAK / m.peak);
  samples.forEach((s, i) => wav.writeInt16LE(Math.round(s * gain * 32767), at + 8 + i * 2));
  writeFileSync(new URL(`num_${n}.wav`, VOICE), wav);
  done.push({ n, gain, short: 20 * Math.log10((m.rms * gain) / target), before: m.rms });
}
const range = (list) => `${Math.min(...list).toFixed(3)} až ${Math.max(...list).toFixed(3)}`;
console.log(`cieľ RMS ${target.toFixed(3)}; pred ${range(done.map((d) => d.before))}, zosilnenie ${range(done.map((d) => d.gain))}`);
const quiet = done.filter((d) => d.short < -0.5);
console.log(`pod cieľom pre strop špičky: ${quiet.length} (najviac ${Math.min(0, ...done.map((d) => d.short)).toFixed(1)} dB: ${quiet.map((d) => d.n).join(' ')})`);
