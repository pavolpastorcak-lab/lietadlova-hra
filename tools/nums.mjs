// Nahrávky čísel 10 až 99: kópia z assets-raw/num/ (len na Paľovom PC) do assets/audio/voice/sk/, vyrovnaná na hlasitosť
// reči num_1 až num_9 (RMS), špička najviac 0,95 bez orezania. Originály nemení. Spustenie: node tools/nums.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { readWav } from './speech.mjs';

const ROOT = new URL('../', import.meta.url), VOICE = new URL('assets/audio/voice/sk/', ROOT), PEAK = 0.95;

/** Hlasitosť reči (RMS okien po 20 ms nad 10 % najhlasnejšieho) a špička. */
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
  return { rms: Math.sqrt(speech.reduce((s, f) => s + f * f, 0) / speech.length), peak };
}

const sorted = Array.from({ length: 9 }, (_, i) => {
  const { samples, rate } = readWav(readFileSync(new URL(`num_${i + 1}.wav`, VOICE)));
  return measure(samples, rate).rms;
}).sort((a, b) => a - b), target = sorted[4];

const done = [];
for (let n = 10; n <= 99; n++) {
  const wav = Buffer.from(readFileSync(new URL(`assets-raw/num/num_${n}.wav`, ROOT)));
  const { samples, rate, data } = readWav(wav);
  const m = measure(samples, rate), gain = Math.min(target / m.rms, PEAK / m.peak);
  samples.forEach((s, i) => wav.writeInt16LE(Math.round(s * gain * 32767), data + i * 2));
  writeFileSync(new URL(`num_${n}.wav`, VOICE), wav);
  done.push({ n, gain, short: 20 * Math.log10((m.rms * gain) / target), before: m.rms });
}
const range = (list) => `${Math.min(...list).toFixed(3)} až ${Math.max(...list).toFixed(3)}`;
console.log(`cieľ RMS ${target.toFixed(3)}; pred ${range(done.map((d) => d.before))}, zosilnenie ${range(done.map((d) => d.gain))}`);
const quiet = done.filter((d) => d.short < -0.5);
console.log(`pod cieľom pre strop špičky: ${quiet.length} (najviac ${Math.min(0, ...done.map((d) => d.short)).toFixed(1)} dB: ${quiet.map((d) => d.n).join(' ')})`);
