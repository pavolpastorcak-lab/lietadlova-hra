// Výpočet výplaty a cien. Čísla sú v data/economy.json a data/planes.json.
import * as data from './data.js';
import * as save from './save.js';
import * as routes from './routes.js';
import * as builds from './builds.js';
import * as terminal from './terminal.js';

// Mince navyše za stojace stavby (S3): stavba dá items[].bonus[stupeň − 1], bez neho bonus.perBuilding, k tomu
// stupne väčšieho terminálu (terminal.stages[].bonus), spolu najviac bonus.max (data/port/builds.json). Ozdoby nič. Bez dát stavieb 0, takže funguje aj bez 3D.
export function buildBonus(s = save.get(), cfg = data.get('port/builds')) {
  const per = cfg?.bonus?.perBuilding, max = cfg?.bonus?.max;
  if (!(max >= 0)) return 0;
  const sum = builds.placed(s, cfg).filter((p) => !p.decor).reduce((n, p) => {
    const own = cfg.items.find((i) => i.id === p.id).bonus?.[p.tier - 1];
    return n + (own >= 0 ? own : per >= 0 ? per : 0);
  }, 0);
  return Math.min(max, sum + terminal.bonus(s, cfg));
}

// Základ sa vypláca vždy; hviezdičky a smajlíky dávajú len prepitné.
// quizFirstTry = správna vlajka na prvý pokus: bonus quiz.tipFirstTry ide do prepitného (nenásobí sa mult).
// mult = payMult trasy (chýba = 1): násobí len základ, nie prepitné; zaokrúhľuje sa nahor.
// build = bonus za stavby: je už v tip aj v total, zvlášť len pre štítok vo výplate.
export function payout(passengers, smiles, stars, mult = 1, quizFirstTry = false) {
  const e = data.get('economy');
  const base = Math.ceil(passengers * e.basePerPassenger * (mult || 1) - 1e-9);
  const bonus = quizFirstTry && e.quiz ? e.quiz.tipFirstTry : 0;
  const build = buildBonus();
  const tip = stars * e.tipPerStar + smiles * e.tipPerSmile + bonus + build;
  return { base, tip, total: base + tip, build };
}

// Aktívne lietadlo podľa save (neznáme id = prvé lietadlo z planes.json).
export function activePlane() {
  const list = data.get('planes');
  return list.find((p) => p.id === save.get().activePlane) || list[0];
}

// Z vody vzlietne len hydroplán: na vodnom mieste sa suché lietadlo nedá vybrať ani kúpiť, aby hráč neuviazol.
export function canUse(plane) {
  const here = data.destination(save.get().location);
  return !here?.needs || !!plane?.[here.needs];
}

// Prepne aktívne lietadlo (len zápis save; palivo oreže fuelInfo/load).
export function setActivePlane(id) {
  const plane = data.get('planes').find((p) => p.id === id);
  if (!plane || !canUse(plane)) return false;
  const s = save.get();
  s.activePlane = id;
  if (!s.owned.includes(id)) s.owned.push(id);
  s.fuel = Math.min(s.fuel, planeRange(activePlane()));   // menšia nádrž palivo oreže, väčšia ho nechá
  save.save();
  return true;
}

// Kúpi lietadlo za mince (len raz), vyberie ho a naplní jeho nádrž. Vráti true pri úspechu.
export function buyPlane(id) {
  const p = data.get('planes').find((x) => x.id === id);
  const s = save.get();
  if (!p || !canUse(p) || s.owned.includes(id) || s.coins < p.cost) return false;   // na vode nič neodpočíta
  save.addCoins(-p.cost);
  setActivePlane(id);
  fillTank(p);
  return true;
}

// Stav upgradu (kind = 'capacity' | 'range'): aktuálna hodnota, ďalšia hodnota, cena, či sa dá kúpiť.
export function upgradeInfo(plane, kind) {
  const idx = save.get().planes[plane.id][kind] || 0;
  const cur = plane[kind][idx];
  const next = plane[kind][idx + 1];
  return {
    current: cur.value,
    next: next ? next.value : null,
    cost: next ? next.cost : 0,
    maxed: !next,
    affordable: !!next && save.get().coins >= next.cost,
  };
}

