// Vlajky kreslené z dát (data/flags.json) na Canvas 2D. Bez Phaseru: dá sa použiť aj ako textúra v 3D.
// Súradnice vrstiev: plocha 300×200 (3:2), vlajka môže mať vlastnú šírku (`width`, švajčiarska 200).
// Vrstva = [typ, ...argumenty] (ui/layers.js). Prvá vrstva (fill, h, v) kryje celú plochu.

import { LAYERS, stroke } from './layers.js';

export { LAYERS };

export const UNIT_W = 300;
export const UNIT_H = 200;
const TEXTURE_RATIO = 0.75;   // textúra 4:3, vlajka 3:2 v strede, okolo miesto na zvlnenie a tieň
const BODY = 0.92;            // šírka vlajky 3:2 voči šírke textúry
const WAVE = 0.026;           // výška vlny voči výške vlajky
const WAVES = 1.15;           // počet vĺn na šírku
const SHADE = 0.11;           // najtmavší záhyb (vrcholy ostávajú čisté, biela ostáva biela)
const TAU = Math.PI * 2;

export const flagWidth = (def) => def.width || UNIT_W;

// Plochá vlajka do obdĺžnika (bez zvlnenia a tieňa), ľubovoľná veľkosť.
export function paintFlag(ctx, def, x, y, w, h) {
  const W = flagWidth(def);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / W, h / UNIT_H);
  ctx.beginPath();
  ctx.rect(0, 0, W, UNIT_H);
  ctx.clip();
  def.layers.forEach(([type, ...args]) => LAYERS[type](ctx, args, W, UNIT_H));
  ctx.restore();
}

// Kde v textúre šírky `width` (výška 0,75 × width) leží samotná vlajka.
export function bodyBox(def, width) {
  const height = Math.round(width * TEXTURE_RATIO);
  const h = Math.round((width * BODY * UNIT_H) / UNIT_W);
  const w = Math.round((h * flagWidth(def)) / UNIT_H);
  return { x: Math.round((width - w) / 2), y: Math.round((height - h) / 2), w, h };
}

function canvas(width, height) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

// Vlajka v štýle 3D letiska: jemné zvlnenie (pri tyčke rovná), tmavšie záhyby, obrys a mäkký tieň.
export function renderFlag(def, width, { wave = true, shadow = true } = {}) {
  const height = Math.round(width * TEXTURE_RATIO);
  const box = bodyBox(def, width);
  const flat = canvas(box.w, box.h);
  paintFlag(flat.getContext('2d'), def, 0, 0, box.w, box.h);

  const amp = wave ? box.h * WAVE : 0;
  const dy = (u) => amp * Math.sin(u * TAU * WAVES) * Math.min(1, u * 2.5);
  const cloth = canvas(width, height);
  const ctx = cloth.getContext('2d');
  for (let i = 0; i < box.w; i++) ctx.drawImage(flat, i, 0, 1, box.h, box.x + i, box.y + dy(i / box.w), 1, box.h);

  if (amp) {   // záhyby podľa sklonu vlny, len na látke (source-atop)
    const slope = (u) => dy(Math.min(1, u + 0.01)) - dy(u);
    const max = Math.max(...Array.from({ length: 33 }, (_, i) => slope(i / 32)));
    const g = ctx.createLinearGradient(box.x, 0, box.x + box.w, 0);
    for (let i = 0; i <= 32; i++) g.addColorStop(i / 32, `rgba(10,20,50,${(Math.max(0, slope(i / 32) / max) * SHADE).toFixed(3)})`);
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'source-over';
  }

  const edge = new Path2D();
  const step = Math.max(1, Math.round(box.w / 60));
  const xs = [];
  for (let i = 0; i < box.w; i += step) xs.push(i);
  xs.push(box.w);
  xs.forEach((i, k) => edge[k ? 'lineTo' : 'moveTo'](box.x + i, box.y + dy(i / box.w)));
  [...xs].reverse().forEach((i) => edge.lineTo(box.x + i, box.y + box.h + dy(i / box.w)));
  edge.closePath();
  stroke(ctx, 'rgba(45,55,75,0.6)', Math.max(1, width / 190), edge);   // obrys: biela nezapadne do pozadia

  if (!shadow) return cloth;
  const out = canvas(width, height);
  const o = out.getContext('2d');
  o.shadowColor = 'rgba(15,25,50,0.4)';
  o.shadowBlur = width * 0.018;
  o.shadowOffsetX = width * 0.006;
  o.shadowOffsetY = width * 0.012;
  o.drawImage(cloth, 0, 0);
  return out;
}
