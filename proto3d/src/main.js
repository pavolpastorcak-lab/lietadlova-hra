// Štart prototypu. Parametre v adrese: fps=1 (meranie), cas=vecer, stoj=1 (čas dňa stojí), tiene=0, ratio=1 (pevné rozlíšenie).
import { World } from './world.js';

const load = (n) => fetch(`./data/${n}.json`).then((r) => r.json());
const [pal, layout, planes, day] = await Promise.all(['palette', 'layout', 'planes', 'day'].map(load));
const world = new World(document.getElementById('c'), { pal, layout, planes, day }, new URLSearchParams(location.search));
window.proto = world; // na ladenie v konzole
world.step(0.001); // prvá snímka (príprava shaderov) ešte pod úvodným obrázkom
world.start();
document.getElementById('load').classList.add('gone');
performance.mark('ready');

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
