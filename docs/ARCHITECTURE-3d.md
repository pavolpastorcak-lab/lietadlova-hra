# Architektúra: 3D letisko, pokračovanie

Doplnok k `docs/ARCHITECTURE.md` (tá má 300 riadkov). Nové časti o 3D letisku idú sem.

## Stavanie na letisku (S3)

Stav: S3a (dáta, pravidlá, save 9, vrstva stavieb, 4 stavby), S3b (kladivko, police, kúpa a presun, bonus vo výplate) a
S4a (prahy po poličkách, save 10, ceny a vylepšenie, oslava poličky, odznak na kladivku), S4b (7 stavieb, tri podoby,
tlačidlo vylepšenia).

- **Dáta:** `data/port/builds.json`: mesto (`bts`), ceny podľa poradia stavby, bonus, veci (`shelf` = zbierka, ktorá
  stavbu odomyká, `at` = pevné miesto), miesta (`spots`), veľkosti, `look`, stropy trojuholníkov, čo sa v ktorom zábere
  nekreslí (`scenes`) a strop poistky (`budget`). Overuje `systems/buildData.js` (bez importov). Malé miesto je 8×8 a
  ozdoba sa zväčšuje `look.decorScale` (2,4): test stráži, že nepresiahne miesto a že v mieste nestojí cesta, lampa,
  dom ani strom. `port/builds`, `souvenirs` a `decor/models` sa čítajú ako text (`data.js`): bez nich alebo s pokazeným
  súborom hra beží bez stavieb, resp. bez albumu či ozdôb, a save sa nemení.
- **Pravidlá:** `systems/builds.js` (bez DOM). Save 9: `build: { open: {id: stupeň}, got: {id: stupeň}, spots: {miesto: id} }`.
  `open` len rastie (`sync` po `trip.settle` v tom istom zápise a pri vstupe na letisko). Neznáme miesto alebo vec ostáva
  v save a počíta sa ako zásoba. Ukladá volajúci: každý krok režimu stavania (`buy`, `put`, `store`) je jeden zápis.
- **Ozdoby za mestá (N6):** `souvenirs.json` → `gifts` (mesto → ozdoba). `builds.sync(s, cfg, albumCfg)` ju pripíše do
  `save.decor` za prvú návštevu, raz a aj spätne (aj zastávka sa ráta), v tom istom zápise ako výplata; bez migrácie.
  Recepty `decor/models.json` (do 200 trojuholníkov, `glow` pre nočné okná). Ukáže ju karta `payout/giftCard.js`
  (po suveníre, bez hlasu, na mieste stavby z tabuľky poličky; poličky miest s ozdobou nemajú stavbu, stráži
  `gifts.test`), druhá strana albumu (`album.json` → `sheet.gifts`: trávniky vedľa poličiek, tieň kým chýba, vlajka,
  `fit` drží široké ozdoby vnútri) a krabica ozdôb (mestské prvé). `payout.giftMs` = kedy karta príde.
- **Tempo (S4a):** prahy má každá polička vlastné (`souvenirs.json` → `collections[].tiers`), `album.cityTier` = vyšší zo
  zapamätaného (`save.album.kept`) a vypočítaného stupňa, takže vyššie prahy nič nezoberú (migrácia 9 → 10 zapamätá
  stupne podľa 1/3/6). Cena: prvá stavba v hre `firstPrice`, potom `price[0]`; podoba N stojí `price[N-1]`, najviac
  `items[].forms` podôb (dnes 3). Parkovisko má bonus po podobách
  (`bonus` [1, 2, 3]). Stráži `tests/tempo.test.mjs` (tri typy hráča,
  skutočné pravidlá) a `tests/kept.test.mjs`.
- **Oslava poličky (S4a):** `scenes/payout/shelfPanel.js`: keď polička stúpne, po bokoch suveníru tabuľka poličky (pri
  `alb_shelf` sa rozsvieti) a stavba s kladivkom a domčekom (len keď sa za ňu dá niečo postaviť). HTML, žiadne
  vykreslenie navyše; ťuk preskočí až po `album.json` → `payout.shelfMinMs`.
