// Cesta so zastávkami (G3) a dlh za každý let. Záznam je priamo v lietadla.save (tvar a kontrola: tripData.js), aby sa
// poloha, palivo, mince a postup menili vždy jedným zápisom: hra sa smie zavrieť kedykoľvek, nič sa nestratí ani nezdvojí.
//  depart (vzlet z prvého mesta) → land (pristátie: posun a dlh `due`) → settle (výplata) → … → posledné land cestu zruší.
// Priamy let ide rovnako: land založí dlh, settle ho vyplatí (bez záznamu cesty).
// Overuje tests/trip.test.mjs.
import * as data from './data.js';
import * as save from './save.js';
import * as economy from './economy.js';
import * as routes from './routes.js';
import * as album from './album.js';
import * as pilot from './pilot.js';
import * as builds from './builds.js';
import { cleanDue } from './tripData.js';

const planeOf = (id) => data.get('planes').find((p) => p.id === id);
/** Koľko km musí byť v nádrži na ďalší úsek cesty; null = úsek sa letieť nesmie. */
const legNeed = (t) => routes.legFuel(t.route, t.at, economy.planeRanges(planeOf(t.plane)), planeOf(t.plane));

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
  if (t.route[t.at] !== s.location || legNeed(t) === null) { drop(); return null; }
  return t.plane === s.activePlane ? t : null;
}

/** Čo má dieťa urobiť: { to (najbližšie mesto), state: 'fuel' | 'go' } alebo null bez cesty. */
export function step() {
  const t = current();
  if (!t) return null;
  return { to: t.route[t.at + 1], state: economy.fuelInfo(economy.activePlane()).fuel >= legNeed(t) ? 'go' : 'fuel' };
}

/** Koľko km má byť v nádrži, aby sa dalo pokračovať: do najbližšieho mesta, na rozletenej ceste aj na jej ďalší úsek
 *  (0 = netreba tankovať). Pre economy.refuel, aby hráč bez mincí nikdy neuviazol. */
export function need() {
  const plane = economy.activePlane(), t = current(), here = save.get().location;
  const near = routes.legCost(here, routes.nearest(here, plane), economy.planeRange(plane));
  const km = Math.max(near, t ? legNeed(t) : 0);
  return economy.fuelInfo(plane).fuel >= km ? 0 : km;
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
  const far = routes.plan(here, economy.planeRange(plane), data.get('economy').trip.maxStops, plane);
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

/** Pomenúvajú argumenty scény skutočný let? Bez toho (skúška z URL) sa neplatí z dlhu. */
export const isFlight = ({ from, to }) => !!data.destination(from) && !!data.destination(to) && from !== to;

/** Pristátie úseku cesty (`trip`) aj priameho letu: poloha, palivo, postup a dlh jedným zápisom. Opakované volanie
 *  alebo let, ktorý nesedí s polohou v save, nič nezapíše a vráti false. */
export function land({ from, to, trip: onTrip, passengers, smiles = 0, stars = 0 }) {
  const s = save.get(), t = s.trip;
  if (s.due || s.location !== from) return false;
  if (onTrip) {
    if (!t || t.route[t.at] !== from || t.route[t.at + 1] !== to) return false;
    s.due = { from, to, passengers: t.passengers, smiles, stars };
    s.trip = t.at + 2 === t.route.length ? null : { ...t, at: t.at + 1, smiles: 0 };   // úsmevy z letiska sú už v dlhu
  } else {
    if (!isFlight({ from, to })) return false;
    // Ta istá kontrola ako pri načítaní: nezaloží sa dlh, ktorý by sa po otvorení hry zahodil.
    const due = cleanDue({ from, to, passengers, smiles, stars }, { location: to },
      { planes: data.get('planes'), economy: data.get('economy'), destinations: data.get('destinations') });
    if (!due) return false;
    s.due = due;
    if (t && t.route[t.at] !== to) s.trip = null;   // rozletená cesta nesmie ostať s inou polohou
  }
  s.location = to;
  economy.consumeFuel(from, to);   // zapíše celý save
  return true;
}

/** Odlietaný a nevyplatený let (úsek) alebo null. Kým existuje, nový let sa nezačne: vstupy hry ho najprv vyplatia. */
export const due = () => save.get().due;

/** Vyplatí úsek: mince, rekord, návšteva mesta (album), let do úrovne pilota, stavby za plné poličky aj zmazanie dlhu jedným zápisom.
 *  Vráti { from, to, stars, pay, souvenir: { city, n, was }, pilot (pozri pilot.flight) } alebo null (už vyplatené). */
export function settle(quizFirstTry = false) {
  const s = save.get(), d = s.due;
  if (!d) return null;
  const f = routes.flight(d.from, d.to), key = `${f.from}-${f.to}`;
  const pay = economy.payout(d.passengers, d.smiles, d.stars, f.payMult, quizFirstTry);
  if (d.stars > (s.bestStars[key] || 0)) s.bestStars[key] = d.stars;
  const souvenir = album.visit(s, d.to, data.get('souvenirs'));
  const level = pilot.flight(s, data.get('economy').pilot);
  builds.sync(s, data.get('port/builds'), data.get('souvenirs'));   // plná polička odomkne stavbu
  s.due = null;
  save.addCoins(pay.total);   // zapíše celý save
  return { ...d, pay, souvenir, pilot: level };
}
