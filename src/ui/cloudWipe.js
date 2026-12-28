// Oblak cez celú obrazovku medzi letiskom a 3D letom (L2): chumáče vyrastú z bodu pred nosom a pod nimi nabehne
// plná vrstva, neskôr sa rozostúpi. HTML nad všetkým (z-index 12), pohlcuje dotyk. Každé `hotovo` sa zavolá práve raz:
// po dobehnutí, po poistke (maxSec viditeľného času) aj pri remove(), aby nikto neostal čakať.
import { mixColor, smooth } from '../three/takeoff/math.js';

const CSS = `position:fixed;inset:0;z-index:12;overflow:hidden;touch-action:none`;

// Kam sa chumáče rozídu (podiel okna) a aké sú veľké (podiel uhlopriečky): pevné, aby oblak vyzeral vždy rovnako.
const SPOTS = [[0.08, 0.14], [0.36, 0.08], [0.66, 0.12], [0.93, 0.18], [0.14, 0.52], [0.44, 0.42], [0.74, 0.48], [0.96, 0.56],
  [0.06, 0.88], [0.32, 0.8], [0.56, 0.9], [0.84, 0.84], [0.5, 0.64], [0.24, 0.3], [0.78, 0.28], [0.62, 0.68]];

/** cfg = takeoff.json → cloud, color = farba podľa oblohy letiska, night 0..1. */
export function createCloud(cfg, color, night = 0) {
  const root = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'cloudWipe' }));
  root.style.cssText = CSS;
  const make = (css) => { const n = root.appendChild(document.createElement('div')); n.style.cssText = `position:absolute;${css}`; return n; };
  const solid = make('inset:0;opacity:0');
  const puffs = SPOTS.slice(0, cfg.puffs).map(() => make('border-radius:50%'));
  let from = [0.7, 0.4], stage = 'idle', t = 0, last = 0, raf = 0, age = 0, done = null, tint = null;

  const paint = (now) => {
    const light = mixColor(color, cfg.light, night > 0.6 ? 0.18 : 0.45);
    solid.style.background = `linear-gradient(${mixColor(color, light, 0.5)}, ${color})`;
    const diag = Math.hypot(innerWidth, innerHeight);
    puffs.forEach((node, i) => {
      const [sx, sy] = SPOTS[i], r = diag * (0.17 + (i % 4) * 0.025);
      const lag = (i % 5) * 0.08, k = smooth((now.grow - lag) / (1 - lag));
      const x = (from[0] + (sx - from[0]) * k + (sx - 0.5) * now.apart) * innerWidth;
      const y = (from[1] + (sy - from[1]) * k + (sy - 0.5) * now.apart) * innerHeight;
      node.style.width = node.style.height = `${2 * r}px`;
      node.style.background = `radial-gradient(circle at 46% 36%, ${light} 0%, ${color} 46%, ${color}00 70%)`;
      node.style.opacity = now.puff;
      node.style.transform = `translate(${x - r}px, ${y - r}px) scale(${0.15 + 0.85 * k + now.apart * 0.5})`;
    });
    solid.style.opacity = now.solid;
  };

  // Zavolá čakajúce hotovo (najviac raz).
  const answer = () => { const fn = done; done = null; fn?.(); };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  const frameStep = (stamp) => {
    if (stage !== 'closing' && stage !== 'opening') return;
    const dt = last ? Math.min(0.05, (stamp - last) / 1000) : 0;   // po skrytí hry nič neposkočí
    last = stamp;
    t += dt;
    if (stage === 'closing') {
      const p = Math.min(1, t / cfg.closeSec);
      paint({ grow: p, puff: 1, solid: smooth((p - 0.35) / 0.65), apart: 0 });
      if (p >= 1) { stage = 'full'; raf = 0; requestAnimationFrame(() => requestAnimationFrame(answer)); return; }   // až keď je naozaj na obraze
    } else {
      const p = Math.min(1, t / cfg.openSec);
      if (tint) color = mixColor(tint.from, tint.to, p / 0.4);
      paint({ grow: 1, puff: 1 - smooth((p - 0.35) / 0.65), solid: 1 - smooth(p / 0.6), apart: smooth(p) * 0.7 });
      if (p >= 1) { raf = 0; cloud.remove(); return; }
    }
    raf = requestAnimationFrame(frameStep);
  };
  const run = (name, fn) => { stop(); stage = name; t = last = 0; done = fn; raf = requestAnimationFrame(frameStep); };
  const guard = setInterval(() => {
    if (document.visibilityState === 'visible') age += 250;
    if (age >= cfg.maxSec * 1000) cloud.remove();
  }, 250);

  const cloud = {
    get state() { return stage; },
    /** origin = [x, y] v pixeloch okna. */
    close(origin, onFull) {
      from = [origin[0] / innerWidth, origin[1] / innerHeight];
      paint({ grow: 0, puff: 1, solid: 0, apart: 0 });
      run('closing', onFull);
    },
    /** sky = 'day' | 'dusk' (obloha letu). Keď oblak už nie je, hotovo sa zavolá hneď. */
    open(sky, onDone) {
      if (stage === 'gone') { onDone?.(); return; }
      tint = sky === 'dusk' && night < 0.5 ? { from: color, to: cfg.dusk } : null;
      run('opening', onDone);
    },
    remove() {
      if (stage === 'gone') return;
      stage = 'gone';
      stop();
      clearInterval(guard);
      root.remove();
      answer();
    },
  };
  root.addEventListener('contextmenu', (e) => e.preventDefault());
  return cloud;
}