// Kúpi ďalšiu úroveň upgradu za mince. Vráti true pri úspechu.
export function buyUpgrade(plane, kind) {
  const info = upgradeInfo(plane, kind);
  if (info.maxed || !info.affordable) return false;
  save.addCoins(-info.cost);
  save.get().planes[plane.id][kind] = (save.get().planes[plane.id][kind] || 0) + 1;
  save.save();
  return true;
}

// Motor: násobič času letu (1 = základ, 0,8 = o 20 % kratší let), pozri routes.flight.
export const engineValue = (plane) => plane.engine[save.get().planes[plane.id].engine || 0].value;
export const engineInfo = (plane) => upgradeInfo(plane, 'engine');

// Dolet lietadla (km) podľa kúpeného stupňa a či tam lietadlo dolieta.
export function planeRange(plane) {
  return plane.range[save.get().planes[plane.id].range].value;
}
/** Dolety po kúpený stupeň (routes.legFuel: cesta uložená pred kúpou platí ďalej). */
export const planeRanges = (plane) => plane.range.slice(0, save.get().planes[plane.id].range + 1).map((r) => r.value);

// Dolet sa meria od miesta, kde lietadlo stojí; Bratislava je dosiahnuteľná vždy.
export const inRange = (dest, plane) => routes.reachable(save.get().location, dest.id, planeRange(plane), plane);

// Palivo: nádrž = dolet lietadla, `save.fuel` v km. Bez paliva sa dá letieť len domov do Bratislavy.
const fuelCfg = () => data.get('economy').fuel;

export function fuelInfo(plane) {
  const max = planeRange(plane);
  const fuel = Math.min(save.get().fuel, max);
  const missing = max - fuel;
  return { fuel, max, missing, coinsToFill: Math.ceil(missing / fuelCfg().kmPerCoin) };
}

// Natankuje za mince: toľko celých mincí, koľko stačí (alebo koľko má); posledná minca doplní do plna, zvyšok prepadne.
// need = km, ktoré treba, aby sa dalo pokračovať (trip.need): keď na ne všetky mince nestačia, doplnia sa presne tie
// zadarmo a mince ostanú.
// Vráti { coins, km } (km = o koľko stúplo palivo). Mince aj palivo idú jedným zápisom.
export function refuel(plane, need = 0) {
  const i = fuelInfo(plane), s = save.get();
  const lack = Math.min(need, i.max) - i.fuel;
  const free = lack > s.coins * fuelCfg().kmPerCoin;
  const n = free ? 0 : Math.min(s.coins, i.coinsToFill);
  if (n <= 0 && !free) return { coins: 0, km: 0 };
  const km = free ? lack : Math.min(i.missing, n * fuelCfg().kmPerCoin);
  s.fuel = i.fuel + km;
  save.addCoins(-n);
  return { coins: n, km };
}

// Plná nádrž zadarmo (kúpa vyššieho doletu).
export function fillTank(plane) {
  save.get().fuel = planeRange(plane);
  save.save();
}

// Let `from` → `to`: palivo klesne o km (min. 0). Mince sa nemenia.
export function consumeFuel(from, to) {
  const s = save.get();
  s.fuel = Math.max(0, (s.fuel || 0) - routes.km(from, to));
  save.save();
}

// Stav špendlíka: 'open' (ako dnes), 'needFuel' (treba natankovať), 'locked' (mimo doletu).
export function pinState(dest, plane) {
  const here = save.get().location;
  if (dest.id === here) return 'open';
  if (!routes.flyable(dest.id, plane)) return 'locked';   // Maldivy: treba hydroplán, palivo ani dolet nepomôžu
  const max = planeRange(plane);
  if (!routes.legal(here, dest.id, max, plane)) return 'locked';   // najbližšie mesto sa smie aj za doletom (plná nádrž)
  return routes.legCost(here, dest.id, max) <= fuelInfo(plane).fuel ? 'open' : 'needFuel';
}

// Hlas k mestu, kam treba iné lietadlo (Maldivy): kto ho už kúpil, nesmie počuť, že ho nemá. null = ticho.
export function needVoice(dest) {
  const have = data.get('planes').some((p) => p[dest.needs] && save.get().owned.includes(p.id));
  return (have ? dest.needVoiceOwned : dest.needVoice) || null;
}

export const capacityInfo = (plane) => upgradeInfo(plane, 'capacity');
export const buyCapacity = (plane) => buyUpgrade(plane, 'capacity');
