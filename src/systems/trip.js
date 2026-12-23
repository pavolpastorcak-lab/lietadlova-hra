// Cesta so zastávkami (G3). Záznam je priamo v lietadla.save (tvar a kontrola: tripData.js), aby sa poloha, palivo,
// mince a postup menili vždy jedným zápisom: hra sa smie zavrieť kedykoľvek, nič sa nestratí ani nezdvojí.
//  depart (vzlet z prvého mesta) → land (pristátie: posun a dlh `due`) → settle (výplata) → … → posledné land cestu zruší.
// Overuje tests/trip.test.mjs.
import * as data from './data.js';
import * as save from './save.js';
import * as economy from './economy.js';
import * as routes from './routes.js';

const planeOf = (id) => data.get('planes').find((p) => p.id === id);

/** Zahodí cestu (nové odbavenie). Nevyplatený úsek ostáva. */
export function drop() {
  const s = save.get();
  if (!s.trip) return;
  s.trip = null;
  save.save();
}

/** Rozletená cesta, v ktorej sa dá pokračovať, alebo null. S iným lietadlom je len pozastavená. */
export function current() {
  const s = save.get(), t = s.trip;
  if (!t) return null;
  const next = t.route[t.at + 1];
  if (t.route[t.at] !== s.location || !routes.legal(s.location, next, economy.planeRange(planeOf(t.plane)))) { drop(); return null; }
  return t.plane === s.activePlane ? t : null;
}

/** Čo má dieťa urobiť: { to (najbližšie mesto), state: 'fuel' | 'go' } alebo null bez cesty. */
export function step() {
  const t = current();
  if (!t) return null;
  const to = t.route[t.at + 1];
  return { to, state: economy.pinState(data.destination(to), economy.activePlane()) === 'open' ? 'go' : 'fuel' };
}

/** Koľko km treba na najbližší úsek (0 = netreba tankovať): pre economy.refuel, aby cesta bez mincí neuviazla. */
export function need() {
  const st = step();
  return st && st.state === 'fuel' ? routes.km(save.get().location, st.to) : 0;
}

/** Argumenty vzletu ďalšieho úseku. S `to` len vtedy, keď je to najbližšia zastávka alebo cieľ cesty; inak null. */
export function leg(to) {
  const t = current(), st = t && step();
  if (!st || st.state !== 'go' || (to !== undefined && to !== st.to && to !== t.route[t.route.length - 1])) return null;
  return { from: t.route[t.at], to: st.to, passengers: t.passengers, smiles: t.smiles, trip: true };
}

/** Stav mesta na výbere: cieľ rozletenej cesty je dostupný tak ako jej najbližší úsek, inak pravidlá z economy. */
export function state(dest, plane) {
  const t = current();
  if (t && dest.id === t.route[t.route.length - 1]) return step().state === 'go' ? 'open' : 'needFuel';
  return economy.pinState(dest, plane);
}

/** Pre glóbus: ku každému mestu { state, route } (route = null, keď sa tam nedá dostať). Cieľ cesty má uloženú trasu. */
export function options(plane) {
  const here = save.get().location, t = current();
  const far = routes.plan(here, economy.planeRange(plane), data.get('economy').trip.maxStops);
  return data.get('destinations').map((d) => {
    const st = state(d, plane);
    if (t && d.id === t.route[t.route.length - 1]) return { state: st, route: t.route.slice(t.at) };
    if (st !== 'locked') return { state: st, route: [here, d.id] };
    const route = far.get(d.id);
    return route ? { state: economy.pinState(data.destination(route[1]), plane), route } : { state: st, route: null };
  });
}

/** Vzlet: prvý úsek novej cesty (args.route) ju zapíše. Vráti argumenty letu; `trip` = úsek cesty. */
export function depart(args) {
  if (!args.route) return args;
  const s = save.get(), { route, passengers, smiles = 0, ...rest } = args;
  s.trip = { route: [...route], at: 0, plane: s.activePlane, passengers, smiles };
  save.save();
  return { ...rest, passengers, smiles, trip: true };
}

/** Pristátie úseku: poloha, palivo, postup aj dlh jedným zápisom. Opakované volanie nič neurobí a vráti false. */
export function land({ from, to, smiles = 0, stars = 0 }) {
  const s = save.get(), t = s.trip;
  if (s.due || !t || s.location !== from || t.route[t.at] !== from || t.route[t.at + 1] !== to) return false;
  s.due = { from, to, passengers: t.passengers, smiles, stars };
  s.trip = t.at + 2 === t.route.length ? null : { ...t, at: t.at + 1, smiles: 0 };   // úsmevy z letiska sú už v dlhu
  s.location = to;
  economy.consumeFuel(from, to);   // zapíše celý save
  return true;
}

/** Po priamom lete: cesta nesmie ostať s inou polohou. */
export function moved() {
  const s = save.get();
  if (s.trip && s.trip.route[s.trip.at] !== s.location) drop();
}

/** Odlietaný a nevyplatený úsek alebo null. Kým existuje, nový let sa nezačne: vstupy hry ho najprv vyplatia. */
export const due = () => save.get().due;

/** Vyplatí úsek: mince, rekord aj zmazanie dlhu jedným zápisom. Vráti { from, to, stars, pay } alebo null (už vyplatené). */
export function settle(quizFirstTry = false) {
  const s = save.get(), d = s.due;
  if (!d) return null;
  const f = routes.flight(d.from, d.to), key = `${f.from}-${f.to}`;
  const pay = economy.payout(d.passengers, d.smiles, d.stars, f.payMult, quizFirstTry);
  if (d.stars > (s.bestStars[key] || 0)) s.bestStars[key] = d.stars;
  s.due = null;
  save.addCoins(pay.total);   // zapíše celý save
  return { ...d, pay };
}
