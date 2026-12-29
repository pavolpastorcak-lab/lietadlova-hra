// Smajlíky cestujúcich po dosadnutí v 3D: vyletia v rade nad lietadlo, trup nikdy nezakryjú. gap je v herných px,
// rise v jednotkách sveta (data/port/landing.json → smiles).
import { frame } from '../../ui/hudParts.js';
import { smooth } from '../../three/takeoff/math.js';

/** s = { n, t }, stage = three/landing/stage.js. Vráti false, keď dohrali. */
export function stepSmiles(s, c, stage, run, layer, dt) {
  s.t += dt;
  const u = s.t / c.sec, f = frame(), mid = stage.above(run, 0, 0), top = stage.top(run) - c.gap * 0.6 * f.k;
  for (let i = 0; i < s.n; i++) {
    const k = smooth(u * 1.6 - i * 0.12);
    const y = top + stage.above(run, 0, c.rise * k)[1] - mid[1];
    layer.smile(i, u < 1 && k > 0 ? { x: mid[0] + (i - (s.n - 1) / 2) * c.gap * f.k, y } : null);
  }
  return u < 1;
}
