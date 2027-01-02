// Zoznam scenárov. weight = približný čas (s), dlhšie sa púšťajú prvé. save null = úplne nová hra.
// season: ?season= (predvolene none, aby výsledok nezávisel od dátumu), sw: nechať service worker,
// store: ďalšie kľúče localStorage pred štartom hry, server: nastavenia vlastného servera (server.mjs).
// manual: true = v celom behu nejde, len cez --only= (alebo ROBOT_SHOTS=1): zábery na pozeranie.
// byName: true = len cez --only=, ani s ROBOT_SHOTS (prechod z v66, nová hra: dlhé). limitSec = vlastný limit.
// alone: true = beží až po ostatných sám (meria skutočný čas, záťaž by ho skreslila). speed = vlastná rýchlosť hry.
// short: true = skrátené lety (preskočí sa prvých 90 % trasy, playFlight.mjs). Bez príznaku sa letí celé:
// londyn, nova-hra, zahranicie-domov, cesta-1, offline, aktualizacia, hala-plna, ikony a 1. úsek cesta-2 musia ostať celé.
import * as trips from './trips.mjs';
import * as shop from './shop.mjs';
import { pocasie, pocasieSneh } from './weather.mjs';
import { offline } from './offline.mjs';
import { aktualizacia, updateServer } from './update.mjs';
import { vlajky } from './flags.mjs';
import { ikony, ikonySave, ikonyServer } from './icons.mjs';
import { letisko, bez3d, portSave } from './port.mjs';
import { buildSave, stavba } from './build.mjs';
import { albumVzhlad } from './albumLook.mjs';
import { album, albumCas, albumSave } from './album.mjs';
import { letiskoMesta, placesSave } from './places.mjs';
import { letiska5, airportsSave } from './airportsLook.mjs';
import { atlantik, atlantikSave } from './atlantikLook.mjs';
import { atlantikBez3d } from './atlantikBez3d.mjs';
import { kutik, zaloha, backupSave } from './parent.mjs';
import { hlasitost } from './volume.mjs';
import { prestavka, prestavkaRodic, restStore, parentStore, parentSave } from './rest.mjs';
import { pendingStore, rozrobene, rozrobeneBez3d } from './pending.mjs';
import { rozrobeneZahod } from './pendingIcon.mjs';
import { OLD_SAVES, save5 } from './saves.mjs';
import { globeSave, globus, globusCas } from './globe.mjs';
import { brokenServer, globusChyba, globusBezHranic } from './globeBroken.mjs';
import { globusHranice } from './globeBorders.mjs';
import { globusTrasa, globusTrasaNavrat } from './globeRoute.mjs';
import { farSave, globusTrasaVzhlad } from './globeRouteLook.mjs';
import * as stops from './stops.mjs';
import * as breaks from './stopsBreaks.mjs';
import { priamyZem, priamyBez3d, directSave, directStore } from './direct.mjs';
import * as hala from './hall.mjs';
import { vaha, vahaPokazena, brokenWeigh, fullStore, weighStore } from './hallWeigh.mjs';
import * as rontgen from './hallXray.mjs';
import * as rontgenViac from './hallXrayMore.mjs';
import { halaZastavka, halaVzhlad, brokenHall, brokenXray, brokenBoarding, halaPokazena, halaBez3d } from './hallMore.mjs';
import { cestaVzhlad, lookSave } from './stopsLook.mjs';
import { nastupLet, nastupPlny, nastupPoruchy, nastupSchodyPlny, withBridge, zaznamV66 } from './boarding.mjs';
import * as cesta from './apron3d.mjs';
import * as cestaHra from './apron3dPlay.mjs';
import { let3dVzhlad } from './flight3dLook.mjs';
import * as vzlet3d from './takeoff3d.mjs';
import { vzlet3dVzhlad } from './takeoff3dLook.mjs';
import * as pristatie from './landing3d.mjs';
import { pristatie3dVzhlad } from './landing3dLook.mjs';
import * as let3d from './flight3dPlay.mjs';
import { let3dZozadu } from './flight3dRear.mjs';
import { rozpocet3d } from './budget3d.mjs';
import { oldServer } from './prechodStary.mjs';
import * as prechod from './prechod.mjs';
import * as stavy from './prechodStavy.mjs';
import * as zmes from './prechodZmes.mjs';
import * as vypadok from './prechodVypadok.mjs';
import { novaStavba } from './novaStavba.mjs';
import { hydroplan, hydroSave } from './hydro.mjs';
import { voda, voda3d, wetSave } from './voda.mjs';
import { jazera, jazera3d, lakeSave } from './jazera.mjs';
import { fjordy, fjordy3d, fjordSave } from './fjordy.mjs';
import { mesta, mesta3d, citySave } from './mesta.mjs';
import { baseServer, prechodVerzie } from './prechodVerzie.mjs';
import { v100Odbavenie, v100Server, v100Stav, v100Usek } from './prechodV100.mjs';
import { giftSave, ozdoby } from './albumGifts.mjs';

