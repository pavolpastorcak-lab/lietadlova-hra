// Service worker: offline-first. Všetky cesty relatívne k umiestneniu sw.js (podpriečinok na GitHub Pages).
// CACHE_VERSION zvýš pri KAŽDEJ zmene cachovaného súboru. Nový asset doplň do PRECACHE.

const CACHE_VERSION = 'v111';
const CACHE_NAME = `lietadla-${CACHE_VERSION}`;

const PRECACHE = [
  './',
  './index.html',
  './manifest.json',
  './vendor/phaser.min.js',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './src/main.js',
  './src/systems/input.js',
  './src/systems/data.js',
  './src/systems/dataChecks.js',
  './src/systems/save.js',
  './src/systems/backup.js',
  './src/systems/settings.js',
  './src/systems/stats.js',
  './src/systems/rest.js',
  './src/systems/pending.js',
  './src/systems/trip.js', './src/systems/tripData.js', './src/systems/album.js', './src/systems/albumData.js', './src/systems/pilot.js', './src/systems/pilotData.js', './src/systems/builds.js', './src/systems/buildData.js', './src/systems/terminal.js', './src/three/souvenirs/shape.js', './src/three/souvenirs/materials.js', './src/three/souvenirs/math.js', './src/three/souvenirs/stock.js', './src/three/souvenirs/shelves.js', './src/three/souvenirs/decor.js', './src/three/souvenirs/lawn.js', './src/ui/decorCount.js',
  './src/systems/album3d.js', './src/ui/albumMarks.js', './src/ui/albumArrows.js', './src/ui/albumButton.js', './src/ui/pilotBadge.js', './src/scenes/Album.js', './src/scenes/payout/souvenir.js', './src/scenes/payout/queue.js', './src/scenes/payout/levelUp.js', './src/scenes/payout/dock.js', './src/scenes/payout/shelfPanel.js', './src/scenes/payout/giftCard.js', './src/ui/confetti.js', './src/systems/audio.js',
  './src/systems/voiceLocal.js',
  './src/systems/economy.js',
  './src/systems/routes.js',
  './src/systems/skyClock.js',
  './src/systems/sprites.js',
  './src/systems/weather.js',
  './assets/sprites/plane/plane_zelene_side.png', './assets/sprites/plane/plane_zelene_air.png', './assets/sprites/plane/plane_zelene_top.png',
  './assets/sprites/plane/plane_modre_side.png', './assets/sprites/plane/plane_modre_air.png', './assets/sprites/plane/plane_modre_top.png',
  './assets/sprites/plane/plane_cervene_side.png', './assets/sprites/plane/plane_cervene_air.png', './assets/sprites/plane/plane_cervene_top.png',
  // Sprity z data/sprites.json, airport.json a destinations.json (generované z dát, pri novom spriteovi doplň):
  './assets/sprites/bag/bag_maly_cerveny.png', './assets/sprites/bag/bag_maly_fialovy.png', './assets/sprites/bag/bag_maly_modry.png',
  './assets/sprites/bag/bag_maly_zeleny.png', './assets/sprites/bag/bag_maly_zlty.png', './assets/sprites/bag/bag_stredny_cerveny.png',
  './assets/sprites/bag/bag_stredny_fialovy.png', './assets/sprites/bag/bag_stredny_modry.png', './assets/sprites/bag/bag_stredny_zeleny.png',
  './assets/sprites/bag/bag_stredny_zlty.png', './assets/sprites/bag/bag_velky_cerveny.png', './assets/sprites/bag/bag_velky_fialovy.png',
  './assets/sprites/bag/bag_velky_modry.png', './assets/sprites/bag/bag_velky_zeleny.png', './assets/sprites/bag/bag_velky_zlty.png',
  './assets/sprites/bag/bag_darcek_cerveny.png', './assets/sprites/bag/bag_darcek_modry.png',
  './assets/sprites/bg/bg_letisko_den.png', './assets/sprites/bg/bg_pristatie_den.png',
  './assets/sprites/bld/bld_checkin.png', './assets/sprites/bld/bld_gate_otvorena.png', './assets/sprites/bld/bld_gate_zatvorena.png',
  './assets/sprites/bld/bld_hangar.png', './assets/sprites/bld/bld_letisko_terminal.png', './assets/sprites/bld/bld_pas.png',
  './assets/sprites/bld/bld_schody.png', './assets/sprites/bld/bld_skener.png', './assets/sprites/bld/bld_veza.png',
  './assets/sprites/env/env_palma.png', './assets/sprites/env/env_skyline_domy.png', './assets/sprites/env/env_skyline_historicke.png',
  './assets/sprites/env/env_skyline_mrakodrapy.png', './assets/sprites/env/env_skyline_pustatina.png', './assets/sprites/env/env_strom_ihlicnaty.png',
  './assets/sprites/env/env_strom_listnaty.png', './assets/sprites/env/env_vianoce_stromcek.png', './assets/sprites/env/env_svetlo_drahy_vyp.png',
  './assets/sprites/env/env_svetlo_drahy_zap.png',
  './assets/sprites/item/item_flasa.png', './assets/sprites/item/item_flasa_sport.png', './assets/sprites/item/item_kniha.png',
  './assets/sprites/item/item_macko.png', './assets/sprites/item/item_noznice.png', './assets/sprites/item/item_nohavice.png',
  './assets/sprites/item/item_pribor.png', './assets/sprites/item/item_koleso.png', './assets/sprites/item/item_tricko.png',
  './assets/sprites/map/map_01_europa.jpg', './assets/sprites/map/map_03_europa_azia_afrika.jpg', './assets/sprites/map/map_letisko_top.jpg',
  './assets/sprites/obs/obs_auto_top.png', './assets/sprites/obs/obs_autobus_top.png', './assets/sprites/obs/obs_cisterna_top.png',
  './assets/sprites/obs/obs_oblak_biely_01.png', './assets/sprites/obs/obs_oblak_biely_02.png', './assets/sprites/obs/obs_oblak_tmavy_01.png',
  './assets/sprites/obs/obs_vtak_a.png', './assets/sprites/obs/obs_vtak_b.png',
  './assets/sprites/person/person_dieta_01.png', './assets/sprites/person/person_dieta_02.png', './assets/sprites/person/person_dieta_03.png',
  './assets/sprites/person/person_muz_01.png', './assets/sprites/person/person_muz_02.png', './assets/sprites/person/person_muz_03.png',
  './assets/sprites/person/person_zena_01.png', './assets/sprites/person/person_zena_02.png', './assets/sprites/person/person_zena_03.png',
  './assets/sprites/ui/ui_kos.png', './assets/sprites/ui/ui_paka_gombik.png', './assets/sprites/ui/ui_paka_podstavec.png',
  './src/scenes/touchdown/scenery.js',
  './src/ui/weatherFx.js',
  './src/ui/winter.js',
  './src/scenes/landing/backdrop.js',
  './src/ui/coins.js',
  './src/scenes/airport/flow.js',
  './src/scenes/airport/shapes.js',
  './src/scenes/airport/checkin.js',
  './src/scenes/airport/bags.js',
  './src/scenes/airport/xmasTree.js',
  './src/scenes/airport/stairs.js',
  './src/scenes/airport/gate.js',
  './src/scenes/airport/security.js',
  './src/scenes/airport/departure.js',
  './src/scenes/airport/finished.js',
  './src/scenes/Apron.js',
  './src/scenes/apron/board.js',
  './src/scenes/apron/pick.js',
  './src/scenes/landing/quiz.js',
  './src/scenes/landing/countryName.js',
  './src/scenes/apron/shapes.js',
  './src/scenes/takeoff/lever.js',
  './src/scenes/touchdown/stands.js',
  './src/scenes/flight/cruise.js', './src/scenes/flight/rearRules.js', './src/scenes/flight/rear.js', './src/three/flight/rear.js',
  './src/scenes/flight/faces.js',
  './src/scenes/flight/weather.js',
  './src/scenes/flight/wind.js',
  './src/scenes/flight/shapes.js',
  './src/scenes/flight/spawner.js',
  './src/scenes/flight/rules.js',
  './src/scenes/flight/gusts.js',
  './src/ui/audioDebug.js',
  './src/ui/fx.js',
  './src/ui/fx-particles.js',
  './src/ui/haze.js',
  './src/ui/daytime.js',
  './src/ui/season.js',
  './src/ui/snow.js',
  './src/ui/home.js',
  './src/ui/flagPaint.js',
  './src/ui/flags.js',
  './src/systems/flagData.js',
  './src/ui/layers.js',
  './src/ui/iconPaint.js',
  './src/ui/planeArt.js',
  './src/ui/icons.js',
  './src/systems/iconData.js',
  './src/ui/parent/kit.js',
  './src/ui/parent/page.js',
  './src/ui/parent/playSection.js',
  './src/ui/parent/restSection.js',
  './src/ui/parent/backupSection.js',
  './src/ui/parent/volumeSection.js',
  './src/scenes/Boot.js',
  './src/scenes/Preload.js',
  './src/scenes/Map.js',
  './src/scenes/map/fuel.js',
  './src/scenes/map/globe.js',
  './src/scenes/map/trip.js', './src/scenes/port/trip.js', './src/scenes/port/build.js', './src/scenes/port/buildCards.js', './src/scenes/port/buildTerminal.js', './src/scenes/port/foreign.js', './src/ui/buildTray.js', './src/ui/modelPaint.js',
  './src/ui/tripButton.js', './src/ui/coinFlight.js',
  './src/scenes/map/pan.js',
  './src/scenes/Airport.js',
  './src/scenes/Takeoff.js',
  './src/scenes/Flight.js',
  './src/scenes/Touchdown.js',
  './src/scenes/Landing.js', './src/scenes/Payout.js',
  './src/scenes/Hangar.js',
  './src/scenes/Rest.js', './src/scenes/Rest3d.js', './src/scenes/rest/rules.js', './src/systems/rest3d.js',
  './src/scenes/hangar/upgradePanel.js',
  './src/scenes/hangar/planePicker.js',
  './data/destinations.json',
  './data/planes.json',
  './data/planeArt.json',
  './data/airport.json',
  './data/flights.json',
  './data/economy.json',
  './data/voice/sk.json', './data/voice/cities.json', './data/voice/numbers.json', './data/voice/lang.json', './data/voice/sfx.json',
  './src/systems/voiceData.js',
  './data/sprites.json', './data/souvenirs.json', './data/souvenirs/models-a.json', './data/souvenirs/models-b.json', './data/souvenirs/models-c.json', './data/decor/models.json', './data/port/album.json',
  './data/puzzles.json',
  './data/parent.json',
  './data/flags.json',
  './data/icons.json',
  // 3D letisko (domov): Three, moduly sveta a dáta
  './vendor/three/three.module.min.js', './vendor/three/three.core.min.js',
  './src/three/bridge.js', './src/three/buildings.js', './src/three/terminal.js', './src/three/roofs.js', './src/three/landmarks.js', './src/three/geyser.js', './src/three/animals.js', './src/three/standing.js', './src/three/foreign.js', './src/three/builds.js', './src/three/camera.js',
  './src/three/cars.js', './src/three/day.js', './src/three/fx.js', './src/three/geo.js',
  './src/three/ground.js', './src/three/hero.js', './src/three/input.js', './src/three/material.js',
  './src/three/nature.js', './src/three/parking.js', './src/three/path.js', './src/three/perf.js',
  './src/three/plane.js', './src/three/floats.js', './src/three/play.js', './src/three/build/models.js', './src/three/build/modelsNew.js', './src/three/build/parts.js', './src/three/build/layer.js', './src/three/build/budget.js', './src/three/build/view.js', './src/three/build/stage.js', './src/three/build/pictures.js', './src/three/scenery.js', './src/three/terrain.js',
  './src/three/three.js', './src/three/util.js', './src/three/world.js', './src/three/compiled.js',
  './src/three/water.js', './src/three/shoreMarks.js', './src/three/creatures.js', './src/three/flag.js', './src/three/flora.js', './src/three/homes.js', './src/three/precip.js',
  './src/scenes/Port.js', './src/systems/port3d.js', './src/systems/portData.js', './src/systems/placeData.js', './src/systems/places.js',
  './src/ui/portOverlay.js', './src/ui/portIcon.js', './src/ui/airportButton.js',
  './data/port/game.json', './data/port/builds.json', './data/port/layout.json', './data/port/models.json',
  './data/port/palette.json', './data/port/places.json', './data/port/water.json', './data/port/day.json',
  // Glóbus (výber cieľa)
  './src/scenes/Globe.js', './src/systems/globe.js', './src/ui/hudParts.js',
  './src/ui/globe/layer.js', './src/ui/globe/marks.js', './src/ui/globe/hud.js', './src/ui/globe/confirm.js',
  './src/scenes/globe/selection.js', './src/three/globe/path.js', './src/three/globe/route.js',
  './src/three/globe/math.js', './src/three/globe/land.js', './src/three/globe/view.js', './src/three/globe/control.js', './src/three/globe/borders.js',
  './data/globe/view.json', './data/globe/land.json', './data/globe/borders.json',
  // 3D odbavovacia hala (D3, D4)
  './src/scenes/Hall.js', './src/scenes/hall/actors.js', './src/scenes/hall/checkin.js', './src/scenes/hall/bags.js',
  './src/systems/hall.js', './src/systems/hallPeople.js', './src/ui/hall/layer.js',
  './src/three/hall/math.js', './src/three/hall/view.js', './src/three/hall/room.js', './src/three/hall/crowd.js',
  './src/three/hall/people.js', './src/three/hall/bags.js',
  './data/hall/hall.json', './data/hall/people.json', './data/hall/bags.json',
  './src/scenes/hall/xray.js', './src/scenes/hall/xrayHands.js', './src/scenes/hall/xrayStage.js', './src/scenes/hall/xrayVoice.js',
  './src/systems/xray.js', './src/systems/xrayShapes.js', './src/ui/hall/xrayScreen.js', './src/ui/hall/xrayHud.js',
  './src/three/hall/xrayMath.js', './src/three/hall/xrayRoom.js', './src/three/hall/xrayItem.js', './src/three/hall/xrayView.js',
  './data/hall/xray.json', './data/hall/items.json',
  './data/hall/weigh.json', './src/systems/weigh.js', './src/scenes/hall/weigh.js', './src/three/hall/weighMath.js', './src/three/hall/weighView.js',   // váženie (M2)
  './src/scenes/Boarding.js', './src/scenes/boarding/touch.js',
  './src/three/boarding/math.js', './src/three/boarding/stage.js', './src/three/boarding/view.js', './src/three/boarding/way.js', './src/three/boarding/bridge.js', './data/port/boarding.json',
  // 3D hangár (H1)
  './src/scenes/Hangar3d.js', './src/scenes/hangar/actions.js', './src/systems/hangar3d.js', './src/ui/hangar/layer.js', './src/ui/hangar/panels.js',
  './src/three/hangar/math.js', './src/three/hangar/view.js', './src/three/hangar/room.js', './data/port/hangar.json',
  // Vlajky a výplata v 3D (H2)
  './src/scenes/Landing3d.js', './src/scenes/Payout3d.js', './src/scenes/arrival/borrow.js', './src/scenes/landing/rules.js', './src/scenes/payout/rules.js', './src/scenes/payout/leg.js', './src/ui/payoutCard.js', './src/systems/arrival.js',
  './src/ui/arrivalText.js', './data/port/arrival.json', './src/three/arrival/math.js', './src/three/arrival/stage.js', './src/three/arrival/flags.js', './src/three/arrival/coins.js',
  './src/three/rest/math.js', './src/three/rest/stage.js', './data/port/rest.json',
  // Uvoľňovanie cesty v 3D (C1)
  './src/systems/clear.js', './src/scenes/apron/jam.js', './src/scenes/Apron3d.js', './src/scenes/apron3d/touch.js',
  './src/scenes/apron3d/help.js', './src/scenes/apron3d/buttons.js', './src/scenes/apron3d/leave.js', './src/scenes/apron3d/camera.js', './src/scenes/apron3d/state.js',
  './src/three/apron/math.js', './src/three/apron/models.js', './src/three/apron/view.js', './data/port/apron.json',
  // Let v 3D (L1)
  './src/systems/flight3d.js', './src/scenes/Flight3d.js', './src/ui/flight/hud.js',
  './src/three/flight/math.js', './src/three/flight/land.js', './src/three/flight/models.js', './src/three/flight/ring.js',
  './src/three/flight/shapes.js', './src/three/flight/actors.js', './src/three/flight/sky.js', './src/three/flight/sea.js',
  './src/three/flight/effects.js', './src/three/flight/plane.js', './src/three/flight/view.js', './src/three/flight/turbulence.js',
  './data/port/flight.json',
  './src/scenes/Takeoff3d.js', './src/scenes/takeoff/rules.js', './src/three/takeoff/math.js', './src/three/takeoff/stage.js',
  './src/ui/throttle.js', './src/ui/cloudWipe.js', './data/port/takeoff.json',
  './src/scenes/Touchdown3d.js', './src/scenes/touchdown/rules.js', './src/scenes/touchdown/standGame.js', './src/scenes/touchdown/voices.js', './src/scenes/touchdown/smiles.js', './src/ui/steer.js', './src/ui/gauges.js', './src/ui/standDigits.js',
  './src/three/landing/guide.js', './src/three/landing/math.js', './src/three/landing/parts.js', './src/three/landing/controls.js', './src/three/landing/stage.js', './src/three/landing/visitor.js', './data/port/landing.json',
];

