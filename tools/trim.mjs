// Oreže ticho a lupnutie v mp3 nahrávke hlasu a uloží ju ako wav (mp3 dekóduje prehliadač robota, ffmpeg netreba).
// Hlasitosť nemení, mp3 zmaže. Potom treba prepísať kľúč v data/voice/*.json a zvýšiť CACHE_VERSION (hlasy sa cachujú podľa data/voice/).
// Spustenie: node tools/trim.mjs st_stand num_1 num_2 …
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createBrowser } from '../tests/robot/cdp.mjs';
import { speechBounds, writeWav } from './speech.mjs';

const VOICE = new URL('../assets/audio/voice/sk/', import.meta.url), RATE = 24000;
const LEAD = 0.02, TAIL = 0.12, FADE_IN = 0.005, FADE_OUT = 0.03;   // s; stíšenie konca je celé v tichu za slovom

const names = process.argv.slice(2);
const browser = createBrowser();
try {
  await browser.start();
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  for (const name of names) {
    const file = new URL(`${name}.mp3`, VOICE), b64 = readFileSync(file).toString('base64');
    const expression = `(async () => { const raw = Uint8Array.from(atob('${b64}'), (c) => c.charCodeAt(0)); const buf = await new OfflineAudioContext(1, 1, ${RATE}).decodeAudioData(raw.buffer); const bytes = new Uint8Array(new Float32Array(buf.getChannelData(0)).buffer); let t = ''; for (let i = 0; i < bytes.length; i += 8192) t += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(t); })()`;   // base64: veľké pole čísel cez ladiace spojenie viazne
    const { result } = await browser.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
    const samples = new Float32Array(new Uint8Array(Buffer.from(result.value, 'base64')).buffer), { start, end, sec } = speechBounds(samples, RATE);
    const from = Math.max(0, Math.round((start - LEAD) * RATE)), to = Math.round((end + TAIL) * RATE);
    const out = Array.from({ length: to - from }, (_, i) => samples[from + i] || 0);   // za koncom pôvodnej nahrávky ticho
    for (let i = 0; i < FADE_IN * RATE; i++) out[i] *= i / (FADE_IN * RATE);
    for (let i = 0; i < FADE_OUT * RATE; i++) out[out.length - 1 - i] *= i / (FADE_OUT * RATE);
    writeFileSync(new URL(`${name}.wav`, VOICE), writeWav(out, RATE));
    rmSync(file);
    console.log(`${name.padEnd(9)} ${sec.toFixed(2)} s → ${(out.length / RATE).toFixed(2)} s; reč bola ${start.toFixed(2)} až ${end.toFixed(2)} s`);
  }
} finally {
  await browser.close();
}
