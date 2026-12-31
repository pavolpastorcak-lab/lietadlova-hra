// Pravidlá výplaty, spoločné pre plochú (Payout.js) aj 3D verziu (Payout3d.js). Bez Phaseru.
// Zápis (mince, štatistika, prestávka) sa robí na jednom mieste: enter() pri vstupe do výplaty. Obrazovka potom
// len ukazuje; ťuk na kôpku nič neukladá.
import * as save from '../../systems/save.js';
import * as economy from '../../systems/economy.js';
import * as routes from '../../systems/routes.js';
import * as trip from '../../systems/trip.js';
import * as stats from '../../systems/stats.js';
import * as rest from '../../systems/rest.js';
import * as builds from '../../systems/builds.js';
import * as terminal from '../../systems/terminal.js';
import * as data from '../../systems/data.js';
import * as port3d from '../../systems/port3d.js';

export const NEXT_MS = 700;      // po poslednej kôpke

// Scéna otvorená bez platného letu (skúška z URL): mince a rekord podľa argumentov.
function direct({ from, to, passengers = 0, smiles = 0, stars = 0, quizFirstTry = false }) {
  const f = to ? routes.flight(from, to) : null;
  const pay = economy.payout(passengers, smiles, stars, f && f.payMult, quizFirstTry);
  if (f) save.setBestStars(`${f.from}-${f.to}`, stars);
  save.addCoins(pay.total);
  return { pay, flown: !!f, leg: f ? { from: f.from, to: f.to } : null };
}

// Let (priamy aj úsek cesty): dlh sa vyplatí práve raz, druhý vstup do scény nedá nič.
function settle(due, { to, quizFirstTry = false }) {
  const paid = trip.settle(quizFirstTry && !!due && to === due.to);
  return { pay: paid ? paid.pay : { base: 0, tip: 0, total: 0 }, flown: !!paid, leg: paid ? { from: paid.from, to: paid.to } : null,
    souvenir: paid ? paid.souvenir : null, pilot: paid ? paid.pilot : null };
}

/** Vstup do výplaty: vyplatí a vráti { before (počítadlo pred tým), pay, leg (odletený úsek alebo null),
 *  souvenir (návšteva { city, n } alebo null), pilot (postup úrovne alebo null) }. Volá sa práve raz. */
export function enter(args) {
  const before = save.get().coins, due = trip.due(), a = args || {};
  const { pay, flown, leg, souvenir = null, pilot = null } = due || trip.isFlight(a) ? settle(due, a) : direct(a);
  if (flown) { stats.addFlight(Date.now()); rest.flight(Date.now()); }   // prehľad pre rodiča a počítadlo prestávky
  return { before, pay, leg, souvenir, pilot };
}

/** Kôpky na obrazovke: cestujúci (základ) a prepitné. Nulová kôpka nie je. */
export const piles = (pay) => [{ id: 'base', amount: pay.base }, { id: 'tip', amount: pay.tip }].filter((p) => p.amount > 0);

/** Koľko mincí je nakreslených na kôpke. */
export const coinsIn = (amount) => Math.min(8, Math.max(2, Math.ceil(amount / 3)));

/** Koľko pripočíta i-ta z n letiacich mincí; súčet je presne amount. */
export function part(amount, i, n) {
  const per = Math.floor(amount / n);
  return i === n - 1 ? amount - per * (n - 1) : per;
}

/** Počítadlo: before = stav pred výplatou, list = kôpky. */
export function tally(before, list) {
  let shown = before, left = list.length;
  const end = before + list.reduce((sum, p) => sum + p.amount, 0);
  return {
    get shown() { return shown; },
    get left() { return left; },
    add(value) { shown += value; return shown; },
    /** Kôpka doletela. true = bola posledná (počítadlo ukáže presný súčet). */
    landed() {
      if (--left > 0) return false;
      shown = end;
      return true;
    },
  };
}

// Doma sa dá postaviť nová stavba a sú na ňu mince (bez 3D letiska sa nestavia).
function canBuild() {
  const s = save.get(), cfg = data.get('port/builds');
  return port3d.ready() && !!cfg && s.location === cfg.city && (builds.offers(s, cfg).some((o) => !o.have && s.coins >= o.price) || terminal.ready(s, cfg));
}

/** Po zozbieraní: na zastávke cesty letisko, doma s novou stavbou na dosah tiež (ku kladivku), inak hangár. */
export const nextScene = () => (save.get().trip ? port3d.homeScene() : canBuild() ? 'Port' : 'Hangar');