// Inštalácia sa pýta servera, nie cache prehliadača (GitHub Pages: max-age=600), inak by si nová verzia
// uložila staré súbory a hra by ostala stará až do ďalšej verzie. Nezmenený súbor príde ako 304.
const fresh = (url) => new Request(url, { cache: 'no-cache' });

// Hlasové mp3 z data/voice/*.json nie sú v PRECACHE, ukladajú sa jednotlivo. Vráti adresy tých, čo v cache chýbajú.
const VOICE_PARTS = PRECACHE.filter((p) => p.startsWith('./data/voice/'));
const missingVoice = (c) => Promise.all([Promise.all(VOICE_PARTS.map((p) => c.match(p).then((r) => r.json()))), c.keys()])
  .then(([parts, keys]) => {
    const have = new Set(keys.map((r) => r.url));
    return parts.flatMap((v) => Object.values(v)).map((x) => new URL(`./assets/audio/${x.file}`, self.location.href).href).filter((u) => !have.has(u));
  })
  .catch(() => []);

// 404 sa preskočí a nikdy nič neblokuje; sieťová chyba a iná odpoveď ako OK sú zlyhanie (chybová sa neuloží).
async function addVoice(c, url) {
  const r = await fetch(fresh(url));
  if (r.ok) await c.put(url, r);
  else if (r.status !== 404) throw new Error(`${r.status} ${url}`);
}