const home = save5();
const inLondon = save5({ location: 'lon', fuel: 1500 });
const inParis = save5({   // veľké letisko (K4): domov Lastovičkou, teda rukávom
  location: 'par', fuel: 2000, activePlane: 'modre', owned: ['zelene', 'modre'],
  planes: { zelene: { capacity: 0, range: 3, engine: 0 }, modre: { capacity: 0, range: 1, engine: 0 } },
});

// Scenáre starého 2D odbavenia (náhrada pri chybe): dáta haly sa nenačítajú, hra to nahlási do konzoly.
const old2d = { block: ['*data/hall/hall.json*'], expect: '[hala]' };

// Prechod z v66: čistý profil, server so zverejnenou verziou, service worker zapnutý.
const fromOld = { byName: true, save: null, sw: true, server: oldServer, limitSec: 600 };

// Vzlet, let a pristátie idú v 3D. Scenáre starého 2D letu (náhrada pri chybe) si ho pýtajú parametrom.
const flight2d = { query: { let3d: '0' } };

export const SCENARIOS = [
  { name: 'hala-let', short: true, weight: 39, save: home, run: hala.halaLet },
  { name: 'hala-plna', weight: 55, save: withBridge(hala.bigSave), season: 'xmas', run: async (g, c) => { await hala.halaPlna(g, c); await nastupPlny(g, c); await hala.doVyplaty(g, c); } },
  { name: 'hala-domov', weight: 36, save: home, run: hala.halaDomov },
  { name: 'hala-dotyk', weight: 14, save: home, query: { kvalita: '4' }, run: hala.halaDotyk },
  { name: 'hala-strata', weight: 13, save: home, run: hala.halaStrata },
  { name: 'hala-pokazena', weight: 17, save: home, server: brokenHall, run: halaPokazena },
  { name: 'vaha', weight: 21, save: hala.bigSave, season: 'xmas', store: fullStore(), run: vaha },
  { name: 'vaha-pokazena', weight: 9, save: home, store: weighStore(), server: brokenWeigh, run: vahaPokazena },
  { name: 'hala-bez3d', weight: 14, save: home, block: ['*vendor/three/*'], run: halaBez3d },
  { name: 'zaznam-v66', weight: 41, save: home, run: zaznamV66 },
  { name: 'hala-zastavka', short: true, weight: 55, save: stops.oneSave, run: halaZastavka },
  { name: 'hala-vzhlad', weight: 15, save: hala.bigSave, run: halaVzhlad },
  { name: 'cesta3d-hra', weight: 41, save: home, store: pendingStore({ seed: 1234 }), run: cestaHra.cesta3dHra },
  { name: 'cesta3d-pomoc', weight: 18, save: home, run: cestaHra.cesta3dPomoc },
  { name: 'cesta3d-navrat', weight: 23, save: home, run: cestaHra.cesta3dNavrat },
  { name: 'cesta3d-pokazena', weight: 11, save: home, store: cesta.apronStore(), server: cestaHra.brokenApron, run: cestaHra.cesta3dPokazena },
  { name: 'cesta3d-vzhlad', weight: 11, save: home, run: (g, c) => cesta.cesta3dVzhlad(g, { ...c, rainSave: inLondon }) },
  { name: 'let3d-let', weight: 49, save: home, store: cesta.apronStore(), run: let3d.let3dLet },
  { name: 'let3d-zozadu', weight: 26, save: home, run: let3dZozadu },
  { name: 'let3d-domov', weight: 16, save: home, run: let3d.let3dDomov },
  { name: 'let3d-strata', weight: 36, save: home, run: let3d.let3dStrata },
  { name: 'let3d-pokazeny', short: true, weight: 14, save: home, server: let3d.brokenFlight, run: async (g, c) => { await let3d.let3dPokazeny(g, c); await vzlet3d.vzlet3dPokazeny(g, c); } },
  { name: 'vzlet3d', short: true, weight: 50, save: home, run: vzlet3d.vzlet3d },
  { name: 'vzlet3d-plyn', short: true, weight: 33, save: home, run: vzlet3d.vzlet3dPlyn },
  { name: 'vzlet3d-strata', short: true, weight: 38, save: home, run: vzlet3d.vzlet3dStrata },
  { name: 'vzlet3d-vzhlad', manual: true, weight: 40, save: home, run: vzlet3dVzhlad },
  { name: 'pristatie3d', short: true, weight: 36, save: home, run: pristatie.pristatie3d },
  { name: 'pristatie3d-oblet', weight: 27, save: home, run: pristatie.pristatie3dOblet },
  { name: 'pristatie3d-strata', weight: 74, short: true, save: home, run: pristatie.pristatie3dStrata },
  { name: 'pristatie3d-pamat', weight: 17, save: home, run: pristatie.pristatie3dPamat },
  { name: 'pristatie3d-vzhlad', manual: true, weight: 60, save: home, run: pristatie3dVzhlad },
  { name: 'let3d-vzhlad', weight: 15, save: home, run: let3dVzhlad },
  { name: 'rozpocet3d', manual: true, weight: 150, save: home, run: rozpocet3d },
  { name: 'nastup-let', ...flight2d, weight: 21, save: home, store: pendingStore(), run: nastupLet },
  { name: 'nastup-schody-plny', manual: true, weight: 40, save: hala.bigSave, season: 'xmas', store: pendingStore({ capacity: 14, plane: 'cervene' }), run: nastupSchodyPlny },
  { name: 'nastup-poruchy', weight: 20, save: home, store: pendingStore(), run: nastupPoruchy },
  { name: 'nastup-pokazeny', weight: 17, save: home, server: brokenBoarding, run: halaPokazena },
  { name: 'rontgen-vzhlad', weight: 43, save: home, run: rontgen.rontgenVzhlad },
  { name: 'rontgen-druhy', short: true, weight: 45, save: home, run: rontgenViac.rontgenDruhy },
  { name: 'rontgen-chyby', weight: 51, save: home, run: rontgenViac.rontgenChyby },
  { name: 'rontgen-domov', weight: 17, save: home, run: rontgenViac.rontgenDomov },
  { name: 'rontgen-plna', weight: 30, save: hala.bigSave, season: 'xmas', run: rontgenViac.rontgenPlna },
  { name: 'rontgen-pokazena', weight: 17, save: home, server: brokenXray, run: halaPokazena },
  { name: 'londyn', weight: 52, save: home, run: trips.londyn },
  { name: 'nova-hra', weight: 51, save: null, run: trips.novaHra },
  { name: 'zahranicie-tam', short: true, weight: 45, save: inLondon, run: trips.zahranicieTam },
  { name: 'zahranicie-domov', weight: 55, save: inParis, run: trips.zahranicieDomov },
  { name: 'mapa', short: true, weight: 35, save: trips.mapSave, block: ['*vendor/three/*'], run: trips.mapa },   // plochá mapa (náhrada bez 3D)
  { name: 'chyby', ...flight2d, short: true, ...old2d, weight: 51, save: trips.childSave, run: trips.chyby },
  { name: 'domov', ...flight2d, ...old2d, weight: 38, save: home, run: trips.domov },
  { name: 'vianoce-ano', ...flight2d, short: true, ...old2d, weight: 31, save: home, season: 'xmas', run: trips.vianoceAno },
  { name: 'vianoce-nie', ...flight2d, short: true, ...old2d, weight: 32, save: home, run: trips.vianoceNie },
  { name: 'pocasie', ...flight2d, weight: 48, save: home, run: pocasie },
  { name: 'pocasie-sneh', ...flight2d, weight: 48, save: home, season: 'xmas', run: pocasieSneh },
  { name: 'palivo', weight: 23, save: shop.tankSave(0), run: shop.palivo },
  { name: 'hangar', weight: 53, save: shop.hangarSave, query: shop.hangarStart, run: shop.hangar },
  { name: 'stare-save', weight: 26, save: OLD_SAVES[0].stary, run: shop.stareSave },
  { name: 'hadanky', weight: 55, save: home, query: shop.puzzleStart, run: shop.hadanky },
  { name: 'kutik', weight: 22, save: home, run: kutik },
  { name: 'zaloha', weight: 39, save: backupSave, run: zaloha },
  { name: 'hlasitost', weight: 29, save: home, run: hlasitost },
  { name: 'prestavka', short: true, weight: 51, save: home, store: { ...restStore, ...pendingStore() }, run: prestavka },
  { name: 'prestavka-rodic', weight: 31, save: parentSave, store: parentStore, run: prestavkaRodic },
  { name: 'offline', ...flight2d, weight: 55, save: home, sw: true, run: offline },
  { name: 'aktualizacia', weight: 94, save: home, sw: true, server: updateServer, run: aktualizacia },
  { name: 'vlajky', weight: 7, save: home, block: ['*vendor/three/*'], run: vlajky },   // špendlíky plochej mapy
  { name: 'ikony', ...old2d, weight: 60, save: ikonySave, server: ikonyServer, run: ikony },   // snímka z letu až po 60 krokoch: let celý
  { name: 'letisko', weight: 63, save: portSave, run: letisko },
  { name: 'stavba', short: true, weight: 34, save: buildSave, run: stavba },
  { name: 'album', weight: 76, save: albumSave, run: album },
  { name: 'album-cas', weight: 34, save: albumSave, run: albumCas, alone: true, speed: 1 },
  { name: 'album-vzhlad', manual: true, weight: 40, save: portSave, run: albumVzhlad },
  { name: 'letisko-mesta', short: true, weight: 133, save: placesSave, run: letiskoMesta },
  { name: 'letiska5', manual: true, short: true, weight: 150, limitSec: 600, save: airportsSave, run: letiska5 },
  { name: 'atlantik-bez3d', short: true, weight: 6, save: { ...atlantikSave, location: 'nyc', unlocked: [...atlantikSave.unlocked, 'nyc'] }, block: ['*vendor/three/*'], run: atlantikBez3d },
  { name: 'atlantik', manual: true, short: true, weight: 150, limitSec: 600, save: atlantikSave, run: atlantik },
  { name: 'globus', weight: 58, save: globeSave, run: globus },
  { name: 'globus-cas', weight: 5, save: globeSave, run: globusCas, alone: true },
  { name: 'globus-hranice', weight: 24, save: globeSave, run: globusHranice },
  { name: 'globus-trasa', weight: 24, save: globeSave, run: globusTrasa },
  { name: 'globus-trasa-navrat', weight: 13, save: home, store: restStore, run: globusTrasaNavrat },
  { name: 'globus-trasa-vzhlad', weight: 28, save: farSave(), run: globusTrasaVzhlad },
  { name: 'cesta-1', ...flight2d, weight: 78, save: stops.oneSave, run: stops.cesta1 },
  { name: 'cesta-2', weight: 104, save: stops.twoSave, run: stops.cesta2 },   // 1. úsek celý, 2. a 3. krátky (v cesta2)
  { name: 'cesta-zavretie', short: true, weight: 42, save: stops.oneSave, run: breaks.cestaZavretie },
  { name: 'cesta-zavretie-zem', short: true, weight: 44, save: breaks.groundSave, run: breaks.cestaZavretieZem },
  { name: 'cesta-nula', short: true, weight: 73, save: breaks.emptySave, run: breaks.cestaNula },
  { name: 'cesta-opustenie', weight: 18, save: breaks.atStop(), run: breaks.cestaOpustenie },
  { name: 'cesta-prestavka', short: true, weight: 31, save: breaks.groundSave, store: restStore, run: breaks.cestaPrestavka },
  { name: 'cesta-bez3d', short: true, weight: 28, save: breaks.flatSave, block: ['*vendor/three/*'], run: breaks.cestaBez3d },
  { name: 'cesta-vzhlad', weight: 22, save: lookSave, run: cestaVzhlad },
  { name: 'priamy-zem', short: true, weight: 103, save: directSave, store: directStore, run: priamyZem },
  { name: 'priamy-bez3d', short: true, weight: 23, save: directSave, store: directStore, block: ['*vendor/three/*'], run: priamyBez3d },
  { name: 'globus-chyba-hranice', weight: 9, save: home, server: brokenServer('borders'), run: globusBezHranic },
  { name: 'globus-chyba', weight: 7, save: home, server: brokenServer('land'), run: globusChyba },
  { name: 'globus-chyba-vzhlad', weight: 7, save: home, server: brokenServer('view'), run: globusChyba },
  { name: 'bez-3d', weight: 50, save: home, block: ['*vendor/three/*'], run: bez3d },
  { name: 'rozrobene', short: true, ...old2d, weight: 65, save: home, run: rozrobene },
  { name: 'rozrobene-zahod', ...old2d, weight: 80, save: home, run: rozrobeneZahod },
  { name: 'rozrobene-bez3d', weight: 11, save: home, block: ['*vendor/three/*'], run: rozrobeneBez3d },
  { name: 'prechod-postup', ...fromOld, weight: 200, run: prechod.prechodPostup },
  { name: 'prechod-cesta', ...fromOld, weight: 100, run: stavy.prechodCesta },
  { name: 'prechod-dlh', ...fromOld, weight: 80, run: stavy.prechodDlh },
  { name: 'prechod-rozrobene', ...fromOld, weight: 100, run: stavy.prechodRozrobene },
  { name: 'zmes-a', ...fromOld, weight: 100, run: zmes.zmesA },
  { name: 'zmes-b-data', ...fromOld, weight: 100, run: zmes.zmesData },
  { name: 'zmes-b-obrazky', ...fromOld, weight: 100, run: zmes.zmesObrazky },
  { name: 'stary-save', byName: true, weight: 150, save: null, limitSec: 600, run: zmes.staryKodNovySave },
  { name: 'vypadok-subory', ...fromOld, weight: 100, run: vypadok.vypadokSubory },
  { name: 'vypadok-hlasy', ...fromOld, weight: 100, run: vypadok.vypadokHlasy },
  { name: 'vypadok-prva', byName: true, weight: 90, save: null, sw: true, server: vypadok.firstServer, limitSec: 600, run: vypadok.vypadokPrva },
  { name: 'prechod-verzie', byName: true, weight: 150, save: null, sw: true, server: baseServer, limitSec: 600, run: prechodVerzie },
  { name: 'ozdoby', byName: true, weight: 100, save: giftSave, limitSec: 600, run: ozdoby },
  { name: 'v100-stav', byName: true, weight: 100, save: null, sw: true, server: v100Server, limitSec: 600, run: v100Stav },
  { name: 'v100-usek', byName: true, weight: 90, save: null, sw: true, server: v100Server, limitSec: 600, run: v100Usek },
  { name: 'v100-odbavenie', byName: true, weight: 90, save: null, sw: true, server: v100Server, limitSec: 600, run: v100Odbavenie },
  { name: 'voda3d', weight: 45, save: wetSave, run: voda3d },
  { name: 'voda', byName: true, weight: 200, save: wetSave, limitSec: 900, run: voda },
  { name: 'jazera3d', weight: 40, save: lakeSave, run: jazera3d },
  { name: 'jazera', byName: true, weight: 200, save: lakeSave, limitSec: 900, run: jazera },
  { name: 'fjordy3d', weight: 15, save: fjordSave, run: fjordy3d },
  { name: 'fjordy', byName: true, weight: 200, save: fjordSave, limitSec: 900, run: fjordy },
  { name: 'mesta3d', weight: 12, save: citySave, run: mesta3d },
  { name: 'mesta', byName: true, weight: 200, save: citySave, limitSec: 900, run: mesta },
  { name: 'hydroplan', byName: true, weight: 200, save: hydroSave, limitSec: 900, run: hydroplan },
  { name: 'nova-stavba', byName: true, weight: 100, save: null, limitSec: 1500, run: novaStavba },
];
