// Textúry vlajok v Phaseri (kreslí flagPaint.js z data/flags.json): `flag_xx` pre kvíz a pristátie,
// `flag_xx_s` pre mapu a `flag_xx_t` pre panel v hangári (menšie, bez trhaných hrán). Tyčka len na mape.
// Textúra vznikne, až keď ju scéna prvýkrát potrebuje: všetkých 60 pri štarte ho na PC predĺžilo o 0,2 s.
import * as data from '../systems/data.js';
import { renderFlag, bodyBox } from './flagPaint.js';

const BIG = 384, SMALL = 96, TINY = 68;   // šírky textúr v px (výška 0,75 ×)

const defs = () => (data.get('flags') || {}).flags || {};
export const hasFlag = (key) => !!defs()[key];

// Vráti meno textúry. Bez kresby v dátach textúra nevznikne a addSprite vráti null.
function texture(scene, key, name, width) {
  // addImage, nie addCanvas: CanvasTexture číta pixely späť z grafickej karty (desiatky ms na textúru).
  if (hasFlag(key) && !scene.textures.exists(name)) scene.textures.addImage(name, renderFlag(defs()[key], width));
  return name;
}
export const bigFlag = (scene, key) => key && texture(scene, key, key, BIG);
export const smallFlag = (scene, key) => key && texture(scene, key, `${key}_s`, SMALL);
export const tinyFlag = (scene, key) => key && texture(scene, key, `${key}_t`, TINY);

// Tyčka, ktorej sa dotýka ľavý okraj vlajky so stredom (x, y) a šírkou textúry w. Vráti dva tvary (pod vlajku).
export function flagPole(scene, key, x, y, w) {
  const def = defs()[key];
  if (!def) return [];
  const h = w * 0.75, box = bodyBox(def, w);
  const px = x - w / 2 + box.x - 1.5, top = y - h / 2 + box.y - 4, bottom = y + h / 2;
  return [scene.add.rectangle(px, (top + bottom) / 2, 5, bottom - top, 0xaab4c0).setStrokeStyle(1.5, 0x4a5568),
    scene.add.circle(px, top, 5, 0xffc93c).setStrokeStyle(1.5, 0x8a6a10)];
}