// Po dávkach (nie ~320 naraz), nepodarený súbor ešte raz. Ak už beží staršia verzia, zlyhanie zhodí inštaláciu:
// stará ostane celá, prehliadač to skúsi neskôr a uložené hlasy sa druhýkrát nesťahujú. Prvá inštalácia prejde
// aj s neúplnou sadou (hra musí ísť), zvyšok doplní refillVoice.
async function cacheVoice(c) {
  const files = await missingVoice(c);
  for (let i = 0; i < files.length; i += 8) {
    const done = await Promise.allSettled(files.slice(i, i + 8).map((f) => addVoice(c, f).catch(() => addVoice(c, f))));
    if (self.registration.active && done.some((d) => d.status === 'rejected')) throw new Error('hlasy sa nestiahli');
  }
}

// Doplnenie neúplnej cache po štarte hry, po dvoch; keď zlyhá celá dávka (bez siete), koniec. Jeden chybný súbor
// tak nezastaví ostatné. Len do existujúcej cache aktuálnej verzie: open by zmazanú vytvoril znova.
async function refillVoice() {
  const exists = () => caches.has(CACHE_NAME);
  if (!(await exists())) return;
  const c = await caches.open(CACHE_NAME);
  const files = await missingVoice(c);
  for (let i = 0; i < files.length && await exists(); i += 2) {
    const done = await Promise.allSettled(files.slice(i, i + 2).map((f) => addVoice(c, f)));
    if (done.every((d) => d.status === 'rejected')) return;
  }
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME)
      .then((c) => c.addAll(PRECACHE.map(fresh)).then(() => cacheVoice(c)))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('lietadla-') && k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// Stránka o to požiada chvíľu po štarte (src/main.js), aby doplňovanie štart nespomalilo. Bez siete ticho.
let refilling = null;
self.addEventListener('message', (e) => {
  if (e.data !== 'doplnit-hlasy') return;
  refilling ||= refillVoice().catch(() => {}).finally(() => { refilling = null; });
  e.waitUntil(refilling);
});

// Presné hľadanie v cache aktuálnej verzie. NIKDY ignoreSearch: Chrome by pri každej požiadavke prešiel
// všetky uložené súbory (stovky ms na jednu), štart z cache by trval desiatky sekúnd. Query (?season=, ?fps=1)
// sa preto odreže z adresy. Nie caches.open: starý worker by si po aktualizácii znova vytvoril zmazanú cache.
const cached = (address) => caches.match(address, { cacheName: CACHE_NAME });

// Najprv cache, pri chybe sieť. Navigácia offline → index.html.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  url.search = '';
  e.respondWith(
    cached(url.href).then((hit) => {
      if (hit) return hit;
      return fetch(e.request).catch(() => {
        if (e.request.mode === 'navigate') return cached('./index.html');
        return Response.error();
      });
    })
  );
});
