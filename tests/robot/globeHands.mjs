// Ruky robota na glóbuse: nájsť miesto, otočiť k nemu, vybrať ho a potvrdiť let. Len dotyky, polohy sa čítajú z hry.
import { mapPin, visible } from './play.mjs';

// Miesto na glóbuse: stred plochy na ťuk (herné súradnice), či sa dá ťuknúť a kam treba točiť.
export async function globePin(game, id) {
  const pin = await mapPin(game, id);
  if (!pin) return null;   // ešte sa stavia za oponou
  const c = await game.run((R, id) => {
    const s = R.scene(), c = s.steer;
    const geo = R.mods.data.get('destinations').find((d) => d.id === id).geo;
    return { s: c.s * (1280 / R.game.canvas.getBoundingClientRect().width), lat: c.view.lat,
      dlon: ((((geo.lon - c.view.lon) % 360) + 540) % 360) - 180, dlat: geo.lat - c.view.lat };
  }, id);
  return { ...pin, ...c };
}

/** Potiahne glóbus o (dx, dy); pred pustením počká, aby sa neroztočil. */
export async function turnGlobe(game, dx, dy) {
  await game.down(640 - dx / 2, 400 - dy / 2);
  for (let i = 1; i <= 6; i++) await game.move(640 - dx / 2 + (dx * i) / 6, 400 - dy / 2 + (dy * i) / 6);
  await game.pause(250);
  await game.up();
  await game.pause(150);
}

/** Jeden krok k miestu: otočí k nemu, alebo naň ťukne (bodka v zhluku sa ťukom len priblíži). */
export async function globeStep(game, id) {
  const p = await globePin(game, id);
  if (!p) { await game.pause(100); return 'glóbus sa otvára'; }
  if (p.front && visible(p)) {
    await game.tap(p.x, p.y);
    await game.pause(1000);
    return `výber mesta "${id}" ťukom`;
  }
  const limit = (v, max) => Math.max(-max, Math.min(max, v));
  const rad = Math.PI / 180;
  const dx = p.front ? 640 - p.x : -p.dlon * rad * p.s * Math.cos(p.lat * rad);
  const dy = p.front ? 400 - p.y : p.dlat * rad * p.s;
  await turnGlobe(game, limit(dx, 500), limit(dy, 300));
  return `otočenie glóbusu k "${id}"`;
}

// Miesto na obrazovke bez značky a tlačidla.
export const freeSpot = (game) => game.run((R) => {
  const s = R.scene(), k = 1280 / R.game.canvas.getBoundingClientRect().width;
  const boxes = s.markers().filter((o) => o.front).map((o) => o.box);
  for (let y = 240; y < 600; y += 40) {
    for (let x = 240; x < 1060; x += 40) {
      if (!boxes.some((b) => x > b.x0 * k - 30 && x < b.x1 * k + 30 && y > b.y0 * k - 30 && y < b.y1 * k + 30)) return { x, y };
    }
  }
  return null;
});

/** Čo je vybraté: { id (alebo null), ready, x, y } so stredom tlačidla „letíme" v herných súradniciach. */
export const chosen = (game) => game.run((R) => {
  const s = R.scene(), c = R.game.canvas.getBoundingClientRect(), k = 1280 / c.width;
  const b = document.querySelector('#globe .go').getBoundingClientRect();
  return { id: s.selected, ready: s.armed, shown: b.width > 0, x: ((b.left + b.right) / 2 - c.left) * k, y: ((b.top + b.bottom) / 2 - c.top) * k };
});

/** Ťukne na tlačidlo „letíme" (počká, kým sa dá použiť). */
export async function confirmFlight(game) {
  let c = await chosen(game);
  for (let i = 0; i < 40 && c.id && !c.ready; i++) { await game.pause(100); c = await chosen(game); }
  if (c.id) await game.tap(c.x, c.y);
}

/** Jeden krok k vybratiu mesta `id`. Keď je vybraté iné a naše je skryté pod jeho vlajkou, najprv výber zruší. */
export async function selectStep(game, id) {
  const p = await globePin(game, id);
  if (p && !p.front && (await chosen(game)).id) {
    const sea = await freeSpot(game);
    if (sea) { await game.tap(sea.x, sea.y); await game.pause(500); return 'zrušenie výberu iného mesta'; }
  }
  return globeStep(game, id);
}

/** Hráč na glóbuse: jeden krok k letu do mesta `id` (otočiť, vybrať, potvrdiť). */
export async function chooseOnGlobe(game, id) {
  const p = await globePin(game, id);
  if (p && p.state !== 'open') return `miesto "${id}" nie je otvorené (stav ${p.state})`;
  if (!p) return globeStep(game, id);
  if ((await chosen(game)).id === id) {
    await confirmFlight(game);
    await game.pause(1000);
    return `odchod na letisko po potvrdení letu do "${id}"`;
  }
  return selectStep(game, id);
}
