# ARCHITECTURE: mapa projektu

Pokojná 2D hra o lietadlách pre 6-ročného. Offline-first PWA pre Samsung tablet (Chrome, dotyk).
Herné pravidlá a UX rozhodnutia: `docs/design-notes.md`. Stav a roadmapa: `docs/PROGRESS.md`.

## 1. Rozsah v1 (vertikálny rez)
Jedna kompletná slučka, 2 destinácie, 1 lietadlo, 1 upgrade.

1. **Mapa (zhora):** 2 špendlíky s vlajkami, Bratislava ☀️ a Londýn 🌧️. Ťuk na cieľ.
2. **Letisko (zboku):** stanice idú po poradí podľa `data/airport.json` (naraz pulzuje len aktuálna): check-in (ťuk na cestujúceho → letenka) → batožina (ťahaj kufor na pás → smajlík) → boarding (ťahaj nástupné schody k lietadlu) → gate (ťuk, brána sa otvorí a cestujúci nastúpia sami). Potom **vzlet** (scéna `Takeoff`, `scenes/takeoff/lever.js`): syn ťahá páku plynu nahor, pri plnom výkone lietadlo vzlietne. Parametre v `airport.json` → `takeoff`. Do Flight ide `{ to, passengers, smiles }`.
3. **Let (zboku):** lietadlo plynulo sleduje prst (X aj Y, čísla v `airport.flight`), vyhýba sa mrakom a vtákom, zbiera hviezdičky.
4. **Pristátie:** počasie v cieli + hlas („V Londýne prší"), vlajka krajiny.
5. **Výplata:** základ + prepitné (hviezdičky, smajlíky). Pozri design-notes.
6. **Hangár:** 1 upgrade (kapacita +2), platí sa len mincami.

### Roadmapa
v1.1 až v1.6 sú hotové, v1.7 (budovanie letiska) nie; ďalej 3D verzia podľa `docs/PLAN-3D.md`; stav úloh je v `docs/BACKLOG.md`.

## 2. Technológia
- **Phaser 3.90** (posledná v3), lokálne vo `vendor/phaser.min.js`, žiadne CDN.
- **Čisté ES moduly, bez build kroku.** Dôvody: nič netreba kompilovať, súbory, ktoré servujeme, sú presne tie, ktoré editujeme, service worker cachuje priamo zdrojáky, Paľo spustí hru akýmkoľvek statickým serverom.
- **Rozlíšenie** 1280×800 (16:10), `Phaser.Scale.FIT`, `autoCenter`, len na šírku.
- **Lokálny vývoj:** `python -m http.server 8080` alebo `npx serve` (service worker beží aj na localhost).
- **Limit:** súbory do 300 riadkov, engine je oddelený od obsahu (obsah = JSON v `data/`).

### Štruktúra priečinkov
```
index.html            # vstup, <script type="module" src="src/main.js">
manifest.json         # PWA manifest
sw.js                 # service worker (CACHE_VERSION, precache zoznam)
vendor/phaser.min.js
vendor/three/         # Three.js 0.185.1
src/
  main.js             # Phaser config, zoznam scén
  scenes/             # Boot, Preload, Port (3D letisko = domov), Globe (výber cieľa na 3D zemeguli), Map (to isté bez 3D), Hall (3D odbavovacia hala), Boarding (3D nástup vonku), Airport (to isté 2D zboku, náhrada), Takeoff, Flight, Landing, Hangar, Rest (prestávka)
    hall/, boarding/  # stanice haly: actors, checkin, bags; dotyk nástupu vonku (časť 14)
    airport/          # flow.js (poradie staníc), checkin, bags, security, stairs, gate, shapes (zástupná grafika)
    landing/          # kvíz s vlajkami, backdrop.js (pozadie kreslené kódom pri daždi, snehu a v noci)
  three/              # 3D svet (Three.js), spoločný pre hru aj prototyp proto3d/, pozri časť 9; three/globe/ pozri časť 12, three/hall/ a three/boarding/ časť 14, three/flight/ časť 15
  systems/
    port3d.js         # načítanie a stav 3D letiska; portData.js = kontrola data/port
    hall.js           # dáta nového odbavenia a ktorá scéna hrá ktorú stanicu; hallPeople.js = cestujúci a kufre zo semienka, pozri časť 14
    input.js          # jediný input modul (1 pointer, ťuk + ťahanie)
    save.js           # localStorage, saveVersion, migrácie
    economy.js        # výpočet výplaty a cien
    trip.js           # cesta so zastávkami a nevyplatený let (dlh); tripData.js = kontrola ich záznamu v save, pozri časť 13
    weather.js        # jediné miesto, ktoré rozhoduje o počasí v meste (at, landVoice, flightLevels)
    audio.js          # hlas podľa voice.json (fetch + WebAudio, chýbajúci mp3 = ticho); postup nahrávania: docs/AUDIO.md
    data.js           # načítanie a validácia JSON
    flagData.js       # kontrola data/flags.json (tvary vrstiev, každý cieľ má vlajku)
    iconData.js       # kontrola data/icons.json (štýl, farby, počítadlo, povinné ikony)
    sprites.js        # sprity z dát: queueSprites/addSprite/role (mená z data/sprites.json, airport.json, destinations.json, planes.json); chýbajúci sprite = null → scéna nakreslí záložný tvar
    backup.js         # záloha a obnova postupu (bez DOM), pozri časť 8
    settings.js       # nastavenia rodiča (lietadla.settings: hlasitosti, prestávka), pozri časť 8
    stats.js          # prehľad hrania (lietadla.stats), pozri časť 8
    rest.js           # priebeh prestávky po X letoch (lietadla.rest), pozri časť 8
  ui/                 # ikona domov, mince, hviezdičky (bez textu); weatherFx.js (dážď a sneh), winter.js (zimné textúry)
    layers.js         # kresliace vrstvy na Canvas 2D, spoločné pre vlajky a ikony
    flagPaint.js      # kreslí vlajku z vrstiev (čisté Canvas 2D, bez Phaseru); flags.js z neho robí textúry
    iconPaint.js      # kreslí ikonu a rám z data/icons.json (bez Phaseru, aj pre HUD nad 3D); icons.js z neho robí textúry
    hall/             # HTML vrstva haly (dotyk, smajlíky, domov)
    parent/           # stránka pre rodiča (HTML vrstva, jediné miesto s textom): page, kit, play/rest/volume/backupSection
data/                 # destinations, planes, airport, flights, economy, voice, sprites, flags, icons, parent
  port/               # 3D letisko: game (kamera, HUD, kvalita), layout, models, palette, day, boarding (nástup)
  hall/               # 3D hala: hall (rozmiestnenie, pohľady, časy, svetlo), people, bags
assets/
  sprites/<kategoria>/
  audio/voice/sk/     # Paľove mp3 (TTS len zástupka)
  audio/sfx/
assets-raw/           # originálne fotky kresieb, v .gitignore
docs/
```

### Input modul (`src/systems/input.js`)
- Sleduje len **jeden aktívny pointer** (prvý dotyk), ďalšie prsty ignoruje.
- Gestá: **ťuk** a **ťahanie**. Iné tlačidlá ako ikona domov nie sú.
- **Podržanie** (`onHoldIn(rect, ms, cb)`) je len pre rodiča: odíde prst z plochy alebo ho pustí = nič; po spustení už nepríde ťuk ani ďalší ťah. Dieťa o ňom nevie a nič sa pri ňom neukazuje.
- Zásahové plochy sú väčšie ako sprite (min. ~96 px pri 1280×800).
- Let: celá obrazovka je ovládacia zóna, lietadlo plynulo (lerp) sleduje prst v X aj Y; ťah začatý na ikone domov neriadi.
- Scény neposlúchajú surové Phaser eventy, ale udalosti z modulu (`tap`, `dragStart`, `drag`, `dragEnd`).

## 3. JSON formát dát (`data/`)
Ceny a čísla sú len príklad, doladia sa v 2d.

`destinations.json`
```json
[{ "id": "bts", "name": "Bratislava", "country": "sk", "flag": "flag_sk",
   "maps": { "europa": { "x": 698, "y": 490 }, "svet": { "x": 311, "y": 227 } }, "weather": "sun", "geo": { "lat": 48.17, "lon": 17.21 },
   "unlockCost": 0, "voice": "dest_bts" },
 { "id": "lon", "name": "Londýn", "country": "gb", "flag": "flag_gb",
   "maps": { "europa": { "x": 335, "y": 365 }, "svet": { "x": 222, "y": 160 } }, "weather": "rain", "geo": { "lat": 51.47, "lon": -0.45 },
   "flightWeather": { "stormFrom": 0.55, "stormCloudEvery": 1.6, "rain": true },
   "unlockCost": 0, "voice": "dest_lon" }]
```
`planes.json`
```json
[{ "id": "zelene", "sprites": { "side": "plane_zelene_side", "top": "plane_zelene_top" },
   "capacity": [{ "value": 4, "cost": 0 }, { "value": 6, "cost": 200 }, { "value": 8, "cost": 500 }],
   "range":    [{ "value": 900, "cost": 0 }, { "value": 1100, "cost": 100 }, "… až 2600 (6 stupňov)"],
   "engine":   [{ "value": 1, "cost": 0 }, { "value": 0.9, "cost": 300 }, { "value": 0.8, "cost": 600 }] }]
```
Lietadlo má aj `cost` (cena kúpy, 0 = začiatočné), `scale` (veľkosť v hangári, na letisku, pri vzlete a pristátí cez `addPlane(..., { scaled: true })`; v lete sa nepoužíva, aby sedel hitbox) a `color` (záložný tvar). Sprity: `zelene` 1 / `modre` 1,1 (1500) / `cervene` 1,2 (3500). `airport.json` → `checkin { maxTaps: 6, autoMs }`: po 6 ťukoch dostanú letenky ostatní sami.
`engine.value` = násobič času letu: `routes.flight(from, to, engine)` násobí `durationSec`, `every` (prekážky, hviezdy, búrka, vietor), `wind.durationSec`, `faces.recoverSec` a delí `speed` (počet prekážok na let ostáva).
`airport.json`: poradie a pozície stanovíšť (stanica `boarding` má `"sprite": "$plane"` = sprite aktívneho lietadla cez `addPlane`, validácia v `data.js`)
```json
{ "stations": [
  { "id": "checkin", "x": 200,  "sprite": "bld_checkin", "voice": "st_checkin" },
  { "id": "bags",    "x": 480,  "sprite": "bld_belt",    "voice": "st_bags" },
  { "id": "gate",    "x": 760,  "sprite": "bld_gate",    "voice": "st_gate" },
  { "id": "boarding","x": 1040, "sprite": "plane_zelene_side", "voice": "st_boarding" } ] }
```
`flights.json`: parametre letu podľa vzdialenosti (R1b). Trasy sa nezadávajú ručne: `routes.flight(from, to)` zloží `base` + prvý stupeň `byKm`, kde `km <= upTo` (posledný stupeň bez `upTo`), + `weather`/`wind` cieľa + `from`, `to`, `km`.
```json
{ "base": { "obstacles": [{ "type": "cloud", "every": 2.4 }], "stars": { "every": 2.5 }, "thinAfterHits": 3, "thinFactor": 0.5 },
  "byKm": [{ "upTo": 600, "durationSec": 35, "speed": 420, "payMult": 1, "puzzles": ["p1", "p3"] },
           { "durationSec": 65, "speed": 600, "payMult": 2, "puzzles": ["p6", "p7", "p8"] }] }
```
Stupeň `byKm` má aj `time` (`day` | `dusk` | `night`, bez poľa = `day`): `routes.flight` ho prenesie do objektu letu. `src/ui/daytime.js` (`timeOf(from, to)`, `startTime`, `createSky`, `addGroundVeil`, `addWindows`, `wingLight`) skladá čas dňa z `sprites.json` → `fx.time` (farby oblohy/závoja/tintu, hviezdy, okná, svetielko krídla). Takeoff štartuje o stupeň skôr, Flight plynulo prechádza (od 30 % do 80 % letu), Touchdown a Landing majú čas trasy; letisko, hádanka a mapa ostávajú cez deň.
**Vianoce (V1):** `ui/season.js` (`active()` podľa dátumu alebo `?season=xmas|none`, `snowIn(mesto)`, `gift(i)`) a `sprites.json` → `fx.season.xmas` (od 12-01 do 01-06); `ui/snow.js` (vločky + biely pás pri vzlete, v lete, pri pristátí), `scenes/airport/xmasTree.js`, darčeky v `airport/bags.js`. Vypnutie: zmaž `fx.season`.

**Počasie medzi scénami (P1):** `systems/weather.js` → `at(mesto)` = `sun` | `rain` | `snow` (sneh = `season.snowIn`, inak `destinations.weather`); scény sa na počasie pýtajú len sem. `Takeoff` kreslí počasie odletu, `Touchdown` a `Landing` počasie cieľa. `Flight` ich spája cez `flightLevels(odkiaľ, kam, p)` → sila dažďa a snehu 0..1: odlet ustúpi medzi `fx.weather.flight.out`, cieľ nabehne od `stormFrom` (sneh od `snowFrom`), rovnaké počasie na oboch koncoch sa nepreruší. Obtiažnosť (`spawner.setStorm`) riadi ďalej len `flightWeather` cieľa. Obraz a zvuk kreslí jediný `ui/weatherFx.js` (`set(rain, snow)`, `update(dt)`, sám sa zastaví pri odchode zo scény). Sneh na zemi: `ui/winter.js` vyrobí raz holé/zasnežené stromy a kópie textúr `<kľúč>_zima` (čiapky na strechách, zbelené palmy v `fx.weather.winter.frostRects`), 1 až 6 ms na textúru na PC. `Landing` za slnečného dňa používa obrázok `bg_pristatie_den`, inak `scenes/landing/backdrop.js`; keď sneží, hrá `land_<id>_snow`. Čísla a farby: `sprites.json` → `fx.weather`. `Airport` a `Apron` počasie zatiaľ neriešia.

`routes.js`: `km(a, b)` (haversine z `geo`, na 10 km), `reachable(from, to, range)` (Bratislava vždy), `flight(from, to)`. Búrka (`flightWeather`) a vietor (`wind`) patria cieľu v `destinations.json`. Dolet sa meria od `save.location`.\
**Mapy (R4b1):** `sprites.json` → `maps` (`europa` = `map_01_europa`, `svet` = `map_03_europa_azia_afrika`, `svet.pinScale` 0,6 pre mestá, ktoré majú aj `europa`), `globe` (poloha a veľkosť glóbusu). Mesto s `maps.europa` aj `maps.svet` je na oboch mapách, nové len na `svet`. `Map.js` otvorí mapu podľa polohy lietadla (`pickView`), glóbus (`scenes/map/globe.js`) prepína `scene.restart({view})`. **Zoom a posun (R5b):** `sprites.json` → `mapZoom` (`svet` 2, inak 1). `Map.js` zväčší pozadie a polohy špendlíkov ×zoom (veľkosť špendlíkov nie, nepoužíva `camera.zoom`); `scenes/map/pan.js` (`addPan`, `clampScroll`, `centerOn`) posúva kameru ťahom jedným prstom a oreže na okraje, pri otvorení vycentruje na „Si tu“. Špendlíky a ich zásahové plochy sú v súradniciach sveta (ťuk = `pt + scroll`), HUD (glóbus, nádrž, mince, závoj, tiene) má `scrollFactor 0`, ťuk do HUD zóny nejde na špendlík.\
**Vlajky (D2a):** obrázky vlajok nie sú, kreslia sa z dát. `data/flags.json` → `{ flags: { flag_sk: { width?, layers: [...] } } }`, plocha vlajky je 300×200 (`width` 200 = štvorec, Švajčiarsko). Vrstva = `[typ, farba, …]`: `fill`, `h`/`v` (pásy, `[farby, váhy]`), `rect`, `poly`, `circle`, `ring`, `star`, `rays`, `crescent`, `path`, `line`; prvá vrstva vyplní celú plochu. `ui/flags.js` (`bigFlag`, `smallFlag`) vyrobí textúru `flag_xx` (šírka 384: kvíz a pristátie) alebo `flag_xx_s` (96: mapa a hangár), až keď ju scéna prvýkrát potrebuje, v plátne 4:3, s jemným zvlnením a tieňom; tyčku na mape kreslí `flagPole`. `ui/flagPaint.js` je bez Phaseru a vie ľubovoľnú veľkosť aj rovnú vlajku (`renderFlag(def, width, { wave, shadow })`, `paintFlag`). Nová krajina = riadok v `flags.json`; `data.js` nahlási cieľ bez vlajky. Vlajky na pristátí a v kvíze sú nad závojom dňa a noci (`FLAG_DEPTH`).\
**Tlačidlá a ikony (D2b):** obrázky tlačidiel a ikon nie sú, kreslí ich kód z `data/icons.json`. `style` (podklad, obrys, text, tieň, zaoblenie, písmo) a `colors` sú jediné miesto s farbami; vrstvy ikon sa na ne odkazujú ako `$meno`, takže jedna zmena platí všade vrátane HUD nad 3D. `counter` = poloha a rozmery počítadla mincí (rovnaké v Phaseri aj nad 3D), `icons` = `{ size, anchor?, shadow?, layers }`. Vrstvy sú tie isté ako pri vlajkách (`ui/layers.js`) a navyše `rrect`, `shape` (plocha s obrysom) a `at` (posunutá a otočená skupina). `ui/icons.js`: `addIcon(scene, meno, x, y, {w|h})`, `addCard` (rám), `textStyle`, `iconTexture` (textúra vopred, keď sa ikona ukáže až počas hry). Textúry `ic_*` vznikajú pri prvom použití v 2× rozlíšení, cez `textures.addImage`, a kreslí ich procesor (`willReadFrequently`): tiene cez grafickú kartu robili pri prvom otvorení scény snímku o 20 až 70 ms dlhšiu. `ui/portOverlay.js` kreslí to isté do HTML; počítadlo sedí v herných súradniciach (Scale.FIT). Zberné a zásahové plochy nezávisia od kresby (`hit`, `hitZone` ≥ 96 px).

`destinations.json` → `lang` (jazyk hlásení mesta: sk, en, de, fr, it, es, pt, nl, sv, el, tr, fi). Pri odlete zo zahraničia `systems/voiceLocal.js` (`playStation(scene, key, from)`) po prvom pokyne stanice (flow.js, Takeoff) po pauze `airport.json` → `localVoicePauseMs` zahrá kľúč `<pokyn>_<lang>` z `voice.json` (`voice/<lang>/<pokyn>.mp3`); chýbajúci mp3 = len slovenská veta, po odchode zo scény alebo pri ďalšom pokyne cudzia veta nezačne, nápoveda je len slovenská.

`economy.json`
```json
{ "startCoins": 0, "basePerPassenger": 5, "tipPerStar": 1,
  "tipPerSmile": 1, "replayForStars": true }
```
`voice.json`: kľúč → súbor (vlastná nahrávka má prednosť pred TTS zástupkou)
```json
{ "st_checkin": { "file": "voice/sk/st_checkin.mp3", "text": "Ukáž letenku." },
  "dest_lon":   { "file": "voice/sk/dest_lon.mp3",   "text": "Letíme do Londýna." } }
```

### Save (localStorage, kľúč `lietadla.save`)
```json
{ "saveVersion": 6, "coins": 0, "planes": { "zelene": { "capacity": 0, "range": 0, "engine": 0 } },
  "activePlane": "zelene", "owned": ["zelene"],
  "location": "bts", "fuel": 900, "unlocked": ["bts", "lon"], "bestStars": { "bts-lon": 0 }, "trip": null, "due": null }
```
- `trip` a `due` (migrácia 5 → 6 ich pridá prázdne) sú v časti 13.
- `save.js` drží pole migrácií `migrations[n]` (n → n+1). Pri načítaní sa postupne aplikujú, kým nie je `saveVersion` aktuálna.
- `location` = kde lietadlo stojí (zapisuje sa v `Landing` pri vstupe; neznáme id → `bts`). `bestStars` kľúče `from-to`, nové páry vznikajú pri prvom rekorde. `unlocked` o otvorení mesta už nerozhoduje. Migrácia 3 → 4 pridá `fuel` (plná nádrž), `load` ho orežáva na 0..dolet; palivo ubúda v `Landing` (`economy.consumeFuel`), tankuje sa ťukom na nádrž na mape (`scenes/map/fuel.js`, `economy.refuel`, 1 minca = `economy.fuel.kmPerCoin` km), kúpa doletu nádrž doplní. Stavy špendlíka: `economy.pinState` (open / needFuel / locked; Bratislava a `routes.nearest` vždy open). Migrácia 1 → 2 doplní `location`, 2 → 3 `engine = 0` a posunie index `range` o 3 (nový rad doletu od 900 km). `load` doplní chýbajúce kľúče upgradov a orezá indexy. Migrácia 4 → 5 pridá `activePlane` (`"zelene"`) a `owned`; `load` doplní záznam pre každé lietadlo z `planes.json`, neznáme `activePlane` zmení na prvé lietadlo a nádrž oreže na dolet aktívneho lietadla. Všetky scény berú lietadlo cez `economy.activePlane()`, prepnutie robí `economy.setActivePlane(id)` (zápis save, palivo oreže na nádrž lietadla, väčšiu nádrž nechá), kúpu `economy.buyPlane(id)` (odpočet mincí raz, `owned`, výber, plná nádrž); palivo ostáva spoločné `save.fuel`. UI: `scenes/hangar/planePicker.js` (rad 3 miniatúr hore, y 120, ťuk = výber/kúpa, `scene.restart`, `state.busy` zámok proti dvojťuku).
- Poškodený save sa nezmaže, odloží sa do `lietadla.save.bak` a hra začne odznova.

### Sprity v dátach (úloha 3d)
- `data/sprites.json`: `dir`, `ext` (mapy `jpg`), `scale` (postavy, kufre), `roles` (predmety a pozadia podľa úlohy, napr. `bin`, `stairs`, `cloud[]`), `people[]`, `bags` (veľkosti × farby). Kód pýta `role('bin')`, nie názov súboru. Tlačidlá a ikony rozhrania sú v `data/icons.json`.
- `airport.json`: staniciam pribudlo `y`, `w`, `spriteOpen`; `backdrop[]` (terminál, veža); `landing.lights` (svetlá dráhy).
- `destinations.json`: `maps` (poloha špendlíka na každej mape: `europa`, `svet`; `svet.k` = vlastná mierka špendlíka), `scenery` (skyline, stromy s polohou), `flag`.
- Preload načíta všetky mená z dát (`allKeys`); vlajky medzi ne nepatria, ich textúry vznikajú až pri použití (časť 3). Do `sw.js` PRECACHE sa sprity dopisujú ručne (zoznam sa dá vygenerovať z týchto dát).

## 4. PWA, offline a nasadenie
- **Hosting:** GitHub Pages ako projektová stránka v podpriečinku (`https://<user>.github.io/<repo>/`).
- **Všetky cesty relatívne** (`./`, nikdy `/`): v HTML, JS, JSON, manifeste aj v service workeri.
- `manifest.json`: `"start_url": "./"`, `"scope": "./"`, `"display": "fullscreen"`, `"orientation": "landscape"`, ikony 192 a 512 px.
- `sw.js`: registrovaný ako `./sw.js` (scope = podpriečinok). Najprv cache, pri chybe sieť. V cache sa hľadá **presne** (query sa z adresy odreže) a len v cache aktuálnej verzie; `ignoreSearch` je zakázané, Chrome by pri každej požiadavke prešiel všetky súbory (štart z cache trval desiatky sekúnd). Stráži to `tests/sw.test.mjs`. Inštalácia sťahuje súbory s `cache: 'no-cache'` (PRECACHE aj hlasy), aby do novej cache nešli staré súbory z cache prehliadača; nepodarená inštalácia nechá bežať starú verziu. `CACHE_VERSION` sa zvyšuje pri **každej** zmene cachovaného súboru, staré cache sa mažú v `activate`.
- Aktualizácia u hráča: nová verzia sa nainštaluje na pozadí, prevezme riadenie (`skipWaiting`) a beží od ďalšieho otvorenia. Kým má stará verzia nedokončenú požiadavku, prehliadač novú podrží ako čakajúcu a hrá sa stará; nová naskočí, keď požiadavka skončí, najneskôr po úplnom zatvorení hry. Uložený postup ostáva. Overuje scenár `aktualizacia` (`tests/robot/update.mjs`).
- Precache zoznam je ručný v `sw.js` (bez build kroku). Pri pridaní assetu ho treba doplniť. Hlasové mp3 z `voice.json` sa cachujú automaticky jednotlivo (chýbajúci súbor inštaláciu nezhodí), nepridávajú sa do zoznamu.
- **Test:** nainštalovať cez „Pridať na plochu", zapnúť režim lietadlo, spustiť a prejsť celú slučku.

## 5. Pipeline z kresieb syna
1. **Kreslenie:** jeden objekt na jeden biely papier, **hrubá čierna fixka** na obrys (tenká ceruzka sa po vyrezaní stráca), plochy farbičkami.
2. **Foto:** zhora, rovno, denné svetlo bez tieňa → `assets-raw/` (nekomituje sa).
3. **Pozadie:** odstrániť cez Magnific `remove_background` (alebo GIMP), uložiť ako PNG-32 s priehľadnosťou.
4. **Orez a mierka** (dlhšia strana, pri 1280×800):

| Kategória | Prefix | Cieľová veľkosť |
|---|---|---|
| lietadlo | `plane_` | 512 px šírka |
| postava | `person_` | 192 px výška |
| kufor | `bag_` | 96 px |
| budova / stanica | `bld_` | 1024 px šírka |
| prekážka | `obs_` | 160 px |
| UI ikona | `ui_` | 128 px |
| pozadie | `bg_` | 1280×800 |
| mapa (JPG, ~200 KB) | `map_` | 1280×800 |
| prostredie (skyline pás, strom 256 výška, svetlo) | `env_` | pás ~950×300, strom 256, svetlo 128 |
| vec na upgrade | `item_` | 128 |

5. **Názvy:** `kategoria_nazov_variant.png`, malé písmená, ASCII bez diakritiky, `_` ako oddeľovač. Napr. `plane_zelene_side.png`, `plane_zelene_top.png`, `person_mama_01.png`, `bag_zeleny.png`. Vlajky sa nekreslia do obrázkov (`data/flags.json`, časť 3).
6. **Smer:** lietadlá kreslené smerom doprava (inak flip v kóde podľa dát). Veľkosť do ~200 KB na sprite.
7. **Doplnky:** chýbajúce sprity a variácie sa môžu generovať cez Magnific z pôvodných kresieb. UI, pozadia a jednoduché tvary môžu byť SVG/vektor.
8. **Hlas:** Paľove vlastné mp3 nahrávky (mono, 64 kbps) v `assets/audio/voice/sk/<kluc>.mp3`. Kým nie sú, slúži ako zástupka TTS mp3 z Magnificu s rovnakým názvom. V hre sa nikdy nepoužíva živé TTS.

## 6. Uvoľňovanie cesty (v slučke po nástupe: `Apron3d`, náhrada `Apron` → Takeoff)
- **3D (C1), hrá vždy, keď beží 3D:** `systems/clear.js` načíta `data/port/apron.json` (všetky čísla, stupne, farby, hlasy), zaregistruje scénu `scenes/Apron3d.js` (pomocné v `scenes/apron3d/`: `touch`, `camera`, `help`, `leave`, `buttons`, `state` pre robota) a hľadá level po kúskoch už počas nástupu (`prepare`). `airport/departure.js` → `clear.ready() ? 'Apron3d' : 'Apron'`. Bez 3D, po chybe, strate grafiky alebo s pokazenými dátami hrá stará 2D hádanka toho istého letu.
- **Level a stupeň:** `scenes/apron/jam.js` (čisté, beží v Node) skladá vozidlá odzadu po odchodoch, preto je riešiteľný; seed z `pending.seed` letu a počtu vyriešených (domov a späť = tá istá hádanka). Stupeň podľa `stats.roads` (pole `roads` v `lietadla.stats`, ide aj do zálohy, zvyšuje sa až po vyriešení). `apron/board.js` pozná aj dlhé a zabočené vozidlá (`cells`, predok prvý). Čisté riešenie pridá `smiles + 1`.
- **Obraz:** `three/apron/` (`math.js` bez Three: miesto, kamera, trafenie prstom, odchod; `models.js`, `view.js`) kreslí do sveta letiska (ovládanie zamknuté, po odchode ako predtým). Z nástupu `Boarding` odovzdá kulisy (`handoff`, schody a brána ostávajú) bez opony. Testy `tests/jam.test.mjs`, `tests/apron3d.test.mjs`, robot `cesta3d-*`. Strop letiska 22 vykreslení a 62 246 trojuholníkov platí aj tu.
- **Stará 2D hádanka (`Apron`):** level `p1`–`p8` z `data/puzzles.json` (`{ id, cols, rows, pieces: [{ x, y, dir, kind }] }`, vozidlo = 1 bunka) podľa stupňa trasy v `flights.json` (`puzzles`, `apron/pick.js`; bez nich sa preskočí), čísla v `airport.json` → `apron`, kreslí `apron/shapes.js`. `data.js` nahlási neriešiteľný level. Test starej: `?scene=Apron&level=p1&next=Map` (`next` len Map/Airport/Hangar), `?test=1` spustí samotest `board.js`.

## 7. Testovací robot (`tests/robot/`, úlohy T1a a T1b)
- Spustenie: `node tests/robot/run.mjs` (`--only=a,b`; `--jobs=1..14`, predvolene 6; `--speed=1..16`, predvolene 4; `--seed=N`; `--verbose`; `--show`; `--url=…`; `--limit=minúty`), celý beh s 85 scenármi asi 7 a pol minúty (`manual: true` v ňom nejdú). Bez závislostí (Node ≥ 22, Chrome, záložne Edge; iná cesta: `CHROME_PATH`). Kód 0 = OK, 1 = chyba, 2 = prekročený limit celého behu; snímka pri chybe v `tests/robot/out/` (v `.gitignore`).
- **Robot nesmie visieť** (limity): jeden scenár 5 minút na pokus (pri `--speed` pod 4 úmerne viac) → CHYBA, ostatné dobehnú. Celý beh 10 minút, pri `--jobs` alebo `--speed` pod 4 × 4/jobs × 4/speed (aj keď je predvolených 6 naraz); `--limit` platí vždy. `run.mjs` je strážca, beh (`runner.mjs`) pustí ako dieťa; po limite ho ukončí aj s potomkami (len podľa PID, nikdy podľa mena), zmaže jeho dočasný priečinok a vypíše, čo dobehlo, čo bežalo a či stál celý proces (aj do `out/limit-<čas>.txt`). Skúšanie stráženia: `ROBOT_TEST=visi:<scenár>` alebo `blok:<scenár>`, `ROBOT_TEST_SEC=<limit na scenár>`. `node tests/precache.test.mjs` overí, že `PRECACHE` v `sw.js` je úplný.
- Scenáre: zoznam v `scenarios.mjs`, pripravené save v `saves.mjs`; `trips.mjs` (`londyn`, `nova-hra`, `zahranicie-*`, `mapa`, `chyby`, `domov`, `vianoce-*`), `shop.mjs` (`palivo`, `hangar`, `stare-save`, `hadanky`), `update.mjs` (`aktualizacia`: server s `max-age=600`, stará verzia → nová, nepodarená inštalácia, postup, beh bez siete; vyžaduje vlastný server, pri `--url` sa preskočí), `flags.mjs` (`vlajky`: textúry bez dier, vlajky na mape, prehľad `out/vlajky.png`), `weather.mjs` (`pocasie`, `pocasie-sneh`: 10 trás od vzletu po Landing; snímky `out/pocasie-*.png` len s `ROBOT_SHOTS=1`, po jednom scenári), `icons.mjs` (`ikony`: prehľad `out/ikony.png`, HUD nad 3D na troch pomeroch strán, zmena farby v dátach; snímky scén len s `ROBOT_SHOTS=1` do `out/ikony-<čas>/`), `offline.mjs`. Každý má vlastný prehliadač, profil a server, bežia naraz. **Krátke lety:** scenár s `short: true` preskočí prvých 90 % trasy (hra sa nemení, ide aj s `--url`); celé lety hrajú len `londyn`, `nova-hra`, `zahranicie-domov`, `cesta-1`, `offline`, `aktualizacia`, `hala-plna`, `ikony` a 1. úsek `cesta-2`, preto len ony prejdú prekážky, hviezdičky a deň → noc po ceste. Scenár, ktorý halu neskúša, ju môže preskočiť cez `store: pendingStore()` (`pending.mjs`).
- Jadro: `run.mjs` (strážca: limit, upratanie po behu), `runner.mjs` (súbežnosť, limit na scenár, správa, tabuľka, upratanie), `options.mjs` (voľby), `journal.mjs` (denník behu pre strážcu), `server.mjs` (statický server na voľnom porte), `cdp.mjs` (prehliadač cez DevTools protokol, dočasný profil; zatvára len vlastný proces), `game.mjs` (stránka, zber chýb, dotyky vrátane dlane, obnovenie, vypnutie siete), `inject.mjs` (skript pred kódom hry), `play.mjs` (ako hrať každú scénu), `playFlight.mjs` (jediné miesto pre hádanku v 3D aj 2D, vzlet, let a pristátie), `drive.mjs` (priebeh, stropy času, kontroly po lete), `chaos.mjs` a `chaosFlight.mjs` (zlé ťuky a náhodné ťukanie podľa seedu), `apron3d.mjs` a `apron3dPlay.mjs` (`cesta3d-*`: hranie, pomoc, návrat, pokazené dáta, snímky `out/cesta3d-*.png`).
- Hru nemení. Stav číta cez obalený `Phaser.Game` a `import()` modulov hry; hrá len `Input.dispatchTouchEvent`. Zrýchlenie = virtuálne hodiny s krokom 1/60 s (`performance.now`, `Date.now`, rAF, časovače); pri `--speed=1` sa nič nemení. Kde hra meria krátke okno (dvojťuk, `armMs`, krátke podržanie), robot hodiny zastaví a posúva sám (`timed`, `timedTaps` v `drive.mjs`). Zvuk a sieť bežia v skutočnom čase. Aby výsledok nezávisel od dátumu, scenáre bežia s `?season=none` (okrem `vianoce-ano`).
- Service worker sa obchádza, okrem `offline`: po inštalácii cache sa zastaví server (pri `--url` sa vypne sieť stránke aj workeru), sonda na necachovanú cestu musí zlyhať a po obnovení musí každú odpoveď dať worker. Čas do letiska sa vypíše a medián trvania požiadaviek obslúžených workerom (Resource Timing) má strop (`MEDIAN_CAP_MS` v `offline.mjs`), aby sa nevrátilo pomalé hľadanie v cache.
- Zlyhanie: neprejdená kontrola, výnimka, `console.error`, odpoveď 404 (okrem mp3 v `assets/audio/`, tá je varovanie), prekročený strop scény, zamrznutá hra, neočakávaný prechod scén.
- Zlyhané načítanie skriptu alebo dát hry a výnimka pred štartom hry ukončia scenár hneď (`netfail.mjs`). Jediné opakovanie: `ERR_NO_BUFFER_SPACE` na vlastnom serveri (prechodný výpadok siete Windows), raz, nový prehliadač a server, rovnaký seed, v tabuľke označené; nie pri `--url` a nie, ak pred výpadkom už bola iná chyba.
- `parent.mjs` (`kutik`, `zaloha`; `exportCheck` volá aj `offline`): podržanie 3 s na minciach a stránka pre rodiča so stiahnutím do dočasného priečinka a s výberom súboru. `volume.mjs` (`hlasitost`): zvuk na mape pred prvým letom, posuvníky potiahnuté dotykom (`game.dragSlider`), obnovenie stránky, záloha a obnova. `rest.mjs` (`prestavka`, `prestavka-rodic`): prestávka po lete, svitanie, zrušenie rodičom, prehľad a posun stránky prstom; snímky `prestavka-*.png` a `kutik-cely.png` (`game.fullShot`) ukladá do `out/`. Scenár s `store` dostane pred štartom ďalšie kľúče `localStorage`. `port.mjs` (`letisko`: hlas, prsty, hangár, 10× na mapu a späť, 120 Hz, strata grafiky, úsporná kvalita, snímky `letisko-*.png` len s `ROBOT_SHOTS=1`; `bez-3d`: Three zablokované). `pending.mjs` (`rozrobene`: let s odchodom po každej stanici a zatvorením hry, `rozrobene-bez3d`) a `pendingIcon.mjs` (`rozrobene-zahod`: ikona pri troch lietadlách a po otočení, zahodenie záznamu; snímky `ikona-*.png` len s `ROBOT_SHOTS=1`). `places.mjs` (`letisko-mesta`, časť 11; snímky `mesto-*.png` len s `ROBOT_SHOTS=1`). `globe.mjs` (`globus`, časť 12; snímky `globus-*.png` len s `ROBOT_SHOTS=1`), `globeBorders.mjs` (`globus-hranice`: hranice a vlajky voľných miest; snímky `globus-hranice-*.png`) a `globeBroken.mjs` (`globus-chyba`, `globus-chyba-vzhlad`, `globus-chyba-hranice`: pokazený `land.json`, `view.json` alebo `borders.json`). Spolu 73 scenárov. `chyby`, `ikony`, `domov`, `vianoce-*`, `rozrobene` a `rozrobene-zahod` hrajú staré 2D odbavenie (nenačítané dáta haly, `expect: '[hala]'`); v ostatných `drive(…, { to: 'Airport' })` znamená „odbavenie" (s 3D `Hall`). V scenároch `waitScene(game, 'Map')` znamená „výber cieľa": s 3D musí byť na obrazovke `Globe` (plochá mapa je chyba), bez 3D `Map`; kde hra stojí na letisku, ťukne na lietadlo. `mapa`, `vlajky`, `bez-3d` a `rozrobene-bez3d` blokujú Three a skúšajú plochú mapu. Pred commitom bežia aj všetky `tests/*.test.mjs`.
- **Glóbus:** `globeHands.mjs` = otočiť, vybrať (`selectStep`), potvrdiť (`confirmFlight`); hráč `PLAYERS.Globe` ide cez potvrdenie, `PLAYERS.Map` (bez 3D) na jeden ťuk. Scenáre trasy: `globus-trasa`, `globus-trasa-navrat`, `globus-trasa-vzhlad`.
- **Cesta so zastávkami:** `stops.mjs` (spoločné ruky `press`, `refuel`, `fly`; `cesta-1`, `cesta-2`), `stopsBreaks.mjs` (`cesta-zavretie`, `cesta-zavretie-zem`, `cesta-nula`, `cesta-opustenie`, `cesta-prestavka`, `cesta-bez3d`), `stopsLook.mjs` (`cesta-vzhlad`).
- **Nové odbavenie:** `hall.mjs` (`hala-let`, `hala-plna`, `hala-domov`, `hala-dotyk`, `hala-strata`), `hallMore.mjs` (`hala-pokazena`, `hala-bez3d`, `hala-zastavka`, `hala-vzhlad`), `boarding.mjs` (`nastup-let`, `nastup-poruchy`, `nastup-pokazeny`, `zaznam-v66`: rozrobený let z v66 po každej stanici). Kontrola: `hallXray.mjs` (`rontgen-vzhlad`, snímky `rontgen-*.png`), `hallXrayMore.mjs` (`rontgen-druhy`, `-chyby`, `-domov`, `-plna`), `rontgen-pokazena`, `hallXrayPlay.mjs` (ako robot kontrolu hrá), `hallXraySheet.mjs` (prehľad vecí). Stav čítajú z `robotState()` scén; snímky `out/hala-*.png` a `out/nastup-*.png` len s `ROBOT_SHOTS=1`.
- **Vzlet, let a pristátie v 3D:** `landing3d.mjs` (`pristatie3d`, `-oblet`, `-strata` aj s pokazenými dátami, `-pamat`), `landing3dLook.mjs` (`pristatie3d-vzhlad`, `manual: true`; `LANDING_LOOK=lietadla,noc,…` len časť, `LANDING_LOOK=fps --speed=1` snímky za sekundu). V `drive.mjs` sú `Takeoff`, `Flight` a `Touchdown` staré aj 3D scény, s `2d` len staré; `flew(ctx, '3d'|'2d')` stráži, ktorými sa naozaj letelo, `landed` úsmevy po pristátí. Scenáre starého 2D letu majú `...flight2d` (`?let3d=0`), ostatné letia v 3D. `takeoff3d.mjs` (`vzlet3d` s najhoršími zábermi rozpočtu, `-plyn`, `-strata`; pokazené dáta vzletu sú v `let3d-pokazeny`), `takeoff3dLook.mjs` (`vzlet3d-vzhlad`, `manual: true`: v celom behu nejde; snímky `out/vzlet3d-*.png`, `TAKEOFF_LOOK=fps --speed=1` meria snímky za sekundu). `flight3dPlay.mjs` (`let3d-let`, `-domov`, `-strata`, `-pokazeny`), `flight3dLook.mjs` (`let3d-vzhlad`: rozpočet, prevzatie záberu, snímky `out/let3d-*.png`), offline celý 3D let a dôkaz, že s `?let3d=0` sa z neho nič nenačíta, je v `offline.mjs`. Hráč je `FLIGHT_PLAYERS.Flight3d`.
- **Pri zmene hry:** robot hľadá objekty podľa textúr, hĺbky a verejných polí scén (`Map.zones`, `Globe.zones`, `Globe.markers()`, `Globe.steer`, `Apron.board`, `Apron3d.robotState()`, `lever`, `stands`, `Flight.items`). Ak sa zmenia (nová stanica, scéna, prvok), uprav `play.mjs` / `drive.mjs`. Ceny, palivo a tvary starých save sú v `shop.mjs` a `saves.mjs` napísané natvrdo: pri zmene `data/planes.json` či `economy.json` uprav aj tam. Nový scenár pridaj do `scenarios.mjs`.

## 8. Rodičovský kútik, záloha, hlasitosti, prehľad a prestávka (T2a–T2c)
- **Otvorenie:** 3 s prst na počítadle mincí na glóbuse alebo mape (`data/parent.json` → `holdMs`). `ui/parent/page.js` pozastaví scénu a zobrazí HTML vrstvu; „Späť do hry" ju zavrie a scénu spustí. Časti stránky sú v zozname `SECTIONS` ako `section(page)` (hranie, prestávka, hlasitosť, záloha); stránka sa posúva prstom, sekcia zálohy sa po zmene obsahu sama posunie do okna. `page.onClose(fn)` a `page.onLock(fn)` = upratanie pri zatvorení a po obnove zálohy.
- **Súbor:** `lietadla-zaloha-RRRR-MM-DD.json` = `{ app: "lietadla", backupVersion: 1, created, save, extra }`; `extra` = kľúče zo zoznamu `backup.EXTRA_KEYS` (`lietadla.settings`, `lietadla.stats`). Mená lietadiel v súhrne: `parent.json` → `planeNames`, bez mena sa ukáže id.
- **Kontrola:** `backup.read` ide tou istou cestou ako `load` (`save.normalize`), navyše odmietne cudzí súbor, novšiu verziu a nezmyselné hodnoty. Pred potvrdením nič nezapisuje.
- **Obnova:** dnešný stav sa odloží do `lietadla.save.pred-obnovou` („Vrátiť späť"), save sa zapíše posledný, pri chybe sa všetko vráti. Dátum poslednej zálohy: `lietadla.backup.last`.
- **Zámok zápisov:** po obnove aj po „Vrátiť späť" drží hra v pamäti starý stav, preto `save.lockWrites(true)` až do obnovenia stránky. **Zápisy `lietadla.settings`, `lietadla.stats`, `lietadla.rest` a `lietadla.pending` rešpektujú `save.writesLocked()`**, aj pri skrytí stránky. `lietadla.pending` (časť 10) v zálohe nie je; obnova aj „Vrátiť späť" ho zmažú.
- **Nové lietadlá:** `normalize` vyradí z `owned` lietadlo, ktoré hra nepozná (rovnako ako `load`). Kto pridá lietadlá, zváži zvýšenie `SAVE_VERSION`, aby staršia hra novšiu zálohu odmietla.
- **Hlasitosti (T2b):** `lietadla.settings` = `{ version: 1, volume: { voice, sfx } }`, čísla 0..1 = poloha posuvníka. `systems/settings.js` číta s orezaním (chýbajúce alebo poškodené = 1), pri zápise zachová neznáme polia a rešpektuje zámok. Od T2c aj `rest: { after, minutes }` (after 0 = vypnutá, predvolené; ponuka je v `parent.json` → `rest`). `Preload` volá `audio.init` a `audio.setMasterVolumes`, preto zvuky hrajú aj na mape pred prvým letom.
- **Zvuková reťaz:** zdroj → gain kľúča (`voice.json` `volume`, `setVolume` slučky) → spoločný gain hlasov alebo `sfx_*` (druhá mocnina polohy) → výstup. Spoločné gainy vznikajú pre aktuálny `AudioContext` (aj po `resetCtx`). `audio.sample(key)` je ukážka, ktorú stránka pri zatvorení stíši; kľúče v `parent.json` → `preview`.
- **Prehľad (T2c):** `systems/stats.js`, `{ version, since, days: { "RRRR-MM-DD": { flights, sec } }, total }`, 60 dní podľa miestneho času. Časovač sa spúšťa v `Preload` (`stats.start`), ráta len viditeľnú stránku mimo scény `Rest`, medzera medzi tikmi max. 5 s, zápis raz za 15 s, pri lete a pri skrytí. Let sa ráta v `Payout`. Navštívené miesta = trasy v `bestStars` + poloha + Bratislava (let bez jedinej hviezdičky `bestStars` nezapíše).
- **Prestávka (T2c):** `systems/rest.js`, kľúč `lietadla.rest` (v zálohe nie je): lety od poslednej prestávky, posledná aktivita, bežiaca `{ start, seen, ms }`. Vstup je začiatok `Globe.create` a `Map.create` → scéna `Rest` (čísla v `parent.json` → `rest.scene`). Keď sa `minutes` nehralo alebo sa zmení nastavenie, počítadlo sa vynuluje; hodiny posunuté dozadu prestávku nepredĺžia. Rodič ju skončí podržaním 3 s na mieste mincí (`coins.counterZone`). Prestávka, ktorá uplynula so zatvorenou hrou, sa už neukáže.

## 9. 3D letisko ako domov (D1a)
- **Vrstvy:** scéna `Port` ukáže DOM vrstvu `#port` (`ui/portOverlay.js`: vlastné plátno Three, mince, tlačidlo otočenia, `?fps=1`, opona) a plátno Phaseru skryje. Kreslí sa z `Port.update`, takže beží jediná slučka (Phaserova); mimo letiska sa 3D nekreslí. `setAnimationLoop` používa len `proto3d/`.
- **Jeden svet na celý beh:** `systems/port3d.js` ho postaví v `Preload` po krokoch (`World.steps()` v `three/world.js`) so všetkými tromi lietadlami a predkompiluje shadery (`warm`). Scéna len ukáže aktívne lietadlo (`hero.show`) a zavolá `wake()`.
- **Poistka:** Three sa načíta cez `import()` až za behu. Chyba alebo limit `loadTimeoutMs` → 3D je vypnuté a domovom je mapa. `webglcontextlost` → mapa, po obnovení grafiky sa 3D vráti; druhá strata do `contextLoss.repeatMs` ho vypne do obnovenia stránky. Cesty domov idú vždy cez `port3d.homeScene()`.
- **Ovládanie:** jediná výnimka z `systems/input.js`: dvojprstové `three/input.js` na plátne 3D. Ťuk na lietadlo → priblíženie → glóbus (bez 3D mapa, časť 12); hangár → `Hangar`; iné budovy poskočia. Späť z glóbusu aj z mapy: tlačidlo `ui/airportButton.js` (`mapButton`).
- **Dáta:** `data/planes.json` → `model { type, livery }` (typ z `data/port/models.json`); `data/port/game.json`: domáci pohľad (prepisuje `layout.camera.home`), priblíženie, hlas pri nečinnosti, veľkosť tlačidla otočenia a farby bubliny nad terminálom (ostatný vzhľad HUD je v `data/icons.json`), stupne kvality.
- **Kvalita (`three/perf.js`):** 1,5 → 1,25 → 1,0 → úsporná (bez tieňov, polovica stromov) → 0,75. Meria sa len ustálený obraz (nie prvé 2 s, priblíženie ani opona), dosiahnutý stupeň drží do obnovenia stránky. `?fps=1` ukazuje aj stupeň, `?kvalita=1..5` ho vynúti. Kreslenie je obmedzené na `MIN_FRAME` (aj na 120 Hz), čas animácií ostáva v sekundách.
- **V hre zatiaľ nie:** stavebné miesta, mince na zemi, druhé parkovisko. Prototyp `proto3d/` ich má ďalej; číta `../src/three` a `../data/port`. Letiská miest sú v časti 11.
- **Pri zmene 3D** spusti robota (`--only=letisko,letisko-mesta,bez-3d,rozrobene-zahod,globus`) aj `node proto3d/tests/pan.test.mjs`.

## 10. Rozrobené odbavenie a terminál (D1c)
- **Záznam:** `systems/pending.js`, kľúč `lietadla.pending` = `{ version, from, to, plane, capacity, done, smiles, route?, seed? }` (`route` = celá trasa, len pri ceste so zastávkami, časť 13; `seed` = vzhľad cestujúcich v 3D hale, časť 14). Odbavenie (`Hall`, `Boarding`, v náhrade `Airport`) ho zapíše pri vstupe a po každej stanici, `Takeoff` ho zmaže. `smiles` = úsmevy len za hotové stanice, preto sa nedajú získať dvakrát. `read()` neplatný záznam potichu zmaže (iné miesto, lietadlo, kapacita, neznámy alebo neotvorený cieľ, poškodený text). Zlyhaný zápis odbavenie nezastaví.
- **Pokračovanie:** `airport/departure.js` → `resume(rec)` = odbavenie od ďalšej stanice (časť 14), alebo po poslednej stanici rovno hádanka či `Takeoff`. `flow.runFlow(…, { done, finished, onStation })` rozsvieti hotové stanice a `airport/finished.js` im dá konečný vzhľad. **Nová stanica potrebuje aj svoj zápis vo `finished.js`.** Rozrobená stanica začína od začiatku.
- **Cesty:** terminál na letisku (so záznamom pokračuje, bez neho výber cieľa) a ten istý cieľ na glóbuse alebo mape; iný cieľ záznam nahradí. Bez 3D funguje len cesta cez mapu.
- **Ikona:** `ui/portIcon.js`, SVG nad plátnom (bez vykreslenia navyše), stála veľkosť, čísla a farby v `data/port/game.json` → `hud.pending` (`anchor` = bod nad terminálom v metroch). `Play.iconSpot` dá bod na obrazovke a obdĺžnik lietadla; ikona sa mu vyhne a bez terminálu na obrazovke sa skryje. Ťuk na ikonu má prednosť pred lietadlom (`world.iconHit` v `Play.tap`). Pri rozrobenom lete `st_home` neznie.

## 11. Letiská miest (D1b)
- **Mesto** = `save.location`. Jeden `World` ostáva, mení sa len okolie: `port3d.stale(mesto)` porovná mesto a počasie s postaveným (rovnaké = nič sa neprestavuje), `Port.create` pri zmene nechá oponu zatiahnutú a `port3d.setPlace` → `World.setPlace` vymení geometrie (staré `dispose`). Siete, svetlá, vlajka a častice sa nevytvárajú znova, preto pamäť grafiky nerastie.
- **Dáta:** `data/destinations.json` → `place` (typ okolia). `data/port/places.json`: `types` (`shape` = terén: kopce, hory, štíty, jazerá, more, duny; `trees`, `homes` `house`/`flat`/`yurt`, `pal`, `fog`, `mood`, `clouds`), `cities` (vlastné hodnoty mesta nad typom; `towers` = mrakodrapy; `null` vlastnosť zruší), `weather.rain`/`snow` (častice, svetlo, farby), `flag` (stožiar), `default`. **Nové mesto = len dáta.** Skladanie: `systems/places.js` (nikdy nehodí výnimku), kontrola: `systems/placeData.js`. Chýbajúci alebo chybný `places.json` = hra beží s miernym okolím bez vlajky.
- **3D:** `three/scenery.js` (prestaviteľné), `terrain.js` (`setTerrain(layout, shape)`, z `heightAt` čítajú stromy, domy, kamera aj dráha letu), `flora.js`, `homes.js`, `flag.js` (plátno kreslí `ui/flagPaint.js` z `flags.json`), `precip.js` (jedny `Points`, v úspornej kvalite polovica). `layout.json` → `seedAfterScenery` musí sedieť so stavom generátora po stavbe Bratislavy (farby áut); test vypíše správnu hodnotu.
- **Kontroly:** `tests/places.test.mjs`: dáta, Bratislava bez dažďa a snehu má rovnaké geometrie ako pred D1b (odtlačky `TODAY`; po zámernej zmene vzhľadu ich treba prepísať), všetky mestá a počasia do 110 % trojuholníkov, trasa lietadla a kamera nenarazia do terénu, mrakodrapov ani stožiara. Robot `letisko-mesta`: opona, pamäť, vykreslenia, lety, obnovenie, strata grafiky.

## 12. 3D glóbus (G1)
- **Čo je kde:** scéna `scenes/Globe.js`; 3D v `three/globe/` (`view.js` scéna, `land.js` pevniny, `borders.js` hranice štátov, `control.js` prsty, `math.js` premietanie, medze, plochy na ťuk, bez Three); HTML značky a HUD v `ui/globe/` (vrstva `#globe`); `systems/globe.js` načíta a overí dáta, `picker()` = `'Globe'` alebo `'Map'`. Počítadlo mincí a kreslenie ikon sú spoločné s letiskom v `ui/hudParts.js`.
- **Jeden grafický kontext:** glóbus kreslí vykresľovač letiska na jeho plátne (`#port`), svet letiska je zamknutý a nekreslí sa ani neprestavuje. Scéna a sieť sa postavia raz pri prvom otvorení (za oponou).
- **Dáta:** `data/globe/view.json` = farby, svetlo, jemnosť siete, púšte/hory/lesy/ľad (elipsy), priblíženie, medze, ovládanie, značky, lietadlo. `data/globe/land.json` = obrysy pevnín (Natural Earth 1:50m, voľné dielo), vyrobí ho `node tools/land.mjs <ne_50m_land.geojson> [tolerancia] [najmenšia plocha]`. Súbory sa načítavajú ako text: pokazený súbor = chyba v konzole a plochá mapa. Hranice štátov sú `data/globe/borders.json`, vyrobí ich po pevninách `node tools/borders.mjs <ne_50m_admin_0_boundary_lines_land.geojson> [tolerancia]` (len bežné hranice, sporné a kontrolné línie nie; orezané na zjednodušené pobrežie; spoločné zjednodušenie je `tools/thin.mjs`). Pokazené hranice = chyba v konzole a glóbus bez nich. **Nové mesto = len `destinations.json`** (`geo`, `flag`); `tests/globe.test.mjs` overí, že leží na pevnine a dá sa vybrať.
- **Značky:** tri veľkosti (vlajka na špendlíku, malá vlajka, bodka) podľa miesta, s rezervou proti blikaniu; pri tesnej dvojici ustúpi zamknuté mesto pred voľným, zamknuté má najviac malú vlajku. Voľné mesto má pred „tu stojíš" prednosť (to má krúžok a lietadlo); `openZoom` pri otvorení priblíži od `zoom.open` najviac po `zoom.openMax`, aby mali viditeľné voľné mestá vlajku. Ťuk rieši kód, nie DOM: viac plôch pod prstom alebo bodka = len priblíženie, nikdy náhodný výber. Plocha na ťuk aspoň 48 px; najväčšie priblíženie sa počíta tak, aby sa dve najbližšie mestá rozišli.
- **Ovládanie:** jeden prst otáča (sever hore, jemná zotrvačnosť), dva prsty a dvojťuk približujú. Vodorovne sa dá roztočiť dokola, po 1,5 s sa pohľad vráti k okraju medzí z miest; zvislá medza je pevná.
- **Kvalita:** glóbus použije rozlíšenie, ktoré dosiahlo letisko, `perf` len meria (`tick(ms, true)`, `?fps=1` platí aj tu); v úspornom stupni bez hviezd a atmosféry.
- **Hranice a hory:** hranice sú jedna sieť z tenkých pásov (jedno vykreslenie navyše), krytie podľa priblíženia z `view.json` → `borders.fade` (pri celej guli sa nekreslia). Hory (`rock` v `areas`, šiesta hodnota = natočenie) majú zvlnený okraj, predhorie a na rozhraní jemnejšie plôšky (`mesh.fine`).
- **Trasa a potvrdenie (G2):** ťuk na voľné mesto ho len vyberie (`scenes/globe/selection.js`), let začne až tlačidlo (`ui/globe/confirm.js`) cez `Globe.confirm` → `begin(trasa)` v `airport/departure.js`. Výpočty bez Three sú v `three/globe/path.js` (oblúk, pohľad na trasu, značky pri výbere), sieť v `route.js`. Vzhľad, voľná plocha a tlačidlo: `view.json` → `route`.
  - Trasa je zoznam indexov miest `[štart, …zastávky, cieľ]` a kreslí sa po úsekoch (priamy let má jeden). Tieň na zemi ide po najkratšej ceste, oblúk sa dvíha a nakláňa na sever. Kreslí sa v pixeloch obrazovky (rovnaká hrúbka pri každom priblížení), jedno vykreslenie, sieť sa len prepisuje.
  - `routeView` priblíži tak, aby sa oblúk, vlajky a lietadlo zmestili do `route.area` (mimo HUD a tlačidla); blízke mestá ešte viac, kým sa vlajky nerozídu. Nad ~140° po guli len cieľ na celej guli.
  - Počas výberu majú miesta trasy malú vlajku, ostatné sú stlmené (keď sa vlajky trasy prekrývajú, prednosť má cieľ, potom zastávky, štart označuje aj lietadlo; zvyšku ostane bodka); mesto pod vlajkou trasy alebo na oblúku je skryté a ťuk na jeho miesto výber zruší a ukáže ho.
  - Výber ruší ťuk inam, na „tu stojíš", na mesto bez paliva alebo zamknuté a odchod. Otáčanie, zoom, zhluk, tankovanie, kútik a zmena okna nie. Tlačidlo je `armMs` bledé a ťuky pohltí (dvojťuk na mesto pod ním), potom pulzuje.
  - Pre robota: `Globe.selected` (id alebo null), `Globe.armed`.

## 13. Cesta so zastávkami (G3)
- **Trasa:** `routes.plan(odkiaľ, dolet, maxStops)` nájde naraz trasy do všetkých miest: najmenej zastávok, z nich najmenej km, pri zhode poradie v dátach. Úsek je platný, keď je v dolete, vedie do Bratislavy alebo do najbližšieho mesta (`routes.legal`). Počet miest nie je nikde pevný, strop zastávok je `economy.json` → `trip.maxStops`. Mesto, ktoré je v dolete, sa letí vždy priamo.
- **Záznam** je v hlavnom save (nie v samostatnom kľúči), aby sa poloha, palivo, mince a postup menili jedným zápisom:
  - `trip` = `{ route: [štart, …zastávky, cieľ], at, plane, passengers, smiles }` alebo null; lietadlo stojí v `route[at]`, `smiles` = úsmevy z odbavenia, ktoré sa ešte nevyplatili.
  - `due` = `{ from, to, passengers, smiles, stars }` alebo null: odlietaný úsek, ktorý ešte nie je vyplatený.
  - `tripData.js` ich kontroluje pri každom načítaní aj obnove zálohy; pokazený záznam je null, zvyšok postupu ostane.
- **Priebeh:** glóbus `begin(trasa)` → odbavenie (`pending.route`) → `Takeoff`: `trip.depart` zapíše cestu → `Landing`: `trip.land` posunie `at`, uberie palivo a zapíše `due` → `Payout`: `trip.settle` vyplatí a zmaže `due`, až potom štatistika a počítadlo prestávky → letisko zastávky, po poslednom úseku hangár. `land` aj `settle` znesú opakovanie. Argumenty úseku nesú `trip: true`.
- **Priamy let (Z2)** platí rovnako, len bez záznamu `trip`: `Landing` → `trip.land` (poloha, palivo, `due` a zahodenie cesty s inou polohou jedným zápisom) → `Payout` → `trip.settle` → hangár. Domov alebo zavretie hry na pristátí teda výplatu nestratí, bonus za kvíz je len pri normálnom dohraní. Dlh vznikne, len keď `from` sedí s polohou v save a záznam prejde `cleanDue`; inak `land` nič nezapíše. `Payout` podľa argumentov bez platnej trasy (`trip.isFlight`, skúška z URL) platí priamo z nich, inak len z `due`, takže druhý vstup nič nepridá.
- **Nevyplatený let (úsek aj priamy) má prednosť:** `Port`, `Globe`, `Map`, `Hall`, `Boarding` aj `Airport` pri `due` prejdú do `Payout`, takže sa nový let nezačne. **Nová scéna, z ktorej sa dá odletieť, to potrebuje tiež.**
- **Na zastávke:** `scenes/port/trip.js` a `ui/tripButton.js` (HTML nad 3D, bez vykreslenia navyše): natankovať → letíme ďalej, vedľa vlajka ďalšieho mesta. Rozmery a hlasy: `data/port/game.json` → `hud.trip`. Bez 3D to isté na plochej mape (`scenes/map/trip.js`); tam sa nové cesty so zastávkou neponúkajú.
- **Palivo zadarmo:** keď všetky mince nestačia na najbližší úsek, `economy.refuel(plane, trip.need())` doplní nádrž presne na jeho km a mince nechá. Platí pre tlačidlo aj nádrž na glóbuse a mape, len počas cesty.
- **Koniec cesty:** potvrdený iný cieľ alebo let iným lietadlom (samotné prepnutie lietadla ju len pozastaví). Cieľ cesty alebo najbližšia zastávka na glóbuse v nej pokračuje. Keď poloha nesedí s `route[at]`, cesta sa zahodí.
- **Kontroly:** `tests/trip.test.mjs` (trasy proti hrubej sile, zápisy, prerušenia, migrácia, záloha, priame lety), robot `priamy-*` (domov a zavretie hry na pristátí), `tests/route.test.mjs` (všetky ponúkané cesty na obrazovke mimo HUD), robot `cesta-*`.

## 14. Nové 3D odbavenie: hala a nástup vonku (D3 až D5)
- **Kedy:** vždy, keď beží 3D (prepínač už nie je). `Preload` načíta `data/hall/*.json` a `data/port/boarding.json` ako text a po 3D letisku zaregistruje scény `Hall` a `Boarding` (`systems/hall.js`, `import()`). Bez 3D, po chybe, strate grafiky alebo s pokazenými dátami hrá staré `Airport` (2D zboku) od tej istej stanice.
- **Kto hrá stanicu:** jediné miesto `airport/departure.js` → `station(args, hotové)` podľa `hall.sceneFor(n)`: `Hall` (`checkin`, `bags`, `security`), `Boarding` (`boarding`, `gate`), inak `Airport`. Nová stanica potrebuje aj zápis v `airport/finished.js` (staré 2D).
- **Záznam:** rovnaký `lietadla.pending` (záznam z v66 bez `seed` pokračuje, doplní sa); zapisuje sa po každej stanici. Pri odchode do `Airport` ho nesie aj argument `carry` (poistka, keď zápis do úložiska zlyhal): `openRecord` ho prijme len po tej istej kontrole (`pending.check`) a len keď má viac hotových staníc než uložený. Pravidlá sú tie isté ako v starom odbavení: `trip.due()` → `Payout`, `openRecord`, po `checkin.maxTaps` ťukoch ostatní sami, úsmev za kufor na páse, počet cestujúcich = kapacita.
- **Ľudia a kufre:** `systems/hallPeople.js` (`crowd(seed, n)`, vlastný generátor, nie `three/util.rand`); v jednom lete nie sú dvaja rovnakí (typ, účes, farba vlasov, čiapka). Vzhľad: `data/hall/people.json`, `bags.json`; darčeky podľa `season.gift(i)`.
- **Kreslenie haly:** `three/hall/view.js` kreslí vykresľovačom letiska na jeho plátne (svet letiska je zamknutý, ako pri glóbuse). Všetci ľudia sú jedna spojená geometria a všetky kufre druhá; pohyb (poloha, natočenie, podskok, úsmev, letenka) sa posiela ako uniformy (`crowd.js`), tiene sú inštancie kruhov. Vlastné materiály a svetlá, takže deň a noc letiska na halu nepôsobia. Držaný kufor sa kreslí pred všetkým.
- **Geometria haly bez Three:** `three/hall/math.js` (miesta, obrysy, kamera, premietanie, plochy na ťuk) používa kreslenie, dotyk, robot aj `tests/hall.test.mjs`. Kameru skladá `fit` tak, aby sa stanica zmestila do okna pod tlačidlom domov. Do `layout.oneRowMax` cestujúcich je jeden rad, inak dva; `tests/hall.test.mjs` stráži, že človek vpredu nezakrýva kufor ani tvár za sebou (pri zmene rozostupov alebo postáv sa ozve).
- **Dotyk:** HTML vrstva `ui/hall/layer.js` posiela udalosti do `systems/input.js` (jeden prst, dlaň sa ignoruje); zrušený dotyk = pustenie mimo. Vonku ju používa `scenes/boarding/touch.js` (schody, brána, domov).
- **Rozpočet haly:** so 14 cestujúcimi a Vianocami 7 až 9 vykreslení a do 50 tis. trojuholníkov (strop 20 a 56 tis.); v úspornom stupni bez ozdôb a dýchania.
- **Nástup vonku (D5):** scéna `Boarding` kreslí svet letiska (`World.beforeRender`), ovládanie letiska je zamknuté, lietadlo neposkakuje (`hero.calm`). Bez Three je `three/boarding/math.js` (dvere, schody, cesta, chôdza, záber, plochy na ťuk; robot aj `tests/boarding.test.mjs`), kreslia `view.js` a `stage.js` (schody, brána, dvere, ľahšie postavy, tiene). Počas nástupu sa nekreslia mraky, autá a polovica stromov; po odchode je letisko ako predtým. Miesto schodov a dverí pre každé lietadlo: `data/port/boarding.json`. Strop letiska (22 vykreslení, 62 246 trojuholníkov) platí aj tu.
- **Kontrola kufrov (D4):** `systems/xray.js` (čisté, beží aj v Node) zostaví úlohu z `seed` letu, čísla kufra a počtu hotových kontrol (`stats.checks`, ide aj do zálohy): druh `bad` (zakázané do koša a tlačidlo), `ok` (len tlačidlo) alebo `find` (hľadanú vec majiteľovi). Náročnosť, časy a rozloženie: `data/hall/xray.json`; veci: `data/hall/items.json` (nová vec = jeden záznam; `find: true` potrebuje hlas `find_<id>`). Poradie kufra sa neukladá. **Jeden recept veci, štyria odberatelia:** obrys v röntgene (`ui/hall/xrayScreen.js`), 3D vec v ruke (`three/hall/xrayItem.js`), výber prstom podľa tvaru a viditeľnosť (`systems/xrayShapes.js`).
- **Obraz a dotyk:** obrazovka je jedna plocha s textúrou z plátna, prekresľuje sa len pri zdvihnutí a pustení veci (hustota najviac 1,5-násobok zobrazenej, v úspornom stupni 1). Stanica počíta v herných px (1280×800); kamera má pevné miesto a podľa okna mení len zorný uhol (`three/hall/xrayMath.js`), preto sa dotyk a svet prevádzajú priamo. Tlačidlo, lampa, bublina a krúžky sú HTML (`ui/hall/xrayHud.js`), ikony `xrayGo` a `xrayLamp` v `data/icons.json`. **Priebeh a ruka:** `scenes/hall/xray.js` (kufor do tunela a von, majiteľ, pomoc, hlasy), `xrayHands.js` (prst), `xrayStage.js` (miesta), `xrayVoice.js` (hlasy za sebou, neprerušujú sa). Čas pomoci beží len počas hrania, nie počas hlasu a animácie. Rozpočet so 14 cestujúcimi a Vianocami: 7 až 8 vykreslení, do 48 tis. trojuholníkov.

## 15. Vzlet, let a pristátie v 3D (L1 až L4)
- **Kto letí, vzlieta a pristáva:** jediné miesto `systems/flight3d.js`: `sceneKey()` = `'Flight3d'` alebo `'Flight'`; `takeoffReady()` a `landingReady()` = `Takeoff` a `Touchdown` sa samy presmerujú na `Takeoff3d` a `Touchdown3d`. Od L4 (v74) sa v 3D letí predvolene (`wanted`), `?let3d=0` pustí starý let na skúšanie náhrady; vtedy sa nenačítajú 3D scény, `three/flight/`, `three/takeoff/`, `three/landing/` ani ich dáta (len `scenes/takeoff/rules.js` a `scenes/touchdown/rules.js`). Pokazené `flight.json` vypne všetko, `takeoff.json` vzlet aj pristátie (berie z neho páku a oblak), `landing.json` len pristátie. Staré 2D scény ostávajú ako náhrada.
- **Pravidlá sú spoločné:** `scenes/flight/rules.js` (s `gusts.js`, `spawner.js`, `faces.js`) bez Phaseru a Three: `step(delta)` vráti udalosti `spawn, gone, star, hit, wind, happy, finish`. Čísla: `airport.json` → `flight`, `flights.json`. `tests/flight.test.mjs` ich porovnáva so záznamom starého letu z v70 (`tests/data/flight-v70.json`, **neprepisovať novým kódom**). Mení sa hrateľnosť? Mení sa v oboch letoch naraz.
- **Obraz:** `three/flight/view.js` skladá `land` (tvar a farby krajiny z `places.json`), `ring` (pás krajiny, ktorý sa presúva dopredu), `sea`, `sky`, `actors` (prekážky a hviezdy, inštancie), `effects`, `plane` (model z letiska). Kreslí vykresľovač letiska, ale vlastnou scénou, svetlami a hodnotami (`patch(m, own)`), letisko sa nedotkne. Postaví sa raz, každá trasa len prepíše zásobníky za oponou; počas letu nič nevzniká. Všetky čísla a farby: `data/port/flight.json` (obzor = `camera.height`, dnes y 440).
- **Px a svet** (`math.js`, bez Three): 1 herný px = 0,1 jednotky, (640, 400) = (0, 0, 0), herná rovina z = 0, letí sa na +x. V širokom okne sa vec vpravo od x `edge.from` posunie za okraj a plynulo zrovná, pravidlá o tom nevedia (najviac 2,15× rýchlejší obraz v 1600×720).
- **Porucha uprostred letu:** `bail()` spustí starý let s `args.carry` = rozletené pravidlá (čas, hviezdy, tváre, prekážky, poloha). Keď scéna už odchádza (`leave`), dokončí sa ten istý odchod.
- **Záber** `shot` = `{ x, y, z, yaw, pitch, dist, shift }`: cieľ kamery v svete letu, uhly okolo neho v radiánoch (yaw 0 = zboku, 90° = zozadu), vzdialenosť, posun obrazu. Zorný uhol je pevný (36,9° pri 1280×800, `fovOf`). `mixShot(a, b, t)` = prechod, `rearShot` = za lietadlom. **Prevzatie záberu:** `scene.start('Flight3d', { ...args z trip.depart, handoff: { shot, ms?, cover? } })`. Let začne záberom `shot` a za `ms` (predvolené `camera.handoffMs` 800) ho otočí nabok; s `cover` (oblak) počká, kým sa rozostúpi. Lietadlo stojí v `returnX, returnY` (300, 400 = svet −34, 0, 0), vodorovne; dlhšie `ms` by hviezdu ukázalo zozadu. Lietadlá sú tu všetky dlhé 23 jednotiek, na letisku 11, 21 a 32. Príprava zastaví obraz asi na 170 ms pri prvom lete (potom asi 40 ms), preto sa robí pod oblakom.
- **Vzlet (L2):** `scenes/Takeoff3d.js` kreslí svet letiska mesta `from` (`World.beforeRender`, ovládanie zamknuté, iné mesto sa postaví za oponou). Pravidlá sú spoločné so starým vzletom: `scenes/takeoff/rules.js` (`tests/takeoff.test.mjs` proti záznamu z v71 `tests/data/takeoff-v71.json`, **neprepisovať novým kódom**). `three/takeoff/math.js` (bez Three: dráha, kamera, obrys, farba oblaku; `tests/takeoff3d.test.mjs`), `stage.js` (lietadlo z letiska, polovica stromov skrytá, `restore()` vráti letisko). Čísla a farby: `data/port/takeoff.json`. Porucha: pred rozhodnutím o vzlete starý vzlet (`only2d`, cesta sa nezapíše druhýkrát), po ňom a pod oblakom rovno let.
- **Pristátie (L3):** `Flight3d.finish()` zatvorí oblak (`ui/cloudWipe.js`) a odovzdá ho v `handoff.cover`; `scenes/Touchdown3d.js` pod ním postaví letisko cieľa a nastaví jeho hodiny na čas, ktorý syn videl v lete (počas pristátia stoja, potom idú ďalej odtiaľ; po ikone domov ako predtým). Fázy v `three/landing/math.js` (bez Three): `approach → flare → roll → stand → leave → taxi → parked`, mimo tolerancie `around`. Navádzanie, vietor, tri pokusy a odmena: `guide.js` (bez Three). Šípky `ui/steer.js` majú vlastné udalosti, lebo `input.js` berie jeden prst; platí posledná stlačená. `stage.js` = kamera, hodiny, `restore()`; `parts.js` = klapky, pás v osi s čiarami vetra, rukáv, čísla stojísk; `controls.js` = knipel alebo barany podľa `control` v `models.json` (`stick`, `wheel`, `wheelBig`; neznáme = knipel), rozmery a farby `landing.json` → `controls`, riadidlo sa točí prepisom vrcholov a stĺpik v tej istej sieti stojí (každý diel 1 vykreslenie). Brzdenie a výber stojiska sú spoločné so starým pristátím: `scenes/touchdown/rules.js` (`tests/landing.test.mjs` proti záznamu `tests/data/touchdown-v72.json`, **neprepisovať novým kódom**). Rozpočet: `stage.trim()` pod oblakom nakreslí najdrahšie zábery a nad 22 vykreslení skryje autobusy, potom dodávky (dnes len Vrábček v noci so zrážkami); vlajka mesta sa neskrýva. Porucha: pred dosadnutím staré pristátie od začiatku (`only2d`), po ňom rovno `Landing` s odmenou, ktorá sa pripisuje raz, pri dosadnutí.
- **Ladenie pristátia po teste na tablete** (`data/port/landing.json`): ťažké → `wind.levels` nižšie, `tries[].tol` vyššie (dráha má polovicu 7) alebo `tries[].from/to` bližšie k osi; krátke ťuky nestačia → `steer.tapSec`; lietadlo reaguje lenivo alebo prudko → `steer.v`, `steer.tau`; málo času → `approach.v` nižšie (mení aj dĺžku priblíženia); nápoveda → `steer.hintSec`; klapky a kolesá samé → `parts.autoSec`. Po zmene `node tests/landing.test.mjs --tabulka` a `node tests/landing3d.test.mjs --mesta`. Dnes na 1. pokus (slabý, stredný, silný vietor): šikovné dieťa 100 %, reakcia 0,6 s a 12 % chýb 80/79/79, 1 s a 12 % 68/67/69, len krátko ťuká 90/82/69, náhodne 10/8/6, nečinné 0; druhý pokus 96 až 100 % (náhodne asi 40, nečinné 0), tretí vždy.
- **Pohľad zozadu je bez prekážok:** mraky, vtáky a hviezdy sú navrhnuté len na pohľad zboku, prechod vzletu (yaw 14°) ich zozadu nesmie ukázať. Prvý pohľad zozadu dostavia krajinu na strane kamery (`lookFrom`), treba to spraviť za oponou.
