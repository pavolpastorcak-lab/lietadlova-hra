// Čítanie a zápis wav (mono 16 bit) a hranice reči v nahrávke. Bez závislostí: používa ho tools/trim.mjs,
// tools/nums.mjs aj tests/stand.test.mjs, takže orezanie a stráženie merajú rovnako.

/** wav → { rate, samples (−1..1), data (posun údajov v bajtoch) }. */
export function readWav(wav) {
  let at = 12;
  while (wav.toString('ascii', at, at + 4) !== 'data') at += 8 + wav.readUInt32LE(at + 4) + (wav.readUInt32LE(at + 4) & 1);
  if (wav.readUInt16LE(22) !== 1 || wav.readUInt16LE(34) !== 16) throw new Error('čakám mono 16 bit');
  const data = at + 8, count = wav.readUInt32LE(at + 4) / 2;
  return { rate: wav.readUInt32LE(24), data, samples: Float64Array.from({ length: count }, (_, i) => wav.readInt16LE(data + i * 2) / 32768) };
}

export function writeWav(samples, rate) {
  const wav = Buffer.alloc(44 + samples.length * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + samples.length * 2, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write('data', 36); wav.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((s, i) => wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), 44 + i * 2));
  return wav;
}

/**
 * Začiatok a koniec reči v sekundách. Okná po 10 ms nad 1,5 % najhlasnejšieho (tichá koncovka „ť“ je okolo 2 %); od najhlasnejšieho sa ide na obe strany cez
 * pauzy do `gap` s (záver pred „ť“ je kratší). Osamotené lupnutie ďaleko od slova sa preto neráta.
 */
export function speechBounds(samples, rate, gap = 0.25) {
  const step = Math.round(rate / 100), frames = [];
  for (let i = 0; i + step <= samples.length; i += step) {
    let sum = 0;
    for (let k = i; k < i + step; k++) sum += samples[k] ** 2;
    frames.push(Math.sqrt(sum / step));
  }
  const top = Math.max(...frames), limit = Math.max(top * 0.015, 0.003), hole = Math.round(gap * 100);
  const reach = (dir) => {
    let last = frames.indexOf(top);
    for (let i = last + dir; i >= 0 && i < frames.length && Math.abs(i - last) <= hole; i += dir) if (frames[i] > limit) last = i;
    return last;
  };
  return { start: (reach(-1) * step) / rate, end: ((reach(1) + 1) * step) / rate, sec: samples.length / rate };
}