- **Cesta k stavaniu (S4a):** odznak s domčekom na kladivku, keď sú mince na niektorú ponuku (`builds.offers`). Po lete
  domov s novou stavbou na dosah vedie `payout/rules.nextScene` na letisko namiesto hangára.
- **Režim stavania (S3b):** `scenes/port/build.js` (riadenie, bez statického importu Three; 3D časti dáva
  `port3d.buildKit()`), `port/buildCards.js` (karty a okno „treba zbierať“), `ui/buildTray.js` (kladivko, police, krúžky miest, cena, krabica), `ui/modelPaint.js`
  (obrázky kariet z 3D modelov na 2D plátno; zamknutá stavba v troch sivých), `three/build/stage.js` (pohľad zhora, mraky a autá skryté, hýbaná vec
  je dočasná sieť), `pictures.js`, `view.js` (bez DOM: kamera podľa okna, priemet miest, rozostup a ťuk).
  Svietia všetky voľné miesta; krúžok má `view.pinMin` až `view.pin` px podľa rozostupu. Ťuk v krúžku patrí jeho
  miestu, inak najbližšiemu miestu alebo veci do `view.tap` px (`view.target`), vybrané miesto má prstenec. Rozostup stráži `tests/buildView.test.mjs`. `close()` vráti letisko a volá sa z fajky aj pri odchode zo scény. Čísla: `builds.json` → `view`.
  Mince sa strhnú až ťukom na cenu; po položení sa `view.quietMs` neberú ťuky.
- **Bonus vo výplate:** `economy.buildBonus()`: za každú postavenú stavbu `bonus.perBuilding` (najviac `bonus.max`),
  `items[].bonus` = iný bonus podľa podoby (má ho parkovisko; `bonus.max` 11, dnes najviac 9). Je súčasťou prepitného (`pay.build`), pri jeho kôpke je „+N“.
- **Podoby (S4b):** `ctx.tier` 1 až 3 (`buildingModel`, `lampsOf`, `buildingPicture`); lem podložky berie farbu
  `palette.json` → `rim`. Modely most, parkovisko, svetlá, hasiči v `models.js`, kaviareň (pust), vyhliadka (azia) a
  radar (arabia) v `modelsNew.js`, spoločné diely `parts.js`. Zdvih stojacej stavby s ponukou ukáže vedľa krabice
  tlačidlo so šípkou a cenou (hlas `st_build_up`, keď sú mince). `tests/builds.test.mjs` stráži pre každú podobu strop,
  pôdorys a zmenu obrysu oproti predošlej; stropy stavieb spolu najviac 6 600.
- **Obraz:** `three/build/models.js` (modely), `layer.js` (vrstva `world.built`), `budget.js` (poistka). Postavené sa
  spojí do geometrie `things`, takže nepribúda žiadne vykreslenie; prekladá sa len pri zmene zoznamu, mesta, počasia
  alebo záberu. Svetlá pred dráhou pridávajú body do svetiel letiska (`world.lightList`). V cudzom meste sa nekreslí nič.
  Chyba vo vrstve nezhodí letisko, ostane bez stavieb.
- **Zábery:** nástup, hádanka a svitanie nekreslia stojaci most (stál by cez bránu; pri nástupe ho nahrádza pohyblivý rukáv, `ARCHITECTURE.md` časť 14). Nástup a prestávka majú pevnú kameru,
  preto `show({ scene, cameras })` vynechá aj stavby mimo záberu. Vzlet, pristátie a výplata kreslia všetko. Vzlet
  za oponou skryje mraky, keď by prvá snímka presiahla `builds.json` → `budget.triangles` mínus `takeoff.json` →
  `budget.reserve` (`takeoff/stage.js` `trim`, rezerva na dym a vrtuľu); po vzlete ich vráti.
- **Poistka rozpočtu:** kamera letiska je voľná, preto `budget.tidy` spočíta všetko viditeľné a pri prekročení
  `budget.triangles` skryje najprv druhé háje (`extraTrees`), potom mraky. Rozhoduje raz pri vstupe na letisko (za
  oponou), pri odchode `release`. `world.applyQuality` rozhodnutie rešpektuje.
