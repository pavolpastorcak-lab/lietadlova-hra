// Ikony a rámy v Phaseri (kreslí iconPaint.js z data/icons.json). Textúra `ic_*` vznikne pri prvom použití,
// v dvojnásobnom rozlíšení. Čo sa ukáže až počas hry, scéna vyrobí vopred cez iconTexture().
import * as data from '../systems/data.js';
import { renderIcon, renderCard, iconBox, tokens, CARD_PAD } from './iconPaint.js';

const SS = 2;   // textúra je toľkokrát väčšia než na obrazovke (hrany sa netrhajú)

export const icfg = () => data.get('icons');
/** Farba podľa mena z dát: css ('#…') a číslo pre Phaser. */
export const css = (name) => tokens(icfg())[name];
export const color = (name) => Phaser.Display.Color.HexStringToColor(css(name)).color;
/** Text v štýle hry. */
export const textStyle = (size, extra = {}) => ({ fontFamily: icfg().style.font, fontSize: `${size}px`, fontStyle: '800', color: css('text'), ...extra });

/** Meno textúry ikony pre šírku `w` na obrazovke (vyrobí ju, ak ešte nie je). */
export function iconTexture(scene, name, w) {
  const px = Math.max(1, Math.round(w * SS));
  const key = `ic_${name}_${px}`;
  // addImage, nie addCanvas: CanvasTexture číta pixely späť z grafickej karty (desiatky ms na textúru).
  if (!scene.textures.exists(key)) scene.textures.addImage(key, renderIcon(icfg(), name, px));
  return key;
}

/** Obrázok ikony. opts.w alebo opts.h = veľkosť plochy ikony (bez tieňa); (x, y) = kotva z dát, inak stred. */
export function addIcon(scene, name, x, y, { w, h }) {
  const def = icfg().icons[name], box = iconBox(def);
  const width = w ?? (h * box.w) / box.h;
  const img = scene.add.image(x, y, iconTexture(scene, name, width));
  const s = Math.max(1, Math.round(width * SS)) / box.w;   // px textúry na jednotku dát
  return img.setScale(width / (box.w * s)).setOrigin(((box.pad + box.ax) * s) / img.width, ((box.pad + box.ay) * s) / img.height);
}

/** Rám w×h so stredom (x, y). opts.edge ('$meno') a opts.edgeWidth = výrazný rám. */
export function addCard(scene, x, y, w, h, opts = {}) {
  const key = `ic_card_${w}x${h}_${opts.edge || ''}_${opts.edgeWidth || ''}`;
  if (!scene.textures.exists(key)) scene.textures.addImage(key, renderCard(icfg(), w, h, SS, opts));
  return scene.add.image(x, y, key).setScale(1 / SS);
}

export { CARD_PAD };
