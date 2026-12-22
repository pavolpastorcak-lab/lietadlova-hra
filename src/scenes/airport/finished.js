// Vzhľad hotovej stanice pri návrate do rozrobeného odbavenia (len kreslenie, bez zvukov a úsmevov navyše).
// Brána je posledná: keď je hotová aj ona, na letisko sa už nevracia.
import { addTicket, addSmile } from './shapes.js';
import { makeStairs } from './stairs.js';

export const FINISHED = {
  checkin: ({ scene, people }) => people.forEach((p) => { p.ticket = addTicket(scene, p.c); }),
  bags: ({ scene, people }) => people.forEach((p) => { p.bagDone = true; addSmile(scene, p.c); }),   // kufre sú preč
  security: ({ buildings }) => {
    const s = buildings.security;
    s.light.setFillStyle(0x2ecc71);
    s.dots.forEach((d) => d.setFillStyle(0x2ecc71));
  },
  boarding: (ctx) => { ctx.stairs = makeStairs(ctx.scene, ctx.plane.door); },
};