- **Rezerva lietadiel:** `tests/flightClear.test.mjs` preletí s každým lietadlom všetky dráhy z kódu hry nad každou stavbou
  a ozdobou na každom mieste, kde môže stáť. Nová stavba, miesto alebo zmena dráhy ním musí prejsť.
- **Testy:** `tests/builds.test.mjs` (pravidlá, save, záloha, tempo, stropy trojuholníkov modelov),
  `tests/buildView.test.mjs` (miesta a krúžky v štyroch oknách), robot `stavba` (`tests/robot/build.mjs`).

## Veľké cudzie letiská (K4)

- **Ktoré mesto:** `places.json` → `cities.<id>` má `terminal` (`roof`, `lift`, `iconY`, `pal`, nepovinne `icon`: `y`, `z`, `s`, `tilt`,
  `color` → `buildings.jetIcon` namiesto `planeIcon` uprostred strechy, Istanbul) a `landmark`
  (`kind`, `x`, `z`); to isté mesto je v `boarding.json` → `bridge.cities` (podoba rukáva 1 až 3). Zhodu stráži
  `tests/airports.test.mjs`. Londýn (oblá strecha, hodinová veža), Paríž (manzarda, priehradová veža), Amsterdam
  (štíty, veterný mlyn s tulipánmi), Istanbul (kupoly, mešita s dvoma vežami), Dubaj (vlna, plachta popri mrakodrapoch)
  a New York (`wings` = dve biele krídla, `liberty` = Socha slobody pri mori, mrakodrapy `towers.style: "steps"`:
  ustupujúce poschodia, na niektorých nádrž, v strede anténa → `three/homes.js`). Dillí (`chhatri` = rímsa, dva
  veľké strešné altánky s kupolkami, portál a lomené oblúky nad oknami haly; `redfort` = brána Červenej pevnosti; bez
  mrakodrapov, domy s plochou strechou `homes: "flat"`, palmy).
- **Kód:** strechy `three/roofs.js` (nový typ = záznam v `ROOFS`), dominanty `three/landmarks.js` (`LANDMARKS`; pod
  nimi rovina bez stromov `shape.mark`, popri `shape.flat` pod mrakodrapmi; kamera ich obchádza cez `world.solids`).
  Neznámy typ = dnešný terminál bez dominanty. Strecha má najviac `terminal.maxTris` trojuholníkov; `g.cyl(r0, r1, …)`
  má `r0` dole a `r1` hore.
- **Stojaci rukáv:** `three/standing.js`, koniec siete terminálu (bez vykreslenia navyše). V nástupe, uvoľňovaní
  a prestávke ho `BuildLayer.show` skryje cez `setDrawRange` (`builds.json` → `scenes`), inak by bol vidno dvakrát.
  Mestá s rukávom odovzdá `hall.js` do `port3d.setBridges`. Ťuk na terminál nadskočí aj s rukávom.
- **Rozpočet:** strop letiska platí aj tu; `trees.count` má Londýn 226 a Paríž 220 (s 250 by Albatros v daždi prekročil strop). Prehliadač ráta večer o 712 trojuholníkov viac než `airports.test`, test to pripočíta.

## Väčší terminál (K2)

- **Dáta:** `builds.json` → `terminal`: `stages[]` (`badge` = číslo na odznaku pilota, `price`, `bonus`, `shape`),
  `view` (záber po kúpe), `growMs`, `cameraMs`, `showMs`, `maxTris`. `shape` = `{ lift: { west, hall, east }, wing:
  { len, depth, h }, iconY }`; K4 ním dá tvar cudzím terminálom.
- **Pravidlá:** `systems/terminal.js` (bez DOM). Save 11: `terminal` = počet postavených stupňov (migrácia 0). Stupeň
  sa odomkne, keď `pilot.level + 1 >= badge`; nič sa nekúpi samo. Bonus pripočíta `economy.buildBonus` pod `bonus.max`.
