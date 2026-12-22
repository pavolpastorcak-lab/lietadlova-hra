// Skúšobná stránka 3D letiska: tie isté moduly ako hra (src/three, data/port), navyše stavby, mince a vlastná slučka.
import { World } from '../../src/three/world.js';
import { Hud } from '../../src/three/fx.js';

const load = (n) => fetch(`../data/port/${n}.json`).then((r) => r.json());
const [pal, layout, planes, day, game] = await Promise.all(['palette', 'layout', 'models', 'day', 'game'].map(load));
const el = (id) => document.getElementById(id);
const world = new World(el('c'), { pal, layout, planes, day, quality: game.quality }, new URLSearchParams(location.search),
  { turn: el('turn'), fps: el('fps'), hud: new Hud() });
window.proto = world;
world.buildAll();
document.addEventListener('visibilitychange', () => (document.hidden ? world.stop() : world.start()));
world.step(0.001); world.start();
el('load').classList.add('gone');
performance.mark('ready');

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