- **Obraz:** `three/terminal.js`: tvar z dát, bez `shape` rovnaká geometria ako predtým; `terminalBoxes` sú plochy
  na ťuk (`play.setTerminal`). `world.setTerminal` vymení len geometriu terminálu, takže nepribúda vykreslenie.
  Stupne z hry má len domáce letisko (`port3d.placeFor`), cudzie tvar z `places.json` (K4); bublina stojí na `iconY`, pri `icon` v hĺbke `icon.z` (N1).
  Obrázok na karte a v okne kreslí `ui/modelPaint.js` s hĺbkou po bodoch (`depth`): poradie celých plôch pri dlhých
  stenách haly nestačilo. Ostatné obrázky sa kreslia po starom.
- **Stavanie:** `scenes/port/buildTerminal.js`: druhá karta v kladivku (zamknutá s odznakom, cena, pripravená,
  hotová; fajka až keď stoja oba stupne). Po kúpe sa stavanie zavrie, kamera priletí na `view`, terminál vyrastie, iskry a hlas, kamera sa vráti.
- **Testy:** `tests/terminal.test.mjs`, `flightClear` (všetky stupne), `tempo`, robot `stavba`.

## Druhá runway na pohľad (K3)

- **Dáta:** `layout.json` → `strip` (`x0, x1, z, width`); `game.json` → `foreign` (model, náter, stojisko `x`,
  `liftX`, `endX`, `height`, `waitMs`, `rollSec`, `climbSec`).
- **Kde:** len domáce letisko, `port3d.placeFor` pridá `place.shape.strip`. Z neho: `terrain.js` pod dráhou zrovná
  kopce, `flora.js` stromy v páse nakreslí do zahodenej siete (ostatná krajina ostane bod po bode), `ground.js` →
  `addStrip` značenie v sieti zeme. Trojuholníkov je spolu menej než bez dráhy.
- **Lietadlo:** `three/foreign.js` (model `makePlaneParts(P, pal, true)` + okná a polohové svetlá cez `glow` + tri nohy,
  jedna sieť s `glossMat`, bez tieňa; `flight()` = dráha letu). `scenes/port/foreign.js`: stojí od prvej snímky, po
  `waitMs` pokoja raz za návštevu vzlietne, len keď je stojisko v zábere; pri stavaní ho nevidno. Pri odchode zo scény sa zahodí.
- **Rozpočet:** `port3d.room` ukáže lietadlo, len keď sa zmestí do `budget.triangles` aj `budget.calls`
  (`budget.draws`). Scéna ho preto vytvára až po prvej snímke, keď je skryté všetko, čo sa nekreslí. Kruhy svetla pod
  lampami sa cez deň nekreslia (`scenery.js`, `material.visible`), vo všetkých scénach s letiskom.
- **Testy:** `tests/strip.test.mjs`, robot `stavba` (stojí, rozbehne sa, kladivko ho skryje) a `letisko-mesta` (len doma).

## Savana: Keňa a Maldivy (N5)
- **Okolie:** `types.savana` (červená zem, akácie `flora.js` → `acacia`, `trees.treeLine` = nad touto výškou strom nerastie, dva štíty s `cap`; `flightPeaks: false` = za letu sa štíty neopakujú). `types.<typ>.animals` = `[{ x, z, s, turn, graze }]`: nehybné žirafy `three/animals.js` v sieti vecí (žiadne vykreslenie navyše), pod každou rovina `animalFlats`. Nesmú zasiahnuť do dráhy letu: `tests/flightClear.test.mjs` ich ráta ako prekážky.
- **Maldivy na glóbuse:** v `land.json` nie sú; `view.json` → `islands` `[lon, lat, polomer°]` (zväčšené) a `islandRim` (pieskový okraj), skladá `math.withIslands`.
- Trasa, ktorá sa nezmestí do obrazovky, sa na glóbuse vystredí na poslednom vyskúšanom pohľade (`three/globe/path.js` → `routeView`, stráži `route.test`).

## Sever: Island a Grónsko (N2)
- **Okolie:** `types.sopka` (štíty s `cap` a `crater`, `geyser` = bod alebo zoznam → `three/geyser.js`: jazierka v sieti vecí, para jedno vykreslenie) a `types.lad` (`sea.floes`, zátoka = jazero s kryhami). Kamera vzletu a pristátia hľadí na +x: čo tam má byť vidno, musí stáť vpredu (x > 130). Mesto bez `maps` je len na glóbuse.
