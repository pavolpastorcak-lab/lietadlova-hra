# BACKLOG: úlohy po v1 (režim orchestrátora)

Architekt zadáva úlohy **po jednej**, každú samostatnej Sonnet session (kontext fresh, jeden commit). Brief = sekcia „Spoločné pravidlá" + sekcia úlohy. Stav úloh sa značí tu (`[ ]` → `[x]`), detaily hotového idú do `docs/PROGRESS.md`.

## Rozhodnutia Paľa (2026-11-10)
- **Poradie:** presne podľa roadmapy v1.1 → v1.7.
- **v1.1:** 6 nových európskych destinácií, odomykajú sa **len doletom** (žiadna cena za destináciu).
- **Obtiažnosť:** dnešná hra je pre syna príliš ľahká → nové lety hustejšie a dlhšie, minihry s viac možnosťami. Všetky čísla v `data/`.
- **Hlas a test:** hra beží ďalej aj bez mp3. Architekt sa zastaví **po každom míľniku** (v1.1, v1.2 …): test na tablete + zoznam mp3 a spritov naraz.

- **Doplnené počas písania:** hra pôsobí plocho. Paľo chce viac animácií a efektov a let aj **doprava a doľava**. Architekt navrhuje, Paľo schvaľuje. Pri každej kontrole diffu architekt pozrie scény aj okom a nové vizuálne nápady dopíše do sekcie „Nápady na schválenie".

## Schválené návrhy architekta (2026-11-10)
1. **3g, 3h, 3i idú pred v1.1.**
2. **Sprity a zvuky cez Magnific konektor.** Kredity sú zakúpené. Chýbajúce sprity a mp3 (TTS zástupky hlasu, sfx) generuje architekt alebo Sonnet session cez Magnific. Pravidlo: **jedno Paľovo schválenie pred každou dávkou** (architekt pošle zoznam súborov s promptmi a odhadom, Paľo povie áno). Kód sa medzitým píše so záložnými tvarmi, mená súborov idú do `data/` až keď súbor existuje.
3. **Zriedenie prekážok až po 3 nárazoch** (`thinAfterHits: 3`). Design-notes, Rozhodnutie 1, upraví úloha 3g.
4. **Náročnosť cez rýchlosť, nie cez počet prekážok.** Vzdialenejšia trasa = lietadlo letí rýchlejšie pri rovnakom počte prekážok. Odmena: dolet do vzdialenejších destinácií a väčší zárobok (`payMult` trasy), neskôr možno suvenír do zbierky.
5. **Návrhy z úloh 4a–9b** (destinácie, bezpečnostná kontrola, hádanka, kvíz) schválené tak, ako sú v briefoch.
6. **Nápady:** prstence, deň/noc, živé letisko (len občasný vzlet + zmena počasia a noc v čase) a sfarbenie lietadla sú schválené ako úlohy 11a–11d. Suveníry neskôr, želania cestujúcich zatiaľ nie, pilot nie.

## Poradie a stopky
| # | Úloha | Verzia | Stopka pred / po |
|---|---|---|---|
| 3g | Let do všetkých strán (prst vedie lietadlo aj v X) | v1.0 | – |
| 3h | Efekty v lete (hĺbka, stopa, iskry) | v1.0 | – |
| 3i | Animácie v ostatných scénach | v1.0 | **PO: tablet** (pocit z letu, plynulosť efektov) |
| 4a | Upgrade doletu v hangári | v1.1 | – |
| 4b | 6 nových destinácií + ťažšie lety | v1.1 | **PO: tablet** (polohy špendlíkov, obtiažnosť), mp3 `dest_*`, `land_*` |
| 4c | Zvuky v hre (let, hviezdy, mince, hangár, letisko) | v1.1 | **PO: tablet** (hlasitosti) |
| 5a | Bezpečnostná kontrola (záložné tvary) | v1.2 | **PO: tablet**; dávka Magnific (7 spritov) na jedno schválenie |
| 5b | Zapojenie spritov a zvukov bezpečnostnej kontroly | v1.2 | **PO: tablet** |
| 5c | Skener zboku a druhá sada vecí | v1.2 | hotovo |
| 6a | Hádanka Arrows: engine + 2 levely | v1.3 | hotovo |
| 6b | Hádanka Arrows: 8 levelov, zapojenie do slučky | v1.3 | **PO: tablet**; dávka Magnific (`bg_letisko_top`, 3 vozidlá) na jedno schválenie |
| 6c | Sprity a zvuky hádanky | v1.3 | hotovo |
| 7a | Kvíz s vlajkami po pristátí | v1.4 | **PO: tablet**, mp3 |
| 4d | Viac Európy na mape (6 miest) | v1.4 | **PO: tablet**; dávka Magnific (12 hlasov) na jedno schválenie |
| 8a | Búrkové mraky a dážď počas letu | v1.5 | – |
| 8b | Vietor počas letu | v1.5 | **PO: tablet** (sila vetra) |
| 9a | Aktívne lietadlo v save (bez viditeľnej zmeny; hotovo cez R3c1) | v1.6 | **PRED 9b:** dávka Magnific (6 spritov lietadiel) na jedno schválenie |
| 9b | Kúpa a výber lietadla v hangári (hotovo cez R3c2) | v1.6 | **PO: tablet** |
| 10 | Budovanie letiska | v1.7 | **PRED: dizajnové otázky Paľovi**, brief sa dopíše až potom |
| 11a | Prstence na oblohe | nápad | zaradí sa po 8b (stavia na lete do strán a počasí) |
| 11b | Deň, západ slnka, noc | nápad | po 11a |
| 11c | Živé letisko: občasný vzlet v pozadí | nápad | po 11b |
| 11d | Vlastné sfarbenie lietadla | nápad | po 9b |

## Roadmapa v2: progres a obsah (Paľo schválil 2026-11-11)
Po prvom teste na tablete: hra sa rýchlo obohrá, chýba progres. Úlohy majú predponu **R**, aby sa nepliedli so starými 4a, 4b. 9a + 9b sa robia ako R3c, 11b ako R2d. Briefy sú na konci súboru (sekcia „Roadmapa v2: briefy").

| # | Úloha | Stopka pred / po |
|---|---|---|
| R1a | Oprava dvojitého „Uvoľni" v hádanke | po: architekt prípadne pregeneruje `st_apron` (schválené) |
| R1b | Let z miesta pristátia (poloha v save, vzdialenosti zo súradníc) | **PRED: plán architektovi**; po: hlas `land_bts` (schválené) |
| R2a | Názov krajiny pod vlajkou (Finland / Suomi) | ✔ hotové |
| R2a2 | Oprava: názov krajiny ostane do ťuknutia | hotovo |
| R2b | Paralaxa skyline pri pristátí | hotovo |
| R2c | Počasie aj pri pristávaní | hotovo, **PO: tablet** (R1a–R2c) |
| R2e | Tváre cestujúcich v lete (nárazy znižujú prepitné) | hotovo, **PO: tablet** |
| R3a | Hangár: Motor, viac stupňov doletu, drahšie upgrady | hotovo, **PO: tablet** (R3a–R3b) |
| R3b | Palivo a tankovanie | hotovo, **PO: dávka Magnific + tablet** (R3a–R3b) |
| R2d | Noc (večerné lety, podľa vzdialenosti) | hotovo, **PO: tablet** |
| R3c1 | Aktívne lietadlo v save (= 9a) | hotovo |
| R3c2 ✅ | Kúpa a výber lietadla (= 9b) | **PRED: dávka Magnific** (6 spritov); **PO: tablet** |
| R4a | Pokyny staníc aj v miestnom jazyku pri odlete zo zahraničia | [x] hotové (v46) |
| R4b1 | Glóbus, dve mapy a 12 nových miest | [x] hotové (v47), **PO: tablet + dávka Magnific R4b2** |
| R4b2 | Vlajky a hlasy nových miest | [x] hotové (v48), **PO: tablet** |
| R4b3 | Pokyny v jazykoch nových miest | **PRED: schválenie Magnific** (~36 hlasov) |
| R5a | Oprava: hlasy prestanú hrať po prvom lete | [x] hotové (v49), **PO: tablet s `?debug=audio`** |
| R5b | Veľká mapa: priblíženie 2× a posun jedným prstom | [x] hotové (v50), **PO: tablet** |

## Spoločné pravidlá (súčasť každého briefu)
Si implementátor v režime orchestrátora. Prečítaj `CLAUDE.md`, `docs/ARCHITECTURE.md`, `docs/design-notes.md` a z `docs/PROGRESS.md` len posledné 2 úlohy. Výnimky z `CLAUDE.md`:
- **Paľa sa nepýtaj** (pravidlo 1 vybavil architekt). Nejasnosť = napíš otázku architektovi a skonči ťah.
- **Plán:** ak úloha mení `data/`, save alebo viac ako 3 súbory, napíš najprv plán (max 10 riadkov) a skonči ťah, architekt ho schváli. Inak plán v jednej vete a rovno rob.
- Rob **len túto úlohu**. Nič navyše, žiadny refaktor mimo uvedených súborov.

Povinné pri každej úlohe:
1. Vstup len cez `src/systems/input.js` (ťuk, ťahanie, 1 pointer, zásahová plocha ≥ 96 px). Žiadne nové tlačidlá, text (okrem čísel), časové limity, strata mincí ani prehra.
2. Čísla a obsah do `data/*.json`, nie do kódu. Nové povinné polia doplň do validácie v `src/systems/data.js`.
3. Každý súbor < 300 riadkov. Ak scéna rastie, vyčleň modul do `src/scenes/<scena>/`.
4. Sprite cez `addSprite`/`role` zo `src/systems/sprites.js`, vždy so záložným tvarom, ak sprite chýba.
5. `sw.js`: zvýš `CACHE_VERSION` o 1 a doplň do `PRECACHE` každý nový `src/` súbor, nový `data/` súbor a každý novo použitý sprite (aj ten, čo už je v repozitári, ale nebol v precache).
6. **Magnific (sprity, TTS, sfx) nikdy nespúšťaj sám.** Ak úloha potrebuje nový obrázok alebo zvuk, napíš architektovi zoznam (názov súboru, prompt) a pokračuj so záložným tvarom / tichom. Generuje sa až po Paľovom schválení dávky.
7. Nový hlas/zvuk: kľúč do `data/voice.json` + riadok do tabuľky v `docs/AUDIO.md`. Chýbajúci mp3 = ticho, nesmie nič zhodiť.
8. Zmena tvaru save: zvýš `SAVE_VERSION` a pridaj migráciu do `migrations[]` v `src/systems/save.js`. Starý save nesmie prísť o mince, upgrady ani rekordy.
9. Všetky cesty relatívne (`./`).
10. Test v Browser paneli (server `hra-worktree` z `.claude/launch.json`, port 8090; **nie** `hra` na 8080, tam môže bežať Paľov server z hlavného priečinka so starým kódom; over, že `./sw.js` vracia tvoju `CACHE_VERSION`): prejdi celú slučku Map → … → Hangar → Map, konzola bez chýb. Napíš, čo si NEotestoval.
11. Na konci: aktualizuj `docs/PROGRESS.md` (hotové + neotestované), v `docs/BACKLOG.md` označ úlohu `[x]`, **jeden commit** (`Uloha <č>: …, CACHE_VERSION vN`), a záverečná správa s návodom na test podľa `CLAUDE.md` pravidla 11.

---

## [x] 3g: Let do všetkých strán (v1.0)
**Cieľ:** Lietadlo počas letu sleduje prst nielen hore a dole, ale aj doprava a doľava. Let je živší: za hviezdičkou sa dá zaletieť dopredu, pred mrakom cúvnuť.

**Súbory:** `src/scenes/Flight.js`, `src/scenes/flight/spawner.js`, `data/airport.json` (nový blok `flight`), `docs/design-notes.md` (Rozhodnutie 2, veta o lete), `docs/ARCHITECTURE.md` (Input modul, veta o lete), `sw.js`, docs.

**Zadanie:**
- Konštanty z `Flight.js` (`MIN_Y`, `MAX_Y`, `FOLLOW_MS`, `SPEED`, `INVULN_MS`) presuň do `data/airport.json` → `flight: { "minX": 160, "maxX": 900, "minY": 140, "maxY": 700, "followMs": 120, "followXMs": 220, "speed": 420, "invulnMs": 1200, "fingerOffsetX": -140 }`.
- Cieľ lietadla = poloha prsta v X aj Y, obmedzená na pásmo. `fingerOffsetX`: lietadlo letí kúsok **vľavo od prsta**, aby ho ruka nezakrývala. V X dobieha pomalšie (`followXMs`), aby pôsobilo ťažšie. Stále jedno gesto (ťahanie), jeden pointer.
- Lietadlo sa nakláňa podľa pohybu: stúpa = nos mierne hore, klesá = nos dole (max ±12°, plynulo).
- Hviezdičky: približne každá tretia sa objaví v „rade" 3 hviezdičiek za sebou v oblúku (pole `stars.arcEvery` vo `flights.json`, predvolene 3), aby sa oplatilo letieť dopredu a dozadu.
- `flights.json`: `thinAfterHits` 2 → 3 (schválené, hra je príliš ľahká). V `docs/design-notes.md` uprav v Rozhodnutí 1 vetu „Po 2 nárazoch" na „Po 3 nárazoch" a v Rozhodnutí 2 vetu o lete (lietadlo sleduje prst v oboch smeroch).
- Na konci letu (`durationSec`) sa lietadlo plynulo vráti na (300, aktuálna výška) a až potom ide do Touchdown, aby nadväzujúca scéna sedela.

**Akceptačné kritériá:** prst vpravo hore → lietadlo doletí vpravo hore a zastane v pásme; lietadlo nikdy nevyjde z obrazovky ani pod HUD; nárazy, zriedenie a hviezdičky fungujú ako predtým; Takeoff → Flight → Touchdown bez skoku lietadla; v kóde neostanú herné čísla.

**Nesmie sa zmeniť:** pravidlá nárazu a výplaty, `input.js`, vzlet a pristátie.

---

## [x] 3h: Efekty v lete (v1.0)
**Cieľ:** Let prestane pôsobiť plocho. Len kód a existujúce sprity, žiadne nové obrázky, žiadna zmena pravidiel.

**Súbory:** nový `src/ui/fx.js` (spoločné efekty), `src/scenes/Flight.js`, `src/scenes/flight/shapes.js`, `data/sprites.json` (blok `fx` s číslami), `sw.js`, docs.

**Zadanie:** body 1 a 2 zo „Zoznamu efektov" v úlohe 3i. Každý efekt = funkcia vo `fx.js`, scéna ju len zavolá. Platia „Pravidlá efektov" tamže.

**Akceptačné kritériá:** let prejde bez chýb v konzole; efekty nemenia nárazy, hviezdičky ani trvanie letu; po lete neostanú v scéne žiadne objekty efektov.

**Nesmie sa zmeniť:** pravidlá letu z 3g, ostatné scény.

---

## [x] 3i: Animácie v ostatných scénach (v1.0)
**Cieľ:** To isté pre mapu, letisko, výplatu a hangár.

**Súbory:** `src/ui/fx.js` (z 3h; nad 300 riadkov rozdeľ na `fx.js` a `fx-particles.js`), `Map.js`, `Airport.js` + `scenes/airport/*`, `Payout.js`, `Hangar.js`, všetky scény kvôli prechodom, `data/sprites.json` → `fx`, `sw.js`, docs. Viac ako 3 súbory → najprv plán architektovi.

**Zadanie:** body 3 až 7 zo zoznamu.

**Zoznam efektov (3h = body 1–2, 3i = body 3–7):**
1. **Let, hĺbka:** 2 vrstvy vzdialených mrakov za hernou vrstvou (existujúce `obs_oblak_biely_*`, zmenšené, 25 % a 50 % rýchlosti, alfa 0,35/0,55, bez nárazu). Za lietadlom krátka biela stopa (miznúce krúžky).
2. **Let, odmena:** zber hviezdičky = 6 malých iskier do strán + počítadlo v HUD poskočí. Náraz = lietadlo sa zakýve (už je zatrasenie), mrak sa „rozfúkne" (zväčší a zbledne).
3. **Prechody scén:** krátke zatmenie/rozjasnenie kamery (200 ms) pri každom `scene.start` cez jednu funkciu `fx.go(scene, key, data)`.
4. **Letisko:** čakajúci cestujúci sa jemne pohupujú (každý iná fáza), pás s kuframi sa hýbe (pruhy), po smajlíku cestujúci poskočí. Lietadlo na stojisku jemne „dýcha" (±1 %).
5. **Mapa:** otvorené špendlíky sa po príchode na mapu postupne „zapichnú" (pád zhora s odrazom, 80 ms rozostup); po mape pomaly prejdú 2 tiene mrakov.
6. **Výplata a hangár:** mince letia po oblúku do počítadla po jednej (max 12 viditeľných, zvyšok sa pripočíta číslom), počítadlo tiká; kúpa upgradu = konfety (40 farebných obdĺžnikov, 1,2 s).
7. **Ťuk kdekoľvek na aktívny objekt:** krátke stlačenie (scale 0,92 → 1, 120 ms).

**Pravidlá efektov:** všetky dĺžky, počty a alfa v `sprites.json` → `fx`. Efekt nikdy neblokuje vstup dlhšie než dnes. Žiadne blikanie celej obrazovky, žiadne rýchle stroboskopy. Častice kresli tvarmi alebo existujúcou `role('star')`/`role('coin')`, max ~60 objektov naraz, po dohraní `destroy()`.

**Akceptačné kritériá (3i):** celá slučka prejde bez chýb v konzole; žiadny efekt nemení mince, hviezdičky, smajlíky ani poradie scén.

**Nesmie sa zmeniť:** herné pravidlá, polohy objektov z úloh 3e/3f, zosadenie farieb (`haze`).

**Paľo overí na tablete (STOP po 3i):** či let do strán sedí synovi do ruky (`fingerOffsetX`, `followXMs`); či efekty **nesekajú** (plynulosť sa dá posúdiť len na tablete) a neunavujú; čo z nich ubrať alebo pridať.

---

## [x] 4a: Upgrade doletu v hangári (v1.1)
**Cieľ:** V hangári sa dá za mince kúpiť väčšia nádrž (dolet). Zatiaľ nič neodomyká, na to nadviaže 4b.

**Súbory:** `data/planes.json`, `src/systems/economy.js`, `src/scenes/Hangar.js` (+ nový `src/scenes/hangar/upgradePanel.js`), `sw.js`, docs.

**Zadanie:**
- `planes.json` → `range`: `[{value:1500,cost:0},{value:2000,cost:150},{value:2600,cost:300}]`.
- `economy.js`: zovšeobecni `capacityInfo`/`buyCapacity` na `upgradeInfo(plane, kind)` a `buyUpgrade(plane, kind)` (`kind` = `capacity` | `range`), staré mená nechaj ako tenké obaly alebo uprav volania.
- Hangár: dnešný panel kapacity vyčleň do `upgradePanel.js` a použi ho dvakrát: kapacita (ako dnes) a dolet (ikona `item_nadrz` namiesto sedadla, namiesto „+N" šípka nahor alebo druhá nádrž; žiadne kilometre). Panely vedľa seba nad lietadlom, každý min. 280×100, medzera ≥ 24 px. Správanie rovnaké ako dnes: bez mincí zašednutý + zatrasenie, po kúpe oslava a návrat na Map. Pri maxe panel zmizne.
- Rola `tank: "item_nadrz"` v `data/sprites.json`.

**Akceptačné kritériá:**
- So 150+ mincami kúpim dolet, `save.planes.zelene.range` = 1, mince klesnú o 150; po reštarte ostáva.
- S 0 mincami oba panely zašednuté, ťuk len zatrasie.
- Kúpa kapacity funguje ako predtým (6 cestujúcich na letisku).
- Save sa nemení tvarom (`range` už v save je), žiadna migrácia.

**Nesmie sa zmeniť:** Map, letisko, let, výplata; poloha lietadla a sedadiel v hangári; `haze.hangarUi` štýl.

**Paľo overí na tablete (po 4b):** panely sa dajú trafiť prstom, je jasné, ktorý je ktorý.

---

## [x] 4b: 6 nových destinácií + ťažšie lety (v1.1)
**Cieľ:** Na mape pribudne 6 miest. Ktoré sú v dolete, sú hneď hrateľné; ostatné sú zašednuté, kým syn nekúpi nádrž. Lety sú ťažšie než dnes.

**Súbory:** `data/destinations.json`, `data/flights.json`, `data/voice.json`, `src/scenes/Map.js`, `src/systems/economy.js`, `src/scenes/Flight.js` (len voliteľná rýchlosť), `src/scenes/Hangar.js`/`upgradePanel.js` (vlajky v paneli), `sw.js`, docs.

**Zadanie:**
- Destinácie (vzdialenosť z Bratislavy v km, `unlockCost` nedávaj):

| id | mesto | vlajka | km | počasie | skyline / stromy | otvorí |
|---|---|---|---|---|---|---|
| ber | Berlín | `flag_de` | 550 | sun | domy / listnaté | hneď |
| rim | Rím | `flag_it` | 780 | sun | historické / palma | hneď |
| par | Paríž | `flag_fr` | 1090 | rain | historické / listnaté | hneď |
| dub | Dublin | `flag_ie` | 1700 | rain | domy / ihličnaté | dolet 2000 |
| mad | Madrid | `flag_es` | 1870 | sun | mrakodrapy / palma | dolet 2000 |
| lis | Lisabon | `flag_pt` | 2500 | sun | domy / palma | dolet 2600 |

- Polohy špendlíkov (architekt overil na `map_01_europa.jpg`, všetkých 6 krajín na mape je; ber ako východisko a dolaď podľa obrázka): Berlín (555, 390), Rím (505, 635), Paríž (320, 515), Dublin (190, 320), Madrid (190, 625), Lisabon (62, 660). Hrot špendlíka musí byť **vnútri krajiny**, stredy ≥ 110 px od seba, vlajka nad špendlíkom (šírka 96) celá na obrazovke. Lisabon je pri ľavom okraji, over ho zvlášť.
- `economy.js`: `inRange(dest)` = `dest.distance <= aktuálny dolet lietadla`. `Map.js`: otvorené = domov **alebo** `save.unlocked.includes(id)` **alebo** `inRange`. Londýn musí ostať otvorený.
- Zamknutý špendlík (45 % ako dnes) dostane zásahovú plochu: ťuk = zatrasenie + nad špendlíkom sa na 1,5 s ukáže ikona nádrže (`role('tank')`). Žiadny text.
- Hangár, panel doletu: namiesto šípky malé vlajky destinácií, ktoré ďalší stupeň otvorí (max 3, šírka ~40 px).
- `flights.json` (všetky `from: "bts"`), voliteľné nové pole `speed` (px/s; ak chýba, platí `airport.json` → `flight.speed` z úlohy 3g):

| to | durationSec | cloud every | bird every | stars every | speed | payMult |
|---|---|---|---|---|---|---|
| ber | 35 | 2.4 | 4.5 | 2.5 | 420 | 1.0 |
| rim | 40 | 2.4 | 4.5 | 2.5 | 450 | 1.0 |
| par | 45 | 2.4 | 4.5 | 2.5 | 480 | 1.2 |
| lon | 45 | 2.4 | 4.5 | 2.5 | 500 | 1.2 |
| dub | 55 | 2.4 | 4.5 | 2.5 | 540 | 1.5 |
| mad | 55 | 2.4 | 4.5 | 2.5 | 560 | 1.5 |
| lis | 65 | 2.4 | 4.5 | 2.5 | 600 | 2.0 |

- Princíp (schválený): prekážok je na každej trase rovnako husto, **ťažšie je to rýchlosťou**. `thinAfterHits` všade 3.
- `payMult`: `economy.payout` vynásobí **základ** (nie prepitné) hodnotou trasy a zaokrúhli nahor; chýbajúce pole = 1. Payout dostane trasu cez `to`.
- Hlas: `dest_<id>` („Letíme do Berlína." …) a `land_<id>` („V Berlíne svieti slnko." / „V Paríži prší." …) pre 6 nových + `land_bts` nedávaj.
- Skyline majú veľké priehľadné okraje: pri nových (`domy`, `mrakodrapy`) over, že v Touchdown sedia na zemi ako dnešný `historicke`; ak nie, dolaď polohu v dátach, obrázky needituj.

**Akceptačné kritériá:**
- Nový save: otvorené Bratislava, Londýn, Berlín, Rím, Paríž; Dublin, Madrid, Lisabon zašednuté.
- Po kúpe doletu 2000 sa otvorí Dublin a Madrid, po 2600 Lisabon. Starý save (pred úlohou) funguje bez straty.
- Výplata za Lisabon má dvojnásobný základ oproti Berlínu pri rovnakom počte cestujúcich; prepitné sa nenásobí.
- Let do každej destinácie prejde celú slučku: správna vlajka, počasie a skyline pri pristátí, rekord hviezdičiek sa uloží pod `bts-<id>`.
- Ťuk na zamknutý špendlík nič nespustí, len zatrasie a ukáže nádrž.
- Všetky nové sprity (6 vlajok, `env_palma`, `env_skyline_domy`, `env_skyline_mrakodrapy`, `item_nadrz`) sú v `PRECACHE`.

**Nesmie sa zmeniť:** letisko, vzlet, brzdenie a stojiská, výpočet prepitného, pravidlo zriedenia prekážok (len čísla v dátach), poloha Bratislavy (698, 490) a Londýna.

**Paľo overí na tablete (STOP po 4b):** polohy 8 špendlíkov na mape; či sú lety primerane ťažké (hlavne rýchlosť Londýna 500 a Lisabonu 600); či syn pochopí zašednutý špendlík → nádrž v hangári; ceny 150/300 voči zárobku. Hlas `dest_*`, `land_*` (12 ks): TTS zástupky cez Magnific v dávke po schválení, vlastné nahrávky neskôr.

---

## [x] 4c: Zvuky v hre (v1.1, pripomienky Paľa po teste)
**Cieľ:** Hra nie je nikde ticho. Zvuky sú už vygenerované v `assets/audio/sfx/`, úloha ich len zapojí.

**Súbory:** `src/systems/audio.js`, `data/voice.json`, nový blok `audio` v `data/airport.json`, `src/scenes/Flight.js`, `src/scenes/Airport.js`, `src/scenes/airport/bags.js`, `src/scenes/airport/gate.js`, `src/scenes/Payout.js`, `src/scenes/hangar/upgradePanel.js`, `docs/AUDIO.md`, `sw.js`. Viac ako 3 súbory → najprv plán architektovi.

**Zadanie:**
- **`audio.js`, kanály:** dnes `play()` vždy zastaví predošlý zvuk, takže efekt by prerušil hlas. Rozdeľ: hlas (kľúče bez `sfx_`) má jeden kanál ako dnes (nový hlas preruší starý hlas); efekty `sfx_*` hrajú cez seba a hlas neprerušia. `play(key, { volume })` a `loop(key, { volume })` cez GainNode; `loop` vráti aj `setVolume(v)`. Predvolená hlasitosť kľúča je voliteľné pole `volume` vo `voice.json` (chýba = 1). Chýbajúci súbor = ticho, ako dnes.
- **Nové kľúče vo `voice.json`** (súbory existujú): `sfx_cruise` (`sfx/cruise.mp3`, slučka, motory veľkého lietadla), `sfx_star` (`sfx/star.mp3`), `sfx_coins` (`sfx/coins.mp3`), `sfx_upgrade` (`sfx/upgrade.mp3`, pneumatický uťahovák), `sfx_airport` (`sfx/airport.mp3`, slučka, šum haly), `sfx_belt` (`sfx/belt.mp3`, slučka), `sfx_gate` (`sfx/gate.mp3`). Východiskové hlasitosti: cruise 0,35, star 0,6, coins 0,8, upgrade 0,8, airport 0,25, belt 0,4, gate 0,8.
- **Let:** `sfx_cruise` hrá v slučke celý let a zastaví sa pri odchode zo scény (aj cez ikonu domov). Výška tónu sleduje vodorovný pohyb lietadla: letí doprava = vyššie (zrýchlenie), doľava = nižšie (spomalenie), stojí = 1. Plynulo (vyhladené), rozsah a citlivosť v `airport.json` → `audio.cruise: { "rateMin": 0.85, "rateMax": 1.25, "vxForMax": 500, "smoothMs": 250 }`. Zber hviezdičky = `sfx_star` (rad troch za sebou znie trikrát, nesmie prerušiť hlas „Letíme do…").
- **Výplata:** ťuk na kôpku mincí = `sfx_coins` (raz na kôpku).
- **Hangár:** úspešná kúpa upgradu = `sfx_upgrade` (spolu s konfetami). Zašednutý panel bez zvuku.
- **Letisko:** `sfx_airport` potichu v slučke počas celej scény Airport, zastaví sa pri odchode. `sfx_belt` hrá v slučke, kým je aktívna stanica batožiny (rovnaký začiatok a koniec ako pohyb pruhov pásu z 3i). Otvorenie brány = `sfx_gate`.
- Všetky slučky zastav v `shutdown` scény. Žiadny zvuk nesmie hrať ďalej v nasledujúcej scéne.
- `docs/AUDIO.md`: doplň 7 nových zvukov do zoznamu (názov, kde hrá).

**Akceptačné kritériá:**
- Hlas stanice alebo cieľa dohrá celý, aj keď medzitým zaznie hviezdička, náraz alebo mince.
- Po odchode z letu, letiska a hangára (vrátane ikony domov) nehrá žiadna slučka; v `AudioContext` neostávajú bežiace zdroje (over počítadlom aktívnych slučiek v `audio.js`).
- Zmazanie ktoréhokoľvek mp3 hru nezhodí.
- Vzlet a pristátie znejú ako predtým (`sfx_engine` so zmenou výšky).

**Nesmie sa zmeniť:** texty a kľúče existujúcich hlasov, herné pravidlá, efekty z 3h/3i.

**Paľo overí na tablete:** hlasitosti (šum letiska má byť sotva počuteľný, motor v lete nesmie rušiť hlas), či zmena tónu pri pohybe do strán znie prirodzene, šev v slučkách.

---

## [x] 5a: Bezpečnostná kontrola (v1.2)
**Cieľ:** Nová stanica na letisku medzi batožinou a schodmi: kufor ide cez skener, syn vyberie veci, ktoré do lietadla nepatria.

**Súbory:** `data/airport.json`, `data/sprites.json`, `data/voice.json`, nový `src/scenes/airport/security.js`, `src/scenes/airport/flow.js`, `src/scenes/Airport.js`, `src/scenes/airport/shapes.js`, `sw.js`, docs.

**Zadanie:**
- `airport.json` → nová stanica `security` v poradí checkin → bags → **security** → boarding → gate, s vlastným `x`, `y`, `w` (rozmiestni stanice tak, aby sa neprekrývali; ostatným staniciam hýb len `x`). Parametre v `airport.json` → `security`: `{ "bags": 3, "itemsPerBag": 3, "forbiddenPerBag": [1, 2] }`.
- Priebeh: cez skener prejdú postupne 3 kufre. Skener ukáže obsah kufra ako 3 veľké ikony (≥ 96 px). Zakázané veci (fľaša s vodou, nožnice) syn **potiahne do koša** vedľa skenera; povolené (macko, tričko, kniha) nechá. Keď v kufri neostane nič zakázané, svetlo zozelenie a kufor odíde sám. Povolená vec potiahnutá do koša sa vráti späť so zatrasením (žiadny trest). Nečinnosť 8 s = zakázaná vec pulzuje + zopakuje sa hlas.
- Zoznam vecí a ich typ (`allowed`/`forbidden`) je v `data/airport.json` → `security.items`, nie v kóde.
- Smajlík: kufor vyriešený bez chybného ťahu = +1 smajlík do `smiles` (ide do prepitného cez existujúci výpočet).
- Hlas: `st_security` („Čo do lietadla nepatrí? Daj to do koša.").
- Grafika: záložné tvary (rám skenera, kôš, jednoduché ikony vecí kreslené tvarmi). Mená budúcich spritov (`bld_skener`, `ui_kos`, `item_flasa`, `item_noznice`, `item_macko`, `item_tricko`, `item_kniha`) **do `data/` zatiaľ nedávaj**: Preload načíta každé meno z dát a chýbajúci súbor by dal chybu v konzole. Kód nech pýta `role('scanner')`, `role('bin')` a sprite veci z poľa `sprite` v položke (zatiaľ bez neho) → `addSprite` vráti `null` → záložný tvar. Mená doplní úloha „zapojenie spritov".

**Akceptačné kritériá:**
- Stanica sa aktivuje až po batožine a schody až po nej; celý Airport sa dá dohrať.
- Každý kufor má 1–2 zakázané veci, náhodne; vždy sa dá dokončiť.
- Chybný ťah nič neberie; `smiles` rastie len za čisté kufre.
- `Airport.js` ostáva len skladačka (logika v `security.js`), všetko < 300 riadkov.

**Nesmie sa zmeniť:** správanie check-inu, batožiny, schodov a brány; argumenty do Takeoff `{ to, passengers, smiles }`.

**Paľo overí na tablete (STOP po 5a):** či syn rozumie, čo je zakázané; veľkosť ikon a koša; či 3 kufre nie sú zdĺhavé. **Dávka Magnific (po schválení):** 7 spritov vyššie (prompty doplní architekt do `docs/SPRITES.md`), TTS `st_security`.

---

## [x] 5b: Zapojenie spritov a zvukov bezpečnostnej kontroly (v1.2)
**Cieľ:** Bezpečnostná kontrola používa nové obrázky a zvuky namiesto záložných tvarov. Súbory už sú v repozitári, úloha ich len zapojí.

**Súbory:** `data/sprites.json` (roly), `data/airport.json` (sprite vecí, veľkosti), `data/voice.json` (`sfx_bin`), `src/scenes/airport/security.js`, `src/scenes/airport/shapes.js`, `src/scenes/Airport.js` (ak treba), `src/systems/sprites.js` (ak `allKeys` nepozná sprity vecí), `docs/AUDIO.md`, `sw.js`.

**Nové súbory (existujú):** `assets/sprites/bld/bld_skener.png` (512×358), `assets/sprites/ui/ui_kos.png` (206×256), `assets/sprites/item/item_flasa.png`, `item_noznice.png`, `item_macko.png`, `item_tricko.png`, `item_kniha.png` (dlhšia strana 192), `assets/audio/voice/sk/st_security.mp3` (kľúč už je vo `voice.json`), `assets/audio/sfx/bin.mp3`.

**Zadanie:**
- Roly `scanner: "bld_skener"`, `bin: "ui_kos"` v `sprites.json`; každej veci v `airport.json` → `security.items` pridaj `sprite`. Preload ich musí načítať (over `allKeys()`), záložné tvary ostávajú ako záloha.
- Skener pri stanici: sprite stojí na zemi ako ostatné stanice (spodok na úrovni podlahy), šírka z dát. Stavové svetlo (červená/zelená) a bodky za vyriešené kufre musia ostať viditeľné a čitateľné aj so spritom (sprite má vlastné červené svetlo hore: stavové svetlo daj naň alebo tesne nad neho).
- Veci v paneli: zachovaj pomer strán spritu, dlhšia strana = `panel.itemSize`; zásahová plocha ostáva ≥ 96 px. Kôš: sprite vo veľkosti `panel.binSize`, vec mizne do jeho otvoru (horná tretina).
- Zvuk: `sfx_bin` (`sfx/bin.mp3`, hlasitosť 0,8) pri vhodení zakázanej veci do koša. Hlas `st_security` sa už prehráva cez stanicu, len over, že súbor hrá.
- `sw.js`: `CACHE_VERSION` +1 a 7 nových spritov do `PRECACHE`.

**Akceptačné kritériá:** celé letisko prejde ako po 5a; v konzole žiadna chyba načítania; skener, kôš a všetkých 5 vecí sú sprity; po zmazaní ktoréhokoľvek spritu sa ukáže záložný tvar; rozmiestnenie staníc sa nezmení.

**Nesmie sa zmeniť:** pravidlá stanice z 5a (chyba len pri povolenej veci v koši, prvý kufor 1 zakázaná vec, smajlíky), ostatné stanice.

**Paľo overí na tablete (STOP po 5b):** či syn pochopí, čo je zakázané; veľkosť vecí a koša; či 3 kufre nie sú zdĺhavé; ako skener sedí medzi stanicami.

---

## [x] 6a: Hádanka Arrows, engine + 2 levely (v1.3)
**Cieľ:** Samostatná scéna `Apron` (pohľad zhora): na mriežke stoja vozidlá so šípkou. Ťuk na vozidlo = odíde v smere šípky, ak má voľnú cestu až po okraj. Keď je plocha prázdna, cesta na dráhu je voľná. Zatiaľ sa spúšťa len pre test, do slučky ju zapojí 6b.

**Súbory:** nový `data/puzzles.json`, `src/systems/data.js` (načítanie + validácia), nový `src/scenes/Apron.js`, nový `src/scenes/apron/board.js` (čistá logika bez Phaseru), `src/main.js`, `sw.js`, docs.

**Zadanie:**
- `puzzles.json`: `[{ "id": "p1", "cols": 4, "rows": 3, "pieces": [{ "x": 0, "y": 1, "dir": "right", "kind": "car" }, …] }]`. `dir` = `up|down|left|right`, `kind` = `car|bus|truck` (len vzhľad).
- `board.js`: `canMove(piece)` (cesta po okraj bez iného dielika), `remove(piece)`, `isClear()`, `isSolvable(level)` (pažravo: kým sa dá, odober pohyblivý dielik; pri týchto pravidlách je to úplný test). `data.js` pri načítaní zavolá `isSolvable` na každý level a neriešiteľný nahlási ako chybu dát.
- Scéna: bunka ≥ 150 px, vozidlo = farebný obdĺžnik s veľkou šípkou (záložný tvar). Kód pýta `role('bgApronTop')` a `role('car')`/`role('bus')`/`role('truck')`, ale roly do `sprites.json` zatiaľ **nedávaj** (súbory nie sú, chýbajúci súbor = chyba v konzole); doplnia sa po dodaní spritov. Voľné vozidlo po ťuku plynulo odíde z obrazovky. Zablokované sa len zatrasie a krátko blikne vozidlo, ktoré mu stojí v ceste. Nečinnosť 8 s = pulzuje jedno vozidlo, ktoré sa dá pohnúť. Po vyčistení krátka oslava a `scene.start(next, data)` (odovzdá prijaté argumenty ďalej nezmenené).
- 2 levely: 4 a 6 vozidiel. Hlas `st_apron` („Uvoľni cestu. Ťukni na auto, ktoré môže odísť.").
- Dočasný vstup pre test: `Apron` sa dá spustiť z konzoly (`game.scene.start('Apron', …)`), v hre sa ešte nevolá.

**Akceptačné kritériá:**
- Oba levely sa dajú dohrať; zablokovaný ťuk nič nepokazí; neexistuje slepá ulička.
- `board.js` nemá import Phaseru a v prehliadači prejde krátky samotest (pár `console.assert` spustených len pri `?test=1`).
- Hlavná slučka hry je bez zmeny.

**Nesmie sa zmeniť:** žiadna existujúca scéna okrem zoznamu v `main.js`.

---

## [x] 6b: Hádanka Arrows, 8 levelov a zapojenie do slučky (v1.3)
**Cieľ:** Hádanka je súčasťou letu: Airport → **Apron** → Takeoff. Náročnosť rastie so vzdialenosťou cieľa.

**Súbory:** `data/puzzles.json`, `data/flights.json`, `src/scenes/Airport.js` alebo `airport/gate.js` (kam ide po bráne), `src/scenes/Apron.js`, `sw.js`, docs.

**Zadanie:**
- 8 levelov: 2× ľahký (4–5 vozidiel, mriežka 4×3), 3× stredný (6–8, 5×3), 3× ťažký (9–12, 5×4, aspoň 3 vozidlá na začiatku zablokované). Každý prejde `isSolvable`.
- `flights.json` → pole `puzzles: ["p1","p2"]` pri každej trase (krátke trasy ľahké, Lisabon ťažké). Scéna vyberie z poľa ten, ktorý sa pre túto trasu hral najdávnejšie (stačí počítadlo v pamäti hry, nie v save).
- Po bráne ide hra do `Apron` s `{ to, passengers, smiles }` a odtiaľ do `Takeoff` s tými istými argumentmi. Level bez chybného ťuku = +1 smajlík.
- Trasa bez `puzzles` hádanku preskočí.

**Akceptačné kritériá:** celá slučka pre všetky destinácie; argumenty do Takeoff prídu úplné; ikona domov funguje aj v `Apron`; mince a rekordy bez zmeny.

**Nesmie sa zmeniť:** stanice letiska, vzlet, let, pristátie.

**Paľo overí na tablete (STOP po 6b):** či syn pochopí pravidlo bez vysvetlenia; ťažké levely (frustrácia?); či hádanka pri každom lete neotravuje (ak áno, zredukuje sa cez dáta). **Dávka Magnific (po schválení):** `bg_letisko_top`, 3 vozidlá zhora, TTS `st_apron`.

---

## [x] 7a: Kvíz s vlajkami po pristátí (v1.4)
**Cieľ:** Po pristátí syn vyberie vlajku krajiny, kde pristál. Správne na prvý pokus = bonus do prepitného.

**Súbory:** `data/economy.json`, `data/voice.json`, `src/scenes/Landing.js` (+ nový `src/scenes/landing/quiz.js`), `src/systems/economy.js`, `src/scenes/Payout.js`, `sw.js`, docs.

**Zadanie:**
- Landing dnes: ťuk na vlajku → Payout. Nové: po hlase `land_<id>` zaznie `quiz_flag` („Ktorá vlajka sem patrí?") a namiesto jednej vlajky sa ukážu **4 vlajky** v rade (správna + 3 náhodné z ostatných `destinations.json`; ak ich je málo, doplň z `economy.json` → `quiz.extraFlags`), každá ≥ 160 px široká, medzery ≥ 40 px.
- Správny ťuk: vlajka sa zväčší, ostatné zmiznú, oslava, potom Payout. Nesprávny: vlajka sa zatrasie a zašedne (nedá sa znova ťuknúť), hrá sa ďalej. Nečinnosť 8 s = zopakuje sa hlas (správnu vlajku neprezrádzaj).
- `economy.json` → `quiz: { "options": 4, "tipFirstTry": 5, "extraFlags": ["flag_at","flag_cz","flag_pl","flag_hu"] }`. `economy.payout(passengers, smiles, stars, quiz)` pripočíta `tipFirstTry` do prepitného, len ak bol prvý pokus správny. Payout to ukáže v kôpke prepitného (žiadna nová kôpka).
- Pri pristátí doma (`bts`) kvíz nie je, správanie ako dnes.

**Akceptačné kritériá:** správna vlajka je vždy medzi možnosťami a na náhodnej pozícii; výplata s bonusom = stará + 5; bez bonusu presne ako predtým; novo použité vlajky v `PRECACHE`.

**Nesmie sa zmeniť:** počasie, pozadie a hlas v Landing; základ výplaty; uloženie mincí a rekordu hneď pri vstupe do Payout.

**Paľo overí na tablete (STOP po 7a):** či 4 vlajky nie sú príliš ťažké/ľahké; či syn vlajky rozozná. mp3 `quiz_flag`.

---

## [x] 4d: Viac Európy na mape (v1.4, Paľo schválil 2026-11-11)
**Cieľ:** Na dnešnej mape Európy pribudne 6 miest s vlajkami, ktoré už máme. Bez nových obrázkov. Všetky sú v základnom dolete (do 1500 km), takže sú hneď otvorené; vzdialenejšie sú ťažšie rýchlosťou a lepšie platené (`payMult`) ako v 4b.

**Prečo nie Viedeň, Praha, Budapešť:** sú od Bratislavy 55 až 290 km, na mape 1280 px je to 15 až 85 px, špendlíky by sa prekrývali s Bratislavou. Prídu s priblíženou mapou (samostatná úloha neskôr).

**Súbory:** `data/destinations.json`, `data/flights.json`, `data/voice.json`, `docs/AUDIO.md`, `sw.js`. Kód len ak treba (Map.js má poradie kreslenia podľa `y` a výber najbližšieho špendlíka z 4b).

**Mestá** (km z Bratislavy, `unlockCost` nedávaj):

| id | mesto | vlajka | km | počasie | skyline / stromy | dur s | speed | payMult | puzzles |
|---|---|---|---|---|---|---|---|---|---|
| ~~var~~ | ~~Varšava~~ | | | | | | | | **Nahradené Helsinkami** (Poľsko leží priamo nad Bratislavou, vlajky by sa prekrývali) |
| zur | Zürich | `flag_ch` | 680 | sun | domy / ihličnaté | 40 | 440 | 1.0 | p1, p3 |
| ams | Amsterdam | `flag_nl` | 1050 | rain | domy / listnaté | 45 | 480 | 1.2 | p2, p4 |
| sto | Štokholm | `flag_se` | 1250 | rain | historické / ihličnaté | 45 | 500 | 1.2 | p4, p5 |
| ath | Atény | `flag_gr` | 1240 | sun | historické / palma | 45 | 500 | 1.2 | p5, p2 |
| ist | Istanbul | `flag_tr` | 1250 | sun | púšť (`env_skyline_pustatina`, kupola a minarety) / palma | 45 | 500 | 1.2 | p4, p5 |
| fin | Helsinki | `flag_fi` | 1400 | rain | domy / ihličnaté | 45 | 500 | 1.2 | p4, p5 |

Prekážky a hviezdičky ako ostatné trasy (`cloud` 2.4, `bird` 4.5, `stars` 2.5 s oblúkom, `thinAfterHits` 3).

**Polohy špendlíkov:** urči podľa `assets/sprites/map/map_01_europa.jpg`: hrot vnútri krajiny, vlajka (96 px nad špendlíkom) celá na obrazovke a **nezakrýva iný špendlík ani vlajku**, zásahové plochy sa smú dotýkať, ale ťuk musí ísť na najbližší špendlík. Polohy existujúcich 8 miest nemeň. Rizikové dvojice: Amsterdam–Londýn, Varšava–Berlín/Bratislava, Zürich–Paríž/Berlín. Ak sa niektoré mesto nedá umiestniť bez prekrytia, nahraď ho: Oslo (`flag_no`, 1350, rain, historické / ihličnaté) alebo Helsinki (`flag_fi`, 1400, rain, domy / ihličnaté), rovnaké parametre letu ako Štokholm. Napíš to v pláne.

**Hlas:** kľúče `dest_<id>` a `land_<id>` (`landVoice` ak ho 4b zaviedol) s textami: „Letíme do Varšavy / Zürichu / Amsterdamu / Štokholmu / Atén / Istanbulu." a „Vo Varšave svieti slnko." „V Zürichu svieti slnko." „V Amsterdame prší." „V Štokholme prší." „V Aténach svieti slnko." „V Istanbule svieti slnko." Súbory zatiaľ nie sú (ticho), architekt ich vygeneruje v dávke.

**Kvíz:** nové vlajky sa automaticky stanú možnosťami v kvíze (berú sa z `destinations.json`). Over, že `quiz.extraFlags` nevytvorí duplicitu s novými destináciami.

**Akceptačné kritériá:** 14 špendlíkov, žiadne prekrytie vlajok a špendlíkov; všetkých 6 nových miest hneď otvorených; let do každého prejde celú slučku (letisko, hádanka, let, pristátie so správnou vlajkou, počasím a skyline, kvíz, výplata s `payMult`, rekord `bts-<id>`); starý save bez straty; nové sprity (`flag_pl`, `flag_ch`, `flag_nl`, `flag_se`, `flag_gr`, `flag_tr`, `env_skyline_pustatina`) v `PRECACHE`, `CACHE_VERSION` +1.

**Nesmie sa zmeniť:** polohy a parametre existujúcich 8 miest, stupne doletu a ich ceny, save.

**Paľo overí na tablete:** či mapa so 14 špendlíkmi nie je preplnená a či sa dá trafiť správny špendlík; skyline Istanbulu.

---

## [x] 8a: Búrkové mraky a dážď počas letu (v1.5, nápad syna)
**Cieľ:** Pri lete do miesta, kde prší, sa biele mraky postupne menia na tmavé búrkové a začne pršať.

**Súbory:** `data/flights.json`, `src/scenes/flight/spawner.js`, `src/scenes/flight/shapes.js`, `src/scenes/Flight.js` (+ nový `src/scenes/flight/weather.js`), `sw.js`, docs.

**Zadanie:**
- `flights.json` → voliteľné `weather: { "stormFrom": 0.55, "stormCloudEvery": 1.6, "rain": true }` pri trasách do destinácií s `weather: "rain"` (lon, par, dub). `stormFrom` = podiel letu (0–1).
- Do `stormFrom` let ako dnes. Potom: nové mraky sú `role('stormCloud')` (väčšie, ~1,3×, rovnaký náraz ako biely mrak), interval mrakov sa plynulo skráti na `stormCloudEvery`, obloha počas ~3 s stmavne (závoj, nie čierna) a pridá sa dážď (šikmé čiarky kreslené kódom, bez spritu). Vtáky v búrke nelietajú. **Žiadne blesky ani hrom.**
- Zriedenie po nárazoch (`thinAfterHits`) platí aj v búrke. Hviezdičky ostávajú.
- Zvuk `sfx_rain` (slučka cez `audio.loop`, zastav pri odchode zo scény).

**Akceptačné kritériá:** let do Berlína/Ríma bez zmeny; let do Londýna po ~55 % stmavne, prší a mraky sú tmavé; prechod do Touchdown so všetkými argumentmi; dážď max ~80 čiarok naraz (plynulosť overí Paľo na tablete po 8b).

**Nesmie sa zmeniť:** ovládanie letu, hitbox lietadla, pravidlá nárazu a hviezdičiek.

---

## [x] 8b: Vietor počas letu (v1.5)
**Cieľ:** Na dlhých trasách občas zafúka vietor a jemne tlačí lietadlo hore alebo dole; syn to vyrovnáva prstom.

**Súbory:** `data/flights.json`, `src/scenes/flight/weather.js`, `src/scenes/Flight.js`, `data/voice.json`, `sw.js`, docs.

**Zadanie:**
- `flights.json` → voliteľné `wind: { "every": 9, "durationSec": 3, "push": 120 }` (dub, mad, lis). Počas poryvu sa cieľová výška lietadla posunie o `push` px (smer náhodne hore/dole, plynulý nábeh a dobeh 0,5 s). Lietadlo nikdy neopustí hracie pásmo.
- Poryv je vidno 1 s vopred: cez obrazovku preletia svetlé čiary v smere vetra + `sfx_wind`. Počas poryvu nevznikajú nové prekážky vo výške, kam vietor tlačí (aby náraz nebol nevyhnutný).

**Akceptačné kritériá:** trasy bez `wind` bez zmeny; s vetrom sa lietadlo viditeľne posunie a dá sa prstom vyrovnať; žiadny nevyhnutný náraz v simulácii 3 letov.

**Nesmie sa zmeniť:** 8a, zriedenie prekážok, výplata.

**Paľo overí na tablete (STOP po 8b):** sila vetra (`push`) a hustota búrky; či syna búrka nestraší. mp3 `sfx_rain`, `sfx_wind`.

---

## [x] 9a: Aktívne lietadlo v save (v1.6, bez viditeľnej zmeny) (hotovo cez R3c1)
**Cieľ:** Kód prestane predpokladať jediné lietadlo (`data.get('planes')[0]`), aby 9b mohla pridať ďalšie.

**Súbory:** `src/systems/save.js`, `src/systems/economy.js`, `src/systems/sprites.js`, scény, ktoré volajú `planes[0]` alebo `addPlane` (nájdi grepom), `data/airport.json` (stanica boarding má natvrdo `plane_zelene_side`), `sw.js`, docs.

**Zadanie:**
- Save v2: `activePlane: "zelene"`, `owned: ["zelene"]`. Migrácia v1 → v2 doplní obe polia, nič iné nemení. Nový save dostane lietadlo s cenou 0.
- `save.load` spája save s predvolenými hodnotami len plytko, takže starému save chýba záznam pre lietadlo pridané neskôr. Po načítaní doplň `planes[id] = { capacity: 0, range: 0 }` pre každé lietadlo z `planes.json`, ktoré v save nie je (existujúce nemeň). Inak 9b spadne v `economy` na `undefined`.
- `economy.activePlane()` vráti položku z `planes.json` podľa save (neznáme id → prvé lietadlo). Všetky scény berú lietadlo odtiaľ; `addPlane` kreslí sprite aktívneho lietadla. Stanica boarding berie sprite z aktívneho lietadla, nie z `airport.json`.

**Akceptačné kritériá:** hra vyzerá a hrá sa presne ako predtým; starý save v1 sa načíta s mincami, upgradmi a rekordmi; po dočasnom pridaní druhého lietadla do `planes.json` sa starý save načíta bez chyby (potom vráť); v kóde neostane `planes')[0]` ani natvrdo `zelene` (okrem dát).

**Nesmie sa zmeniť:** nič viditeľné.

**STOP pred 9b (dávka Magnific, jedno schválenie):** 6 spritov `plane_modre_*`, `plane_cervene_*` × `side|air|top` podľa `docs/SPRITES.md` §8 (zlaté neskôr).

---

## [x] 9b: Kúpa a výber lietadla v hangári (v1.6), cez R3c2
**Cieľ:** V hangári sa dajú kúpiť 2 ďalšie lietadlá a prepínať medzi nimi.

**Súbory:** `data/planes.json`, `src/scenes/Hangar.js` (+ nový `src/scenes/hangar/planePicker.js`), `src/systems/economy.js`, `sw.js`, docs.

**Zadanie:**
- `planes.json`: `modre` (`cost` 400, kapacita 6 → 8 → 10, dolet 2000 → 2600 → 3200), `cervene` (`cost` 900, kapacita 10 → 12 → 14, dolet 2600 → 3200). `zelene` dostane `cost: 0`.
- Hangár: dole rad miniatúr lietadiel (≥ 140 px). Vlastnené = farebné, ťuk ho vyberie (`activePlane`) a veľké lietadlo sa vymení. Nevlastnené = zašednuté s mincou a cenou; ťuk pri dostatku mincí kúpi a vyberie, inak zatrasie. Upgrady (kapacita, dolet) sa vždy týkajú vybraného lietadla.
- Sedadlá na letisku a v hangári: pri kapacite nad 8 zmenši alebo zalom bodky, aby sa zmestili; check-in pri 14 cestujúcich nesmie byť zdĺhavý, preto `airport.json` → `checkin.maxTaps: 6` (ďalší cestujúci prejdú sami).

**Akceptačné kritériá:** kúpa odpočíta mince raz; výber prežije reštart; upgrady každého lietadla sú oddelené; let, vzlet aj pristátie kreslia vybrané lietadlo; chýbajúci sprite = záložný tvar, nie pád.

**Nesmie sa zmeniť:** ceny a upgrady zeleného lietadla, mapa, výplata na cestujúceho.

**Paľo overí na tablete (STOP po 9b):** ceny lietadiel voči zárobku; mierka nových lietadiel voči schodom a stojisku.

---

## [ ] 10: Budovanie letiska (v1.7), brief zatiaľ nie je
Najväčšia položka roadmapy a jediná bez dizajnu. Brief sa nepíše naslepo. Pred ňou architekt položí Paľovi (AskUserQuestion) tieto otázky a rozdelí ju na 3–4 úlohy:
1. Čo sa stavia: nové stanice (kaviareň, obchod), ozdoby (stromy, lampy), alebo budovy, ktoré zvyšujú zárobok?
2. Kde: samostatná scéna „moje letisko" zhora, alebo priamo dnešné letisko zboku?
3. Čím sa platí: mince (súťažia s upgradmi lietadla), alebo nová surovina z letov?
4. Má stavba vplyv na hru (viac cestujúcich, prepitné), alebo je len na radosť?
5. Kresby syna: ktoré budovy nakreslí (podklad pre sprity)?

---

## Roadmapa v2: briefy

## [x] R1a: Dvojité „Uvoľni" v hádanke (oprava)
**Cieľ:** Na začiatku hádanky Arrows zaznie veta `st_apron` presne raz. Paľo na tablete pri **každej** hádanke počuje „Uvoľni… Uvoľni cestu" (dvakrát, prvé slovo sa opakuje).

**Súbory:** `src/scenes/Apron.js`, `src/scenes/Airport.js` (r. ~91, prechod do Apron), `src/ui/fx.js` (`go`), `src/systems/audio.js`; podľa príčiny len tie, ktoré treba.

**Zadanie (diagnostika, potom najmenšia oprava):**
- Over v Browser paneli dočasným logom (potom odstráň), koľkokrát sa pri jednom vstupe do hádanky zavolá `Apron.create` a `audio.play('st_apron')`. Podozrenia v poradí: (1) prechod do Apron sa spustí dvakrát (dvojitý `fx.go` po bráne alebo `scene.start` dvakrát) a vzniknú dve prehrávania o pár stoviek ms posunuté; (2) `audio.play` rovnaký kľúč spustí dvakrát (napr. čaká na načítanie a potom prehrá aj z cache); (3) `idleCheck` vystrelí hneď na štarte (napr. `lastAct` z iného času).
- Ak je príčina v kóde, oprav ju. Ak kód volá prehranie raz a raz ho aj spustí, chyba je v nahrávke: napíš to architektovi (pregeneruje `st_apron`, má Paľovo schválenie) a kód nemeň.
- Ak oprava patrí do spoločného kódu (`fx.go`, `audio.play`), ochráň aj ostatné scény (napr. hlas rovnakého kľúča sa nespustí znova, kým ešte hrá).

**Akceptačné kritériá:** pri vstupe do hádanky jedno `create` a jedno spustenie `st_apron`; nápoveda po 8 s nečinnosti hlas zopakuje ako doteraz; ostatné scény (letisko, vzlet, pristátie) majú hlasy bez zmeny; konzola bez chýb.

**Nesmie sa zmeniť:** logika hádanky, levely, poradie scén.

---

## [x] R1b: Let z miesta pristátia
**Cieľ:** Lietadlo štartuje tam, kde naposledy pristálo (SK → GR, potom GR → TR alebo domov). Bratislava je normálny cieľ s pristátím a hlásením počasia. Dĺžka letu, rýchlosť, výplata a hádanky sa počítajú zo vzdialenosti medzi dvoma mestami, nie z ručných trás `bts-x`.

**Rozhodnutie Paľa:** dolet sa meria **od miesta, kde lietadlo stojí**. Bratislava je dosiahnuteľná vždy (syn nikdy neuviazne).

**Súbory:** `data/destinations.json`, `data/flights.json`, `src/systems/data.js` (validácia, `data.flight`), nový `src/systems/routes.js`, `src/systems/save.js`, `src/systems/economy.js`, `src/scenes/Map.js`, scény, ktoré odovzdávajú `to` (Airport, Takeoff, Flight, Touchdown, Landing, Payout; nájdi grepom `args.to`, `data.flight`, `bestStars`), `src/scenes/apron/pick.js`, `data/voice.json`, `docs/AUDIO.md`, `docs/ARCHITECTURE.md` (§3), `sw.js`, docs.

**Zadanie:**
- `destinations.json`: každé mesto dostane `geo: { lat, lon }` (skutočné súradnice letiska alebo mesta, 2 desatinné miesta). Pole `distance` zmaž. `routes.km(a, b)` = haversine, zaokrúhlené na 10 km. Skontroluj, že vzdialenosť z `bts` padne do rovnakého stupňa doletu (1500 / 2000 / 2600) ako dnešné `distance`. Odhad: ber ~550, zur ~650, rim ~780, ams ~980, par ~1090, ath ~1150, lon ~1230, ist ~1240, sto ~1250, fin ~1460, dub ~1680, mad ~1900, lis ~2440. Ak niektoré nesedí, napíš architektovi.
- Počasie patrí cieľu: búrku (`weather` z trasy) a vietor (`wind`) presuň z `flights.json` do destinácie ako `flightWeather` a `wind` (rovnaký tvar, rovnaké mestá: búrka par, lon, dub, ams, sto, fin; vietor dub, mad, lis). Platí pre každý let do toho mesta.
- `flights.json` nový tvar: `{ "base": { obstacles, stars, thinAfterHits, thinFactor }, "byKm": [ { "upTo": 600, "durationSec": 35, "speed": 420, "payMult": 1, "puzzles": ["p1","p3"] }, … ] }`. Stupne nastav tak, aby lety z Bratislavy ostali ako dnes: ≤600 → 35/420/1/[p1,p3]; ≤850 → 40/445/1/[p1,p3]; ≤1150 → 45/480/1,2/[p2,p4]; ≤1450 → 45/500/1,2/[p4,p5]; ≤2000 → 55/550/1,5/[p4,p5,p6,p7]; zvyšok → 65/600/2/[p6,p7,p8]. Posledný stupeň bez `upTo`.
- `routes.flight(from, to)` vráti objekt v tvare, aký dnes dostáva Flight (base + stupeň podľa km + `weather`/`wind` cieľa + `from`, `to`, `km`). `data.flight(to)` nahraď, všetky volania prepíš. Validácia v `data.js`: `geo` povinné, `byKm` zoradené, hádanky existujú, búrka/vietor v destinácii (prenes dnešné kontroly).
- Save v2 (`SAVE_VERSION` 2): `location: "bts"`. Migrácia 1 → 2 doplní `location`, nič iné nemení. `bestStars` ostávajú s kľúčmi `from-to` (staré `bts-x` platia ďalej, nové páry začínajú 0, v `defaults` netreba vopred plniť všetky páry). Pozor: `load` spája s predvolenými hodnotami len plytko.
- Mapa: namiesto konštanty `HOME` platí `save.location`. Pri špendlíku polohy značka „Si tu" (malé lietadlo cez `addPlane`/sprite aktívneho lietadla nad špendlíkom + jemne pulzujúci krúžok, záložný tvar). Ťuk na vlastnú polohu = poskočí ako dnes domov. Otvorené mesto: `id === 'bts'` alebo `km(location, d) <= planeRange`. Pole `unlocked` už o otvorení nerozhoduje (v save ostáva). Zamknutý špendlík sa správa ako dnes (nádrž).
- Do `args` celej slučky pribudne `from` (= poloha pri štarte). `save.location = to` sa zapíše **v Landing pri vstupe** (lietadlo pristálo). Odchod domov ikonou počas letisku alebo letu polohu nemení.
- Pristátie v Bratislave: počasie `sun`, hlas `land_bts` („V Bratislave svieti slnko.", kľúč do `voice.json` + riadok v `AUDIO.md`; mp3 dodá architekt, dovtedy ticho), kvíz sa nespúšťa (dnes `dest.id !== 'bts'`, ponechaj). Kulisy `bts` už existujú.
- `ARCHITECTURE.md` §3: nový tvar `flights.json`, `geo`, `location` v save.

**Akceptačné kritériá:**
- Nová hra začína v Bratislave; lety z Bratislavy majú rovnakú dĺžku, rýchlosť, `payMult` a hádanky ako pred úlohou (v správe tabuľka 13 trás pred / po).
- Po pristátí v Aténach mapa ukáže „Si tu" pri Aténach; otvorené sú mestá do doletu od Atén a Bratislava; let ath → bts prejde celou slučkou (letisko, hádanka, vzlet, let, pristátie bez kvízu, výplata podľa km).
- Reštart (F5) zachová polohu; ikona domov počas letu polohu nezmení.
- Starý save v1 (vlož ručne do localStorage pred načítaním) sa načíta s mincami, upgradmi, rekordmi a `location: "bts"`.
- Búrka aj vietor fungujú pri lete do par/lon/dub aj z iného mesta než Bratislava.

**Nesmie sa zmeniť:** stanice letiska, minihry, ovládanie letu, správanie búrky a vetra, vzorec výplaty (`economy.payout`), hangár, ceny upgradov.

**Plán:** úloha mení dáta aj save, takže najprv plán architektovi.

---

## [x] R2a: Názov krajiny pod vlajkou pri pristátí
**Cieľ:** Pri pristátí sa pod vlajkou ukáže názov krajiny po anglicky a v miestnom jazyku, napr. „Finland / Suomi". Výnimka z pravidla „bez textu" (Paľo schválil).

**Súbory:** `data/destinations.json`, `src/scenes/Landing.js`, `src/systems/data.js`, `sw.js`, docs.

**Zadanie:**
- `destinations.json`: `countryName: { "intl": "Finland", "local": "Suomi" }` pre všetkých 14 miest. Miestny názov v pôvodnom písme (napr. `Greece / Ελλάδα`, `Türkiye`, `Sweden / Sverige`, `Ireland / Éire`). Ak sú oba rovnaké (napr. Spojené kráľovstvo: `United Kingdom`), zobrazí sa raz. Bratislava: `Slovakia / Slovensko`.
- Landing: text pod vlajkou, veľký (≥ 44 px), tmavý s bielym obrysom, objaví sa jemne (fade 300 ms) spolu s vlajkou. Veľkosť, farba a odstup v dátach (`airport.json` → `landing.countryText`).
- Validácia: `countryName.intl` a `.local` povinné.

**Akceptačné kritériá:** všetkých 14 miest má správny názov, text sa nezreže ani pri dlhom názve (`United Kingdom`), kvíz po pristátí funguje ako predtým.

**Nesmie sa zmeniť:** kvíz, hlas pri pristátí, výplata.

---

## [x] R2a2: Názov krajiny ostane do ťuknutia (oprava po R2a)
**Cieľ:** Po správnej vlajke v kvíze ostane zväčšená vlajka s názvom krajiny na obrazovke, kým syn neťukne (nech si názvy prečíta). Dnes sa po `quiz.doneMs` (1,2 s) scéna hneď prepne na výplatu.

**Súbory:** `src/scenes/landing/quiz.js`, `data/economy.json` (`quiz`), `src/systems/data.js` (ak treba), `sw.js`, docs.

**Zadanie:** po správnej odpovedi sa `onDone` nevolá časovačom, ale ťuknutím kamkoľvek (cez `input.js`, nie na ikonu domov). Ťuk je povolený až po poistke `quiz.tapAfterMs: 800` (rýchle dvojťuknutie nesmie hneď odbehnúť). Po `quiz.idleMs` nečinnosti zväčšená vlajka jemne pulzuje ako nápoveda (bez hlasu). Bratislava (bez kvízu) už dnes čaká na ťuk na vlajku, nemení sa. `doneMs` odstráň z dát aj validácie, ak sa už nepoužíva.

**Akceptačné kritériá:** po správnej vlajke sa scéna neprepne sama ani po 30 s; ťuk po 0,8 s prepne na výplatu s `quizFirstTry` ako doteraz; ťuk pred 0,8 s nič neurobí; nesprávna vlajka sa správa ako predtým; ikona domov funguje.

**Nesmie sa zmeniť:** logika kvízu, bonus za prvý pokus, Bratislava.

---

## [x] R2b: Paralaxa pri pristátí
**Cieľ:** Pri pristávaní sa panoráma mesta (skyline) posúva pomalšie ako dráha a stromy, aby scéna pôsobila hlbšie.

**Súbory:** `src/scenes/Touchdown.js`, `src/scenes/touchdown/scenery.js`, `data/airport.json`, `sw.js`, docs.

**Zadanie:** vrstvy kulís dostanú koeficient posunu z dát (`airport.json` → `landing.parallax: { "skyline": 0.35, "trees": 0.7, "tower": 0.7 }`, dráha a svetlá = 1). Skyline musí byť dosť široký (alebo sa zopakuje), aby sa počas dojazdu neodkryl okraj.

**Akceptačné kritériá:** pri dojazde je posun vrstiev viditeľný, okraj skyline sa nikdy neukáže, stojisko a čísla na stojiskách fungujú ako predtým.

**Nesmie sa zmeniť:** priebeh pristátia (brzda, stojisko), kulisy podľa mesta.

---

## [x] R2c: Počasie pri pristávaní
**Cieľ:** Keď v cieli prší, prší aj počas pristávania: tmavšia obloha, sivé mraky, dážď. Zhoduje sa s hlásením („V Londýne prší").

**Súbory:** `src/scenes/Touchdown.js` (prípadne `Landing.js`, ak sa obloha kreslí tam), znovupoužiť dážď z `src/scenes/flight/weather.js` (ak treba, vyčleniť spoločnú časť do `src/ui/rain.js`), `data/airport.json` alebo `data/sprites.json` (`fx`), `sw.js`, docs.

**Zadanie:** podľa `weather` cieľa (`rain`) stmavni oblohu a závoj ako v búrke počas letu, pridaj 3–4 sivé mraky v pozadí a dážď (max ~60 čiarok), slučka `sfx_rain` počas pristátia, pri odchode zo scény ticho. `sun` = bez zmeny.

**Akceptačné kritériá:** Londýn, Paríž, Dublin, Amsterdam, Štokholm, Helsinki pristávajú v daždi; Berlín, Rím, Bratislava bez dažďa; po odchode zo scény žiadna slučka zvuku ani kvapky; plynulosť ako pri búrke v lete.

**Nesmie sa zmeniť:** búrka počas letu, priebeh pristátia.

**STOP po R2c: tablet** (dvojité „Uvoľni", let z miesta pristátia, názvy krajín, paralaxa, dážď pri pristátí).

---

## [x] R2e: Tváre cestujúcich v lete
**Cieľ:** Nárazy do mrakov a vtákov majú viditeľný, mierny vplyv na prepitné. Dnes nemajú žiadny (len zatrasenie a zriedenie po 3 nárazoch). Rozhodnutie Paľa (2026-11-11): rad tvárí cestujúcich počas letu. Mince sa nikdy neodpočítavajú.

**Súbory:** nový `src/scenes/flight/faces.js`, `src/scenes/Flight.js` (napojenie na náraz a na koniec letu), `src/scenes/Payout.js` (ak treba zobraziť), `data/flights.json` (`base.faces`) alebo `data/sprites.json` (`fx.faces`), `src/systems/data.js`, `docs/design-notes.md` (pravidlo prepitného), `sw.js`, docs.

**Zadanie:**
- Hore uprostred HUD rad okrúhlych tvárí kreslených kódom, jedna za každého cestujúceho (`args.passengers`). Pri viac ako 8 sa zmenšia, aby sa zmestili. Na začiatku letu sú všetky usmiate.
- Náraz: najbližšia usmiata tvár sprava zosmutnie (zmena úst + krátke zatrasenie tváre). Ak sú všetky smutné, nič ďalšie.
- Zotavenie: po `recoverSec` (návrh 8 s) bez nárazu sa jedna smutná tvár znova usmeje (s malou iskrou). Opakuje sa, kým nie sú všetky usmiate.
- Koniec letu: počet usmiatych tvárí ide do `args` ako `flightSmiles` a pripočíta sa k `smiles` pre výplatu (`tipPerSmile` sa nemení). Výplata a Payout inak bez zmeny.
- Čísla v dátach: `recoverSec`, veľkosť tváre, rozostup, max veľkosť radu. Nezakryť počítadlo hviezdičiek ani ikonu domov.
- `design-notes.md`: doplniť, že spokojnosť cestujúcich v lete ovplyvňuje len prepitné a nikdy neodpočítava mince.

**Akceptačné kritériá:** let bez nárazu = +N smajlíkov (N = počet cestujúcich); 3 rýchle nárazy = 3 smutné tváre, po ~8 s pokoja sa postupne usmievajú; prepitné na výplate sa zmení presne o počet usmiatych tvárí; zriedenie prekážok po 3 nárazoch funguje ako predtým; búrka a vietor bez zmeny.

**Nesmie sa zmeniť:** pravidlá nárazu a hitbox, hviezdičky, základná výplata, smajlíky z letiska a hádanky.

---

## [x] R3a: Hangár: Motor a pomalší progres
**Cieľ:** Hra vydrží desiatky letov. Nový upgrade Motor (rýchlejší a kratší let), viac stupňov doletu, drahšie upgrady a prísnejšie zarábanie.

**Súbory:** `data/planes.json`, `data/economy.json`, `src/systems/economy.js`, `src/systems/routes.js`, `src/scenes/Hangar.js`, `src/scenes/hangar/upgradePanel.js`, `src/systems/save.js`, `data/voice.json`, `sw.js`, docs.

**Rozhodnutia Paľa (2026-11-11):** tempo ~40 letov, štart doletu 900 km, motor 3 stupne. Výplata (`economy.json`) sa nemení.

**Zadanie:**
- `planes.json` (lietadlo `zelene`):
  - `capacity`: 4 (0) → 6 (200) → 8 (500)
  - `range`: 900 (0) → 1100 (100) → 1300 (200) → 1500 (300) → 2000 (450) → 2600 (650)
  - nové `engine`: `{ value: 1, cost: 0 }` → `{ 0.9, 300 }` → `{ 0.8, 600 }`. Spolu 3300 mincí.
- Motor: `value` násobí `durationSec` letu (v `routes.flight` alebo pri štarte Flight, podľa aktívneho lietadla). Aby počet prekážok a hviezdičiek na let ostal rovnaký, intervaly `every` (prekážky, hviezdy, búrka, vietor) sa vynásobia rovnakým `value` a rýchlosť posunu (`speed`) sa vydelí `value`. Výplata ani `payMult` sa nemenia.
- Save v3 (`SAVE_VERSION` 3), migrácia 2 → 3: `planes[id].engine = 0`; prevod doletu bez straty: starý index 0/1/2 (1500/2000/2600) → nový 3/4/5. Kapacita index ostáva. Nový save začína na 900 km.
- Hangár: tretí upgrade s ikonou motora (kreslená kódom, záložný tvar; sprite neskôr), rovnaké ovládanie ako kapacita a dolet. Zvuk kúpy: existujúci `sfx_upgrade` (bez Magnificu). Ak sa 3 panely nezmestia, uprav rozloženie v `upgradePanel.js`, zásahová plocha ≥ 96 px.
- Mapa: pri 900 km z Bratislavy majú byť otvorené ber (530), zur (650), rim (810), plus Bratislava. Over aj, že kapacita 8 sa zmestí na letisku (check-in, sedadlá) a v tvárach R2e (`maxRow` 8).

**Akceptačné kritériá:** v správe tabuľka: pri priemernej výplate (odhadni z `economy.payout` pre 4/6/8 cestujúcich, typické hviezdy a smajlíky) koľko letov treba na každý upgrade a na všetky (cieľ ~40); starý save v2 s doletom 2000 ostane na 2000 a mince sa nezmenia; motor 0,8 skráti let do Berlína z 35 s na 28 s pri rovnakom počte prekážok; kúpa odpočíta mince raz.

**Nesmie sa zmeniť:** ovládanie hangára, mince sa nikdy neodpočítajú bez kúpy.

---

## [x] R3b: Palivo a tankovanie
**Cieľ:** Lietadlo má nádrž. Let spotrebuje palivo podľa km, tankuje sa za mince. Mapa ukáže, kam sa s aktuálnym palivom dá doletieť.

**Rozhodnutia Paľa (2026-11-11):** tankuje sa ťukom na nádrž na mape; cena 1 minca za 50 km; Bratislava je dosiahnuteľná vždy (aj bez paliva a mincí). Ceny R3a ostávajú, tempo overí na tablete.

**Súbory:** `src/scenes/Map.js` (+ nový `src/scenes/map/fuel.js`, ak Map prerastie), `src/systems/economy.js`, `src/systems/routes.js`, `src/systems/save.js`, `src/scenes/Landing.js`, `src/scenes/Hangar.js` (kúpa doletu), `data/economy.json`, `data/sprites.json` (pozícia a veľkosť nádrže), `data/voice.json`, `docs/AUDIO.md`, `src/systems/data.js`, `sw.js`, docs.

**Zadanie:**
- Nádrž = dolet lietadla (`planeRange`). Save v4: `fuel` (km v nádrži). Migrácia 3 → 4 aj nový save: plná nádrž.
- Spotreba: v `Landing` pri vstupe (tam, kde sa zapisuje `location`) `fuel = max(0, fuel − km(from, to))`.
- Mapa, tri stavy špendlíka: **otvorené** (`km ≤ fuel`, alebo Bratislava, alebo najbližšie mesto od polohy) = ako dnes; **treba natankovať** (`fuel < km ≤ dolet`) = jemne priesvitný špendlík s malou ikonou kvapky/kanistra (kódom); ťuk naň zatrasie a rozbliká nádrž + hlas `st_fuel_need`; **mimo doletu** (`km > dolet`) = ako dnes (zamknuté, ukáže nádrž). Let do Bratislavy alebo do najbližšieho mesta pri nedostatku paliva je zadarmo (palivo klesne na 0, mince sa nemenia).
- Nádrž na mape: vpravo dole, zásahová plocha ≥ 120 px, ikona nádrže (`role('tank')` alebo kódom) so stĺpcom hladiny (plná = zelená, pod 1/3 oranžová). Ťuk = natankovať doplna za `ceil((dolet − fuel) / economy.fuel.kmPerCoin)` mincí. Pri nedostatku mincí natankuje toľko, koľko mince dovolia (aspoň 1 minca = 50 km); pri 0 minciach sa nádrž len zatrasie. Plná nádrž = hlas `st_fuel_full` a nič sa neodpočíta. Animácia: hladina stúpa 0,8 s, mince odletia z počítadla, `sfx_fuel`. Po tankovaní sa stavy špendlíkov hneď prekreslia.
- Hangár: kúpa vyššieho doletu nádrž doplní na nový maximálny objem (darček, nič sa neplatí).
- `economy.json` → `fuel: { "kmPerCoin": 50 }`; pozícia a veľkosť nádrže v `sprites.json`. Validácia v `data.js`.
- Zvuky (kľúče do `voice.json` + `AUDIO.md`, mp3 dodá architekt po schválení dávky Magnific, dovtedy ticho): `st_fuel_need` („Natankuj lietadlo."), `st_fuel_full` („Nádrž je plná."), `sfx_fuel` (čerpanie paliva, 1 s).

**Akceptačné kritériá:** nový save má plnú nádrž 900 km; po lete Bratislava → Berlín (530 km) ostane 370 km a na mape sa zmenia stavy špendlíkov; ťuk na nádrž odpočíta presne `ceil(530/50) = 11` mincí a nádrž je plná; s 0 mincami a prázdnou nádržou sa dá doletieť do Bratislavy a do najbližšieho mesta zadarmo; starý save v3 sa načíta s plnou nádržou, mincami, upgradmi aj polohou; kúpa doletu doplní nádrž.

**Nesmie sa zmeniť:** pravidlo doletu z R1b (Bratislava vždy), ceny upgradov, výplata, let samotný.

**Plán:** mení save, dáta a viac ako 3 súbory, najprv plán architektovi.

**STOP po R3b:** dávka Magnific (2 hlasy + 1 sfx, ~15 kreditov) na schválenie Paľovi, potom tablet.

**STOP po R3b: tablet** (tempo progresu, ceny, tankovanie zrozumiteľné pre syna).

---

## [x] R2d: Noc (schválený nápad 11b)
**Cieľ:** Dlhé lety sú večer alebo v noci: tmavomodrá obloha, hviezdy, svetlá dráhy, svietiace okná mesta. Pri vzlete aj pristátí.

**Rozhodnutia Paľa (2026-11-12):** čas dňa podľa vzdialenosti letu (noc je odmena za dlhé lety); bez nových zvukov a hlasov (žiadny Magnific).

**Súbory:** `data/flights.json` (`byKm[].time`), `data/sprites.json` (`fx.time`), `src/systems/routes.js` (prenesie `time`), nový `src/ui/daytime.js` (farby, závoj, hviezdy na oblohe, okná), `src/scenes/Takeoff.js`, `src/scenes/Flight.js` (+ `flight/shapes.js` pre svetlo na krídle), `src/scenes/Touchdown.js`, `src/scenes/touchdown/scenery.js`, `src/scenes/Landing.js`, `src/systems/data.js`, `sw.js`, docs.

**Zadanie:**
- `byKm[].time`: stupne do 1150 km = `day`, do 1450 a do 2000 km = `dusk`, posledný stupeň = `night`. Bez `time` = `day`. `routes.flight` ho prenesie do objektu letu a ten ide v `args` cez Takeoff → Flight → Touchdown → Landing.
- Priebeh: lietadlo štartuje o stupeň skôr a pristáva v čase trasy. `dusk`: vzlet cez deň, počas letu sa obloha od 30 % do 80 % letu plynulo zmení na západ slnka. `night`: vzlet pri západe slnka, počas letu prechod do noci. Touchdown a Landing majú čas trasy. Letisko (stanice), hádanka a mapa ostávajú cez deň (čitateľnosť miniher).
- `fx.time` v `sprites.json`: pre `day`, `dusk`, `night` farba oblohy (pozadie kamery) a závoj (farba, alfa) nad kulisami; `dusk` teplá oranžovo-ružová, `night` tmavomodrá. Žiadne farby v kóde.
- Noc: hviezdy na oblohe kódom (40–60 malých bodiek ≤ 3 px, jemné blikanie, alfa ≤ 0,7), nesmú sa podobať na zberateľné hviezdičky, tie ostávajú plne viditeľné a nad závojom. Svetlá dráhy pri pristátí svietia od začiatku (`setLit(true)`). Skyline stmavne (tint) a pribudne 10–20 malých teplých okien (žlté obdĺžniky kódom, poloha náhodná so seedom podľa mesta v hornej polovici skyline). Lietadlo v lete aj pri vzlete má blikajúce svetielko na špičke krídla (červené, 1 s cyklus).
- `dusk`: bez hviezd a okien, len farby; svetlá dráhy sa zapnú ako dnes.
- Počasie: ak v cieli prší alebo je búrka, v noci nie sú hviezdy na oblohe; závoj búrky a noci sa nesčítajú do čiernej (použi tmavší z nich, nie súčet), tváre cestujúcich a hviezdičky ostanú čitateľné.

**Akceptačné kritériá:** let Bratislava → Berlín celý cez deň ako dnes (bez zmeny vzhľadu); Bratislava → Londýn (1320 km) pristáva pri západe slnka; Bratislava → Lisabon (2350 km) štartuje pri západe slnka a pristáva v noci s hviezdami, oknami a svietiacimi svetlami dráhy; Londýn v noci/západe s dažďom bez hviezd a stále čitateľný; plynulosť: hviezdy aj okná sú jeden `Graphics` objekt, nie desiatky spritov; po odchode zo scény nič nebeží.

**Nesmie sa zmeniť:** obtiažnosť, počet prekážok, počasie, letisko a minihry, mapa, výplata.

**Plán:** mení dáta a viac ako 3 súbory, najprv plán architektovi.

---

## R3c: Nové lietadlá (= 9a + 9b), rozdelené na R3c1 a R3c2
**Rozhodnutia Paľa (2026-11-12):** obrázky cez Magnific v štýle syna (z kresby zeleného lietadla); modré 1500, červené 3500 mincí; nové lietadlá sú väčšie, s väčším doletom a rýchlejším motorom; upgrady pre každé lietadlo zvlášť.

### [x] R3c1: Aktívne lietadlo v save (= 9a, bez viditeľnej zmeny)
Brief **9a vyššie platí** (activePlane, owned, `economy.activePlane()`, žiadne `planes')[0]` ani natvrdo `zelene` v kóde, boarding sprite z aktívneho lietadla, doplnenie chýbajúcich lietadiel do `save.planes`), s týmito zmenami:
- Save ide na **v5** (dnes v4), migrácia 4 → 5 doplní `activePlane: "zelene"`, `owned: ["zelene"]`.
- Kľúče upgradov sú `capacity`, `range`, `engine` (R3a); poistka v `load` ich už dopĺňa, rozšír ju na všetky lietadlá z `planes.json`.
- Palivo (R3b) ostáva spoločné `save.fuel`; nádrž = dolet **aktívneho** lietadla. Všetky volania `planeRange`, `engineValue`, `fuelInfo`, `pinState` berú aktívne lietadlo.
- Test: dočasne pridaj do `planes.json` druhé lietadlo, over načítanie starého save v4 a prepnutie `activePlane` v konzole (dolet, nádrž, motor, kapacita sa zmenia podľa lietadla), potom ho odober.

### [x] R3c2: Kúpa a výber lietadla v hangári (= 9b)
Brief **9b vyššie platí** (rad miniatúr ≥ 140 px, vlastnené farebné, nevlastnené zašednuté s cenou, kúpa = odpočet raz + výber, upgrady pre vybrané lietadlo, sedadlá pri kapacite nad 8, `checkin.maxTaps: 6`), s týmito číslami namiesto pôvodných:
- `modre` (`cost` 1500): kapacita 6 (0) → 8 (300) → 10 (700); dolet 1500 (0) → 2000 (400) → 2600 (700); motor 0,9 (0) → 0,8 (500).
- `cervene` (`cost` 3500): kapacita 10 (0) → 12 (600) → 14 (1200); dolet 2000 (0) → 2600 (600) → 3200 (1000); motor 0,8 (0) → 0,7 (900).
- `zelene`: `cost` 0, čísla z R3a bez zmeny.
- Kúpa nového lietadla nádrž naplní (nový maximálny objem). Prepnutie na lietadlo s menšou nádržou palivo oreže na jeho maximum, na väčšiu nádrž ho nechá.
- Tváre cestujúcich (R2e) pri 10–14 cestujúcich: zmenšia sa (`maxRow`), nesmú zakryť počítadlo hviezdičiek ani trasu.
- Sprity `plane_modre_*`, `plane_cervene_*` (`side`, `air`, `top`) dodá architekt cez Magnific pred zadaním; do `planes.json`, `sprites.json` a `sw.js` PRECACHE ich zapíše R3c2. Chýbajúci sprite = záložný tvar vo farbe lietadla.

**Akceptačné kritériá:** ako 9b; navyše let s červeným lietadlom (motor 0,7) je hrateľný (prekážky sa dajú obletieť) a nádrž sa správa podľa pravidiel vyššie.

**STOP pred R3c2:** dávka Magnific 6 spritov (zoznam a odhad kreditov architekt pošle Paľovi). **STOP po R3c2: tablet** (ceny lietadiel, rýchlosť červeného, mierka nových lietadiel voči schodom a stojisku).

---

## [x] R4a: Hlásenia v miestnom jazyku pri odlete zo zahraničia
**Cieľ:** Keď lietadlo štartuje zo zahraničia, hlásenia na letisku zaznejú najprv po slovensky a potom v jazyku krajiny (en, de, fr, it, es, pt, nl, sv, el, tr, fi).

**Rozhodnutia Paľa (2026-11-12):** pokyny všetkých 6 staníc aj v miestnom jazyku; rodení hovoriaci (hlas pre každý jazyk vyberie architekt); jeden jazyk na mesto.

**Súbory:** `data/destinations.json` (`lang`), `data/voice.json` (66 nových kľúčov), `src/systems/audio.js` (alebo malý pomocník `src/systems/voiceLocal.js`), miesta, kde stanice púšťajú svoj pokyn (`src/scenes/airport/flow.js`, `security.js`, `Takeoff.js`; nájdi grepom `st_checkin`, `st_bags`, `st_security`, `st_gate`, `st_boarding`, `st_takeoff`), `src/systems/data.js`, `docs/AUDIO.md`, `sw.js`, docs.

**Zadanie:**
- `destinations.json` → `lang`: bts `sk`; lon, dub `en`; ber, zur `de`; par `fr`; rim `it`; mad `es`; lis `pt`; ams `nl`; sto `sv`; ath `el`; ist `tr`; fin `fi`.
- `voice.json`: pre 6 pokynov (`st_checkin`, `st_bags`, `st_security`, `st_gate`, `st_boarding`, `st_takeoff`) × 11 jazykov kľúč `<pokyn>_<lang>` → `voice/<lang>/<pokyn>.mp3`, `text` z tabuľky nižšie. Riadky do `AUDIO.md` (jedna tabuľka na jazyk alebo spoločná). mp3 dodá architekt, chýbajúci súbor = zaznie len slovenská veta.
- Prehrávanie: keď je `save.location` mimo Bratislavy, pri **prvom** pokyne stanice zaznie slovenská veta a hneď po nej (pauza 400 ms, v dátach) veta v jazyku mesta, odkiaľ sa letí (`lang` polohy). Nápoveda po nečinnosti opakuje len slovenskú vetu. Ťuk počas hlásenia nič neblokuje (minihra ide ďalej, cudzia veta môže dohrať). V Bratislave bez zmeny.
- Hlasy sa cachujú ako ostatné kľúče z `voice.json` (over, že `sw.js` berie aj podpriečinky `voice/<lang>/`).

| pokyn | en | de | fr | it | es | pt |
|---|---|---|---|---|---|---|
| checkin | Show your ticket. | Zeig dein Ticket. | Montre ton billet. | Mostra il tuo biglietto. | Enseña tu billete. | Mostra o teu bilhete. |
| bags | Put the suitcases on the belt. | Leg die Koffer auf das Band. | Mets les valises sur le tapis. | Metti le valigie sul nastro. | Pon las maletas en la cinta. | Põe as malas no tapete. |
| security | What doesn't belong on the plane? Put it in the bin. | Was gehört nicht ins Flugzeug? Wirf es in den Korb. | Qu'est-ce qui ne va pas dans l'avion ? Mets-le dans la poubelle. | Cosa non va sull'aereo? Mettilo nel cestino. | ¿Qué no va en el avión? Ponlo en la papelera. | O que não pode ir no avião? Põe no cesto. |
| gate | Open the gate. | Öffne das Tor. | Ouvre la porte. | Apri il cancello. | Abre la puerta. | Abre o portão. |
| boarding | Pull the stairs to the plane. | Zieh die Treppe zum Flugzeug. | Approche l'escalier de l'avion. | Avvicina la scala all'aereo. | Acerca la escalera al avión. | Puxa a escada até ao avião. |
| takeoff | Pull the lever up. | Zieh den Hebel nach oben. | Tire le levier vers le haut. | Tira la leva in alto. | Tira de la palanca hacia arriba. | Puxa a alavanca para cima. |

| pokyn | nl | sv | el | tr | fi |
|---|---|---|---|---|---|
| checkin | Laat je ticket zien. | Visa din biljett. | Δείξε το εισιτήριό σου. | Biletini göster. | Näytä lippusi. |
| bags | Zet de koffers op de band. | Lägg väskorna på bandet. | Βάλε τις βαλίτσες στον ιμάντα. | Bavulları banda koy. | Laita matkalaukut hihnalle. |
| security | Wat hoort niet in het vliegtuig? Gooi het in de bak. | Vad får inte följa med på planet? Lägg det i korgen. | Τι δεν επιτρέπεται στο αεροπλάνο; Βάλ' το στο καλάθι. | Uçağa ne giremez? Onu sepete at. | Mikä ei kuulu lentokoneeseen? Laita se koriin. |
| gate | Open de poort. | Öppna grinden. | Άνοιξε την πύλη. | Kapıyı aç. | Avaa portti. |
| boarding | Trek de trap naar het vliegtuig. | Dra trappan till planet. | Τράβηξε τη σκάλα στο αεροπλάνο. | Merdiveni uçağa çek. | Vedä portaat koneen luo. |
| takeoff | Trek de hendel omhoog. | Dra spaken uppåt. | Τράβηξε τον μοχλό προς τα πάνω. | Kolu yukarı çek. | Vedä vipu ylös. |

**Akceptačné kritériá:** z Bratislavy bez zmeny; z Paríža pri check-ine „Ukáž letenku." a potom „Montre ton billet." (s mp3; bez mp3 len slovensky, bez chyby); nápoveda len slovensky; po odchode zo scény cudzia veta nezačne; všetkých 66 kľúčov v `voice.json` a `AUDIO.md`.

**Nesmie sa zmeniť:** slovenské pokyny, minihry, poradie staníc.

**Plán:** mení dáta a viac ako 3 súbory, najprv plán architektovi.

**Hlasy:** architekt vygeneruje 66 mp3 (Magnific, rodení hovoriaci, ~450–530 kreditov schválených Paľom 2026-11-12) do `assets/audio/voice/<lang>/<pokyn>.mp3`.

---

## R4b: Veľká mapa (Rusko, Ázia, Blízky východ, sever Afriky), rozdelená na R4b1–R4b3
**Rozhodnutia Paľa (2026-11-12):** použije sa existujúca mapa `map_03_europa_azia_afrika` (bez Magnificu na mapu); prepína sa **ikonou glóbusu**; 12 miest: Moskva, Astana (medzipristátie na ceste do Mongolska), Ulanbátar, Káhira, Dubaj, Maskat, Salála (Omán), Tunis, Alžír, Marakéš, Tbilisi, Baku; miestne jazyky v samostatnej úlohe R4b3. Odomknutie: žiadne nové pravidlo, mestá sa dosahujú skokmi podľa doletu od polohy (R1b) a paliva (R3b); s doletom 2000–2600 km je každé mesto dosiahnuteľné cez susedov.

### [x] R4b1: Glóbus, dve mapy a 12 nových miest (so záložnými vlajkami, bez nových hlasov)
**Súbory:** `data/destinations.json`, `data/sprites.json` (pozícia glóbusu, vrstvy máp), `src/scenes/Map.js` (+ nový `src/scenes/map/globe.js`, ak Map prerastie), `src/systems/data.js`, `src/systems/save.js` (len ak treba uložiť zvolenú mapu), `sw.js` (`map_03` do PRECACHE), `docs/ARCHITECTURE.md`, docs.

**Zadanie:**
- Mapy: `europa` = `map_01_europa`, `svet` = `map_03_europa_azia_afrika`. Destinácia dostane `maps: { "europa": {x,y}, "svet": {x,y} }` namiesto `map` + `mapLayer` (prenes dnešné súradnice do `maps.europa`). Európske mestá dostanú aj `maps.svet` (na veľkej mape sú malé, ale klikateľné, aby sa dalo odletieť z Ríma do Tunisu). Nové mestá majú len `maps.svet`.
- Glóbus: ikona kreslená kódom (modrý kruh s pevninou, záložný tvar; sprite neskôr), zásahová plocha ≥ 120 px, miesto, kde nezakryje špendlík ani nádrž/mince/domov na žiadnej z máp (navrhni, napr. dole uprostred). Ťuk = prepne mapu (jemný prechod 300 ms, `sfx` netreba). Mapa sa pri vstupe otvorí tá, na ktorej je poloha lietadla (nové mesto → `svet`, európske → `europa`).
- Na mape `svet` sa kreslia všetky mestá s `maps.svet`; európske menšie (špendlík 60 %), nové v plnej veľkosti. Pravidlá otvorené / treba natankovať / mimo doletu a „Si tu" platia rovnako na oboch mapách.
- 12 miest (`id`, slovenský `name`, `country`, `flag`, `lang`, `geo`, `countryName`, `weather`, `scenery`, `voice`):

| id | názov | krajina | lang | countryName intl / local | weather | skyline |
|---|---|---|---|---|---|---|
| mos | Moskva | ru | ru | Russia / Россия | rain | mrakodrapy |
| ast | Astana | kz | kk | Kazakhstan / Қазақстан | sun | mrakodrapy |
| uln | Ulanbátar | mn | mn | Mongolia / Монгол Улс | sun | pustatina |
| cai | Káhira | eg | ar | Egypt / مصر | sun | pustatina |
| dxb | Dubaj | ae | ar | United Arab Emirates / الإمارات | sun | mrakodrapy |
| mct | Maskat | om | ar | Oman / عُمان | sun | pustatina |
| sll | Salála | om | ar | Oman / عُمان | rain | pustatina |
| tun | Tunis | tn | ar | Tunisia / تونس | sun | historicke |
| alg | Alžír | dz | ar | Algeria / الجزائر | sun | historicke |
| rak | Marakéš | ma | ar | Morocco / المغرب | sun | pustatina |
| tbs | Tbilisi | ge | ka | Georgia / საქართველო | sun | historicke |
| gyd | Baku | az | az | Azerbaijan / Azərbaycan | sun | mrakodrapy |

  Stromy: palmy pre cai, dxb, mct, sll, tun, alg, rak; ihličnaté pre mos, ast, uln; listnaté pre tbs, gyd. Skutočné súradnice letísk do `geo` (2 desatinné). Súradnice na `map_03` (1280×800) odhadni z obrázka (orientačne: Moskva ~455,175; Astana ~590,190; Ulanbátar ~840,215; Tbilisi ~480,250; Baku ~505,255; Káhira ~395,365; Dubaj ~545,385; Maskat ~575,395; Salála ~540,430; Tunis ~300,290; Alžír ~250,285; Marakéš ~150,320) a over screenshotom, že špendlík stojí na správnej krajine.
- Vlajky `flag_ru`, `flag_kz`, `flag_mn`, `flag_eg`, `flag_ae`, `flag_om`, `flag_tn`, `flag_dz`, `flag_ma`, `flag_ge`, `flag_az` zatiaľ nie sú: záložný tvar (obdĺžnik vo farbách vlajky kódom alebo jednofarebný s kódom krajiny bez textu). Kvíz s vlajkami pri nových mestách nesmie spadnúť (ak chýba sprite vlajky, kvíz sa pre to mesto preskočí). Kľúče `dest_<id>`, `land_<id>` do `voice.json` + `AUDIO.md` (texty „Letíme do Moskvy.", „V Moskve prší." atď.), mp3 dodá architekt v R4b2.
- Validácia: `maps` s aspoň jednou mapou, `lang`, `countryName`, `geo` pre všetky mestá.

**Akceptačné kritériá:** európska mapa vyzerá ako dnes (+ glóbus); ťuk na glóbus prepne na veľkú mapu so všetkými mestami; z Ríma je na veľkej mape otvorený Tunis (≈ 600 km) a let Rím → Tunis prejde celou slučkou (pristátie v Tunise s kulisami, bez pádu na chýbajúcej vlajke/hlase); po pristátí v Tunise sa mapa otvorí ako `svet` so „Si tu" pri Tunise; Bratislava je dosiahnuteľná z každého nového mesta; starý save (v5) sa načíta s polohou a palivom.

**Nesmie sa zmeniť:** pravidlá doletu a paliva, európske mestá a ich súradnice na európskej mape, letisko, let, výplata.

**Plán:** mení dáta a viac ako 3 súbory, najprv plán architektovi.

**STOP po R4b1:** dávka Magnific R4b2 na schválenie Paľovi.

### [x] R4b2: Vlajky a hlasy nových miest (architekt + malá Sonnet úloha)
Architekt vygeneruje cez Magnific (po Paľovom schválení): 11 vlajok `flag_<kód>` (štýl synových vlajok, 128×96) a 24 slovenských hlasov `dest_<id>`, `land_<id>` (Katarína, `eleven_v4`). Sonnet ich zapíše do PRECACHE, `CACHE_VERSION` +1, a vráti kvíz s vlajkami pre nové mestá.

### [ ] R4b3: Pokyny staníc v jazykoch nových miest (ako R4a)
6 pokynov × 6 jazykov (ru, kk, mn, ar, ka, az) = 36 hlasov rodených hovoriacich (Magnific po schválení, ~230 kreditov). Kód R4a už pokryje nové jazyky cez `lang`, úloha pridá len kľúče do `voice.json` a riadky do `AUDIO.md` (preklady dodá architekt v briefe).

---

## Opravy po teste v48 na mobile (Paľo, 2026-11-12)
Test: zmena dňa (západ slnka) funguje; počasie v severnej Afrike slnečné (podľa dát). Chyby nižšie.
**Stav (2026-11-12):** R5a hotová (d99fc2a, v49, overená Node testom), R5b hotová (be60129, v50, overená v Browser paneli myšou). Obe čakajú na test na mobile/tablete (R5a s `?debug=audio`). Potom R4b3.

### [x] R5a: Hlasy prestanú hrať po prvom lete (oprava)
**Chyba (mobil, v48):** prvý let prehral slovenské aj cudzie pokyny staníc. Potom už hrali len slovenské pokyny staníc; neprehrávali sa cudzie pokyny ani „Letíme do…" (`dest_*` vo `Flight`). Hlásenia pri pristátí (`land_*`, napr. „V Bratislave svieti slnko.") hrali ďalej.

**Súbory:** `src/systems/audio.js`, `src/systems/voiceLocal.js`, prípadne `sw.js` (fetch), `src/scenes/Flight.js` (r. ~73), `docs/AUDIO.md`.

**Podozrenia architekta (over a oprav všetko, čo platí):**
1. `buffer()` si natrvalo pamätá aj **neúspech** (`bufs[key] = …catch(() => null)`). Jedno zlyhanie fetch/dekódovania (napr. počas sťahovania 66 hlasov service workerom, slabý signál, prerušenie) = kľúč je ticho až do reštartu hry. Oprava: neúspech nekešovať (pri ďalšom `play` skús znova).
2. **Pamäť:** dekódované buffre sa nikdy neuvoľňujú (dnes ~150 hlasov a zvukov; na mobile môže `decodeAudioData` začať zlyhávať). Oprava: hlasy (nie `sfx_*` slučky) držať v malej LRU (napr. 40 posledných), staré vyhodiť; `sfx_*` ponechať.
3. **AudioContext** na mobile môže byť po prepnutí aplikácie / zhasnutí obrazovky `suspended` alebo `interrupted`; `resume()` sa volá, ale `play` sa nečaká. Oprava: pred štartom hlasu počkať na `ctx.resume()` (s časovým limitom), stav `interrupted` riešiť ako `suspended`; ak kontext zlyhá úplne, vytvoriť nový.
4. Over, že sa `dest_*` hlas vo `Flight` volá aj pri lete zo zahraničia (nie len z Bratislavy) a že ho neprebije iný hlas (napr. dohrávajúca cudzia veta `st_takeoff_<lang>` z `Takeoff` – tá nesmie začať po prechode do `Flight`, overiť `alive`/`seq`).
- **Diagnostika na tablete:** `?debug=audio` v adrese zobrazí v rohu malý textový log posledných 8 udalostí zvuku (kľúč, ok / chýba / chyba dekódovania / kontext stav). Bez parametra sa nič nezobrazí. Log je jediná výnimka z pravidla „bez textu" a nie je pre syna. Postup zapíš do `AUDIO.md`.

**Akceptačné kritériá:** v Node teste s mockom: zlyhaný fetch sa pri ďalšom `play` skúsi znova; LRU drží max. N hlasov; `play` po `suspended` kontexte počká na resume. V prehliadači (ak sa dá): 5 letov za sebou (aj zo zahraničia) s `?debug=audio` – každý let prehrá `dest_*`, slovenský aj cudzí pokyn. Žiadny zvuk nehrá po odchode zo scény.

**Nesmie sa zmeniť:** hlasitosti, kanály (hlas preruší hlas, `sfx` nie), pravidlá R4a (nápoveda len slovensky).

### [x] R5b: Veľká mapa sa dá priblížiť a posúvať
**Chyba (mobil, v48):** na veľkej mape (`svet`) sú špendlíky príliš husto, funguje to, ale nie je to prehľadné.

**Rozhodnutie Paľa (2026-11-12):** veľká mapa sa otvorí **priblížená 2×** okolo polohy lietadla a posúva sa **ťahaním jedným prstom** (pravidlo jedného prsta ostáva). Európska mapa bez zmeny.

**Súbory:** `src/scenes/Map.js`, `src/scenes/map/globe.js`, `src/scenes/map/fuel.js` (len ak treba HUD pripnúť), nový `src/scenes/map/pan.js`, `data/sprites.json` (`mapZoom`), `src/systems/input.js` (len ak treba rozlíšiť ťuk a ťah), `sw.js`, docs.

**Zadanie:**
- `sprites.json` → `mapZoom: { "svet": 2 }` (európska mapa 1 = bez zmeny). Pozadie mapy sa zväčší `zoom`-krát, **súradnice** špendlíkov sa násobia `zoom`, ale **veľkosť** špendlíkov ostáva ako dnes (európske mestá na veľkej mape 60 %). Vďaka tomu sú špendlíky na obrazovke 2× ďalej od seba. Nepoužívaj jednoduchý `camera.zoom`, ten by zväčšil aj špendlíky.
- Posun: ťah jedným prstom posúva kameru (`scrollX/Y`), obmedzený na okraje mapy (nikdy nevidno prázdno za mapou). Jemná zotrvačnosť po pustení je voliteľná (max. 300 ms). Ťah nesmie spustiť ťuk na špendlík; ťuk (bez pohybu nad prahom, napr. 12 px) funguje ako dnes.
- Pri otvorení veľkej mapy je kamera vycentrovaná na polohu lietadla („Si tu"), orezaná na okraje.
- HUD (glóbus, nádrž, mince, ikona domov, ak je) ostáva pripnutý k obrazovke (`setScrollFactor(0)`), zásahové plochy sedia aj po posune.
- Zásahové plochy špendlíkov počítaj v súradniciach sveta (po posune kamery), nie obrazovky.

**Akceptačné kritériá:** veľká mapa sa otvorí priblížená okolo polohy; ťah posúva mapu do všetkých strán po okraj; ťuk na špendlík po posune vyberie správne mesto; ťah cez špendlík ho nevyberie; glóbus, nádrž a mince ostávajú na mieste a fungujú; tankovanie a stavy špendlíkov (otvorené / treba natankovať / mimo doletu) ako predtým; európska mapa bez zmeny.

**Nesmie sa zmeniť:** pravidlá doletu a paliva, súradnice miest v dátach (len sa násobia), európska mapa.

**Plán:** mení viac ako 3 súbory, najprv plán architektovi.

---

## Schválené nápady (stručné zadania, plný brief dopíše architekt pred zadaním)
- **11a Prstence na oblohe:** v lete občas veľký dúhový kruh (kreslený kódom). Prelet stredom = 3 hviezdičky naraz + krátke zrýchlenie (2 s). Minúť ho nič nestojí. Počet a rozostup vo `flights.json`.
- **11b Deň, západ slnka, noc:** farba oblohy a závoj podľa trasy (dlhé trasy pristávajú pri západe alebo v noci), v noci svietia okná skyline a svetlá dráhy. Len farby a závoje, nastavenie v dátach trasy.
- **11c Živé letisko:** v pozadí letiska **len občas** vzlietne iné lietadlo (nie vozíky, žiadny ruch). Zmena počasia a prechod do noci po určitom čase hrania nadväzuje na 11b.
- **11d Vlastné sfarbenie lietadla:** v hangári 5 farieb trupu (odtieň cez kód), uložené v save, bez vplyvu na hru.

## Rozhodnutia o návrhoch (Paľo 2026-12-22)
Schválené: N1 Vianoce, N2 testovací robot a testovacia adresa, N3 záloha postupu, N5 pamiatky pri pristátí, N6 zvláštne lety, N9 umývanie a odmrazovanie, N10 riadiaca veža, N11 (len váženie kufrov), N14 budovanie letiska. N13 rodičovský kútik: najprv vysvetliť.
**Zamietnuté, nenavrhovať znova:** N4 pas s pečiatkami, N7 synov hlas ako pilot, N8 lietadlo podľa novej kresby, N12 zaujímavosti o krajinách (aj N11 písmená a počítanie).

Paľove nápady: 3D alebo šikmý pohľad na domovské letisko s otáčaním a približovaním a jeho rozširovanie (parkoviská, terminály, stojiská, dráha, zostupové svetlá, hangáre, hasiči, cisterny, schody, nástupné rukávy, vlastný názov, kapacita, krajina v pozadí, prípadne aktuálne počasie); nové lietadlá od malých po veľké bez synových spritov; ťažšie a pestrejšie vyberanie vecí z kufrov (dnešné syna nudí); čas letu a rýchlosť po pristátí; výber parkovného potiahnutím cez zaparkované autá. Ovládanie dotykom na tablete ostáva. Syna baví: lietanie, letisko a minihry, nakupovanie a lietadlá.
Inšpirácia: https://atenynadtorysou.sk/ (šikmý pohľad kreslený kódom, otáčanie po 90°, počasie z Open-Meteo). Len princíp, nič sa nepreberá.

**Balík 1, strop 500 kreditov:** V1 Vianoce, potom prototyp 3D letiska, testovací robot, záloha postupu.

## [x] V1: Vianoce a zima (balík 1, TERMÍN 24. 12.)
**Cieľ:** Od 1. 12. do 6. 1. hra vyzerá vianočne. Potom sa to samo vypne.

**Súbory:** `data/sprites.json` (`fx.season`), nový `src/ui/season.js` (dátum, sneh), `src/scenes/Airport.js` + `src/scenes/airport/bags.js`/`shapes.js`, `Takeoff.js`, `Touchdown.js`, `Flight.js`, `src/systems/data.js`, `sw.js`, docs.

**Zadanie:**
- `fx.season.xmas`: `from: "12-01"`, `to: "01-06"` (rozsah cez Nový rok), čísla snehu, pozícia stromčeka, podiel darčekov. `season.active()` podľa dátumu zariadenia; `?season=xmas` / `?season=none` na test.
- **Sneh** (jeden `Graphics`, max 60 vločiek, pomalý, bez zvuku) pri vzlete, v lete a pri pristátí. Len v mestách so zemepisnou šírkou aspoň 43° a kde podľa dát neprší (hlas hovorí „prší", dážď ostáva). Pri vzlete rozhoduje mesto odletu, v lete a pri pristátí cieľ. Vločky nesmú pripomínať zberateľné hviezdičky ani ich zakryť. Biely pás na okraji trávy pri dráhe kódom.
- **Stromček** na letisku pri termináli, blikajúce svetielka kódom, nezakrýva stanice ani zásahové plochy.
- **Darčeky:** približne tretina kufrov pri páse vyzerá ako darček s mašľou. Ovládanie, veľkosť, pravidlá a výplata ako pri kufroch.
- Sprity dodá architekt: `env_vianoce_stromcek` (výška 256), `bag_darcek_cerveny`, `bag_darcek_modry` (128). Dovtedy záložný tvar.
**Akceptačné kritériá:** mimo sezóny je hra na pixel rovnaká; 31. 12. aj 6. 1. aktívne, 7. 1. a 30. 11. nie (test v Node); teplé mestá bez snehu; po odchode zo scény nič nebeží.
**Nesmie sa zmeniť:** obtiažnosť, zásahové plochy, výplata, save.

## Balík 1, zvyšok: T1 a T2 (briefy architekta 2026-12-22)
Idú po jednej: **T1a → T1b → T2a → T2b → T2c → T0b**. Od T1b platí pre každú ďalšiu úlohu: pred commitom musí prejsť `node tests/robot/run.mjs` aj `node tests/audio.test.mjs`. Na testovaciu adresu nahráva architekt raz na konci.

## [x] T1a: Testovací robot, jeden celý let
**Cieľ:** Jeden príkaz `node tests/robot/run.mjs` spustí hru v Chrome bez okna, odohrá celý let Bratislava → Londýn ako dieťa (skutočné dotyky) a povie OK alebo kde a prečo sa zasekol.

**Súbory:** nové `tests/robot/` (napr. `cdp.mjs` spojenie s prehliadačom, `run.mjs` server + spustenie + správa, `play.mjs` ako hrať jednotlivé scény), `.gitignore` (výstup robota), docs. **Žiadny súbor hry sa nemení**, `CACHE_VERSION` sa nezvyšuje.

**Zadanie:**
- **Bez závislostí:** žiadny `package.json`, `node_modules`, Playwright. Node 26 má `fetch` aj `WebSocket`, nainštalovaný Chrome (záložne Edge) sa ovláda cez DevTools protokol. Statický server je v robotovi (`node:http`, voľný port).
- **Izolácia:** pri každom behu nový dočasný profil prehliadača (po behu zmazať), `--mute-audio`, okno 1280×800. Robot zatvára len procesy, ktoré sám spustil.
- **Prístup k hre len na čítanie, bez zásahu do hry:** skript vložený pred načítaním stránky (`Page.addScriptToEvaluateOnNewDocument`) obalí `Phaser.Game`, aby si zapamätal inštanciu; moduly sa čítajú cez `import('./src/systems/save.js')` v stránke (tá istá inštancia ako v hre). Číta aktívnu scénu, polohy objektov, správnu odpoveď (stojisko, kvíz, zakázaná vec, riešenie hádanky cez `board.js`).
- **Hranie len skutočnými udalosťami** (`Input.dispatchTouchEvent`, dotykový režim zapnutý) na súradniciach plátna. Nikdy nevolá funkcie scén ani nemení save počas hrania.
- **Rýchlosť:** voľba `--speed=N` zrýchli čas stránky (hodiny, `requestAnimationFrame`, časovače). Predvolené zrýchlenie zvoľ tak, aby beh bol spoľahlivý; `--speed=1` = skutočný čas. `--seed=N` nastaví `Math.random`, seed sa vypíše, aby sa chyba dala zopakovať. `--show` otvorí okno. `--url=…` testuje hotovú adresu namiesto lokálneho servera.
- **Zlyhanie:** strop času na každú scénu; vypíše scénu, čo robot čakal, seed, chyby z konzoly, výnimky, odpovede 404, a uloží snímku obrazovky do `tests/robot/out/` (v `.gitignore`). Návratový kód 1.
- **Kontroly po lete:** mince stúpli presne o výplatu (`economy.payout` z argumentov scény), `location` = `lon`, palivo kleslo o km trasy (min. 0), `bestStars` zapísané, hra je späť na mape, žiadna výnimka ani 404, po návrate na mapu nehrá žiadna slučka.

**Akceptačné kritériá:** 5 behov po sebe s rôznym seedom prejde; jeden beh s `--speed=1` prejde; keď sa zámerne pokazí hra (dočasne, bez commitu), robot skončí s kódom 1 a zrozumiteľnou správou. `git diff` neukazuje žiadny súbor mimo `tests/`, `docs/`, `.gitignore`. Súbory pod 300 riadkov.

## [x] T1b: Robot prejde zvyšok hry a offline
**Cieľ:** Robot pokryje aj časti, ktoré jeden let neprejde, a overí, že hra funguje bez internetu.

**Súbory:** `tests/robot/` (scenáre oddelene, napr. `scenarios.mjs`), `tests/precache.test.mjs`, docs. Súbory hry sa menia len vtedy, keď robot nájde chybu; malú opravu urob a opíš, väčšiu len nahlás architektovi.

**Zadanie:** Scenáre môžu štartovať z pripraveného save (zapísaný do `localStorage` pred načítaním hry), potom sa hrá už len dotykmi. `--only=nazov` spustí jeden.
1. **Zahraničie:** let z Londýna do iného mesta a potom do Bratislavy (cudzie hlásenia, pristátie bez kvízu).
2. **Palivo:** oranžová kvapka → tankovanie na mape → mince ubudli podľa `economy.refuel` → odlet.
3. **Hangár:** kúpa každého druhu upgradu a nového lietadla, prepnutie lietadla; bez mincí sa nekúpi nič.
4. **Veľká mapa:** glóbus, posun prstom, let na mesto, ktoré je len na mape `svet`.
5. **Hádanky a letisko:** všetky levely z `puzzles.json` cez `?scene=Apron&level=…&next=Map`.
6. **Chyby dieťaťa:** zlé ťuky (stojisko, kvíz, kufor mimo pásu), pustenie páky, náhodné ťukanie v každej scéne, domov uprostred letu. Hra sa nesmie zaseknúť.
7. **Vianoce:** jeden let s `?season=xmas` a jeden s `?season=none`.
8. **Starý save:** vzorka save verzie 1 až 4 sa načíta, mince ostanú.
9. **Offline:** service worker sa nainštaluje, potom sa sieť vypne (aj pre service worker), stránka sa načíta znova a prejde celý let.
- `tests/precache.test.mjs`: každý súbor v `PRECACHE` existuje a každý `src/**/*.js`, `data/*.json` a sprite z dát v ňom je.
- **Súbežne:** scenáre sú nezávislé (vlastný prehliadač a profil), bežia naraz. Počet naraz podľa počítača (`--jobs=N`, rozumné predvolené, nech sa počítač nepreťaží a výsledky ostanú spoľahlivé). Dlhý scenár rozdeľ na menšie. Celý beh má trvať približne minútu až dve; čo to naozaj potrebuje dlhšie, zdôvodni. Žiadny scenár sa kvôli rýchlosti nevynechá.
- Na konci tabuľka: scenár, OK / CHYBA, čas.

**Akceptačné kritériá:** `node tests/robot/run.mjs` prejde všetko 3× po sebe, približne do 2 minút na beh, a neostane po ňom žiadny proces ani profil. Nájdené chyby hry sú vypísané v PROGRESS.

## [x] T2a: Rodičovský kútik, záloha a obnova
**Cieľ:** Paľo podrží prst 3 s na počítadle mincí na mape, otvorí sa stránka pre rodiča. Dá sa v nej uložiť postup do súboru a obnoviť ho.

**Súbory:** `src/systems/input.js` (podržanie), `src/scenes/Map.js` (napojenie), nové `src/ui/parent/` (stránka), nový `src/systems/backup.js`, `src/systems/save.js`, `index.html` alebo CSS, `sw.js`, robot, docs. **Plán najprv pošli architektovi.**

**Zadanie:**
- **Podržanie:** `ev.onHoldIn(rect, ms, cb)` v `input.js`. Zruší sa pustením alebo odchodom prsta z plochy (nie drobným chvením). Po otvorení sa už nevyšle ťuk. Krátky ťuk a posun mapy sa nemenia. **Len na mape**, v ostatných scénach nie. Počas držania žiadny nápadný efekt, aby to syna nelákalo. Dĺžka je v dátach.
- **Stránka** je HTML vrstva nad hrou (text je tu v poriadku, je pre dospelého), veľké tlačidlá, slovensky, tlačidlo Späť. Kým je otvorená, hra stojí a nereaguje na dotyk.
- **Uložiť zálohu:** súbor `lietadla-zaloha-RRRR-MM-DD.json` cez Blob a `<a download>`, funguje offline. Obsah `{ app: "lietadla", backupVersion: 1, created, save, extra }`, kde `extra` sú ďalšie kľúče hry zo zoznamu na jednom mieste (`lietadla.settings`, `lietadla.stats`, prídu v T2b a T2c; keď chýbajú, nič sa nedeje). Zobraz dátum poslednej zálohy.
- **Obnoviť zo súboru:** výber súboru → kontrola → súhrn (mince, lietadlá, miesto, dátum zálohy) vedľa dnešného stavu → potvrdenie. Pred prepísaním sa dnešný stav odloží do `lietadla.save.pred-obnovou` a tlačidlo „Vrátiť späť" ho vráti. Po obnove sa mapa načíta nanovo.
- Kontrola ide tou istou cestou ako `load` (migrácie + orezanie; vyčleň spoločnú funkciu, správanie `load` sa nemení). Zlý súbor, cudzí JSON, novší `saveVersion` alebo nezmyselné hodnoty (mince nie sú konečné nezáporné číslo) = zrozumiteľná veta a **dnešný postup ostane nedotknutý**.
- `saveVersion` ostáva 5. Záloha z ostrej adresy sa má dať obnoviť na testovacej.

**Akceptačné kritériá:** Node test zálohy (tam a späť, starý save v1, poškodený súbor, novšia verzia, záporné mince); robot: podržanie 3 s otvorí, 1 s neotvorí, ťuk a posun mapy fungujú, export → zmena → obnova → rovnaký save, Späť vráti hru.
**Nesmie sa zmeniť:** formát save, výplata, ovládanie mapy, ostatné scény.

## [x] T2b: Hlasitosti v rodičovskom kútiku
**Cieľ:** Dva posuvníky: Hlasy a Zvuky (efekty + motor, `sfx_*`). Predvolene 100 % = presne ako dnes.

**Súbory:** nový `src/systems/settings.js` (kľúč `lietadla.settings`), `src/systems/audio.js`, `src/ui/parent/`, `Preload.js`, `tests/audio.test.mjs`, `sw.js`, docs.

**Zadanie:** Dve spoločné zosilnenia v `audio.js` (hlas, sfx) medzi zdrojom a výstupom; vzniknú nanovo aj po `resetCtx`. Zmena platí hneď, aj pre bežiacu slučku. Hlasitosti kľúčov z `voice.json` a `setVolume` slučiek fungujú ďalej (násobia sa). Po pustení posuvníka krátka ukážka (hlas alebo efekt). Uloží sa a platí po reštarte; poškodené nastavenia = predvolené. `audio.init` sa zavolá už v `Preload`, aby zvuky fungovali aj na mape pred prvým letom (dnes tam `st_fuel_need` mlčí).
**Akceptačné kritériá:** audio test rozšírený (0 % = zosilnenie 0, 100 % = bez zmeny, nový kontext zachová nastavenie); robot prejde; nastavenia sú v zálohe z T2a.
**Nesmie sa zmeniť:** poradie, prerušovanie a načítavanie hlasov (oprava R5a).

## [x] T2c: Prestávka a prehľad hrania
**Cieľ:** Paľo vidí, koľko syn hrá, a môže zapnúť pokojnú prestávku po X letoch. Predvolene je **vypnutá**.

**Súbory:** nový `src/systems/stats.js` (kľúč `lietadla.stats`), nová scéna `src/scenes/Rest.js`, `settings.js`, `src/ui/parent/`, `Hangar.js`/`Map.js` (vstup do prestávky), `Payout.js` (započítanie letu), `main.js`, `data/` (čísla), `voice.json`, `sw.js`, robot, docs. **Plán najprv pošli architektovi.**

**Zadanie:**
- **Prehľad:** lety a minúty dnes, za posledných 7 dní (jednoduché stĺpce) a spolu, počet navštívených miest z celkového počtu, „počíta sa od <dátum>". Čas sa ráta len keď je hra viditeľná, zapisuje sa priebežne (najviac raz za 15 s a pri skrytí). Drží sa 60 dní. Deň podľa miestneho času.
- **Prestávka:** v kútiku „po 3 / 5 / 8 letoch / vypnutá" a „na 5 / 10 / 20 minút". Po dolietaní X letov sa pri návrate na mapu (nikdy uprostred slučky, mince sú už pripísané) ukáže pokojná nočná scéna: spiace lietadlo, hviezdy, hlas `st_rest` „Lietadielko si teraz oddýchne. Oddýchni si aj ty." Žiadne odpočítavanie, nič sa nestráca. Po uplynutí svitá a ťukom na lietadlo sa pokračuje.
- Prestávka prežije zatvorenie hry (uložený čas konca). Zmena hodín ju nesmie predĺžiť nad nastavenú dĺžku. Keď sa aspoň takú dobu nehrá, počítadlo letov sa vynuluje samo. Rodič ju skončí podržaním 3 s na rovnakom mieste, kde sú na mape mince.
- `st_rest.mp3` dodá architekt, dovtedy ticho.

**Akceptačné kritériá:** Node testy (dni, polnoc, 60 dní, posun hodín, vynulovanie); robot s prestávkou po 1 lete (nastavenie v `localStorage`): scéna sa ukáže, po obnovení stránky trvá, po uplynutí času pustí ďalej, rodič ju vie zrušiť; s vypnutou prestávkou je hra bez zmeny.
**Nesmie sa zmeniť:** save, výplata, slučka letu.

## [x] T0b: Posúvanie 3D letiska jedným prstom (prototyp)
**Cieľ:** Letisko sa posúva potiahnutím jedného prsta (Paľo po teste na tablete: pri veľkom letisku bude inak navigácia problém).

**Súbory:** `proto3d/src/input.js`, `camera.js`, `play.js`, `proto3d/data/layout.json` (hranice, čísla), `proto3d/index.html`/`style.css` (tlačidlo), `proto3d/sw.js`, docs. Hra mimo `proto3d/` sa nemení.

**Zadanie:**
- Jeden prst posúva: bod pod prstom ostáva pod prstom (rovina zeme), jemné dobehnutie po pustení, cieľ kamery ostáva v hraniciach letiska.
- Dva prsty: priblíženie k miestu medzi prstami a pootočením otáčanie; po zdvihnutí jedného prsta obraz neskočí. Sklon kamery sa nastaví sám podľa priblíženia (zblízka nižšie, zďaleka vyššie), v dnešných medziach.
- Tlačidlo s ikonou otáčania (aspoň 96 px): ťuk pootočí o 45° plynulo. Všetko sa dá jedným prstom.
- Ťuk na lietadlo ho ďalej sleduje (Paľovi sa to páči); posun prstom sledovanie skončí. Zber parkovného potiahnutím, ťuk na stavby a ťuk do trávy (späť na celé letisko) fungujú ako dnes.
**Akceptačné kritériá:** overené v prehliadači skutočnými dotykmi (dá sa použiť `tests/robot/cdp.mjs`): posun, hranice, dva prsty, prechod 2 → 1 prst, zber parkovného, sledovanie a jeho ukončenie; počet vykreslení a trojuholníkov ako predtým.

## [x] P1: Počasie nadväzuje medzi scénami (oprava po teste balíka 1, PRED zverejnením)
**Paľo 2026-12-22 (tablet):** „pristával som v zurichu kde snežilo. v pozadí ale letné stromy." a „pri vzlete na dráhe počasie napríklad prší, po vzlete svieti slnko. počasie musí byť prepojené minimálne medzi vzlet – začiatok letu, a potom koniec letu – pristávací manéver – zobrazenie letiska."

**Príčiny (architekt našiel v kóde v54, nespúšťal hru):**
- Každá scéna si počasie rieši sama: `Takeoff` podľa `from`, `Flight` celý čas podľa `to`. Po vzlete sa teda počasie skokom zmení.
- `Takeoff` nemá dážď vôbec, ani keď v meste odletu prší. Sneh má.
- `Landing` (obrazovka letiska po pristátí) pozná len `sun`/`rain`, sneh nie. Pozadie `bg_pristatie_den` má namaľované slnko a zelenú trávu, takže slnko svieti aj v daždi, pri snehu a v noci.
- `Touchdown` pri snehu: zelená zem s bielym pásom, stromy sú letné (`env_strom_listnaty` má kvety).
- Hlas `land_zur` hovorí „V Zürichu svieti slnko.", aj keď sneží. Rovnako bts, ber, ast, uln (to sú všetky mestá, kde v sezóne sneží).

**Cieľ:** Jedno miesto rozhodne, aké je v meste počasie, a všetky scény sa pýtajú sem.

**Súbory:** nový `src/systems/weather.js`; `Takeoff.js`, `Flight.js`, `flight/weather.js`, `Touchdown.js`, `touchdown/rain.js`, `touchdown/scenery.js`, `Landing.js`, `ui/snow.js`, `ui/season.js`; nový súbor na kreslenie zimných stromov a pozadia; `data/sprites.json` (čísla), `data/voice.json`, `sw.js`, `tests/`, docs. Mení viac ako 3 súbory: **najprv plán architektovi.**

**Zadanie:**
- `weather.at(cityId)` → `'sun' | 'rain' | 'snow'` (sneh = `season.snowIn`, inak `destinations.weather`). Žiadna scéna sa už nepýta na `dest.weather` ani `snowIn` priamo.
- **Vzlet:** počasie mesta odletu, vrátane dažďa (závoj, kvapky, `sfx_rain`; ako pri pristátí).
- **Let:** prvý snímok = počasie odletu v plnej sile, bez skoku oproti vzletu. Potom plynulo ustúpi (návrh 15–35 % letu) a počasie cieľa plynulo nabehne (dnešné `stormFrom`, sneh rovnako), takže na konci letu je v plnej sile. Rovnaké počasie na oboch koncoch = bez prerušenia. Čísla v dátach.
- **Obtiažnosť sa nemení:** búrkové mraky a zákaz vtákov riadi ďalej len `flightWeather` cieľa. Dážď z odletu je iba obraz a zvuk.
- **Pristátie:** pri snehu zasnežená zem a zimné stromy (kreslené kódom), v panoráme žiadna letná zeleň, zasnežené strechy ak to pôjde jednoducho.
- **Landing:** rovnaké počasie a čas dňa ako pristátie. Dážď = sivá obloha bez slnka, sneh = zasnežená zem, padajúci sneh, bez slnka, noc = bez slnka. Pozadie pre tieto prípady kresliť kódom v rozložení dnešného obrázka. Slnečný deň môže zatiaľ ostať ako je.
- **Ďalší odlet z toho istého mesta (`Airport`):** pozadie je vonku (obloha, stojisko). Paľo ho v minime nemenoval. Ak to pôjde lacno, rovnaké počasie aj tu; inak nechať na prerobenie odbavenia kódom a napísať to.
- **Žiadne nové obrázky** (smer: hra kódom).
- **Hlasy:** nové kľúče `land_<id>_snow` pre bts, ber, zur, ast, uln („V Zürichu sneží." …), hrajú namiesto `land_<id>`, keď sneží; platí aj v kvíze. mp3 generuje architekt pred zadaním (Katarína, `eleven_v4`, spolu ~30 kreditov, v strope balíka 1).

**Akceptačné kritériá:**
- Robot: nový scenár na trasách sneh → slnko, slnko → sneh, dážď → slnko, dážď → dážď. Koniec vzletu = začiatok letu, koniec letu = pristátie = Landing.
- Snímky všetkých štyroch scén pre dážď, sneh a noc pozrie architekt.
- Mimo sezóny a za slnečného dňa je hra na pohľad rovnaká. Po odchode zo scény nič nehrá ani nebeží.
- Celý robot a všetky `tests/*.test.mjs` OK, súbory pod 300 riadkov, vyššia `CACHE_VERSION`.

**Nesmie sa zmeniť:** obtiažnosť, výplata, save, dátumy sezóny, vietor.

**Doplnenie architekta (2026-12-22, platí prednostne):**
- **Hlasy sú hotové:** `assets/audio/voice/sk/land_{bts,ber,zur,ast,uln}_snow.mp3`. Treba `voice.json` a PRECACHE.
- **Obraz oddeliť od obtiažnosti:** v `flight/weather.js` jedno `t` riadi závoj, kvapky, zvuk, `spawner.setStorm` aj `sky.setK`. `setStorm` musí dostávať presne tie isté hodnoty ako dnes (cieľ, `stormFrom`, `rampSec`). Obraz a zvuk majú vlastnú silu.
- **Sila počasia ako čistá funkcia** (bez Phaseru, Node test): z počasia odletu, cieľa a priebehu letu 0..1 vráti silu dažďa a snehu 0..1. Rovnaké počasie na oboch koncoch = stále 1. Sneh v cieli nabieha od čísla v dátach (návrh 0,55, ako búrka).
- **`addSnow` dostane silu** (dnes je len všetko alebo nič). `scene.snow` nechaj, číta ho scenár `vianoce-ano`.
- **Jeden kresliaci kód na dážď** pre vzlet, let, pristátie a Landing, nie štyri kópie.
- **Trasy v robotovi navyše:** sneh → dážď a dážď → sneh (bts → lon je v decembri najčastejší prvý let). Snehové scenáre potrebujú `season: 'xmas'`.
- **Snímky:** robot uloží PNG do `tests/robot/out/` pre Takeoff, začiatok a koniec Flight, Touchdown a Landing: dážď, sneh, noc (nad 2000 km), sneh v noci (uln, kulisa `pustatina`), slnko bez sezóny.
- **`Airport` a `Apron` nemeň**, čaká ich prerobenie odbavenia kódom. Zapíš to do PROGRESS.
- **Prvý riadok `Landing.create`** (palivo, poloha, save) nechaj presne tak.

## Balík 2 v 3D (schválený 2026-12-22, prehľad a rozhodnutia v `docs/PLAN-3D.md`)

## [x] D1a: 3D základ v hre a letisko ako domov
**Cieľ:** Hra sa po načítaní otvorí na 3D letisku z prototypu. Stojí na ňom synovo lietadlo, ťuk naň otvorí mapu a ďalej je všetko ako dnes. Najmenší kúsok, ktorý ukáže, či 3D v hre funguje na tablete.

**Súbory:** `proto3d/src/*` a `proto3d/data/*` (zdroj), nové `src/three/`, nová scéna `src/scenes/Port.js` (kľúč `Port`), `Preload.js`, `Map.js`, `Hangar.js`, `Rest.js`, `ui/home.js`, `main.js`, `index.html`, `data/`, `sw.js`, `tests/`, docs. **Najprv plán architektovi.**

**Zadanie:**
- **Kód prototypu je v repozitári len raz.** Navrhni, ako moduly presunúť, aby ich používala hra a testovacia stránka `proto3d/` ostala funkčná, kým ju architekt nezruší. Nič z prototypu sa nesmie stratiť (parkovisko, stavby, let okolo letiska prídu v balíku 3).
- **Spolužitie s Phaserom:** navrhni a zdôvodni (vlastné plátno pod alebo namiesto Phaseru). Naraz kreslí len jeden z nich. Pri odchode z letiska sa 3D zastaví a po návrate pokračuje bez opätovného stavania scény. Prechody bez bliknutia a bez únikov pamäte.
- **Lietadlo:** aktívne lietadlo zo save. `zelene` → `vrabcek`, `modre` → `lastovicka`, `cervene` → `albatros`, priradenie a náter v dátach, náter podľa farby lietadla v hre. Po kúpe alebo prepnutí v hangári stojí na letisku nové.
- **Ovládanie:** jeden prst posúva, dva približujú a otáčajú, tlačidlo otáčania, ťuk do trávy = celé letisko (ako v prototype). **Ťuk na lietadlo:** kamera sa k nemu plynulo priblíži (asi 1 s) a otvorí sa mapa. **Ťuk na hangár:** hangár. Ostatné budovy len nadskočia.
- **Začína malé:** bez rukáva, druhého parkoviska a približovacích svetiel. Stavebné miesta, zbieranie mincí a pohyblivé mince sa v D1a **neukazujú** (nesmú sľubovať mince, ktoré neprídu). Premávka na ceste ostáva.
- **Cesty v hre:** štart, ikona domov, koniec prestávky a odchod z hangára vedú na letisko. Mapa dostane návrat na letisko. Rodičovský kútik ostáva na mape. Prestávka má prednosť ako dnes.
- **HUD na letisku:** počet mincí a tlačidlo otáčania, kreslené kódom, zásahová plocha aspoň 96 px.
- **Hlas:** `st_home` („Ťukni na lietadlo a poletíme.") raz pri prvom otvorení po štarte a potom po nečinnosti (číslo v dátach, návrh 12 s, nie dokola bez prestávky). mp3 je hotové.
- **Výkon:** automatické zníženie rozlíšenia z `perf.js` ostáva a pridá sa ďalší stupeň (menej stromov, bez tieňov), keď to nestačí. `?fps=1` ukáže meranie aj v hre. Menej trojuholníkov a vykreslení ako prototyp (62 553 / 32).
- **Poistka:** keď WebGL nejde alebo sa stratí, hra otvorí mapu ako dnes. Hra sa nikdy nesmie zaseknúť na 3D.
- **Offline:** `vendor/three/` a nové súbory v PRECACHE, `CACHE_VERSION` v56.

**Akceptačné kritériá:**
- Robot: nový hráč pre `Port` (skutočný dotyk na lietadlo), scenáre začínajú na letisku. Nový scenár: 10× letisko → mapa → letisko bez rastu počtu textúr a geometrií, hangár → prepnutie lietadla → správny typ na letisku, strata WebGL → mapa. Celý robot vrátane `offline` a všetky `tests/*.test.mjs` OK.
- Naraz beží len jedna kresliaca slučka. Otvorenie letiska po prvom načítaní do 1 s na PC.
- Snímky letiska so všetkými troma lietadlami, celé a zblízka.
- Súbory pod 300 riadkov, čísla a farby v `data/`.

**Nesmie sa zmeniť:** save, ceny, výplata, dolet, obtiažnosť, ostatné scény okrem ciest vyššie. Žiadne nové obrázky.

## [x] D1c: Rozrobené odbavenie a terminál
**Cieľ (Paľo 2026-12-22):** Ťuk na lietadlo → mapa → destinácia → odbavenie. Keď hráč z odbavenia odíde na letisko, nad terminálom je ikona cestujúcich a ťuk na terminál ho vráti tam, kde skončil.

**Súbory:** nový `src/systems/pending.js` (vzor `rest.js`), `Airport.js`, `airport/flow.js`, `airport/*.js` (len konečný vzhľad hotovej stanice), `Apron.js`, `Takeoff.js`, `Port.js`, `three/play.js`, nová ikona nad terminálom, `data/port/game.json`, `sw.js`, testy, docs. **Najprv plán architektovi.**

**Zadanie:**
- **Pamäť:** vlastný kľúč `lietadla.pending` = `{ version, from, to, plane, capacity, done, smiles }`, prežije zatvorenie hry. Nie je v hlavnom save ani v zálohe. Rešpektuje `save.writesLocked()`.
- **Kedy sa zapisuje:** pri vstupe do odbavenia a po každej hotovej stanici. **Kedy sa maže:** pri štarte `Takeoff`. Odchod z hádanky (`Apron`) rozrobený let nechá: ťuk na terminál vedie rovno do nej.
- **Platnosť:** neplatný záznam sa potichu zahodí: iné miesto (`save.location`), iné lietadlo alebo kapacita, neznáma destinácia, destinácia práve nie je otvorená (dolet, palivo), poškodené dáta. Obnova zálohy ho zmaže.
- **Pokračovanie:** hotové stanice svietia a vyzerajú ako dokončené (letenky, kufre preč, schody pri lietadle), rozrobená stanica začne od začiatku, úsmevy za hotové stanice ostanú a nedajú sa získať dvakrát.
- **Mapa:** výber destinácie začne nové odbavenie a starý záznam nahradí. Výber tej istej destinácie pokračuje v rozrobenom.
- **Ťuk na terminál:** platný záznam → odbavenie (alebo hádanka). Bez záznamu → mapa, rovnako ako lietadlo. Terminál pri ťuku poskočí ako dnes.
- **Ikona:** cestujúci s kufrom v bielej bubline so šípkou k terminálu, kreslená kódom, jemne sa hojdá, veľkosť na obrazovke stála (aspoň 96 px), pri posune kamery ostáva nad terminálom, ťuk na ňu = ťuk na terminál. Nezakrýva lietadlo ani mince. Farby, veľkosť a výška v dátach.
- **Hlas:** nový kľúč netreba. Keď je let rozrobený, `st_home` sa neozýva (posielal by na lietadlo).

**Akceptačné kritériá:**
- Robot: odchod po každej stanici → ikona → ťuk na terminál → pokračuje správna stanica → výplata rovnaká ako bez prerušenia. Zatvorenie a otvorenie hry uprostred. Iná destinácia, prepnutie lietadla a kúpa sedadiel záznam zahodia. Bez záznamu terminál → mapa. Bez 3D hra funguje ako dnes.
- **Robot na adrese s cache:** do `tests/robot/cdp.mjs` pridaj `--disable-features=BackForwardCache`. Bez toho `letisko --url=…` na testovacej adrese padá: po simulovanom dvojprstovom geste a obnovení stránky prehliadač neposiela dotyky (rovnako na prázdnej stránke, nie je to chyba hry).
- Unit test `pending` (platnosť, poškodené dáta, zámok zápisu). Celý robot a všetky testy OK. Snímky ikony na celom letisku a zblízka.

**Nesmie sa zmeniť:** save, ceny, výplata, pravidlá staníc. `CACHE_VERSION` v57.

## [x] D2a: Vlajky kódom a bezpečná aktualizácia
**Cieľ:** Všetky vlajky v hre kreslí kód podľa dát, bez obrázkov. Opraví to aj 5 vlajok s priehľadnými miestami (eg, fi, ge, om, tn). K tomu malá oprava aktualizácie, bez ktorej sa balík nesmie zverejniť.

**Súbory:** nové `data/flags.json`, `src/ui/flagShape.js` (alebo nový modul), `Preload.js`, `systems/sprites.js`, `systems/data.js`, `Map.js`, `Landing.js`, `landing/quiz.js`, `hangar/upgradePanel.js`, `sw.js`, testy, docs. **Najprv plán architektovi.**

**Zadanie, vlajky:**
- Kresba každej vlajky je v dátach (pásy, kríže, kruhy, hviezdy, polmesiac, mnohouholníky, zložitejšie znaky ako cesty). Nová krajina = len nový záznam.
- Návrh architekta: pri štarte sa z dát vyrobia textúry pod **dnešnými kľúčmi** `flag_xx`, aby mapa, kvíz aj hangár fungovali bez zmeny pravidiel.
- **Správnosť je dôležitejšia než detail:** dieťa sa vlajky učí. Farby, poradie pásov a poloha znaku podľa oficiálnej predlohy, zložité znaky (sk, es, pt, eg, kz, mn, om) zjednodušené, ale rozoznateľné. Jednotný pomer strán, švajčiarska štvorcová so zachovaným krížom v strede.
- **Vzhľad:** čistá vlajka s jemným zvlnením a tieňom v štýle 3D letiska, na mape s tyčkou. Biela plocha je naozaj biela a oddelená od pozadia.
- Všetkých 26 destinácií aj krajiny bez destinácie, ktoré dnes obrázok majú (at, cz, hu, no, pl). `flagFallback` a obrázky vlajok z hry aj z PRECACHE preč. Kresby zmaž z `assets/` len vtedy, keď ich nič nepoužíva; ostávajú v histórii gitu.

**Zadanie, aktualizácia** (architekt overil simuláciou 2026-12-22):
- Ostrá adresa posiela `Cache-Control: max-age=600`. Inštalácia v `sw.js` berie súbory cez cache prehliadača, takže nová verzia môže uložiť staré súbory a hra ostane stará až do ďalšej verzie. Sťahuj ich v `addAll` aj v hlasoch s obídením tejto cache (`cache: 'no-cache'` alebo `'reload'`).
- Test: server s `max-age=600`, stará verzia → nová verzia hneď po nej → pri druhom otvorení beží nová. Uložený postup ostane.

**Akceptačné kritériá:**
- Prehľadová snímka všetkých vlajok s kódmi krajín, veľké aj v najmenšej veľkosti (34 px v hangári). Sonnet si každú porovná s oficiálnou predlohou a rozdiely vypíše.
- Kvíz, mapa a hangár v robotovi OK, každá destinácia má vlajku (Node test). Žiadny priehľadný bod vnútri vlajky.
- Štart hry na PC najviac o 100 ms dlhší. Celý robot a všetky testy OK. `CACHE_VERSION` v58.

**Nesmie sa zmeniť:** pravidlá kvízu, výplata, save.

## [x] D2b: Tlačidlá a ikony kódom
**Hotové (2026-12-23):** `data/icons.json` + `ui/layers.js`, `iconPaint.js`, `icons.js`; CACHE_VERSION v59. Podrobnosti v `docs/PROGRESS.md`. Na tablete neotestované.

**Cieľ:** Všetky tlačidlá, ikony a počítadlá v hre vyzerajú ako na 3D letisku (krémový podklad, oblé tvary, mäkký tieň, pokojné farby) a kreslí ich kód podľa dát, bez obrázkov.

**Súbory:** nové `data/icons.json`, `src/ui/flagPaint.js` (vrstvy spoločné s vlajkami, prípadne vyčleniť spoločný modul), `src/ui/home.js`, `coins.js`, `airportButton.js`, `portOverlay.js`, `map/globe.js`, `map/fuel.js`, `Map.js`, `hangar/upgradePanel.js`, `airport/shapes.js` (letenka, smajlík), `flight/shapes.js` (hviezdy), `data/sprites.json`, `sw.js`, testy, docs. **Najprv plán architektovi.**

**Zadanie:**
- **Jeden štýl v dátach:** farby podkladu, obrysu, textu, tieňa a zaoblenie na jednom mieste. Zmena farby v dátach zmení všetky tlačidlá aj HUD na 3D letisku (dnes má vlastné farby v `data/port/game.json`).
- **Kódom:** domov, minca a počítadlo mincí, hviezda, hviezda v lete, smajlík, letenka, špendlík mapy, sedadlo, nádrž so stavom paliva, motor, glóbus, tlačidlo letiska, rám panelov upgradu.
- **Rovnaké počítadlo mincí** na 3D letisku aj v ostatných scénach (tvar, miesto, písmo). Podržanie pre rodičovský kútik ostáva na tom istom mieste.
- **Domov** má ukazovať letisko (tam teraz vedie), nie dom. Návrh architekta: rovnaký obrázok ako tlačidlo letiska na mape.
- **Hangár:** panely upgradu v novom štýle a **farebné**, vlajky v pravých farbách. Bez mincí ostáva panel vyblednutý. Sivý štýl `haze.hangarUi` vznikol v novembri pre príliš farebné kresby, už netreba.
- **Špendlík:** pokojnejšia farba, hrot presne na súradnici ako dnes, stavy (otvorený, treba palivo, zamknutý) rozoznateľné aj bez farby.
- Zásahové plochy nesmú byť menšie ako dnes, tlačidlá aspoň 96 px.
- Obrázky, ktoré už nič nepoužíva, preč z `assets/` aj PRECACHE.

**Nerobiť:** páku plynu (balík 5), kôš a predmety röntgenu (D4), ľudí, kufre, budovy a pozadia (D3, D5), mapu (balík 4).

**Akceptačné kritériá:**
- Prehľadová snímka všetkých ikon v skutočnej veľkosti a snímky každej scény, kde sa menia (mapa, odbavenie, let, výplata, hangár, letisko).
- Zmena jednej farby v dátach sa prejaví všade (test).
- Štart hry na PC najviac o 100 ms dlhší, mapa bez viditeľného zaseknutia.
- Celý robot a všetky testy OK. `CACHE_VERSION` v59.

**Nesmie sa zmeniť:** rozmiestnenie prvkov okrem uvedeného, pravidlá, ceny, save, výplata, 3D scéna letiska.

## [x] D1b: Letisko mesta, v ktorom syn stojí
**Cieľ:** Po pristátí stojí lietadlo na letisku cieľa, nie doma. Syn to spozná na prvý pohľad podľa veľkej vlajky, okolia a počasia.

**Súbory:** `src/scenes/Port.js`, `src/systems/port3d.js`, `portData.js`, `src/three/` (`world.js`, `scenery.js`, `terrain.js`, `nature.js`, `day.js`, nový modul pre vlajku a pre dážď so snehom), nové `data/port/places.json`, `data/destinations.json` (len odkaz na typ okolia), `sw.js`, testy, docs. **Najprv plán architektovi.**

**Zadanie:**
- **Mesto:** `save.location`. Platí pri štarte hry, po výplate aj po návrate z mapy či hangára.
- **Vlajka krajiny** na vysokom stožiari pri termináli, vlaje, kreslí ju `src/ui/flagPaint.js` z `data/flags.json` (bez druhej kresby). Čitateľná z domáceho pohľadu, nezakrýva lietadlo, ikonu nad terminálom ani tlačidlá.
- **Typy okolia v dátach** (`places.json`): farby zeme, kopcov a políčok, výška hôr, jazero alebo more, druhy a hustota stromov, farby domov, výškové budovy v pozadí. Návrh: mierne (Bratislava ako dnes, Berlín, Paríž, Londýn, Dublin, Amsterdam), hory (Zürich, Tbilisi), sever (Štokholm, Helsinki, Moskva), stredomorie (Rím, Madrid, Lisabon, Atény, Istanbul, Tunis, Alžír, Baku), púšť (Káhira, Dubaj, Maskat, Marakéš), zelené trópy (Salála), step (Astana, Ulanbátar). Mesto môže typ doplniť vlastnými hodnotami (mrakodrapy v Dubaji, Moskve, Madride, Astane, Baku).
- **Nové mesto = len dáta.** Neznámy alebo chýbajúci typ použije mierne okolie a test dát to nahlási.
- **Počasie** z `systems/weather.js` → `at(mesto)`, rovnaké ako pri pristátí: slnko, dážď (kvapky, sivšie svetlo, mokrý odlesk stačí náznakom), sneh (biela zem, strechy a stromy, vločky). Dážď a sneh nesmú zhoršiť čitateľnosť lietadla.
- **Bratislava** bez snehu a dažďa vyzerá presne ako dnes.
- **Letisko samo** (dráha, stojisko, terminál, veža, hangár, parkovisko) má všade rovnaké rozloženie, hangár funguje aj v cudzine ako dnes.
- **Zmena mesta** sa deje za oponou. Starý svet sa uvoľní z pamäte, po 10 zmenách nesmie pribúdať pamäť grafiky.

**Akceptačné kritériá:**
- Snímky domáceho pohľadu: Bratislava (slnko aj sneh), Londýn, Zürich, Štokholm, Rím, Káhira, Dubaj, Salála, Ulanbátar. Každý typ sa dá na prvý pohľad odlíšiť.
- **Výkon:** v žiadnom meste viac vykreslení ani trojuholníkov než dnes v Bratislave + 10 %, dážď a sneh vrátane. Postavenie iného mesta zmerané na PC, cieľ do 1 s, počas neho ukazovateľ alebo opona, nie zamrznutý obraz s otvorenou scénou.
- Let Bratislava → Londýn → Paríž: letisko, vlajka a počasie sedia po každom pristátí aj po obnovení stránky. Rozrobené odbavenie (D1c) funguje v každom meste.
- Hra bez 3D (`?3d=0` alebo výpadok) funguje ako dnes. Offline funguje.
- Celý robot a všetky testy OK, nový scenár `letisko-mesta`. `CACHE_VERSION` v60.

**Nesmie sa zmeniť:** pravidlá, ceny, save, výplata, ovládanie kamery, 2D pristátie, striedanie dňa a večera na letisku, prototyp `proto3d/` musí ďalej bežať.

**Nerobiť:** pamiatky miest (balík 5), glóbus (G1), skutočný deň a noc podľa času (neskôr), nové hlasy.

## [x] G1: 3D glóbus namiesto mapy
**Cieľ:** Po ťuknutí na lietadlo sa otvorí zemeguľa v štýle 3D letiska. Syn ju prstom otáča a približuje a ľahko trafí aj mestá blízko seba (Omán, Dubaj). Smer a rozhodnutia Paľa: `docs/PLAN-3D.md`, „Glóbus a medzipristátie".

**Súbory:** nová scéna `src/scenes/Globe.js`, `src/three/globe/*`, `src/systems/port3d.js`, `data/globe/*.json` (vzhľad, medze, obrysy), `tools/` (prevod obrysov), prechody v `src/scenes/Port.js`, `sw.js`, testy, robot, docs. `src/scenes/Map.js` ostáva ako náhrada bez 3D. **Najprv plán architektovi.**

**Dáta:** Paľo 2026-12-23 potvrdil stiahnutie jediného súboru `ne_50m_land.geojson` (Natural Earth, voľné dielo, 1,6 MB) z `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_land.geojson`. Ulož ho mimo projektu, do hry daj len zjednodušený výsledok (cieľ do 150 kB). Nič iné nesťahuj.

**Zadanie:**
- **Zemeguľa:** pevniny z obrysov, plôšky a farby ako na letisku (zelená, piesok púští, biele póly a hory), more, jemná atmosféra, mraky len ak neprekážajú čitateľnosti. Pevniny musia byť spoznateľné (Taliansko, Škandinávia, Arábia). Kaspické more pri Baku nesmie chýbať. Celý svet, nie len dnešné mestá.
- **Jeden grafický kontext:** použi plátno a vykresľovač letiska (`port3d`), nie druhý. Letisko sa počas glóbusu nekreslí a nestavia nanovo. Strata grafiky na glóbuse vedie na plochú mapu, hra nesmie zamrznúť.
- **Otvorenie:** nad miestom, kde stojí lietadlo, v priblížení, kde je vidieť okolité ciele. Prechod za oponou ako dnes.
- **Ovládanie:** jeden prst otáča, dva prsty približujú, dvojťuk priblíži, zotrvačnosť jemná. Sever ostáva hore. Medze otáčania a zoomu v dátach, aby sa syn nestratil nad prázdnym oceánom.
- **Mestá z `geo`:** kde je miesto, vlajka na špendlíku (`flagPaint`), inak menšia vlajka a pri oddialení bodka. Značky majú stálu veľkosť na obrazovke, na odvrátenej strane sa skryjú. Ťuk na zhluk priblíži tak, aby sa mestá rozdelili, nikdy nevyberie náhodné. Plocha na ťuk aspoň 48 px (cieľ 72 px).
- **Stavy ako dnes:** voľné, treba natankovať (kvapka, nádrž zabliká, hlas), zamknuté (zámok, nádrž), „tu stojíš" s lietadlom. Pravidlá len z `economy.pinState`.
- **HUD ako dnes:** mince (podržanie = rodičovský kútik), nádrž s tankovaním, tlačidlo letisko. Vzhľad z `data/icons.json`. Prepínač máp na glóbuse nie je.
- **Výber:** ťuk na voľné mesto pokračuje ako dnes na odbavenie, rozrobené odbavenie do toho istého cieľa pokračuje. Trasa a potvrdenie prídu v G2, priprav na ne miesto v kóde, nič viac.
- **Osvetlenie** rob tak, aby sa neskôr dala pridať nočná strana. Teraz je celý glóbus denný.
- **Bez 3D** (Three sa nenačíta alebo je pokazené) funguje dnešná plochá mapa.

**Akceptačné kritériá:**
- Snímky: otvorenie nad Bratislavou, celá zemeguľa, Omán a Dubaj po priblížení, Londýn a Paríž, stavy treba natankovať a zamknuté, najviac vľavo a vpravo po medzu.
- Všetkých 26 miest sa dá vybrať prstom (robot), pri najväčšom priblížení sa žiadne dve plochy na ťuk neprekrývajú. Poloha mesta na glóbuse sedí s `geo` (Node test), nové mesto = len záznam v dátach.
- **Výkon:** vykreslení najviac 22, trojuholníkov najviac 62 tis. Otvorenie glóbusu na PC do 300 ms okrem opony, prvé postavenie do 1 s za oponou. Po 10 prechodoch letisko ↔ glóbus nepribúda pamäť grafiky.
- Prestávka, rodičovský kútik, tankovanie, rozrobené odbavenie a obnovenie stránky fungujú ako dnes. Offline funguje.
- Všetky testy a celý robot OK, scenáre prejdú cez glóbus, plochá mapa ostane pokrytá v `bez-3d`. Nový scenár `globus`. `CACHE_VERSION` v61, súbory pod 300 riadkov.

**Nesmie sa zmeniť:** pravidlá, ceny, dolet, save, výplata, letisko, prototyp `proto3d/` musí ďalej bežať.

**Nerobiť:** trasa letu a potvrdenie (G2), medzipristátie (G3), deň a noc, nové destinácie, názvy a vyfarbenie štátov, nové hlasy.

**Doplnok (Paľo 2026-12-23, po tom, čo videl glóbus): približné hranice štátov pri priblížení.** [x] Hotové, samostatný commit (spolu s vlajkami voľných miest pri otvorení a prirodzenejšími horami).
- Dáta: `ne_50m_admin_0_boundary_lines_land.geojson` (Natural Earth, 0,76 MB, voľné dielo), stiahnuť mimo projektu; `tools/` z neho spraví zjednodušený súbor v `data/globe/` (do 60 kB), zjednodušenie podobné pobrežiu, aby čiary končili na brehu.
- Čiary tesne nad pevninou, bez preblikávania, na odvrátenej strane skryté, najviac jedno vykreslenie navyše; rozpočet 22 vykreslení a 62 tis. trojuholníkov platí.
- Pri celej guli žiadne, potom sa plynulo objavia; hranica a farba v `data/globe/view.json`. Pri otvorení nad mestom (`zoom.open` 1350) jemne viditeľné, pri najväčšom priblížení dobre čitateľné. Svetlá jemná čiara čitateľná na zelenej, piesku aj ľade, nesúperí s vlajkami, stavmi miest ani s budúcou trasou (G2); na hustom displeji viditeľná (prípadne tenký pás).
- Sporné, neurčité a kontrolné línie sa nekreslia; Krym bez čiary medzi ním a Ukrajinou (overiť a vypísať, čo sa vynechalo).
- Chýbajúci alebo pokazený súbor hraníc: glóbus funguje bez nich, chyba len v konzole.
- Overenie: snímky `globus-hranice-*.png` (celá guľa, Bratislava, Slovensko so susedmi, Arábia, Ukrajina s Krymom), Node test (veľkosť, hranice Slovenska v dátach), celý robot a všetky testy.

## [x] G2: Trasa letu a potvrdenie na glóbuse
**Cieľ:** Syn ťukne na mesto a na zemeguli uvidí, kadiaľ poletí. Až veľké tlačidlo let potvrdí, dovtedy si to môže rozmyslieť. Rozhodnutia: `docs/PLAN-3D.md`, „Glóbus a medzipristátie". **Najprv plán architektovi.** Model: Opus odporúča architekt, **spustiť až po Paľovom schválení**.

**Súbory:** `src/scenes/Globe.js` (vstup je `pick()` → `choose(d)`), `src/three/globe/*` (nový súbor na trasu, výpočty do `math.js`), `src/ui/globe/*`, `data/globe/view.json`, `data/icons.json`, `sw.js`, testy, robot, docs.

**Zadanie:**
- **Prvý ťuk na voľné mesto** ho vyberie: z letiska, kde stojí lietadlo, sa k nemu nakreslí oblúk nad zemeguľou (najkratšia cesta po guli), zaznie `dest_*` („Letíme do Londýna.") a objaví sa veľké tlačidlo. Na odbavenie sa ešte nejde.
- **Pohľad** sa plynulo nastaví tak, aby bolo vidno štart, cieľ aj celý oblúk a nezakrýval ich HUD ani tlačidlo. Štart a cieľ majú pri tom vždy aspoň malú vlajku, ostatné mestá nech nerušia.
- **Potvrdenie:** veľké okrúhle tlačidlo dole v strede (aspoň 120 herných px, ikona lietadla kódom do `data/icons.json`, jemné pulzovanie, bez textu). Až ono volá dnešné pokračovanie v `choose` vrátane rozrobeného odbavenia.
- **Rozmyslenie:** ťuk inam výber zruší (oblúk aj tlačidlo zmiznú). Ťuk na iné voľné mesto vyberie to. Ťuk na mesto, ktoré treba natankovať alebo je zamknuté, výber zruší a zachová sa ako dnes. Opakovaný ťuk na vybraté mesto nič nepotvrdí, aby dvojťuk neodštartoval let. Otáčanie, zoom ani tankovanie výber nerušia.
- **Pripravené na G3:** trasa je zoznam miest `[štart, …zastávky, cieľ]` a kreslí sa po úsekoch. V G2 má vždy dve miesta. Nič viac z G3 nerobiť.
- Farba, hrúbka, výška oblúka a časy v `data/globe/view.json`. Oblúk sa musí líšiť od hraníc štátov a byť čitateľný na mori, zelenej, piesku aj ľade.

**Akceptačné kritériá:**
- Snímky `globus-trasa-*.png`: krátka (Bratislava–Zürich), stredná (Bratislava–Londýn), najdlhšia dnes možná, cez púšť, po zrušení, tablet na šírku aj vyššie okno.
- Node test: konce oblúka sedia s `geo`, pre všetky dvojice miest v dolete sú pri vybratí oba konce na obrazovke mimo HUD a tlačidla (aj 1280×800 a vyššie okno).
- Robot: výber, potvrdenie, zrušenie, prepnutie na iné mesto, dvojťuk nepotvrdí, tankovanie počas výberu, rodičovský kútik a prestávka počas výberu, rozrobené odbavenie. Spoločný pomocník robota na výber cieľa ide cez potvrdenie; plochá mapa (`bez-3d`) ostáva na jeden ťuk.
- Najviac 2 vykreslenia navyše, strop 22 vykreslení a 62 tis. trojuholníkov. Po 10 výberoch nepribúda pamäť grafiky.
- Všetky testy a celý robot OK, dlhé behy len s pevným limitom. `CACHE_VERSION` +1, súbory pod 300 riadkov, vzhľad v `data/`.

**Hlas:** `dest_bts` („Letíme do Bratislavy.") má hotovú nahrávku `assets/audio/voice/sk/dest_bts.mp3` (2026-12-23) a `destinations.json` na ňu už odkazuje, treba ju len doplniť do `data/voice.json`. Tým zaznie aj na začiatku letu domov (`Flight.js` hrá `dest.voice`), to je v poriadku. Ak hlas chýba, výber funguje potichu. Pri prepnutí mesta sa predchádzajúci hlas zastaví.

**Nesmie sa zmeniť:** pravidlá, ceny, dolet, save, výplata, letisko, plochá mapa, `proto3d/`.

**Nerobiť:** medzipristátie (G3), dĺžka letu v číslach, deň a noc, nové destinácie.

## [x] G3: Medzipristátie
**Cieľ:** Syn si na glóbuse vyberie aj mesto, ktoré je ďalej než dolet. Hra navrhne cestu so zastávkou, na nej natankuje a letí ďalej. Rozhodnutia: `docs/PLAN-3D.md`, „Glóbus a medzipristátie". **Najprv plán architektovi** (mení save a výplatu). Model: Opus odporúča architekt, **spustiť až po Paľovom schválení**.

**Súbory:** `src/systems/routes.js` (hľadanie trasy), `economy.js`, `pending.js`, `save.js`, `backup.js`, `src/scenes/Globe.js` a `globe/selection.js`, `Port.js`, `Payout.js`, `Flight.js` a prechody po pristátí, `data/economy.json`, `sw.js`, testy, robot, docs.

**Zadanie:**
- **Trasa:** mesto mimo doletu sa dá vybrať, ak k nemu vedie cesta cez iné mestá v dolete. Vyberie sa najmenej zastávok, z nich najkratšia. Najviac 2 zastávky, číslo v dátach. Platia dnešné pravidlá dosiahnuteľnosti (Bratislava a najbližšie mesto vždy). Výpočet nesmie rátať s pevným počtom miest.
- **Glóbus:** trasa sa kreslí po úsekoch (G2 je na to pripravená), zastávky majú vlajku. Potvrdenie ako v G2. Mesto bez trasy sa správa ako dnes zamknuté. Mesto, na ktoré stačí dolet, sa letí priamo, aj keď treba natankovať.
- **Palivo na prvý úsek:** keď nestačí, správa sa ako dnešné „treba natankovať".
- **Úsek = skutočný let** s pristátím, počasím a vlajkou zastávky. Odbavenie je len na začiatku, cestujúci ostanú sedieť.
- **Na zastávke:** lietadlo stojí na 3D letisku mesta. Je jasné bez čítania, že treba natankovať a letieť ďalej (ikona, veľké tlačidlo ako v G2). Keď mince nestačia na palivo pre ďalší úsek, natankuje sa zadarmo, aby cesta neuviazla.
- **Odmena:** za každý úsek podľa dnešných pravidiel, nič sa nezdvojí ani nestratí. Návrh, kedy sa vypláca (po úseku alebo na konci), patrí do plánu.
- **Prerušenie:** rozletená cesta sa uloží a po zatvorení hry sa v nej dá pokračovať (rozšíriť D1c). Dieťa ju môže aj opustiť výberom iného mesta. Starý save a stará záloha sa načítajú bez straty, poškodený záznam cesty sa zahodí.
- **Prestávka z rodičovského kútika** na zastávke cestu nezruší. Počet letov v štatistike navrhni v pláne.
- Bez 3D (plochá mapa): cesty so zastávkou sa neponúkajú, rozletená cesta sa dá dokončiť po úsekoch.

**Akceptačné kritériá:**
- Node test: pre všetky dvojice miest a doletové stupne je trasa platná, s najmenej zastávkami a najkratšia (porovnať s hrubou silou). Z Bratislavy pri 2 600 km je dosiahnuteľných všetkých 25 miest najviac s 2 zastávkami, pri 900 km ich 14 dosiahnuteľných nie je (10 vôbec, 4 by potrebovali viac než 2 zastávky).
- Node test: migrácia save, záloha a obnova s rozletenou cestou, výplata za úseky.
- Robot: cesta s 1 a 2 zastávkami, zatvorenie hry na zastávke aj počas úseku, 0 mincí na zastávke, opustenie cesty, prestávka na zastávke, bez 3D.
- Snímky trasy s 1 a 2 zastávkami a letiska zastávky.
- Rozpočet kreslenia ako v G2. Všetky testy a celý robot OK, dlhé behy len s pevným limitom. `CACHE_VERSION` +1, súbory pod 300 riadkov, čísla v `data/`.

**Hlasy:** plán vymenuje nové vety (napríklad „Tu natankujeme."). Vyrobí ich architekt v rámci stropu, bez nich musí všetko fungovať potichu.

**Nesmie sa zmeniť:** ceny, dolet, výplata a priebeh priamych letov, odbavenie, `proto3d/`.

**Nerobiť:** dĺžka a rýchlosť letu, deň a noc, nové destinácie, ručný výber zastávky.

## [x] Z2: Výplata priameho letu sa nestratí (hotovo, v66)
**Problém** (zistené pri G3, bolo tak aj predtým): `Landing` pri vstupe zapíše polohu a uberie palivo, ale mince sa zapíšu až v `Payout`. Keď dieťa na pristátí ťukne na domov alebo sa hra zavrie, mince, hviezdičky aj let v štatistike sú preč. Paľo opravu schválil 2026-12-23, model Sonnet.

**Riešenie (schválené architektom):** priamy let ide tou istou cestou ako úsek cesty v `src/systems/trip.js`: pristátie jedným zápisom zmení polohu, palivo a založí `due`, výplata ho cez `settle` vyplatí práve raz. Tvar `due`, kontrola `cleanDue` a `SAVE_VERSION` 6 sa nemenia. Rozletená cesta s inou polohou sa zahodí v tom istom zápise ako pristátie (dnes `moved()`).

**Akceptačné kritériá:**
- Ikona domov alebo zatvorenie hry na pristátí: pri najbližšom otvorení letiska, glóbusu alebo mapy sa najprv ukáže výplata, mince, rekord, štatistika a počítadlo prestávky sa zapíšu práve raz. Bez bonusu za kvíz, ak ho dieťa nestihlo.
- Opakovaný vstup do `Landing` alebo `Payout` pre ten istý let nič nepridá ani neuberie.
- Dohraný priamy let: výška výplaty (aj s bonusom za kvíz), palivo, poloha, rekord, počet letov a cesta do hangára sú rovnaké ako vo v65.
- Medzipristátia (G3) sa nezmenia. Let bez platnej trasy (otvorenie scény z URL na skúšku) nespadne.
- Node testy v `tests/trip.test.mjs`, scenár robota s ikonou domov a so zatvorením hry na pristátí priameho letu (s 3D aj bez neho), celý robot.
- `CACHE_VERSION` +1, súbory pod 300 riadkov, PROGRESS a ARCHITECTURE.

**Nerobiť:** zavretie hry počas letu alebo dosadania, ceny, nové hlasy, vzhľad.

## [x] D3: 3D odbavovacia hala, check-in a kufre (hotovo, v67, len s ?hala=1)
**Cieľ:** Odbavenie začne v 3D hale: hračkárski cestujúci, pri každom lete iní, dostanú letenky a syn potiahne ich kufre na pás. Pravidlá sú rovnaké ako dnes. Rozhodnutia Paľa: `docs/PLAN-3D.md`, „Nové odbavenie D3 až D5". Model Sonnet. **Najprv plán architektovi** (mení záznam rozrobeného letu a viac súborov).

**Prepínač:** hala sa použije len s `?hala=1` v adrese, inak sa hra správa a vyzerá presne ako vo v66. Moduly haly sa bez prepínača vôbec nenačítajú (štart sa nesmie predĺžiť).

**Súbory:** nová scéna `src/scenes/Hall.js`, `src/scenes/hall/*` (stanice), `src/systems/hall.js` (prepínač, načítanie a kontrola dát), `src/three/hall/*` (hala, ľudia, kufre, kamera), `src/ui/hall/*` (vrstva na dotyk, domov), `data/hall/*.json`, `src/scenes/airport/departure.js`, `src/systems/pending.js`, `src/main.js`, `sw.js`, testy, robot, docs. Vzor, ako kresliť druhú scénu tým istým vykresľovačom: `src/scenes/Globe.js` + `src/systems/globe.js` + `src/three/globe/view.js`.

**Zadanie, napojenie:**
- `Hall` odohrá stanice `checkin` a `bags`, po každej zapíše záznam (`pending`) a po druhej prejde do starého `Airport`, ktorý už dnes vie pokračovať od prvej nehotovej stanice (`runFlow` → `done`, `FINISHED`). Over to v pláne, druhú cestu nevymýšľaj. Rozhodnutie „hala alebo staré odbavenie" je na jednom mieste (`departure.js`), počíta sa z toho, ktorá stanica je na rade; D4 a D5 len pridajú stanice.
- Neplatia sa žiadne nové pravidlá: `trip.due()` → `Payout` hneď na začiatku, potvrdený iný cieľ zahodí cestu ako dnes (`openRecord` v `Airport.js`, spoločná funkcia, nie kópia), po `checkin.maxTaps` ťukoch dostanú letenky ostatní sami, úsmev = 1 za kufor na páse (`ctx.smiles`), počet cestujúcich podľa kapacity.
- **Bez 3D**, pri strate grafiky (aj uprostred stanice), pokazených alebo chýbajúcich dátach haly: staré `Airport` s tým istým letom, od prvej nehotovej stanice. Hra nesmie zamrznúť.
- **Rovnakí ľudia po návrate:** vzhľad cestujúcich a kufrov sa počíta zo semienka, ktoré sa uloží do `lietadla.pending` ako nové voliteľné pole. `pending.valid` skladá záznam zo známych polí, preto ho treba doplniť aj tam a do `tests/pending.test.mjs`; starý záznam bez poľa ostáva platný, nezmyselná hodnota poľa záznam nezahodí. `save` a `SAVE_VERSION` sa nemenia. Tí istí ľudia sa použijú aj v D4 a D5.

**Zadanie, vzhľad:**
- Štýl a farby 3D letiska (`data/port/palette.json`): krémové steny, tyrkys, oranžová, plôšky. Hala je vnútro terminálu, všeobecná pre každé mesto: podlaha, zadná stena s oknami, pult check-inu, pás s batožinou miznúci v stene, náznak ďalšej časti haly. Žiadne texty.
- **Cestujúci:** figúrky s väčšou hlavou a jednoduchou tvárou (oči, ústa). Skladajú sa z dát: dospelí a deti, výška, odtieň pleti, účesy a farby vlasov vrátane šedivých, brada, okuliare, čiapka alebo šiltovka, tričko, bunda, šaty, nohavice, sukňa, farby. V jednom lete nesmú byť dvaja rovnakí. Pred kufrom pokojná tvár, po odovzdaní úsmev a poskočenie; smajlík ako dnes (`data/icons.json`).
- **Kufre:** kufor na kolieskach, klasický kufor, batoh, športová taška, detský kufrík; veľkosti a farby v dátach. Kufor stojí pri svojom majiteľovi od začiatku.
- **Vianoce** (`ui/season.js`): darčeky medzi kuframi v rovnakom pomere ako dnes a stromček v hale, mimo sezóny nič.
- **Pohyb:** jemné dýchanie a pohupovanie, pri ťuku podskok a letenka v ruke. Po check-ine ľudia s kuframi prejdú k pásu a kamera ide s nimi, spolu najviac asi 2 s, potom sa hneď dá hrať.
- **Kamera:** pevný pohľad stanice v dátach, plynulý prechod. Celá stanica musí byť vidno pri 4 aj 14 cestujúcich, na 1280×800, na širšom aj vyššom okne, a nesmie ju zakrývať tlačidlo domov.

**Zadanie, ovládanie a zvuk:**
- Jeden prst, druhý prst a dlaň sa ignorujú (pravidlá ako `src/systems/input.js`: posun do 12 px je ťuk). Plocha na ťuk a chytenie aspoň 96 herných px, pri prekryve vyhráva najbližší stred, hotoví cestujúci a kufre sa preskočia.
- Kufor ide pod prstom po rovine, nezapadá do podlahy ani pultu. Nad pásom sa dá jasne pustiť (pás sa zvýrazní, plocha s rezervou). Pustený inde sa vráti k majiteľovi. Pás sa hýbe, kufor po ňom odíde do steny.
- Hlasy `st_checkin`, `st_bags` cez `voiceLocal.playStation` (aj miestny jazyk). Slučky `sfx_airport` a `sfx_belt` sa pri každom odchode zo scény zastavia. Žiadne nové hlasy.
- Domov vedie na letisko, záznam ostane a ikona nad terminálom funguje ako dnes.

**Na čo si dať pozor:**
- Jeden grafický kontext: plátno a vykresľovač letiska (`port3d`), svet letiska je `locked` a nekreslí sa. Opona skôr ako plátno.
- `worldMat` a `glossMat` majú spoločné `uniforms.night`, ktoré mení deň na letisku. Hala musí byť stále svetlá a po návrate musí letisko vyzerať rovnako.
- 14 ľudí a 14 kufrov ako samostatné siete rozpočet prekročí. Použi inštancie alebo spojenú geometriu, tiene stačia mäkké kruhy. Úsporný stupeň kvality (`world.lite`) rešpektuj.
- `src/three/util.js` → `rand()` je spoločný rad letiska (stromy, autá), nepoužívaj ho; hala má vlastný generátor zo semienka.

**Akceptačné kritériá:**
- **Výkon:** najviac 20 vykreslení a 56 tis. trojuholníkov so 14 cestujúcimi vrátane Vianoc. Prvé postavenie na PC do 1 s za oponou, ďalšie do 300 ms. Po 10 návštevách nepribúda pamäť grafiky (`renderer.info.memory`).
- **Snímky** `hala-*.png` (len s `ROBOT_SHOTS=1`): check-in so 4 a 14 cestujúcimi, kufre so 4 a 14, ťahanie nad pásom, Vianoce, širšie a vyššie okno, prehľad aspoň 24 cestujúcich a všetkých druhov kufrov. Session si ich sama pozrie a opraví, čo nesedí (prenikanie častí, vlasy cez čiapku, nečitateľná tvár).
- **Node test** `tests/hall.test.mjs`: kontrola dát, rovnaké semienko = rovnakí ľudia, rôzne semienka = iní, žiadni dvaja rovnakí v lete (500 semienok, 4 až 14), všetky plochy na ťuk vo voľnej ploche obrazovky pri každej kapacite a troch pomeroch strán, prepínač vypnutý = `Airport`.
- **Robot** (s `?hala=1`): celý let cez halu s výplatou rovnakou ako bez nej pri rovnakých úsmevoch, najväčšia kapacita, domov uprostred check-inu a po ňom a pokračovanie s rovnakými ľuďmi, zatvorenie hry medzi stanicami, strata grafiky uprostred kufrov, pokazené dáta haly, dlaň a ťuky mimo, pustenie kufra mimo pásu, cesta so zastávkou. Scéna dá robotovi verejné čítanie stavu (stanica, stredy cestujúcich, kufrov a pásu na obrazovke), nie hľadanie podľa textúr.
- Bez prepínača prejde celý dnešný robot bez zmeny scenárov. Všetky `tests/*.test.mjs` a `node proto3d/tests/pan.test.mjs` OK.
- `CACHE_VERSION` v67, nové súbory v PRECACHE, súbory pod 300 riadkov, vzhľad a čísla v `data/`, PROGRESS a ARCHITECTURE (nová časť 14, robot).

**Dlhé behy:** robot má vlastný limit (celý beh 10 minút). Každý príkaz púšťaj s pevným limitom, po ňom ho ukonči a ohlás. `ROBOT_SHOTS=1` nikdy pre celého robota, len s `--only=`. Samostatne zopakuj, keď padne len `prestavka-rodic`, `rozrobene`, `chyby` alebo `aktualizacia` (známe občasné pády).

**Nesmie sa zmeniť:** pravidlá, ceny, výplata, save, staré odbavenie, letisko, glóbus, `proto3d/`.

**Nerobiť:** röntgen (D4), nástup a brána (D5), nové hlasy, obrázky, pohyb ďalších ľudí v pozadí, zverejnenie a push.

## [x] D4: Röntgen nanovo v 3D hale (hotovo, v68, len s ?hala=1)
**Cieľ:** Kontrola kufrov, ktorá nenudí. Kufor prejde röntgenom, na veľkej obrazovke svietia obrysy vecí poukladaných cez seba. Syn ich prstom odsúva, čo do lietadla nepatrí, dá do koša, a kufor pustí zeleným tlačidlom. Rozhodnutia Paľa: `docs/PLAN-3D.md`, „Nové odbavenie D3 až D5". Model Sonnet. **Najprv plán architektovi.**

**Prepínač ostáva:** len s `?hala=1`. Hala odohrá `checkin`, `bags` a `security`, potom prejde do starého `Airport` od `boarding`. Bez prepínača a bez 3D ostáva stará kontrola bez zmeny.

**Súbory:** `src/scenes/hall/xray.js` (stanica) a pomocné moduly, `src/systems/xray.js` (zostavenie úloh, náročnosť, čisté, bez Three a DOM), `src/three/hall/xray*.js` (prístroj, veci), `src/ui/hall/*` (tlačidlá), `data/hall/xray.json` (náročnosť, časy, rozmery), `data/hall/items.json` (veci), `src/systems/hall.js`, `src/scenes/Hall.js`, `data/voice.json`, `sw.js`, testy, robot, docs. `Hall.js` má 235 riadkov: nové veci patria do modulov.

**Priebeh stanice:**
- Kamera sa posunie k röntgenu: tunel s pásom, nad ním alebo za ním veľká obrazovka otočená k hráčovi, vpravo kôš, vedľa stojí majiteľ práve kontrolovaného kufra. Kufrov je `airport.json` → `security.bags` (3) a sú to **skutočné kufre cestujúcich** z check-inu (rovnaký druh a farba). Kufor vojde do tunela, na obrazovke sa rozsvieti obsah, po kontrole vyjde von k majiteľovi.
- **Tri druhy úloh:**
  1. **Nepatrí do lietadla** (hlas `st_security`): zakázané veci potiahnuť do koša, potom zelené tlačidlo.
  2. **Kufor v poriadku** (ten istý hlas ako 1, syn to dopredu nevie): stačí zelené tlačidlo.
  3. **Nájdi stratenú vec** (hlas `find_<vec>`): majiteľ má nad hlavou bublinu s obrázkom veci, syn ju v kufri nájde a potiahne k nemu. Zakázané veci v takom kufri nie sú, zelené tlačidlo sa neukazuje, po nájdení kufor odíde sám.
- **Zelené tlačidlo** (kód, `data/icons.json`, aspoň 120 herných px, bez textu) je pri druhoch 1 a 2 stále viditeľné. Prvý raz v kontrole po chvíli zaznie `st_xray_go`. Keď je kufor čistý, na ľahkých úrovniach tlačidlo jemne pulzuje; na ťažších nie, aby nič neprezradilo. Po správnom pustení `st_xray_ok` a úsmev majiteľa.
- **Chyba** je povolená vec v koši, zlá vec podaná majiteľovi alebo zelené tlačidlo, kým je v kufri zakázaná vec. Vec sa vráti (tlačidlo a obrazovka sa mierne zatrasú), nič sa nestratí, žiadny strašidelný zvuk ani červený krik. Kufor bez chyby = 1 úsmev ako dnes, spolu najviac 3 (`pending.maxSmiles` sa nemení). Použitie pomoci úsmev neberie.

**Ovládanie vecí:**
- Prst berie **vrchnú** vec pod sebou podľa jej tvaru alebo tesnej plochy, nie najbližší stred; keď pod prstom nič nie je, najbližšiu v dosahu 96 px. Chytená vec ide navrch.
- Pustená inde na obrazovke tam **ostane** (tak sa odsúva), mimo obrazovky sa vráti na jej okraj. Žiadna vec sa nesmie dostať tam, kde sa nedá chytiť.
- **Odmena za zdvihnutie:** v röntgene je vec len priesvitný farebný obrys, v ruke sa zmení na farebný 3D predmet a po položení späť na obrys. Hneď je jasné, čo to je.

**Veci:** asi 20, skladané z geometrie (`three/geo.js`), popis a farby v dátach.
- Zakázané (8): veľká fľaša s vodou, športová fľaša, nožnice, príbor, kladivo, skrutkovač, veľký šampón, pílka. Žiadne zbrane, zápalky ani nič strašidelné.
- Povolené (12): macko, kniha, autíčko, lopta, topánka, slúchadlá, okuliare, fotoaparát (týchto 8 sa dá hľadať, hlasy existujú), tričko, čiapka, jablko, dáždnik.
- **Čitateľnosť je najdôležitejšia:** každú vec musí 6-ročný spoznať podľa obrysu v skutočnej veľkosti. Pridaj vnútorné čiary (oči macka, chrbát knihy, kolesá). Podobné dvojice (fľaša a šampón, topánka a čiapka) nech sa líšia. Návrh architekta na röntgen: svetlá obrazovka a farby, ktoré sa pri prekrytí stmavia; ak sa to nedá čítať, navrhni v pláne iné.

**Náročnosť podľa počtu letov:**
- Nové počítadlo dokončených kontrol v prehľade hrania (`systems/stats.js`, teda aj v zálohe), začína od nuly, lebo hra je pre syna nová. Starý prehľad aj stará záloha sa načítajú bez straty. V rodičovskom kútiku ho netreba ukázať.
- Úrovne sú tabuľka v dátach. Návrh: od 0 letov 4 až 5 vecí, malé prekrytie, 1 zakázaná; od 3 pribudne kufor v poriadku; od 6 nájdi stratenú vec; od 10 6 vecí; od 20 7 vecí a 1 až 2 zakázané; od 30 8 vecí, väčšie prekrytie, podobné veci spolu; od 40 najviac 9 vecí a 1 až 3 zakázané. Ďalej už nerastie.
- **Vždy riešiteľné:** žiadna zakázaná ani hľadaná vec nie je úplne zakrytá tak, že by sa nedala odkryť, a na začiatku z nej vidno aspoň kúsok (hodnota v dátach). Prvý kufor letu je vždy druh 1, dva kufre v poriadku nejdú po sebe, hľadanie najviac raz za let a asi v každom druhom lete.
- Úloha vzniká zo semienka letu a poradia kufra: po odchode a návrate je rovnaká. Ďalší let má iné veci a iné rozloženie.

**Pomoc (nápad Paľa):**
- Po dlhšom čase pri jednom kufri (návrh 25 s) alebo po 2 chybách sa ukáže tlačidlo s lampou a zaznie `st_xray_help`. Čas beží len pri viditeľnej hre, nie počas hlasu ani animácie.
- Ťuk na lampu zakrúžkuje, čo treba odstrániť (všetky zakázané), pri druhu 3 hľadanú vec, pri druhu 2 zelené tlačidlo. Krúžok sa hýbe s vecou a ostane, kým nie je hotovo.
- Bez ťuknutia sa nič neprezrádza: dnešné automatické poskočenie zakázanej veci po 8 s v novej kontrole nie je, po nečinnosti sa len zopakuje hlas.

**Hlasy** (nahrávky sú v `assets/audio/voice/sk/`, doplň do `data/voice.json` a tabuľky v `docs/AUDIO.md`): `st_xray_go` „Ak je všetko v poriadku, ťukni na zelené tlačidlo.", `st_xray_ok` „Výborne, kufor môže letieť.", `st_xray_help` „Ťukni na lampu, pomôžem ti.", `find_macko`, `find_kniha`, `find_auticko`, `find_lopta`, `find_topanka`, `find_sluchadla`, `find_okuliare`, `find_fotoaparat` („Nájdi macka." atď.). `st_security` sa hrá cez `voiceLocal.playStation` len pri začiatku stanice. Hlasy sa nesmú skákať do reči.

**Drobnosti z D3, sprav cestou:** kufor chytený počas návratu k majiteľovi (do 250 ms po pustení) má zastaviť bežiacu animáciu návratu.

**Akceptačné kritériá:**
- **Snímky** (len s `ROBOT_SHOTS=1`): `rontgen-veci.png` (všetky veci, obrys aj farebná podoba, v skutočnej veľkosti s menami), každý druh úlohy, najľahšia a najťažšia úroveň, vec v ruke nad ostatnými, pomoc s krúžkami, širšie a vyššie okno, 4 aj 14 cestujúcich. Session si ich pozrie a nečitateľné veci opraví.
- **Node test:** aspoň 2 000 náhodných úloh na každej úrovni spĺňa pravidlá vyššie (počty, viditeľnosť, riešiteľnosť, poradie druhov, rovnaké semienko = rovnaká úloha), všetky plochy sú na obrazovke pri troch pomeroch strán, kôš, tlačidlá, majiteľ a domov sa neprekrývajú, prehľad hrania so starými dátami.
- **Robot:** let cez všetky tri druhy, chyba každého druhu bez úsmevu a s pokračovaním, pomoc po čase aj po chybách, odsunutie veci a chytenie spodnej, odchod domov uprostred kontroly a rovnaká úloha po návrate, strata grafiky, pokazené dáta, dlaň, najťažšia úroveň, cesta so zastávkou, zálohovanie počítadla. Výplata podľa úsmevov ako dnes.
- **Výkon:** najviac 20 vykreslení a 56 tis. trojuholníkov so 14 cestujúcimi a Vianocami (hala má dnes 9 a 44,7 tis.), merané. Po 10 návštevách nepribúda pamäť grafiky.
- Bez prepínača prejde dnešný robot bez zmeny scenárov, všetky Node testy a `proto3d` OK. `CACHE_VERSION` v68, súbory pod 300 riadkov, PROGRESS, ARCHITECTURE (časť 14).

**Dlhé behy:** ako v D3 (pevný limit, `ROBOT_SHOTS=1` len s `--only=`).

**Nesmie sa zmeniť:** ceny, výplata, save (`SAVE_VERSION` 6), stará kontrola, check-in a kufre okrem uvedenej drobnosti, letisko, glóbus, `proto3d/`.

**Nerobiť:** nástup a brána (D5), váženie kufrov, nové hlasy a obrázky, časomiera viditeľná pre dieťa, body alebo rebríčky, zverejnenie a push.

## [x] D5: Nástup vonku v 3D a nové odbavenie pre všetkých (hotovo, v69)
**Cieľ:** Po röntgene sa hra prenesie von na 3D letisko mesta (vlajka, počasie, skutočné lietadlo). Syn pritiahne schody k dverám, otvorí bránu a cestujúci z haly prejdú k lietadlu, vystúpia po schodoch a nastúpia. Potom sa celé nové odbavenie (D3, D4, D5) zapne pre každého, bez `?hala=1`. Rozhodnutia Paľa: `docs/PLAN-3D.md`, „Nové odbavenie D3 až D5". Model Sonnet. **Najprv plán architektovi.**

**Poradie práce:** celý nástup vznikne za `?hala=1`, session pošle architektovi snímky a **až po jeho súhlase** je posledný krok zapnutie pre všetkých, na jedinom mieste (`systems/hall.js`).

**Priebeh:**
1. **Schody** (`boarding`, hlas `st_boarding` „Pritiahni schody k lietadlu."): kamera stojí blízko pri boku lietadla s dverami, vidno lietadlo, schody, bránu terminálu a podľa možnosti vlajku. Pojazdné schody stoja kúsok od lietadla, cieľ pri dverách jemne pulzuje. Syn ich potiahne prstom; blízko dverí samy docvaknú, inak sa vrátia. Po docvaknutí sa dvere otvoria.
2. **Brána** (`gate`, hlas `st_gate` „Otvor bránu."): výrazná brána na termináli (plocha na ťuk aspoň 96 px, pulzuje). Po ťuku sa otvorí (`sfx_gate`) a vychádzajú **tí istí cestujúci ako v hale** (rovnaké `seed`), idú k schodom, vystúpia po nich, vo dverách sa usmejú a zmiznú vnútri. Aj pri 14 cestujúcich najviac asi 10 s, idú za sebou s rozostupom. Potom sa dvere zavrú, schody odídu a pokračuje sa ako dnes (`departure()` → hádanka alebo vzlet).
- Kamera je pevná, prstom sa neovláda, medzi krokmi sa nanajvýš jemne posunie. Bez textu.
- Kufre vonku nie sú. Nové hlasy ani zvuky netreba, texty všetkých 12 jazykov musia sedieť s tým, čo je vidno.

**Schody pre všetky tri lietadlá:** výška a miesto pristavenia sa počítajú z bodu dverí každého modelu (`hero.doorWorld`, `plane.js`). Vrábček (`gearFixed`) dnes dvere nakreslené nemá, jeho `doorWorld()` vracia null a dvere sú pri krídle so vzperou: potrebuje viditeľné dvere, nízke schodíky a cestu, ktorá nejde cez krídlo, vzperu ani vrtuľu. Rukáv sa nerobí (balík 3).

**Letisko počas nástupu:** plán musí povedať, kto vlastní a kreslí `World` (nová scéna alebo rozšírenie haly), a ošetriť:
- ovládanie letiska prstami je vypnuté, lietadlo neposkakuje, pulzujúci kruh pod ním nie je; po odchode je letisko presne ako predtým (kamera, kvalita, žiadne zvyšky),
- iné mesto alebo počasie (`port3d.stale`) sa postaví za oponou ako v `Port`,
- večer, dážď a sneh: ľudia, schody aj brána sú dobre vidieť,
- `trip.due()` má prednosť a ide do `Payout` (`docs/ARCHITECTURE.md`, časť 13),
- domov, zavretie hry a pokračovanie: rovno na schodoch aj rovno na bráne (schody už pristavené), s tými istými ľuďmi a rovnakými úsmevmi,
- strata grafiky, chyba alebo pokazené dáta: staré odbavenie pokračuje od tej istej stanice.

**Výkon (najväčšie riziko):** letisko má dnes okolo 56,6 tis. trojuholníkov a strop 22 vykreslení a 62,2 tis. (`tests/robot/places.mjs`). **Strop sa nezvyšuje** a platí aj pri nástupe so 14 cestujúcimi v najťažšom meste so snehom. Plán uvedie namerané trojuholníky na jednu postavu a spôsob, ako sa zmestiť (návrh: počas nástupu skryť to, čo v zábere nie je, napríklad mesto, autá, vzdialené stromy; ľahšie postavy). Bežné letisko (`Port`) ostáva bez zmeny vzhľadu, vykreslení aj trojuholníkov. Prvý vstup do haly aj von prebehne za oponou, po 10 letoch nepribúda pamäť grafiky.

**Zapnutie pre všetkých (posledný krok):**
- `?hala=1` prestane byť potrebné, parameter sa ignoruje. Staré 2D odbavenie ostáva v kóde a hrá bez 3D alebo pri chybe.
- Rozrobené odbavenie uložené v ostrej verzii v66 (bez `seed`, po ľubovoľnej stanici) musí po aktualizácii pokračovať. Záznam `lietadla.pending`, save, ceny, úsmevy a výplata sa nemenia.
- Cesta so zastávkami: na zastávke cestujúci sedia, nástup sa nehrá, ako dnes.

**Robot:** celý beh trvá 434 s a po zapnutí pôjde každý let cez halu, röntgen aj nástup. Plán uvedie odmeraný čas odbavenia jedného letu a ako sa **celý beh zmestí pod 8,5 minúty bez zvýšenia limitu a bez straty kontrol**: scenáre, ktoré odbavenie neskúšajú, môžu začať s uloženým hotovým `pending` (vzor `store`), podobné scenáre haly sa zlúčia. `hala-vypnuta` stratí zmysel a nahradí sa. Celým novým odbavením musia ísť aspoň: bežný let, `offline`, `aktualizacia`, cesta so zastávkou, 14 cestujúcich s Vianocami. Scenáre bez 3D prejdú bez zmeny.

**Akceptačné kritériá:**
- **Snímky** (`ROBOT_SHOTS=1`, len s `--only=`): schody a brána pri všetkých troch lietadlách, ťahanie, nástup v polovici so 4 aj 14 cestujúcimi, dvere, večer, dážď, sneh, zahraničné mesto s vlajkou, okná 1600×720 a 1024×900. Session si ich pozrie a chyby opraví (človek nesmie prechádzať cez lietadlo, krídlo, schody ani bránu, nesmie sa vznášať).
- **Node test:** pre tri lietadlá a tri okná sú schody, cieľ aj brána na obrazovke, aspoň 96 px, neprekrývajú sa navzájom ani s tlačidlom domov; schody siahajú k dverám; cesta cestujúcich nepretína lietadlo; odtlačky `places.test` a `proto3d` prejdú.
- **Robot:** nástup s každým lietadlom, schody pustené vedľa, ťuk mimo brány, dlaň, domov počas schodov aj počas nástupu a návrat, strata grafiky, pokazené dáta, mesto iné než postavené, rozrobený záznam zo starej verzie, po nástupe výplata s rovnakými úsmevmi.
- `CACHE_VERSION` v69, súbory pod 300 riadkov (nový kód do nových modulov), čísla v `data/`, PROGRESS, ARCHITECTURE (časti 10 a 14, prepínač preč), BACKLOG.

**Dlhé behy:** ako v D3 (pevný limit, `ROBOT_SHOTS=1` len s `--only=`), Node testy súbežne, celý robot raz po poslednej zmene kódu hry.

**Nesmie sa zmeniť:** ceny, výplata, save (`SAVE_VERSION` 6), check-in, kufre a röntgen, hádanka, vzlet, vzhľad bežného letiska, glóbus, správanie `proto3d/`.

**Nerobiť:** rukáv, stavanie, 3D vzlet, nové hlasy, zvuky a obrázky, zverejnenie a push.

## [x] T3: Rýchlejší robot (balík 3)
**Cieľ:** Celý beh robota trvá 463 s (68 scenárov, 4 naraz, strop 510 s) a balík 3 pridá ďalšie scenáre. Urob miesto **bez straty jedinej kontroly**. Hra sa nemení, mení sa len `tests/robot/`. Model Sonnet. **Najprv plán architektovi.**

**Cieľové číslo:** celý beh na tomto počítači do **340 s** (prijateľné do 370 s) pri dnešných 4 scenároch naraz.

**Krok 1, meranie (pred plánom):**
- Jeden celý beh s `--seed=11 --verbose` do súboru: čas každého scenára, zoznam mien a počet riadkov kontrol (`OK`/`CHYBA`) na scenár. To je východisko.
- Pri najdlhších scenároch zisti, na čo čas ide: štart prehliadača a hry, odbavenie v hale, hádanka, vzlet, let, pristátie, čakanie na hlas či animáciu, pevné pauzy.

**Krok 2, plán architektovi:** tabuľka východiska, kam ide čas, čo navrhuješ a odhad úspory každého kroku. Potom počkaj na súhlas. Návrhy na preverenie:
- Scenár, ktorý odbavenie neskúša, začne s hotovým odbavením (`pendingStore` v `boarding.mjs`).
- Scenár, ktorý neskúša samotný let, dostane kratší let cez `rewrite` servera (`server.mjs`) v `data/flights.json`. Pozor na `offline` a `aktualizacia`, kde záleží na skutočných súboroch, a na kontroly, ktoré závisia od dĺžky letu.
- Zlúčenie scenárov s rovnakým save a rovnakým začiatkom, keď sa kontroly navzájom neovplyvnia.
- Pevné pauzy nahradiť čakaním na stav hry, lepšie poradie podľa skutočných časov (`weight`).
- Viac scenárov naraz je riziko (`aktualizacia` a sieť Windows padajú pod záťažou): navrhni ho len s dôkazom z meraní, nie ako prvú možnosť.

**Čo musí ostať:**
- Každá dnešná kontrola. Porovnanie pred a po: mená scenárov (pri zlúčení tabuľka „odkiaľ → kam") a počet kontrol, ktorý v súčte neklesne okrem kontrol, ktoré sa opakovali len preto, že tou istou cestou išlo viac scenárov; každú takú vymenuj.
- Celou skutočnou slučkou bez skratiek (odbavenie v hale, hádanka, vzlet, let v plnej dĺžke, pristátie, výplata) idú ďalej aspoň: bežný let z domu, nová hra, let zo zahraničia domov, cesta so zastávkou, `offline`, `aktualizacia`, 14 cestujúcich s Vianocami. Skratka nesmie zakryť chybu medzi scénami.
- Voľby `--only`, `--seed`, `--url`, `--limit`, strážca (T1c) aj opakovanie pri výpadku siete fungujú ako predtým. Na testovacej adrese (`--url`) sa `rewrite` nedá použiť, scenáre tam musia prejsť aj s plným letom.

**Pripraviť na balík 3:** let, vzlet, hádanka a pristátie dostanú v ďalších úlohách 3D podobu, nejaký čas za prepínačom popri starej. Hranie týchto scén nech je v robotovi na jednom mieste, aby sa k starému spôsobu dal pridať nový. Nové spôsoby zatiaľ nepíš.

**Akceptačné kritériá:**
- Tri celé behy po poslednej zmene (`--seed=11`, `7`, `37`), každý do cieľového času, `--seed=11` aj s `--verbose` na porovnanie kontrol. Známe nestále scenáre (`rozrobene`, `chyby`, `aktualizacia`, `prestavka-rodic`) smú padnúť najviac tak často ako dnes a samostatne prejdú; ak nájdeš príčinu, oprav ju v robotovi.
- Skúška, že robot chyby stále chytá: na dočasnej kópii alebo cez `rewrite` pokaz aspoň výplatu, prechod hádanka → vzlet a koniec letu, a ukáž, ktorý scenár to nahlási. Pokazený kód sa necommitne.
- Všetky `tests/*.test.mjs` a `node proto3d/tests/pan.test.mjs` OK.
- Súbory pod 300 riadkov, `docs/ARCHITECTURE.md` (časť 7, robot), `docs/PROGRESS.md`, BACKLOG [x], jeden commit. `CACHE_VERSION` ostáva v69, lebo sa nemení žiadny súbor hry.

**Dlhé behy:** len na pozadí, s výstupom do súboru a pevným limitom (`--limit=10`). Po limite beh ukonči a ohlás architektovi, čo sa zaseklo, nečakaj ďalej. Naraz beží len jeden celý robot a popri ňom nič náročné. `ROBOT_SHOTS=1` nikdy pre celého robota.

**Nesmie sa zmeniť:** `src/`, `data/`, `sw.js`, `index.html`, `assets/`, `proto3d/`.

**Nerobiť:** nové scenáre pre 3D let, zmeny v hre kvôli testom, zverejnenie a push.

## [x] C1: Uvoľňovanie cesty v 3D (balík 3)
**Cieľ:** Po nástupe ostane hra na 3D letisku. Lietadlu stoja v ceste autá, autobusy, nákladné autá a vláčiky s kuframi. Syn otáča pohľad prstom, ťukne na vozidlo, ktoré má voľnú cestu, a to odíde. Keď je voľno, letí sa. Rozhodnutia Paľa: `docs/PLAN-3D.md`, „Nový balík 3"; predloha: `docs/design-notes.md`, „Uvoľňovanie cesty". Model Sonnet. **Najprv plán architektovi** (mení prehľad hrania a viac súborov).

**Poradie práce:** nová hádanka vznikne za `?cesta3d=1`, session pošle architektovi snímky a **až po jeho súhlase** je posledný krok zapnutie pre všetkých na jednom mieste (vzor `systems/hall.js`). Parameter potom zmizne.

**Pravidlá hádanky:**
- Vozidlo ide **len dopredu**, smerom, kam ukazuje predok. Odíde, keď má pred predkom voľno až po okraj plochy. Inak ostane stáť. Odobratie vozidla nikdy nič nezablokuje, preto sa hádanka nedá pokaziť.
- Druhy: auto a dodávka (1 políčko), autobus a nákladné auto (2 až 3 políčka rovno), **vláčik s kuframi** (ťahač a 2 až 4 vozíky, 3 až 5 políčok, môže byť zabočený cez rohy). Vláčik ide ako had: ťahač rovno dopredu, vozíky idú jeho stopou. V ceste mu nesmie stáť ani jeho vlastný vozík (generátor také nevytvorí).
- Ťuk na zablokované vozidlo: kúsok sa pohne, zatrúbi (`sfx_honk`), vráti sa a vozidlo, ktoré mu bráni, sa na chvíľu zvýrazní. Nič sa nestráca, bez životov, bez časomiery. Bez chyby = 1 úsmev navyše ako dnes.
- Viac vozidiel smie odchádzať naraz, logika sa mení hneď, animácia je len obraz.
- Odchádzajúce vozidlo prejde kúsok za okraj plochy a zmizne tak, aby **nikdy neprešlo cez lietadlo, budovu, schody ani iné vozidlo**.

**Smer sa musí dať spoznať:** podľa predku (svetlá, sklo, tvar) a podľa veľkej šípky na streche alebo na korbe. Šípku smie zakryť iné vozidlo, preto sa pohľad otáča. Predok a zadok sa musia líšiť na prvý pohľad z každej strany, aj večer a v snehu.

**Pohľad:**
- Ťah jedným prstom do strán otáča **úplne voľne** okolo stredu plochy a pohľad ostane tam, kde ho syn pustí (jemné dobehnutie je v poriadku, docvaknutie nie). Tlačidlo otočenia (to isté ako na letisku) otočí plynulo o kus, číslo v dátach.
- Sklon je pevný a dosť strmý, aby sa vozidlá nezakrývali celé; priblíženie sa prispôsobí tak, aby bola celá plocha na obrazovke pri každom otočení a v oknách 1280×800, 1600×720 a 1024×900. Žiadne približovanie dvoma prstami, druhý prst a dlaň sa ignorujú.
- Ťuk sa od ťahu odlišuje ako v `three/input.js`. Ťuk vyberá vozidlo, ktoré je pod prstom naozaj vidno (nie to za ním); vedľa vozidla platí najbližšie v dosahu 48 px. Najmenšie vozidlo na najťažšom stupni má na obrazovke aspoň 70 px.
- Pri prvých troch hádankách zaznie po `st_apron` a krátkej pauze nový hlas `st_apron_turn` „Potiahni prstom a pozri sa z druhej strany." (súbor je hotový), len ak syn ešte neotáčal.

**Miesto:** voľná časť odbavovacej plochy pred lietadlom smerom k dráhe, na 3D letisku mesta, kde lietadlo stojí (vlajka, počasie, sneh). Pod vozidlami jemne nakreslená plocha, nie šachovnica. Lietadlo je vidno, aspoň pri základnom otočení. Presné miesto a veľkosť políčka navrhni v pláne podľa `data/port/layout.json`.

**Levely:**
- Skladá ich **generátor** zo semienka (čistý modul, beží aj v Node). Riešiteľnosť overí existujúce pravidlo z `apron/board.js` rozšírené na dlhé a zabočené vozidlá; ručné levely `p1` až `p8` ostávajú starej 2D hádanke, ktorá sa správa ako dnes.
- Semienko sa počíta z rozrobeného letu (`pending.seed`) a poradia hádanky: po odchode domov a návrate je **rovnaká** hádanka od začiatku, ďalší let má inú. Záznam `lietadla.pending` sa nemení.
- **Náročnosť podľa počtu vyriešených hádaniek**, nie podľa trasy. Nové počítadlo v `systems/stats.js` (vzor `checks` z D4, ide aj do zálohy, starý prehľad a stará záloha sa načítajú bez straty). Zvyšuje sa až po vyriešení.
- Stupne sú tabuľka v dátach: veľkosť plochy, počet vozidiel, podiel dlhých, počet vláčikov, zákruty a **hĺbka** (najdlhšia reťaz „toto musí odísť pred týmto") a koľko vozidiel sa smie pohnúť na začiatku. Syn perfektne hrá Arrows, dnešné hádanky sú mu ľahké, preto začni asi tam, kde dnes končia ťažšie. Návrh: 0 vyriešených 6 vozidiel a hĺbka 3; 2: 8 a jeden autobus; 4: prvý vláčik, rovný; 7: 10 a zabočený vláčik; 12: 13, hĺbka 6; 18: 16, dva vláčiky; 25: 19; 35: 22, hĺbka 9, na začiatku voľné najviac 3. Ďalej už nerastie.
- **Ostáva krátkou minihrou:** aj najvyšší stupeň asi do 2 minút pre dieťa (odhad: ťuk každé 4 s plus otáčanie).

**Pomoc:** ako v röntgene (D4): po 25 s bez správneho ťuku alebo po 3 chybách sa ukáže tlačidlo s lampou a zaznie `st_xray_help` „Ťukni na lampu, pomôžem ti.". Lampa zakrúžkuje jedno vozidlo, ktoré môže odísť, a ak je z tejto strany zakryté, pohľad sa k nemu otočí. Dnešné automatické poskočenie po 8 s v novej hádanke nie je, po nečinnosti sa len zopakuje `st_apron`. Čas beží len pri viditeľnej hre.

**Letisko počas hádanky:** rovnaké zásady ako pri nástupe (D5, `scenes/Boarding.js`, `World.beforeRender`): ovládanie letiska zamknuté, po odchode je letisko presne ako predtým, domov funguje, `trip.due()` má prednosť, iné mesto alebo počasie sa postaví za oponou, strata grafiky, chyba alebo pokazené dáta = stará 2D hádanka toho istého letu. Prechod nástup → hádanka je bez opony, ak sa to dá čisto. Bez 3D hrá stará hádanka. Pokračovanie rozrobeného letu po poslednej stanici ide rovno sem.

**Výkon:** strop letiska sa nezvyšuje (22 vykreslení, 62 246 trojuholníkov) ani v zasneženej Bratislave s Albatrosom, ktorý má dnes sám 62 743. Ako pri nástupe skry, čo v zábere nie je. Vozidlá sú inštancie alebo spojená geometria. Po 10 hádankách nepribúda pamäť grafiky, aspoň 55 snímok/s na PC.

**Zvuk:** `sfx_drive`, `sfx_honk` existujú. Nové zvuky netreba.

**Akceptačné kritériá:**
- **Snímky** (`ROBOT_SHOTS=1`, len s `--only=`): všetky druhy vozidiel spredu, zboku a zozadu; prvý, stredný a najťažší stupeň zo 4 uhlov; odchod vláčika cez zákrutu v troch fázach; zablokované vozidlo; lampa s krúžkom; večer, dážď, sneh; tri okná. Session si ich pozrie a nečitateľné veci opraví (človek musí zo snímky určiť smer každého nezakrytého vozidla).
- **Node test:** aspoň 2 000 hádaniek na každom stupni je riešiteľných a spĺňa čísla z tabuľky, rovnaké semienko = rovnaká hádanka, vozidlá sa neprekrývajú, každé vozidlo sa dá trafiť aspoň z jedného uhla pohľadu, celá plocha je pri 24 uhloch a troch oknách na obrazovke a neprekrýva sa s tlačidlami, priemerný čas výpočtu levelu do 50 ms. Pravidlá starých levelov bez zmeny.
- **Robot:** otočenie prstom aj tlačidlom a ťuk na auto po otočení, ťah nespustí auto, zablokované vozidlo a výplata bez úsmevu navyše, odchod vláčika, pomoc po čase aj po chybách, domov uprostred a rovnaká hádanka po návrate, dlaň a druhý prst, strata grafiky, pokazené dáta, najťažší stupeň, cesta so zastávkou, počítadlo v zálohe. Hranie novej hádanky pridaj do `tests/robot/playFlight.mjs`. Celý robot (dnes asi 356 s pri 5 naraz) ostane do **420 s**, scenáre zlučuj. `chaos.mjs` má 299 riadkov, pred doplnením ho rozdeľ.
- `CACHE_VERSION` v70 (jedno zvýšenie za úlohu), nové súbory a hlas `assets/audio/voice/sk/st_apron_turn.mp3` v PRECACHE, `data/voice.json` a tabuľke `docs/AUDIO.md`, súbory pod 300 riadkov, čísla v `data/`, PROGRESS, ARCHITECTURE (časť 6; súbor má 299 riadkov, skracuj), BACKLOG [x], jeden commit.

**Dlhé behy:** na pozadí, výstup do súboru, `--limit=10`, naraz jeden celý robot, `ROBOT_SHOTS=1` len s `--only=`. Po limite ukončiť a ohlásiť. Celý robot raz po poslednej zmene kódu hry.

**Nesmie sa zmeniť:** ceny, výplata, save (`SAVE_VERSION` 6), odbavenie, vzlet, vzhľad bežného letiska, glóbus, stará 2D hádanka, `proto3d/`.

**Nerobiť:** 3D vzlet, stavanie letiska, nové hlasy a obrázky, body, hviezdičky ani rebríčky v hádanke, zverejnenie a push.

## [x] L1: Let v 3D (balík 3) (hotovo, v71, len s ?let3d=1)
**Cieľ:** Let, v ktorom syn vedie lietadlo prstom, vyhýba sa mrakom a vtákom a zbiera hviezdy, bude v 3D: jeho lietadlo ako skutočný model, pod ním ubiehajúca krajina, okolo mraky, obloha a počasie. Hrá sa **presne rovnako ako dnes**, mení sa len obraz. Rozhodnutia Paľa: `docs/PLAN-3D.md`, „Nový balík 3". Vzhľad ako 3D letisko a `proto3d/`, všetko kódom, žiadne obrázky. **Najprv plán architektovi.** Model podľa Paľovho schválenia.

**Zapnutie:** len za `?let3d=1`. Pre všetkých sa zapne až na konci L3 spolu so vzletom a pristátím, inak by sa lietadlo počas letu menilo z 3D na kresbu. **Bez parametra je hra pre hráča úplne rovnaká ako vo v70.** Rozhodnutie „3D alebo 2D" je na jednom mieste (vzor `systems/clear.js`), aby sa v L3 zaplo jedným krokom.

**Spoločné pravidlá (najdôležitejšie):**
- Pravidlá letu sa z `scenes/Flight.js` vytiahnu do čistého modulu bez Phaseru a Three (pohyb za prstom, vietor, vznik a posun prekážok, náraz, hviezdy, zriedenie po nárazoch, búrka, návrat na začiatok pristátia, čas). Používa ho **starý 2D let aj nový 3D let**, takže sa nemôžu rozísť. Počíta sa v dnešných herných px (1280×800), čísla ostávajú v `airport.json` → `flight`, `flights.json` a `sprites.json`.
- Starý let sa nesmie zmeniť: Node test porovná nový modul s dnešným správaním (zaznamenaj ho **pred** úpravou: rovnaké semienko, rovnaký prst, rovnaké kroky → rovnaké polohy, nárazy, hviezdy a koniec) na každom stupni trasy, s búrkou aj vetrom. Verejné polia, ktoré číta robot (`plane`, `items`, `elapsed`, `returning`, `cfg`, `targetY`), ostanú.
- Výsledok letu (`stars`, `smiles`, `flightSmiles`, `args`) ide do ďalšej scény v rovnakom tvare.

**Obraz a pravidlá sa musia zhodovať:**
- Herná rovina leží v 3D v jednej vzdialenosti od kamery a výpočet px → svet je čistá funkcia. Lietadlo je tam, kde ho vedie prst (dnešný posun `fingerOffsetX`), prekážka narazí vtedy, keď sa na obraze dotkne, a nie skôr. Dotyková plocha je skôr menšia než obraz (zhovievavé), ako dnes.
- Všetky tri lietadlá sú na obraze približne rovnako dlhé ako dnešná kresba (230 px), lebo majú rovnakú dotykovú plochu. Podvozok Lastovičky a Albatrosa je zatiahnutý, Vrábček má pevný, vrtuľa sa točí. Lietadlo sa nakláňa nosom ako dnes a mierne aj okolo osi, svetlá na krídlach v noci svietia.
- **Široké okná:** dnes prekážky vznikajú na x 1400, čo v okne 1600×720 leží vnútri obrazu. V 3D musí každá prekážka a hviezda prísť plynule spoza okraja obrazovky aj v oknách 1280×800, 1600×720 a 1024×900 a tak isto za ňu zmiznúť, bez zmeny obtiažnosti (rovnaký čas a výška pri lietadle). Ako, navrhni v pláne.
- Kamera je zboku s jemnou perspektívou, aby bolo vidno hĺbku. Jej poloha je opísaná číslami (uhol okolo lietadla, výška, vzdialenosť, cieľ) a kód ju vie plynule presunúť **aj za lietadlo**. V L1 sa to v hre nepoužije, len sa to doloží jednou snímkou zozadu a Node testom. Krajina a obloha preto nesmú byť kulisa len pre pohľad zboku.

**Prekážka sa musí líšiť od pozadia na prvý pohľad:**
- Mrak, do ktorého sa naráža: plný, jasne biely, s výrazným tmavším spodkom a obrysom, vždy v popredí. Búrkový mrak: väčší a tmavosivý. Vták: mávajúce krídla, sýta farba, vidno ho aj proti krajine a v noci.
- Mraky v pozadí: bledé, menšie, bez obrysu, ďaleko, a **nikdy nie v páse, kde lieta lietadlo**, ak by sa dali pomýliť.
- Hviezda na zbieranie: zlatá, točí sa, žiari, vidno ju cez deň, večer, v noci aj v snehu.
- Overenie: na snímke zmenšenej na 320 px človek do sekundy ukáže všetky prekážky.

**Krajina pod lietadlom:** polia, lesy, kopce, rieka, cesty, domčeky, more. Plynulo ubieha rýchlosťou trasy, bez viditeľného opakovania a bez vyskočenia nových kusov (hmla alebo okraj). Ráz sa počas letu plynulo zmení z miesta odletu na miesto cieľa podľa typov v `data/port/places.json` (hory, sever, more…), farby z `data/port/palette.json`. Obloha a svetlo podľa času trasy (`day`, `dusk`, `night`) s dnešným prechodom, večer a v noci svietia okná domčekov. Počasie odletu ustúpi a počasie cieľa nabehne ako dnes (dážď, sneh, zimná krajina pri snehu). Poryv vetra ukážu čiary ako dnes a lietadlo sa v ňom viditeľne zakolíše, bez vplyvu na pravidlá.

**Ukazovatele:** domov, počítadlo hviezd, trasa s lietadielkom a tváre cestujúcich sú na rovnakých miestach a v rovnakom štýle ako dnes, vzor vrstva haly (`ui/hall/layer.js`, `ui/hudParts.js`). Zvuky a hlas cieľa ako dnes (motor podľa pohybu, náraz, hviezda, dážď, vietor). Náraz: zatrasenie, bliknutie lietadla, obláčik; pri hviezde iskry. Žiadna škoda.

**Napojenie:**
- Kreslí spoločný vykresľovač letiska (jeden WebGL kontext, vzor hala a glóbus), vlastná scéna a svetlá. Po lete je letisko presne ako predtým, aj jeho deň a noc (`uniforms.night` a ďalšie spoločné hodnoty sa nesmú zmeniť). Lietadlo je ten istý model ako na letisku (`three/plane.js`), nestavia sa druhýkrát zbytočne.
- Kým nie sú L2 a L3: zo starého vzletu sa do 3D letu a z neho do starého pristátia ide cez oponu. Začiatok a koniec letu (poloha `returnX`, `returnY`, vodorovne) sú pripravené tak, aby L2 a L3 nadviazali bez opony; opíš to v pláne.
- Domov počas letu, `trip`, výplata, prestávka, cesta so zastávkou: správanie ako dnes.
- **Strata grafiky alebo chyba počas letu:** pokračuje starý 2D let **z toho istého miesta** (uplynutý čas, hviezdy, tváre), nič nazbierané sa nestratí. Pokazené dáta alebo žiadne 3D = starý let od začiatku.
- Skrytie hry (iná aplikácia, zhasnutá obrazovka) nesmie spôsobiť skok, zmeškané prekážky ani náraz po návrate.

**Výkon:** najviac 22 vykreslení a 62 246 trojuholníkov aj v najhoršej kombinácii (Albatros, sneh, noc), cieľ asi 40 000. Inštancie, spojená geometria, pevný počet kusov, ktoré sa presúvajú. Počas letu sa nič nevytvára ani nekompiluje (prvý vták, prvá búrka, prvé iskry nezaseknú obraz), po 10 letoch nerastie pamäť grafiky. Na PC aspoň 55 snímok/s, úsporný režim letiska (`lite`) platí aj tu. Príprava letu za oponou do 1 s na PC.

**Poradie práce:**
1. Plán architektovi (miesto súborov, rozpočet trojuholníkov, široké okná, krajina, rozpory). Počkať na schválenie.
2. Spoločné pravidlá a Node test zhody, starý let ide ďalej. Celý robot raz.
3. 3D let za `?let3d=1`, snímky architektovi. Ukončiť ťah a počkať na schválenie vzhľadu.
4. Úpravy podľa architekta, testy, dokumentácia, jeden commit (dočasné WIP commity medzi krokmi sú v poriadku).

**Akceptačné kritériá:**
- **Snímky** (`ROBOT_SHOTS=1`, len s `--only=`, súbory `let3d-*.png`): všetky tri lietadlá; deň, súmrak, noc; dážď s búrkou, sneh, poryv vetra; mrak, vták a hviezda naraz; aspoň štyri rázy krajiny (Bratislava, hory, more, púšť alebo sever); začiatok, stred a koniec letu; náraz a zber hviezdy; tri okná; jeden pohľad zozadu. Session si ich pozrie a nečitateľné opraví sama.
- **Node testy:** zhoda pravidiel so starým letom; px → svet → px na 0,5 px pri troch oknách; prekážka je pri vzniku aj zániku mimo obrazovky; mraky pozadia nezasahujú do pásu lietadla; kamera zozadu má lietadlo v zábere; krajina nemá medzery počas celého najdlhšieho letu.
- **Robot:** nové scenáre `let3d-*`, zlučuj: celý let so zberom hviezd, náraz a smutná tvár, domov, dlaň a druhý prst, prechody oboma smermi, strata grafiky uprostred so zachovaním hviezd, pokazené dáta, 10 letov a pamäť, rozpočet vykreslení, noc letiska po lete. Hranie 3D letu pridaj do `tests/robot/playFlight.mjs`. Obraz lietadla sa zhoduje s pravidlami do 3 px. Celý robot do **430 s** (dnes 379 s).
- `CACHE_VERSION` v71 (jedno zvýšenie), nové súbory v `PRECACHE`, súbory pod 300 riadkov, čísla a farby v `data/`, PROGRESS, ARCHITECTURE (súbor je na hranici, skracuj), BACKLOG [x], bez pushu.

**Dlhé behy:** na pozadí, výstup do súboru, `--limit=10`, naraz jeden celý robot. Samostatné testy púšťaj súbežne, nič nepreťaž. Po limite ukončiť a ohlásiť, nečakať.

**Nesmie sa zmeniť:** obtiažnosť, dĺžka a rýchlosť letu, ceny, výplata, save (`SAVE_VERSION` 6), vzlet, pristátie, letisko, hádanka, `proto3d/`.

**Nerobiť:** 3D vzlet a pristátie (L2, L3), let s kamerou zozadu ako hru, nové prekážky, body, hlasy a zvuky, zverejnenie a push.

## [x] L2: Vzlet v 3D (balík 3) (hotovo, v72, len s ?let3d=1)
**Cieľ:** Syn vzlietne z dráhy skutočného 3D letiska, na ktorom práve stojí. Potiahne novú páku plynu hore, motory zosilnejú, lietadlo sa rozbehne, odlepí a stúpa do oblaku. Z oblaku vyletí rovno do 3D letu (L1). Rozhodnutia Paľa: `docs/PLAN-3D.md`, „Nový balík 3". Vzhľad ako letisko a let, všetko kódom, žiadne obrázky. **Najprv plán architektovi, potom kód.**

**Zapnutie:** len za `?let3d=1`, tou istou podmienkou ako let (`systems/flight3d.js`). Bez parametra je hra úplne rovnaká ako vo v71 a nenačíta sa žiadny nový modul okrem rozhodovača. Zapína sa až v L3.

**Prečítaj:** ARCHITECTURE časti 9, 14, 15; `scenes/Takeoff.js`, `scenes/takeoff/lever.js`, `scenes/Flight3d.js`, `scenes/Apron3d.js` (vzor scény nad svetom letiska), `three/hero.js`, `three/world.js`, `three/path.js`, `data/port/layout.json` (`runway`), `systems/trip.js`.

### Pravidlá vzletu (rovnaké ako dnes)
- Páka ide ťahom hore, po pustení **ostane, kde je**. Rýchlosť k nej dobieha (`accelTauSec`), odlepenie pri `fullAt` a `rotateSpeed`. Čísla ostávajú v `airport.json` → `takeoff`. Výpočet rýchlosti a podmienka odlepenia sú na jednom mieste pre 2D aj 3D vzlet, čisté, s Node testom zhody so starým.
- Nič sa nedá pokaziť. 2D dráha je nekonečná, skutočná má asi 180 jednotiek: pri čiastočnom plyne sa lietadlo chveje, motor znie silnejšie a popolezie len po začiatku dráhy, **nikdy nie dozadu a nikdy na koniec dráhy**. Rozbeh príde až pri plnom plyne. Aj Albatros sa odlepí pred koncom dráhy. Ak páku stiahne späť pred odlepením, lietadlo plynulo spomalí a dá sa to skúsiť znova bez zásahu hry.
- Hlas `st_takeoff` v jazyku krajiny, `sfx_engine` (výška podľa rýchlosti), `sfx_takeoff`, ikona domov, dlaň a druhý prst: všetko ako dnes. Nové hlasy ani zvuky netreba.
- `trip.depart` a `pending.clear` prebehnú práve raz, aj keď 3D vypadne a preberie to starý vzlet.

### Obraz
- **Lietadlo** je to z letiska (`world.hero`), stojí na začiatku dráhy (x okolo −63, z 46), letí na +x. Žiadna zmena jeho modelu. Pri rozbehu sa jemne chveje, nos sa dvihne pred odlepením, Lastovička a Albatros zatiahnu podvozok, Vrábček nie. Vrtuľa sa točí, tieň ostáva na zemi.
- **Kamera:** začne šikmo zozadu a zboku, aby bolo vidno lietadlo aj dráhu pred ním, a pri rozbehu ho sleduje tak, že nakoniec je zboku a letí doprava ako v lete. Nikdy cez budovu ani pod zem. Lietadlo nesmie zakryť páka ani okraj v oknách 1280×800, 1280×752, 1600×720 a 1024×900.
- **Letisko** žije ďalej (vlajka, autá), z dráhy a vzletu musí byť všetko preč. Čas dňa a počasie sú také, aké malo letisko pred vzletom.
- **Páka** je nová: kreslená kódom vo vzhľade hry, zreteľne plynová páka lietadla s veľkou rukoväťou, bez textu, zelený cieľ hore. Miesto a dotyková plocha aspoň ako dnes (x 1160, y 230 až 620, 180×180). Kým ju syn nechytí, jemne pulzuje. Sprav ju ako samostatný modul **použiteľný aj opačne (cieľ dole)**, v L3 bude brzdou.

### Prechod do letu
- Letisko a let sú dva svety. Výmenu skryje **oblak**: lietadlo doň vletí, oblak na chvíľu vyplní celú obrazovku, za ním sa pripraví a zohreje pohľad letu (zastaví obraz asi na 170 ms pri prvom lete, na tablete to bude viac, preto až keď je zakryté všetko a nič sa nehýbe) a potom sa oblak rozostúpi. Farba oblaku podľa oblohy: v noci tmavý, žiadny biely záblesk.
- Použi `handoff` podľa ARCHITECTURE časti 15 (`{ shot, ms? }`, lietadlo na 300, 400 vodorovne, mierka 23 jednotiek). Zmenu rozhrania letu smieš navrhnúť v pláne. Pohľad celkom zozadu tu nepoužívaj (stavia krajinu na strane kamery, 60 238 trojuholníkov). Hra letu sa rozbehne, až keď je vidno; pravidlá letu nemeň.
- Prechod z hádanky, z nástupu bez hádanky, z medzipristátia (letisko cudzieho mesta) aj z rozletenej cesty na mape. Kam sa ide na vzlet, rozhoduje jedno miesto. Ak letisko práve nie je postavené pre `from`, postaví sa za oponou.
- **Po vzlete, domov aj po chybe** je letisko v pôvodnom stave: lietadlo na stojisku, rukáv, podvozok, kamera, tiene, noc.
- **Porucha grafiky** kedykoľvek: starý vzlet s tým istým letom. Po odlepení a počas odchodovej opony alebo oblaku pokračuje do letu, nie znova na dráhu (rovnaká chyba sa opravovala v L1, `Flight3d.leave` a `bail`).
- **Rovnaká chyba v starších scénach:** `Hall`, `Boarding` a `Apron3d` pri strate grafiky počas odchodovej opony zahodia rozbehnutý odchod (domov skončí v starom odbavení, po vyriešenej 3D hádanke príde ešte 2D hádanka). Zistené čítaním kódu. Sprav z riešenia L1 jeden spoločný pomocník a použi ho vo všetkých štyroch scénach aj vo vzlete, over v existujúcich scenároch strát.

### Technické hranice
- Strop 22 vykreslení a 62 246 trojuholníkov v každom zábere. `Port` s Albatrosom v zasneženej Bratislave je už dnes tesne nad ním (62 743), počas vzletu preto nekresli, čo nie je vidno. PC aspoň 55 snímok/s, počas rozbehu nič nevzniká na grafike.
- Čísla a farby v `data/`, súbory do 300 riadkov, `PRECACHE`, `CACHE_VERSION` v72, ARCHITECTURE časť 15 (dnes blízko 300 riadkov, skráť staré), PROGRESS, BACKLOG.
- Vzlet od potiahnutia páky po let: najviac o 2 s dlhší než dnes.

### Testy
- Node: zhoda pravidiel, dráha lietadla (nie dozadu, nie za koniec, odlepenie pred koncom pre tri lietadlá), záber v štyroch oknách.
- Robot (najviac 3 nové scenáre): celý vzlet do letu a výplaty; polovičná páka s dlaňou, čakanie, stiahnutie späť, domov a znova; medzipristátie; porucha pred odlepením, po ňom a v oblaku; letisko pred a po je rovnaké; pamäť po 5 vzletoch; rozpočet. Snímky: tri lietadlá, deň, noc, dážď, sneh, štyri okná, začiatok, rozbeh, odlepenie, oblak, prvý obraz letu.
- Celý robot najviac 440 s (dnes 394 s), každý beh s limitom 10 minút, na pozadí. `ROBOT_SHOTS=1` len s `--only=`.

### Postup
1. **Plán** (súbory s riadkami, dráha a kamera v číslach, oblak, stav letiska a jeho obnova, poruchy, riziká) do spoločných poznámok ako `L2-plan.md`. Ukonči ťah a čakaj na schválenie.
2. **Kód a snímky.** Ukonči ťah a čakaj na schválenie vzhľadu, necommituj.
3. **Dokončenie:** Node testy, celý robot raz (`--seed=11 --verbose --limit=10`), dokumentácia, jeden commit `L2: vzlet v 3D za ?let3d=1, v72`, bez pushu. Keď padne test, neopakuj ho do zelena, nájdi príčinu.

**Nerobiť:** pristátie, brzdenie, zapnutie pre všetkých, nové minihry, nové hlasy a zvuky, zmeny pravidiel letu, push.

## [x] L3: Pristátie s navádzaním v 3D (balík 3) (hotovo, v73, len s ?let3d=1)
**Cieľ:** Syn pristane na 3D letisku mesta, do ktorého letí. Z oblaku uvidí pred sebou dráhu, dvoma veľkými šípkami drží lietadlo v jej strede, vysunie klapky a kolesá, lietadlo samo dosadne, potom ho pákou zabrzdí a zaparkuje na stojisku s číslom. Keď je pri dráhe priďaleko od stredu, lietadlo obletí krátky okruh a skúsi to znova. Rozhodnutia Paľa: `docs/PLAN-3D.md`, „Nový balík 3" a „Postup a náročnosť". Všetko kódom, žiadne obrázky. **Najprv plán architektovi, potom kód.** Model podľa Paľovho schválenia.

**Zapnutie:** v tejto úlohe len za `?let3d=1`, rozhoduje `systems/flight3d.js`. Bez parametra je hra rovnaká ako vo v72. Pre všetkých sa zapne až v L4.

**Prečítaj:** ARCHITECTURE časti 9, 11, 13, 15; `scenes/Touchdown.js`, `scenes/touchdown/stands.js`, `scenes/Landing.js`, `scenes/Takeoff3d.js`, `scenes/Flight3d.js`, `three/takeoff/` (vzor scény, dráhy a kamery), `ui/throttle.js`, `ui/cloudWipe.js`, `three/hero.js`, `three/plane.js`, `data/port/layout.json`, `systems/trip.js`.

### Priebeh
1. **Príchod.** Koniec letu (300, 400, zboku) skryje oblak z L2. Pod ním sa postaví letisko cieľa (`port3d.setPlace(to)`), lietadlo je na priblížení. Po rozostúpení vidno zozadu a zhora lietadlo, pred ním celú dráhu a letisko.
2. **Navádzanie, asi 12 až 15 s.** Lietadlo klesá samo. Dve veľké šípky vľavo a vpravo dole, medzi nimi **3D knipel**, ktorý sa nakloní na stranu ťuknutej šípky. Ťuk = krátky posun, podržanie = plynulý posun. Lietadlo sa pritom nakloní, po pustení sa samo vyrovná. Vietor ho pomaly odsúva, vidno ho na rukáve a na čiarach vetra. Kde je stred, ukazuje dráha a jemný svetelný pás v jej osi: zelený = dobre, oranžový = bokom. Bez textu a bez čísel.
3. **Klapky a kolesá.** V určenej výške sa rozsvieti veľké tlačidlo s obrázkom klapky, potom kolesa. Po ťuknutí sa časť na lietadle viditeľne vysunie. Kto neťukne, tomu ich hra po 3 s vysunie sama. **Vrábček** má pevné kolesá, dostane len klapky. Klapky žiadny model nemá, treba ich dorobiť pre všetky tri.
4. **Rozhodnutie** tesne pred prahom dráhy: do tolerancie dosadne automaticky, plynulo sa dorovná na os. Mimo nej sa pokus opakuje.
5. **Oblet.** Lietadlo pridá plyn, vystúpi, spraví krátky okruh (oblak smie skrátiť cestu) a do 8 s je znova na priblížení. Hlas povzbudí. Klapky a kolesá ostanú vysunuté.
6. **Brzdenie** pákou nadol (`createThrottle`, `goal: 'bottom'`), pravidlá a čísla ako dnes (`brakeTauSec`, `stopSpeed`), spoločný čistý modul pre 2D aj 3D s testom zhody. Dráha je konečná: lietadlo vždy zastaví na nej, nikdy nie za koncom. Kto nebrzdí, tomu lietadlo dobieha pomaly a čaká.
7. **Stojisko 1 až 9** ako dnes: tri čísla namaľované na ploche, hlas povie číslo, syn naň ťukne priamo v 3D. Zlý ťuk len zatrasie číslom, pri nečinnosti správne pulzuje. Lietadlo k nemu dorolluje po zemi, nie cez budovy.
8. Opona → `Landing` (vlajka, kvíz) s rovnakými argumentmi ako dnes.

### Pravidlá navádzania (nový čistý modul, čísla v `data/port/landing.json`)
| | 1. pokus | 2. pokus | 3. pokus |
|---|---|---|---|
| vietor | podľa mesta (tri stupne, mestá s vetrom ako v lete) | polovica | žiadny |
| začiatok od osi | 12 až 16 jednotiek, strana náhodne | 8 až 10 | 5 |
| tolerancia od osi (dráha má polovicu 7) | 4 | 5 | vždy vyjde, hra jemne ťahá na os |

- Čísla sú návrh, over ich simuláciou. **Dieťa, ktoré reaguje o 0,6 s neskôr a občas ťukne zle, má na prvý pokus uspieť asi v 70 až 85 % pristátí**, na druhý skoro vždy. Kto sa nedotkne ničoho, pristane na tretí pokus.
- Nič získané sa neodoberá: hviezdy, úsmevy, tváre ani palivo. Žiadna nehoda, náraz, červená obrazovka ani smutný zvuk.
- **Odmena navyše:** úsmevy v existujúcom poli `smiles`: prvý pokus +2, do 1,5 jednotky od osi ešte +2 (konfety, cestujúci sa tešia). `SAVE_VERSION` ostáva 6, `cleanDue` musí záznam prijať (strop `maxSmiles` 100).

### Nadväznosť
- **Denný čas:** čo syn vidí na konci letu (deň, súmrak, noc podľa trasy), to je aj nad letiskom pri pristátí, na stojisku a hneď po návrate naň z výplaty. Navrhni, ako nastaviť hodiny letiska; potom idú ďalej ako dnes. Počasie je podľa cieľa.
- **Poloha v save** sa mení až v `Landing` cez `trip.land`, ako dnes. Domov počas pristátia sa správa ako dnes (let sa nezapočíta) a letisko sa vráti do mesta odletu.
- Funguje priamy let, medzipristátie, let do Bratislavy, všetkých 26 miest vrátane hôr, mora a mrakodrapov: na priblížení ani na oblete lietadlo a kamera nenarazia do terénu, stromov, veže ani stožiara (Node test cez všetky typy okolia).
- **Porucha grafiky:** pred dosadnutím starý `Touchdown` od začiatku, po dosadnutí a počas odchodu rovno `Landing` (`fx.leave`, `fx.resume`). Bez straty hviezd a odmeny, bez dvojitého zápisu.
- Skrytie hry, otočenie tabletu, dlaň a druhý prst: ako v L2. Po odchode je letisko v pôvodnom stave.

### Hlasy a zvuky (dodá architekt pred krokom 2, strop balíka 500, minuté 10)
| kľúč | text |
|---|---|
| `st_land_steer` | Drž lietadlo v strede dráhy. |
| `st_land_flaps` | Vysuň klapky. |
| `st_land_gear` | Vysuň kolesá. |
| `st_land_again` | Nevadí, skúsime to ešte raz. |
| `st_land_great` | Krásne pristátie! |
| `sfx_gear` | vysunutie kolies a klapiek, asi 1 s |

Ostatné zvuky existujú (`sfx_engine`, `sfx_wind`, `sfx_touchdown`, `st_brake`, `st_stand`, `num_1` až `num_9`). Chýbajúca nahrávka = ticho, hra ide ďalej.

### Technické hranice
- Najviac 22 vykreslení a 62 246 trojuholníkov v každom zábere, PC aspoň 55 snímok/s, počas priblíženia nič nevzniká na grafike. L2 je na 22, knipel, pás v osi a čísla stojísk preto spájaj alebo kresli namiesto niečoho, čo nevidno.
- Knipel je 3D model v rohu obrazu, nie samostatné plátno. Šípky aspoň 170 px, vzdialené od okraja, použiteľné oboma palcami naraz, v oknách 1280×800, 1280×752, 1600×720 a 1024×900 nezakryjú lietadlo ani dráhu.
- Čísla a farby v `data/`, súbory do 300 riadkov, `PRECACHE`, `CACHE_VERSION` v73, ARCHITECTURE (skráť staré), AUDIO, PROGRESS, BACKLOG.

### Testy
- **Node:** zhoda brzdenia so starým; simulácia aspoň 2000 pristátí (šikovné, pomalé, náhodné a žiadne dieťa) s percentami vyššie; tretí pokus vždy vyjde; zastavenie pred koncom dráhy pre tri lietadlá; terén a kamera; záber v štyroch oknách; pokazené dáta nechajú staré pristátie.
- **Robot (najviac 4 nové scenáre):** pristátie na prvý pokus s výplatou a odmenou; dva nepodarené a tretí s pomocou, bez zásahu do hviezd; domov, dlaň, skrytie hry; poruchy v každej fáze; medzipristátie; letisko pred a po; pamäť po 5 pristátiach; rozpočet. Vzhľad len s `ROBOT_SHOTS=1`.
- **Snímky:** tri lietadlá; deň, súmrak, noc; dážď, sneh, vietor; štyri okná; priblíženie ďaleko, v strede a tesne pred dráhou; knipel vľavo, v strede, vpravo; klapky a kolesá pred a po; oblet; dosadnutie; brzdenie; stojiská; mesto s mrakodrapmi, hory, more.
- Celý robot najviac 470 s, každý beh s limitom 10 minút.

### Postup
1. **Plán** do spoločných poznámok ako `L3-plan.md`: súbory s riadkami, dráha a kamera v číslach, pravidlá a výsledky simulácie, rozpočet, stojiská a rolovanie, denný čas, poruchy, riziká. Ukonči ťah.
2. **Kód a snímky.** Ukonči ťah, čakaj na schválenie vzhľadu.
3. **Dokončenie:** Node testy, celý robot raz, dokumentácia, jeden commit `L3: pristátie s navádzaním za ?let3d=1, v73`, bez pushu.

**Nerobiť:** zapnutie pre všetkých, zmeny pravidiel letu a vzletu, `Landing` a kvíz v 3D, stojiská 100 až 999, ukladanie štatistiky pristátí, push.

## [x] L4: Zapnutie celého 3D letu pre všetkých (balík 3, posledný krok, Sonnet)
**Hotové (v74, 2026-12-28):** 3D let hrá každý, `?let3d=0` pustí starý. Výsledky a merania v `docs/PROGRESS.md`. Ostáva test na tablete.
**Cieľ:** Vzlet, let a pristátie v 3D hrá každý, starý 2D let ostáva náhradou. L3 aj barany sú schválené (v73). **Najprv plán architektovi** (hlavne robot), potom kód.

**Prečítaj:** ARCHITECTURE časť 15, `systems/flight3d.js`, `systems/clear.js` (vzor zapnutia z C1), `tests/robot/` podľa zoznamu nižšie.

**Zmena v hre**
- Jediná podmienka `wanted()` v `systems/flight3d.js`: predvolene áno, `?let3d=0` = starý let (len na testovanie náhrady). `Takeoff` a `Touchdown` sa presmerujú samy. Opraviť komentáre „zatiaľ len za ?let3d=1".
- Pokazené dáta nechajú starú časť: `flight.json` vypne celý 3D let, `takeoff.json` vzlet aj pristátie (páka a oblak), `landing.json` len pristátie. Po 2D lete sa pristáva v 2D.
- Pravidlá, vzhľad ani náročnosť sa nemenia. `SAVE_VERSION` ostáva 6, `CACHE_VERSION` v74.

**Prechod hráča** z v66 (ostrá) a z v73 na v74, na PC: postup ostane, žiadna prázdna obrazovka, rozohraná cesta aj nevyplatený let sa dokončia, offline funguje hneď po aktualizácii.

**Robot** (úprava tvorí väčšinu práce)
- `drive.mjs`: predvolene povoliť `Takeoff → Takeoff3d`, `Apron3d → Takeoff3d` a `Takeoff → Flight3d`, dnes ich dopĺňajú scenáre cez `next`.
- `weather.mjs`, `trips.mjs`, `chaosFlight.mjs`, `stopsBreaks.mjs` siahajú priamo na starý vzlet, let alebo pristátie: upraviť na 3D, alebo pustiť s `?let3d=0`. V pláne napísať, ktorý ako.
- Bežné lety idú v 3D. S `?let3d=0` ostane aspoň jeden celý let, jedna cesta so zastávkou a jeden offline beh.
- `offline.mjs`: kontrola „nič z 3D letu sa nenačíta" sa presunie na `?let3d=0`.
- **Nestály scenár `vzlet3d-plyn`** (`takeoff3d.mjs`, čakanie na fázu `climb`): pri 4× rýchlosti a záťaži robot stúpanie zmešká a číta stav už z letu. Čakať presným herným časom (`timed`), ako ostatné kroky, a prejsť podobné krátke čakania v `landing3d.mjs`.
- Žiadna kontrola sa nevyhodí. Celý beh najviac 480 s (po L3 asi 457 s, 3D scény idú v skutočnom čase). Najdlhší nový je `pristatie3d-strata` (58 s). Keď to nevyjde, zlučovať a ozvať sa architektovi s číslami, nie vypínať.

**Zmerať pred a po** (PC): čas po letisko, čas po prvý vzlet, veľkosť sťahovania navyše, najviac vykreslení a trojuholníkov v celom lete (strop 22 a 62 246). Vrábček v noci so zrážkami je presne na 22, nič nepridávať.

**Dokončenie:** Node testy (`jam` zvlášť, nie súčasne s robotom), celý robot raz s `--limit=10`, ARCHITECTURE časť 15 (do 300 riadkov), PROGRESS, BACKLOG, jeden commit `L4: 3D let pre všetkých, v74`. Bez pushu, `docs/STATE.md` nemeniť, zverejnenie len na Paľovo „zverejni".

## [x] L5: Denný čas bez skokov a cesta bez zbytočnej druhej zastávky (balík 3, Sonnet, v75)
**Odkiaľ:** Paľo so synom testovali 28. 12. (v73). „Pristávali sme v noci, dotankovali v noci počas sneženia, dali sme vzlet a síce snežilo, ale bol deň." A cesta Bratislava – Lisabon mala druhú zastávku v Španielsku, kde sa netankovalo. **Najprv plán architektovi** (mení pravidlá cesty uložené v save).

**1. Denný čas**
- **Príčina (overené v kóde):** letisko má vlastné hodiny (`three/day.js`, deň 75 s, stmievanie 14, večer 55, svitanie 12), let však vždy začína podľa dĺžky trasy (`Flight3d.js`: `startTime(time)`, teda dňom, nad 2000 km súmrakom). Pristátie potom čas letu prevezme správne (`three/landing/stage.js`, `setDay`).
- **Pravidlo:** svetlo, ktoré syn vidí na letisku pri vzlete, je presne to, v ktorom sa začne let. Počas letu sa mení plynulo a len dopredu: deň → súmrak → noc → deň. Trasa s `time` „day" svetlo nemení, „dusk" posunie o jeden stupeň, „night" o dva. Odlet cez deň teda dopadne ako dnes.
- Rovnaký čas je po celej ceste: letisko, hala, nástup, uvoľňovanie cesty, vzlet, let, pristátie, stojisko, vlajka a kvíz (`Landing`), výplata, letisko. Čas príletu ide v argumentoch scén, do save nie; po zavretí hry ostane dnešný výpočet.
- Stará 2D náhrada sa nemení.
- **Medzera z L4:** robot kontroluje počasie a zvuk dažďa len v 2D lete. Pridať kontrolu počasia, zvuku dažďa a zhody svetla aj na predvolenej 3D ceste, najlepšie do existujúcich scenárov.

**2. Druhá zastávka**
- **Príčina (overené výpočtom):** pri dolete 1300 km je trasa Bratislava – Zürich – Madrid – Lisabon (650 + 1240 + 510 km). V Madride sa netankuje, lebo let do najbližšieho mesta je vždy zadarmo (`economy.pinState`). Zürich – Lisabon má 1720 km, viac ako dolet.
- **Rozhodol Paľo:** keď má cesta dve zastávky a posledný úsek je zadarmo (cieľ je najbližšie mesto druhej zastávky), druhá sa vynechá a letí sa z prvej rovno do cieľa, aj keď je to ďalej ako dolet. Pred takým úsekom treba plnú nádrž, po ňom je prázdna. Týka sa to napr. par–mad–lis, rim–ath–ist, ber–sto–fin, zur–mad–lis, ist–tbs–gyd.
- **Jedna zastávka a priamy let sa nemenia**, dolet tam platí presne ako dnes. Dosiahnuteľné mestá musia ostať tie isté.
- Ukazovateľ nádrže, tlačidlo tankovania, `trip.need`, `routes.legal`, `pending.js`, kontrola save a záloha musia taký úsek poznať. Rozletená cesta uložená v starej verzii (aj s Madridom) sa doletí tak, ako bola uložená. `SAVE_VERSION` ostáva 6; keby to nešlo, zastaviť a ozvať sa.
- V pláne tabuľka všetkých dotknutých ciest z Bratislavy pre každý dolet: trasa pred a po, o koľko km je posledný úsek dlhší ako dolet.

**Hotovo:** Node testy pre obe pravidlá, celý robot raz (`--limit=10`, najviac 480 s), snímky odletu v noci a za súmraku (letisko tesne pred oblakom a prvý obraz letu vedľa seba), PROGRESS, ARCHITECTURE, jeden commit. Bez pushu, `docs/STATE.md` nemeniť.

## [x] L6: Klapky a kolesá sú povinné, na stojisku stojí cudzie lietadlo (balík 3, Sonnet, v76)
**Odkiaľ:** Paľo so synom, 28. 12.: klapky sa dnes po pár sekundách vysunú samy; správne stojisko sa dá ľahko uhádnuť. **Najprv plán architektovi** (hlavne rozpočet kreslenia). Až po L5.

**1. Klapky a kolesá**
- Pristane sa, len keď je lietadlo v strede dráhy **a** sú vysunuté klapky aj kolesá (Vrábček má kolesá pevné, tam len klapky). Inak oblet a ďalší pokus, ako dnes pri zlom smere. Čo je vysunuté, ostane.
- Na prvom a druhom pokuse sa nič nevysunie samo (dnes `parts.autoSec` 3 s a poistka `if (o.ask) o.extend()` pri rozhodnutí). Tlačidlo svieti až do rozhodnutia a postupne bliká výraznejšie, hlas výzvu raz zopakuje. Stihnúť sa musia obe tlačidlá aj pri pomalšom ťuku (test ako „pomalé dieťa").
- **Tretí pokus pomôže:** tlačidlo bliká výrazne od začiatku, hlas ho zopakuje, a keď ho syn ani tak nestlačí, vysunie sa samo. Nikdy sa nezasekne.
- Pred obletom povie hlas, čo chýbalo: `st_land_noflaps`, `st_land_nogear` (nahrávky dodá architekt pred začiatkom, zapísať do `voice.json`, AUDIO.md, PRECACHE). Keď chýba stred aj časť, povie sa len jedna vec.
- Všetky časy v `data/port/landing.json`.

**2. Stojiská**
- **Rozhodol Paľo:** na jednom z troch stojísk stojí cudzie lietadlo (obsadené, bez čísla), na dvoch voľných sú čísla. Hlas povie jedno z nich. Ťuk na obsadené len jemne zatrasie.
- Obsadené miesto aj správne číslo sa žrebujú. Správne miesto nesmie byť to isté trikrát po sebe (pamätať len za behu hry, nie v save). Dnešné žrebovanie je rovnomerné (overené, 33 % každé), séria 7 z 8 v strede bola náhoda.
- Cudzie lietadlo: hotový model s iným náterom z dát, nie ten istý ako synov. Nesmie prekážať ceste na voľné stojisko.
- Najprv opraviť ručný scenár `pristatie3d-vzhlad` (`landing3dLook.mjs`): po obnovení stránky čaká na letisko, ale hra správne ukáže výplatu, preto sa nezmerajú zábery so snehom.
- Rozpočet je na hranici (22 vykreslení, 62 246 trojuholníkov). V pláne nameraný najhorší záber a čo sa za cudzie lietadlo uberie.
- 2D náhrada sa nemení (tri čísla).

**Hotovo:** ako L5.

## [x] L7: Umelý horizont a výškomer pri pristávaní (balík 3, Sonnet, v78)
**Odkiaľ:** nápad Paľa 28. 12., schválil oba prístroje. Až po L6 (tá istá obrazovka). Stačí plán v jednej vete a snímky architektovi pred commitom.

- **Umelý horizont:** okrúhly prístroj, modrá obloha a hnedá zem, uprostred pevná značka lietadla. Nakláňa sa presne podľa `run.bank` a posúva podľa `run.pitch`, teda reaguje na šípky a pri oblete ukáže stúpanie. Smer náklonu musí sedieť s lietadlom na obrazovke (pri náklone doprava sa horizont v prístroji nakloní doľava).
- **Výškomer:** okrúhly prístroj s ručičkou podľa `run.y`, nula pri dotyku s dráhou. Bez čísel, len dieliky a farebný pásik tesne nad zemou. Pri oblete ručička stúpa. Ručička nesmie skákať ani prejsť cez doraz.
- **Kde:** malé, vedľa seba na ľavom kraji nad šípkou, v priblížení, podrovnaní a pri oblete; po dosadnutí zmiznú. Nesmú prekryť šípky, tlačidlo klapiek a kolies, volant ani knipel, dráhu, pás a smajlíky, ani v najužšom okne (1024 × 900 aj 1600 × 720). Len na pozeranie, dotyk nimi prejde.
- **Ako:** kódom ako SVG v tej istej vrstve ako šípky (`ui/steer.js`), v novom súbore `ui/gauges.js`, lebo `Touchdown3d.js` má 285 riadkov. Poloha, veľkosť, farby a rozsahy v `data/port/landing.json`, vrátane vypínača. Mení sa len `transform`, žiadne nové 3D vykreslenia.
- **Nemeniť:** pravidlá, náročnosť a ovládanie pristátia, 2D náhradu, save. Žiadny hlas ani zvuk.
- **Test:** Node test prepočtu (náklon, výška 0 a najvyššia, doraz), v robotovi pár kontrol do existujúceho scenára pristátia (hodnoty sedia s `run`, nič neprekrývajú), snímky náklonu vľavo a vpravo, tesne nad zemou a pri oblete, pre všetky tri lietadlá.
- **Oprava robota (len test, hra sa nemení):** `nastupPlny` v `tests/robot/boarding.mjs` pod záťažou občas zmešká chvíľu, keď je vonku všetkých 14 cestujúcich, a prečíta stav až z ďalšej scény (`undefined`, 18 úsmevov namiesto 17). Počas chôdze posúvať herný čas po krokoch tak, aby ju zmeškať nemohol; kontroly nezmäkčiť.

**Hotovo:** ako L5.

## [x] H1: 3D hangár (balík 4, Sonnet)
**Odkiaľ:** Paľo 29. 12.: dokončiť zvyšné obrazovky, ktoré ešte nie sú v 3D. Dnes je `Hangar` plochý obrázok so spritom lietadla. **Najprv plán architektovi** (viac ako 3 súbory), potom snímky pred commitom.

**Čo syn uvidí**
- Vnútro hangára v štýle 3D letiska: podlaha, steny, strecha, svetlá, pár vecí (rebrík, debna, náradie), otvorené vráta s oblohou. V strede stojí jeho lietadlo.
- **Obzeranie:** jeden prst ťahom otáča lietadlo dokola, po pustení jemne dobehne. Bez dotyku sa pomaly točí samo. Kamera ukáže celé lietadlo pri všetkých troch (dĺžky 11, 21 a 32), aj v oknách 1024 × 900 a 1600 × 720.
- **Výber lietadla:** tri karty ako dnes. Vlastné: ťuk ho vyberie (`economy.setActivePlane`) a príde do stredu, bez obnovenia celej scény. Nevlastné: ťuk ho len **ukáže** v strede, aby si ho poobzeral, a objaví sa veľké tlačidlo s cenou; kúpi sa až ním. Bez mincí je tlačidlo bledé a po ťuku sa zatrasie. (Rozhodol architekt: dnes ťuk hneď minie 1500 mincí.) Odchod počas prezerania nevlastného lietadla nesmie nič zmeniť v save.
- **Vylepšenia:** tri panely ako dnes (sedadlá, nádrž, motor) s tými istými údajmi a cenami, na maxime panel nie je. Dnešné bodky sedadiel nahradí rad ikon sedadiel v paneli (kúpené plné, ďalšie sivé). Pri prezeraní nevlastného lietadla sú panely skryté.
- **Odchod:** domček a veľké zelené tlačidlo ako dnešná brána. Po kúpe vylepšenia hra sama odíde na letisko ako dnes.

**Ako**
- Nová scéna `Hangar3d` a `three/hangar/`; dáta `data/port/hangar.json` (rozmery, farby, svetlo, kamera, otáčanie, polohy a veľkosti prvkov). `systems/` modul načíta a overí dáta ako `hall.js` a `globe.js` (text, chyba = 2D náhrada).
- **Starý `Hangar` ostáva ako náhrada** bez 3D, po chybe a po strate grafiky. Všetci volajú ďalej `'Hangar'` (`Payout`, `Port`, `Preload`), ten sa pri funkčnom 3D sám presmeruje ako `Takeoff` na `Takeoff3d`; počas presmerovania nesmie nič bliknúť.
- Vlastná scéna Three vykresľovačom letiska, svet letiska zamknutý (vzor `three/hall/view.js`). Geometrie lietadiel použiť hotové z `world.hero.planes`, nestavať druhýkrát; vlastné materiály a svetlo, aby noc letiska hangár nestmavila (vzor `patch(m, own)` v `three/flight/`). Letisko po odchode musí byť presne ako predtým.
- Karty, panely, cena a tlačidlá sú HTML a SVG nad plátnom (vzor `ui/hall/`, `ui/hudParts.js`), takže nepridajú vykreslenia. Ikony z `data/icons.json`.
- Rozpočet: najviac 20 vykreslení a 56 tis. trojuholníkov, pamäť po 10 vstupoch nerastie.
- **Nemeniť:** `economy.js`, `planes.json`, ceny, save (`SAVE_VERSION` 6), zámok `busy` proti dvojťuku, plná nádrž zadarmo po kúpe doletu a lietadla, `confetti` a `sfx_upgrade` (konfety môžu byť v 3D). Žiadne nové lietadlá, hlasy ani zvuky.

**Robot a testy**
- `tests/robot/drive.mjs`: `Hangar` = `Hangar` alebo `Hangar3d` (aj `ctx.entries`), `Hangar2d` = len staré; nech ostatné scenáre netreba meniť. `Hangar3d` dostane `robotState()` (polohy kariet, panelov, tlačidla kúpy a odchodu, ceny, čo je v strede).
- Scenár `hangar` v `shop.mjs` hrá nový hangár s tými istými očakávaniami minci po minci a navyše: prezretie nevlastného lietadla a odchod nezmení save, dvojťuk na kúpu odpočíta raz. Stará náhrada sa skontroluje v existujúcom scenári bez 3D. Žiadny nový celý scenár.
- Node test: kamera zmestí všetky tri lietadlá vo všetkých oknách a nič sa neprekrýva s panelmi, kontrola dát.
- Celý robot raz (`--limit=12`, na pozadí, cieľ do 540 s) a všetky `tests/*.test.mjs`, `jam` mimo robota.
- Snímky: každé lietadlo v strede, nevlastné s cenou s mincami aj bez nich, všetko na maxime, obe krajné okná.

**Hotovo:** `PRECACHE` a `CACHE_VERSION` v80, súbory do 300 riadkov, PROGRESS, ARCHITECTURE (krátka časť 16), jeden commit. Bez pushu, `docs/STATE.md` nemeniť.

## [x] H2: Hádanie vlajky a výplata v 3D (balík 4, Sonnet)
**Odkiaľ:** Paľo 29. 12.: dokončiť obrazovky, ktoré ešte nie sú v 3D. Po 3D pristátí dnes nasleduje plochá `Landing` (vlajka, kvíz) a plochá `Payout` (kôpky mincí). **Najprv plán architektovi**, potom snímky pred commitom.

**Čo syn uvidí**
- **Vlajka:** stále to isté letisko, na ktorom práve zastavil, s jeho lietadlom, počasím a svetlom z konca letu (`skyTo`). Pred lietadlom stoja štyri stožiare so živými 3D vlajkami. Ťuk na správnu: ostatné sa spustia dole, správna sa zväčší a príde dopredu, konfety, názov krajiny (`countryLabel`) čitateľne pod ňou. Zlá sa zatrasie, zosivie a ostane stáť.
- **Bratislava** nemá kvíz: jedna veľká vlajka a názov, ako dnes.
- **Stožiar mesta** s vlajkou krajiny je dnes na letisku vidno stále a prezradil by odpoveď. Počas kvízu ho skryť, po správnej odpovedi a po odchode je späť.
- **Výplata:** na ploche pri lietadle dve kôpky veľkých 3D mincí (základ a prepitné) s číslom nad nimi. Ťuk na kôpku: mince letia do počítadla vpravo hore a číslo rastie. Nulová kôpka nie je.

**Pravidlá bez zmeny (skopírovať správanie, nie len vzhľad)**
- `Landing`: `trip.land(args)` hneď pri vstupe, `landVoice`, potom vlajky a `quiz_flag`, nápoveda po `idleMs`, `tapAfterMs`, bonus len za prvý pokus (`quizFirstTry`), po oslave sa čaká na ťuk. Zloženie možností robí `buildOptions`.
- `Payout`: mince sa zapíšu hneď pri vstupe práve raz (`trip.settle`), ťuk ich len zobrazí; štatistika a počítadlo prestávky; potom `Hangar` alebo na zastávke letisko. Prázdna výplata len preblikne ďalej. Domov, zavretie hry a druhý vstup nesmú nič pridať ani stratiť.
- Spoločnú logiku vyčleniť do modulov bez Phaseru (napr. `scenes/landing/rules.js`, `scenes/payout/rules.js`), aby ju mala 2D aj 3D verzia len raz.

**Ako**
- Scény `Landing3d` a `Payout3d`, starí volajúci píšu ďalej `'Landing'` a `'Payout'`, tie sa pri funkčnom 3D presmerujú (vzor `Takeoff` a nový `Hangar`). Staré ostávajú ako náhrada bez 3D, po chybe a strate grafiky; `Landing3d` pri strate grafiky pokračuje starým kvízom bez opätovného `trip.land`.
- Kreslí sa svet letiska (`World.beforeRender`, ovládanie zamknuté, `hero.calm`), vzor `Boarding` a `three/landing/stage.js`. Aby bol rozpočet v poriadku, skryť mraky, autá a polovicu stromov ako pri nástupe. Strop: 22 vykreslení a 62 246 trojuholníkov aj v snehu s Albatrosom. Po odchode je letisko presne ako predtým.
- Vlajky kreslí `ui/flagPaint.js` z `flags.json`, vlnenie ako `three/flag.js`. Mince ako inštancie. V noci musia byť vlajky aj mince jasné a farby vlajok pravé.
- Plochy na ťuk aspoň 96 herných px, vlajky v 1024 × 900 aj 1600 × 720 celé, nič neprekrýva domček ani počítadlo.
- Čísla a farby v `data/port/arrival.json`, kontrola dát ako pri ostatných.
- **Nemeniť:** sumy, `economy.json`, save, hlasy a zvuky, 3D pristátie okrem odovzdania scény.

**Robot a testy:** `drive.mjs` a `play.mjs` poznajú obe verzie (alias ako `Takeoff`), `robotState()` s polohami vlajok (ktorá je správna) a kôpok. Kontroly pridať do existujúcich scenárov (`priamy-zem`, `let3d-*`, `cesta-*`, počasie), žiadny nový celý scenár; `weather.mjs` a `light3d.mjs` čítajú dnešnú `Landing`, upraviť bez zmäkčenia. Node testy: záber a prekrytia vo všetkých oknách, spoločné pravidlá. Celý robot raz (`--limit=12`, na pozadí, cieľ do 540 s).

**Snímky:** kvíz cez deň, v noci, v daždi a v snehu, správna odpoveď s dlhým názvom krajiny, Bratislava, výplata so všetkými tromi lietadlami, obe krajné okná.

**Hotovo:** `PRECACHE` a `CACHE_VERSION` +1, súbory do 300 riadkov, PROGRESS, ARCHITECTURE, jeden commit. Bez pushu, `docs/STATE.md` nemeniť.

## [x] H3: Prestávka v 3D (balík 4, Sonnet)
**Odkiaľ:** Paľo 29. 12.: dokončiť obrazovky, ktoré ešte nie sú v 3D. Dnes je `Rest` kreslená scéna so spritom lietadla. Malá úloha: plán v pár vetách architektovi, potom snímky pred commitom.

**Čo syn uvidí**
- Nočné 3D letisko mesta, kde práve stojí, s hviezdami a mesiacom. V strede spí jeho lietadlo: svetlá zhasnuté, pomaly „dýcha". Kamera pevná a nízko, celé lietadlo aj kus oblohy sú vidno pri všetkých troch lietadlách. Žiadny text, čísla ani odpočítavanie, žiadne počítadlo mincí ani tlačidlá.
- Po uplynutí času plynulo svitne (`dawnMs`): hviezdy a mesiac zmiznú, vyjde slnko, lietadlo sa zobudí, rozsvieti a občas poskočí. Ťuk naň vráti na letisko, ktoré je v tom istom rannom svetle, bez skoku.

**Pravidlá bez zmeny:** `systems/rest.js` a všetky časy; hlas `st_rest` pri začiatku a po ťuku na lietadlo najviac raz za `voiceRepeatMs`; v noci ťuk ďalej nepustí; rodič prestávku skončí podržaním 3 s na mieste počítadla mincí; čas prestávky sa neráta do hrania (`stats.pause`); vstup len cez `rest.check`; pred prestávkou sa glóbus ani denné letisko nesmie mihnúť; po obnovení stránky prestávka pokračuje.

**Ako**
- Scéna `Rest3d` kreslí svet letiska (`World.beforeRender`, ovládanie zamknuté, `hero.calm`), `Rest` sa pri funkčnom 3D presmeruje a ostáva ako náhrada bez 3D, po chybe a strate grafiky. Spoločné pravidlá len raz.
- Hodiny letiska (`world.day`) sa počas prestávky podržia v noci a po nej pustia ďalej od svitania. Zmena musí byť presne vrátená aj pri odchode rodičom uprostred noci (vtedy ostane letisko večerné) a pri strate grafiky.
- **Batéria:** prestávka trvá až 20 minút, preto v noci kresliť najviac 15 snímok za sekundu a skryť autá, mraky a dážď či sneh nechať jemný a bez zvuku. Pri svitaní plná plynulosť. Meranie kvality (`perf`) nesmie letisko kvôli tomu zhoršiť.
- Čísla a farby v `data/port/rest.json`, časy ostávajú v `parent.json`. Rozpočet letiska: 22 vykreslení a 62 246 trojuholníkov.

**Robot a testy:** alias `Rest` ako pri ostatných, `robotState()` (noc alebo svitanie, plocha lietadla), scenáre `prestavka` a `prestavka-rodic` hrajú 3D verziu s rovnakými očakávaniami, náhrada sa skontroluje v existujúcom scenári bez 3D. Node `rest.test.mjs` musí prejsť bez zmeny. Celý robot raz (`--limit=12`, na pozadí, cieľ do 540 s).

**Snímky:** noc so všetkými tromi lietadlami, noc v snehu, polovica svitania, ráno, letisko hneď po návrate, obe krajné okná.

**Hotovo:** `PRECACHE` a `CACHE_VERSION` +1, súbory do 300 riadkov, PROGRESS, ARCHITECTURE, jeden commit. Bez pushu, `docs/STATE.md` nemeniť.

## [x] M1: Stojisko do 99 (balík 4, Sonnet)
**Odkiaľ:** Paľo 29. 12.: stojisko s číslami do 99, celé čísla povedané naraz. Dnes po brzdení hlas povie číslo 1 až 9 a syn ťukne na podložku. Plán najprv architektovi (mení dáta, zvuky aj robota).

**Čo syn uvidí**
1. Lietadlo zastane, kamera ukáže tri stojiská: na jednom stojí cudzie lietadlo, ostatné dve sú tmavé, bez čísla. Hlas: „Nájdi stojisko číslo. Štyridsaťsedem." (`st_stand` + `num_47`).
2. Hore v strede sú dve veľké prázdne okienka, dole štyri veľké rozhádzané číslice: dve správne a dve navyše.
3. Ťuk na číslicu, ktorá patrí do prvého prázdneho okienka zľava: priletí doň a ostane. Iná sa len zatrasie a ostane na mieste. Nič sa nestráca, žiadny čas ani trest.
4. Po poslednej číslici sa na správnom stojisku objaví poskladané číslo, rozsvieti sa, hlas číslo zopakuje a lietadlo tam samo prejde ako dnes. Na podložku sa už neťuká.
- Ťuk na okienka číslo zopakuje. Pri nečinnosti (`idleHintSec`) hlas zopakuje číslo a správna číslica pulzuje.
- Asi každé štvrté číslo je jednociferné (1 až 9): jedno okienko, tri číslice (jedna správna).

**Pravidlá výberu** (čistá funkcia v `scenes/touchdown/rules.js`, čísla v `data/port/landing.json`)
- 1 až 99, posledné tri čísla sa neopakujú (pamätá sa len za behu hry). Pri 44 sú v ponuke dve štvorky. Číslice navyše sa nerovnajú žiadnej správnej ani sebe. Nula nikdy nie je prvá. Číslice nesmú ležať zľava doprava v správnom poradí hneď vedľa seba.
- Správne miesto a obsadené stojisko sa vyberajú ako dnes (`pickBusyStands`, to isté trikrát po sebe nepadne).
- 2D náhrada (`Touchdown.js`, `stands.js`, `pickStands`) ostáva s číslami 1 až 9 bez zmeny.

**Hlasy:** 90 hotových nahrávok `assets-raw/num/num_10.wav` až `num_99.wav` skopíruj do `assets/audio/voice/sk/`, do `data/voice.json` pridaj text slovom (napr. „Štyridsaťsedem."), do `docs/AUDIO.md` dávku 21 (hlas Katarína, 238 kreditov, celé čísla vybral Paľo). Nič negeneruj. Over, že ich service worker uloží na offline hranie, že sa pri pristátí vopred načíta len to jedno číslo, ktoré treba, a že medzi vetou a číslom nie je dlhá medzera ani prekrytie.

**Ako**
- `Touchdown3d.js` má 288 riadkov: hra patrí do `scenes/touchdown/standGame.js`, okienka a číslice do vlastného súboru v `ui/`, scéna len volá. Číslice v dizajne ostatného HUD, dotyková plocha aspoň 120 herných bodov, nič neprekrýva správne stojisko a nepreteká v oknách 1280 × 800, 1024 × 900 a 1600 × 720.
- `three/landing/parts.js` `pads()` vie dnes jednu číslicu: doplň dve, čitateľné z kamery. Počet vykreslení letiska nesmie narásť.
- Dvojťuk a rýchle ťukanie nesmú vložiť číslicu dvakrát ani spustiť odjazd dvakrát. Strata grafiky počas skladania sa správa ako dnes počas stojísk. Save, odmeny a ďalšia scéna bez zmeny.

**Robot a testy:** `robotState()` vráti číslo, okienka a polohy číslic; `drive`, `chaos` a `landing3d` skladajú číslo namiesto ťuku na podložku, jeden existujúci scenár skúsi aj zlú číslicu a ťuk na okienka. Node test: tisíce výberov so všetkými pravidlami vyššie a že v `voice.json` aj na disku je `num_1` až `num_99`. Celý robot raz (`--limit=12`, na pozadí, do 540 s).

**Snímky:** začiatok, po prvej číslici, rozsvietené stojisko (47 a 11), jednociferné, noc, sneh, obe krajné okná.

**Hotovo:** `PRECACHE` a `CACHE_VERSION` +1, súbory do 300 riadkov, PROGRESS, ARCHITECTURE, AUDIO, jeden commit. Bez pushu, `docs/STATE.md` nemeniť.

## [x] M2: Váženie kufrov (balík 4, Sonnet)
**Odkiaľ:** Paľo 29. 12.: na odbavení váha, ťažký kufor treba odľahčiť, kým nie je v rovnováhe. Plán najprv architektovi.

**Dôležité rozhodnutie:** váženie **nie je nová stanica**. Je to začiatok stanice `bags` v 3D hale. Zoznam staníc, `lietadla.pending`, save a stará 2D náhrada sa nemenia, takže rozrobené odbavenie z v79 až dneška platí ďalej. Prerušené váženie začne odznova so stanicou `bags`.

**Čo syn uvidí** (v dvoch z troch letov podľa `seed`, v jednom lete jeden kufor)
1. Jeden z kufrov cestujúcich je nafúknutý. Kamera prejde k veľkej dvojramennej váhe: vľavo otvorený ťažký kufor so štyrmi až piatimi vecami, vpravo závažie. Kufor je dole. Hlas `weigh_heavy`.
2. Ťuk na vec v kufri: preletí do košíka pri majiteľovi, rameno sa plynulo pohne. Ťuk na vec v košíku ju vráti. Väčšie veci sú viditeľne ťažšie (váhy 1, 2, 3).
3. Rovnováha: rameno sa ustáli vodorovne, rozsvieti sa zelená, kufor sa zavrie, hlas `weigh_ok`, majiteľ sa usmeje a kamera prejde na známe dávanie kufrov na pás.
4. Vybral priveľa: kufor stúpne nad závažie, hlas `weigh_light` (najviac raz za úlohu), nič sa nestráca. Žiadny čas ani trest. Pri nečinnosti pulzuje vec, ktorá vedie k rovnováhe.

**Pravidlá** (čistý modul bez Phaseru a Three, Node test na tisícoch semienok): riešenie vždy existuje jedným až tromi ťukmi, začiatok nikdy nie je v rovnováhe, aspoň jedna vec v kufri vždy ostane, z každého stavu sa dá dostať k rovnováhe. Úsmevy a mince bez zmeny (kufor sa počíta až na páse ako dnes).

**Ako:** vlastný súbor hry v `scenes/hall/`, kreslenie v `three/hall/`, dáta `data/hall/weigh.json`. Veci z `data/hall/items.json` a `three/hall/xrayItem.js`, farba kufra podľa majiteľa. Dotyková plocha veci aspoň 110 herných bodov, plochy sa neprekrývajú, všetko sa zmestí v 1280 × 800, 1024 × 900 a 1600 × 720. Rozpočet haly 20 vykreslení a 56 tis. trojuholníkov. Strata grafiky a pokazené dáta: pokračuje sa ako dnes v `bags` bez váženia (pokazené `weigh.json` nesmie vypnúť halu).

**Hlasy** `weigh_heavy`, `weigh_ok`, `weigh_light` vybral Paľo 29. 12. 2026, sú v `assets-raw/voice-b4/vybrane/`, texty: „Tento kufor je priťažký. Vyber z neho niečo von." / „Výborne! Kufor váži presne toľko, koľko má." / „Teraz je príliš ľahký. Niečo mu vráť." Skopíruj ich do `assets/audio/voice/sk/` a zapíš do `voice.json`.

**Robot:** `robotState()` s plochami vecí a stavom váhy, hala vie váženie odohrať, jeden scenár skúsi priveľa vybrať a vrátiť, odchod domov počas váženia. **Snímky:** ťažký, rovnováha, priveľa vybraté, 14 cestujúcich, Vianoce, obe krajné okná.

**Hotovo:** `PRECACHE` a `CACHE_VERSION` +1, súbory do 300 riadkov, PROGRESS, ARCHITECTURE, jeden commit, celý robot raz (`--limit=12`, na pozadí, do 540 s). Bez pushu, `docs/STATE.md` nemeniť.

## [x] M3: Čas a rýchlosť letu (balík 4, Sonnet)
**Odkiaľ:** Paľo 29. 12.: po pristátí skutočný čas letu a rýchlosť podľa typu lietadla. Malá úloha.

- Na 3D výplate hore v strede karta: vlajka odkiaľ, malé lietadlo, vlajka kam; hodiny s ručičkami a „2 h 10 min"; tachometer s ručičkou a „830 km/h". Ručičky sa raz roztočia na svoje miesto. Karta nezakrýva kôpky, čísla, domček ani počítadlo v žiadnom okne a nespomaľuje hru: mince sa dajú zbierať hneď.
- `data/planes.json` dostane skutočnú cestovnú rýchlosť `kmh` podľa typu (Vrábček malé vrtuľové okolo 300, Lastovička okolo 830, Albatros okolo 900; vybrať podľa skutočného vzoru a zdôvodniť). Čas = vzdialenosť `routes.km` / rýchlosť + 20 minút na vzlet a pristátie, zaokrúhlený na 5 minút, čistá funkcia s Node testom. Na ceste so zastávkami vždy len práve odletený úsek.
- Dĺžka hry letu, palivo, ceny a save bez zmeny. V 2D náhrade karta nie je. Hlas `pay_time` raz, keď sa karta ukáže: „Pozri, ako dlho a ako rýchlo si letel." (vybral Paľo, `assets-raw/voice-b4/vybrane/pay_time.mp3`).
- Snímky: krátky let Vrábčekom, najdlhší Albatrosom, obe krajné okná, noc.

**Hotovo:** `PRECACHE` a `CACHE_VERSION` +1, súbory do 300 riadkov, PROGRESS, ARCHITECTURE, jeden commit, celý robot raz (`--limit=12`, na pozadí, do 540 s). Bez pushu, `docs/STATE.md` nemeniť.

## [x] M4: Turbulencie (balík 4, Sonnet)
**Odkiaľ:** Paľo 29. 12.: dnešný poryv vetra na viac trasách a v 3D ho viditeľne cítiť. Plán najprv architektovi.

- Poryvy (`flight.wind`, `scenes/flight/gusts.js`) dostanú asi tri z piatich trás namiesto dnešných, najkratšie a prvé trasy nie. Len dáta vo `flights.json`; sila a počet podľa dĺžky, nikdy viac ako dnešné maximum. Pravidlá letu a záznam `tests/data/flight-v70.json` sa **nemenia ani neprepisujú**; ak test porovnáva trasu, ktorej sa menia dáta, vyrieš to pevnými dátami v teste a napíš to architektovi v pláne.
- V 3D: pri varovaní krátko bliknú čiary vetra ako dnes, počas poryvu sa lietadlo chveje (náklon, nos hore a dole), krídla sa jemne prehnú alebo zakývajú, kamera sa trochu trasie, okolo letia útržky mrakov. Po poryve sa plynulo upokojí. Čísla v `data/port/flight.json`. Žiadne záblesky, obraz nesmie robiť nevoľno: posun kamery najviac 1 % šírky.
- Chvenie je len obraz: poloha pre zrážky, hviezdy a prst sa nemení. Za turbulencie sa nič nestráca.
- Hlas `fly_turb` pri prvom poryve letu (raz za let: „Pozor, turbulencie! Drž lietadlo pevne.", vybral Paľo, `assets-raw/voice-b4/vybrane/fly_turb.mp3`), `sfx_wind` ako dnes. 2D náhrada dostane len nové trasy.
- Robot: počas poryvu sa obraz lietadla naozaj hýbe a po ňom je pokoj, rozpočet vykreslení letu bez zmeny. Snímky: varovanie, vrchol poryvu, po poryve, búrka, noc.

**Hotovo:** `PRECACHE` a `CACHE_VERSION` +1, súbory do 300 riadkov, PROGRESS, ARCHITECTURE, jeden commit, celý robot raz (`--limit=12`, na pozadí, do 540 s). Bez pushu, `docs/STATE.md` nemeniť.

**Malá oprava testu do toho istého commitu:** `tests/robot/flight3dLook.mjs`, `scene()` so `share` 0,985: pod záťažou let doletí skôr, než `startFlight` spustí ďalší, hra prejde do pristátia a test padne na „3D let nenabehol". Pravidlá letu nech pri fotení nedoletia (napríklad zastaviť `elapsed`), alebo nech `startFlight` počká, kým prebiehajúci odchod skončí. Hru nemeniť.

**Plán schválený architektom 29. 12. (session M4, základ v85):**
- `wind` podľa dĺžky úseku v `data/flights.json` → `byKm` (interval / trvanie / sila / počet): do 850 km bez; do 1150 km 16 s / 2,5 s / 80 / 2; do 1450 km 14 s / 3 s / 95 / 2; do 2000 km 12 s / 3 s / 105 / 3; nad 2000 km 11 s / 3 s / 120 / 4. Pri dolete 1300 km má poryvy 62 % úsekov. Dnešný vietor `dub`, `mad`, `lis` ostáva, používa ho aj pristátie.
- Pravidlá letu, záznam `flight-v70.json` ani 2D let sa nemenia; test záznamu si v `boot()` zmaže `wind` zo stupňov. Nové trasy stráži nový `tests/turbulence.test.mjs`.
- 3D: varovanie ako dnes, počas poryvu náklon, nos hore a jemné pohupovanie, potom pokoj; krídla sa kývajú, neohýbajú (odtrhli by sa svetlá a vrtule); kamera najviac 0,6 % šírky; útržky mrakov cez existujúce efekty bez nového vykreslenia; `fly_turb` raz za let, len v 3D.
- Robot: `let3dLet` (`bts`→`lon`) dostane poryvy, kontrola „obraz sedí do 3 px" vzorky počas poryvu preskočí. Strop celého robota 600 s.
- Popri tom overiť v `tests/robot/rest.mjs`, prečo `prestavka-rodic` raz padol na „po ukončení v noci je na letisku večer" (pravdepodobne čas pod záťažou); opraviť len test, ak sa to potvrdí.

## [x] M5: Pohľad zozadu (balík 4, Sonnet)
**Odkiaľ:** Paľo 29. 12.: v strede letu kamera zájde za lietadlo a syn zbiera hviezdy bez prekážok. Najťažšia úloha balíka, plán najprv architektovi.

**Čo syn uvidí**
1. Asi v polovici letu (keď práve nefúka poryv) lietadlo vletí do bieleho oblaku. Hlas `fly_rear` („Teraz letíme za lietadlom. Pozbieraj hviezdy!", vybral Paľo, `assets-raw/voice-b4/vybrane/fly_rear.mp3`).
2. Z oblaku vyletí a vidno ho zozadu: pred ním krajina, obloha a hviezdy v oblúkoch, ktoré letia oproti. Prstom ho posúva doľava, doprava, hore a dole, lietadlo sa pri tom nakláňa. Žiadne mraky, vtáky, vietor ani náraz.
3. Asi po 12 sekundách ďalší oblak a let pokračuje zboku presne tam, kde prestal.

**Hlavné rozhodnutie: pravidlá letu sa nemenia.** Je to medzihra mimo `scenes/flight/rules.js`: kým trvá, `rules.step()` sa nevolá, čas letu, prekážky, vietor a tváre stoja. Preto `tests/data/flight-v70.json` ani `flight.test.mjs` netreba meniť. Medzihra má vlastné čisté pravidlá v novom súbore (poloha za prstom, let hviezd, zber, koniec) s vlastným Node testom.
- Hviezdy idú do toho istého počítadla (`rules.stars`), najviac 8 za medzihru (zhruba toľko, koľko by ich za ten čas dal bežný let). Netrafená hviezda nič neberie.
- Prepnutie pohľadu je vždy celé skryté v oblaku (`ui/cloudWipe.js`): mraky, vtáky a hviezdy bežného letu sú navrhnuté len zboku a zozadu ich nesmie byť vidno. Po návrate má lietadlo krátko nezraniteľnosť (`rules.invuln`), prst treba položiť znova.
- Raz za let, na každej trase, len v 3D. V 2D náhrade nič.

**Ako:** záber `rearShot` a `camera.rear` už existujú (`three/flight/math.js`, `flight.json`), krajinu na strane kamery dostavia `lookFrom` (za oblakom, vopred, nech obraz nezastane). `Flight3d.js` má 238 riadkov: medzihru daj do `scenes/flight/rear.js` a `three/flight/`. Hviezdy zozadu natočené k hráčovi, aspoň 90 herných px pri zbere, zhovievavý dosah. Čísla v `data/port/flight.json` → `rear`. Rozpočet letu bez zvýšenia, počas medzihry nič nevzniká v pamäti, po desiatich letoch nerastie.
- Strata grafiky počas medzihry: starý let pokračuje s nazbieranými hviezdami. Domov funguje. Karta v pozadí medzihru zastaví. Prechod do pristátia, svetlo a denná doba bez zmeny. Turbulencie (M4) počas medzihry nie sú.

**Robot:** `robotState()` medzihry, jeden scenár ju odohrá celú (nazbiera hviezdy, skontroluje počítadlo, že čas letu stál a prekážky ostali na mieste), ostatné ju skrátia nastavením z testu, aby celý beh ostal do 540 s. Strata grafiky a domov uprostred. **Snímky:** vlet do oblaku, zozadu deň, noc, sneh, more, mesto, všetky tri lietadlá, obe krajné okná, návrat nabok.

**Hotovo:** `PRECACHE` a `CACHE_VERSION` +1, súbory do 300 riadkov, PROGRESS, ARCHITECTURE, jeden commit, celý robot raz (`--limit=12`, na pozadí, do 540 s). Bez pushu, `docs/STATE.md` nemeniť.

**Plán schválený architektom 30. 12. (session M5, základ v86):** celé znenie v odpovedi session, tu len rozhodnutia.
- Raz za let, v najbližšej pokojnej chvíli k 50 % trasy (42 až 56 %), mimo varovania aj poryvu, do konca letu aspoň 12 s. Oblak, 12 s zozadu, oblak; `rules.step()` zatiaľ stojí, dážď a sneh padajú ďalej, po návrate 1,8 s nezraniteľnosť.
- Nový záber `rear.shot` (yaw 90, pitch 8, dist 85), `camera.rear` ostáva. Presne 8 hviezd v oblúkoch, pri zbere 130 px, dosah ±220 × ±120 px, výplata najviac o 8 mincí za úsek viac.
- Zmeny architekta: zvislý šev v strede krajiny sa musí odstrániť; krajina zozadu ide okolo stredu trasy (začne o polovicu dráhy skôr), aby na krátkej trase nebolo vidno cieľ a potom zas stred; prst, ktorý syn po návrate stále drží, má lietadlo riadiť hneď, ak to ide cez dnešné `dragStart` bez zmeny pravidiel a bez skoku.
- Porucha `rear` vypne len medzihru. Robot: scenár `let3d-zozadu`, ostatné ju preskočia. K tomu oprava testu `vaha` (pod záťažou zmešká krátke fázy `puff` a `pan`).

## [x] Balík 5: suveníry a stavanie (schválil Paľo 2026-12-30)
**Spoločné pre T4 a S1 až S4**
- **Rozhodol Paľo:** suveníry po mestách v troch stupňoch, 7 zbierok, úroveň pilota za lety, stavanie len v Bratislave, stavbu odomkne zbierka a postaví sa za mince, veľké stavby dajú malý bonus k výplate, ozdoby sú na radosť. Strop 500 kreditov, len hlasy a zvuky.
- **Syn hrá testovaciu verziu a po dokončení balíka začne hru odznova.** Starý postup sa preto spätne neodmeňuje: album aj úroveň začnú od nuly. Starý save sa napriek tomu musí načítať bez straty mincí, lietadiel, vylepšení a rozletenej cesty, aj zo zálohy (`systems/backup.js`).
- **Tempo:** 5 až 8 letov za deň, jedna úroveň alebo hotová zbierka asi raz za hranie, všetko asi po 480 letoch. Čísla v `data/`, stráži ich Node test, ktorý odohrá stovky letov.
- **Nikdy:** časovače, čakanie, energia, denné tresty, náhodné balíčky, strata získaného, písmená a zaujímavosti o krajinách (zamietnuté), text okrem čísel a názvov miest.
- **Nové mestá neskôr** (Paľo sa pýtal 30. 12. 2026): každé nové mesto dostane aj suvenír. Čo raz dieťa odomklo alebo postavilo, mu nové mesto v zbierke nesmie vziať: S3 si odomknutie a postavený stupeň stavby uloží do save a nepočíta ho znova z police (Node test: pridať mesto do hotovej zbierky, stavba ostane).
- **Vzhľad:** všetko kódom v štýle 3D letiska, žiadne obrázky. Obsah (suveníry, zbierky, stavby, ozdoby, ceny) v `data/`, nie v kóde. Bez 3D hra beží ďalej, odmeny sa pripíšu, len sa nemusia ukázať v 3D.
- **Rozpočet letiska:** 22 vykreslení a 62 246 trojuholníkov, dnes takmer bez rezervy. Platí aj pre nástup, výplatu, vlajky a prestávku, ktoré kreslia ten istý svet.
- Celý robot (7 naraz, meranie skutočného času so značkou `alone: true`): v89 asi 460 až 480 s, strop pre S2 až S4 500 s, nové kontroly prednostne do existujúcich scenárov.

## [x] O1: Opravy po teste balíka 4 (Paľo 2026-12-30, Sonnet, pred programovaním T4)
**1. Pauza pred číslom stojiska.** Paľo: po „Nájdi stojisko číslo" je asi 1,5 s ticho, má to znieť plynulo.
- Príčina zmeraná: číslo sa púšťa hneď po dohraní vety (`standGame.js`, `say`), ale `st_stand.mp3` má 2,96 s a reč v ňom končí asi v 1,45 s. Čísla 10 až 99 (wav) sú orezané správne. `num_1`, `2`, `3`, `6`, `7`, `8`, `9` majú za slovom 1,5 až 3 s ticha, niektoré na konci lupnutie.
- Orezať ticho v tých istých nahrávkach (nič negenerovať, hlas ostáva), medzera medzi vetou a číslom 0,1 až 0,25 s. Slová nesmú byť useknuté, konce s krátkym stíšením.
- Tie isté nahrávky používa aj 2D náhrada (`stands.js`, `numberDelaySec` 1,6): číslo tam nesmie prerušiť vetu a medzera má byť podobná.
- Node test stráži, že reč vo vete a v číslach končí najviac 0,15 s pred koncom súboru (wav sa dá prečítať bez knižníc).

**2. Lietadlo v nočnom lete je príliš svetlé.** Paľo: farby má ako cez deň (aj v noci po daždi); má byť nočné a majú mu svietiť svetlá na krídlach a chvoste.
- Príčina: `three/flight/plane.js` pridáva lietadlu vlastné svetlo `lift` (`data/port/flight.json` → `plane.lift` = [0,16, 1,35]), v noci teda viac než celú jeho farbu. Svetlá (`Lights`, krídla červené a zelené, chvost blikavý, nos biely) tam sú, ale na takom svetlom trupe zaniknú.
- Cieľ: v noci tmavšie, do modra ako lietadlo na nočnom letisku a pri nočnom vzlete a pristátí, ale stále čitateľné proti oblohe, mrakom aj zemi. Okná a svetlá na krídlach a chvoste jasne svietia, chvost bliká. Platí aj pre súmrak (prechod je plynulý) a pohľad zozadu.
- Deň sa nesmie zmeniť. Dážď a sneh cez deň: lietadlo nesmie zaniknúť (preto `lift` vznikol), v noci v daždi a po ňom má byť nočné. Rozlíšiť teda noc od zamračeného dňa. Obrázok lietadla v ukazovateli trasy ostáva denný.
- Prechod vzlet → let → pristátie bez skoku v jase lietadla. Bez nových vykreslení. Hodnoty v dátach.
- Snímky pred a po, všetky tri lietadlá: deň, súmrak, noc, noc v daždi, noc po daždi, noc v snehu, dážď cez deň, nočný pohľad zozadu, posledná snímka vzletu a prvá letu v noci, posledná letu a prvá pristátia v noci.

**Nemení sa:** pravidlá letu, `flight-v70.json`, save, texty a výber čísel. **Hotovo:** `PRECACHE` a `CACHE_VERSION` v88, súbory do 300 riadkov, PROGRESS, AUDIO.md, BACKLOG `[x]`, jeden commit, bez pushu.

## [x] T4: Rýchlejší robot 2 (balík 5, Sonnet)
**Výsledok (30. 12.):** celý beh 446 s pri 7 naraz (predtým 511 s pri 6); cieľ 420 s nesplnený, architekt prijal do 460 s. Podrobnosti v PROGRESS.
**Odkiaľ:** celý beh trvá 470 až 520 s z cieľa 540 s a balík 5 pridá kontroly. Hra sa nemení (`CACHE_VERSION` ostáva v87). Plán najprv architektovi: kde sa čas míňa (zmerať, nie hádať) a čo ho skráti.
- Najdlhšie scenáre 30. 12.: `letisko-mesta` 111 s, `cesta-2` 105, `priamy-zem` 98, `cesta-1` 83, `aktualizacia` 83, `pristatie3d-strata` 80, `cesta-nula` 72, `letisko` 68, `globus` 67.
- **Cieľ:** do 420 s na tomto PC pri 6 naraz, **bez vypustenia kontrol a bez zmäkčenia limitov**. Zoznam kontrol pred a po musí sedieť (vzor T3 v PROGRESS), každá zrušená len ak ju iná preukázateľne robí.
- Skontrolovať, či viac ako 6 naraz pomôže a testy pritom nepadajú; ak nie, nechať 6.
- Doteraz občas padali pre záťaž: `prestavka-rodic`, `globus`, `let3d-strata`, `vzlet3d-plyn`, `aktualizacia`. Čo sa dá, previesť na herný čas (`timed`, `stepUntil`), ako `vaha`.
- **Overenie:** dva celé behy (semienka 11 a 43), oba bez pádu alebo s vysvetlením. PROGRESS, ARCHITECTURE časť 7, BACKLOG `[x]`, jeden commit, bez pushu.

## [x] S1: Suveníry a album (balík 5, Sonnet)
Plán najprv architektovi (mení dáta aj save).
**Čo syn uvidí**
1. Po pristátí v cudzom meste (po vlajke, pri výplate) dostane suvenír mesta: prvá návšteva bronzový, potom strieborný a zlatý. Suvenír sa zatočí, zaznie jeho názov a odletí do albumu. Pri ďalších návštevách sa naplní bodka k ďalšiemu stupňu, takže každý let niečo dá. Mince sa pritom dajú zbierať hneď.
2. Album: ikona na 3D letisku, sedem políc (zbierok), na každej suveníry jej miest. Nezískaný je tmavý obrys. Ťuk na suvenír ho zväčší, dá sa otáčať prstom a povie názov. Hotová polica svieti stupňom, ktorý majú všetky jej suveníry.
**Zbierky:** Stred (ber, zur, ams, par), Juh (rim, ath, ist, tun), Západ (lon, dub, mad, lis), Sever (sto, fin, mos), Púšť (alg, rak, cai), Ázia (tbs, gyd, ast, uln), Arábia (dxb, mct, sll). Bratislava suvenír nemá.
**Suveníry (3D z jednoduchých tvarov v `data/souvenirs.json`):** lon hodinová veža, par Eiffelova veža, ber Brandenburská brána, zur kravský zvonec, ams veterný mlyn, rim Koloseum, ath chrám so stĺpmi, ist mešita s kupolou, tun modré dvere, dub harfa, mad gitara, lis žltá električka, sto drevený koník, fin sob, mos matrioška, alg karavána s ťavou, rak lampáš, cai pyramída, tbs vínový džbán, gyd ohnivé veže, ast veža so zlatou guľou, uln jurta, dxb mrakodrap Burdž Chalífa, mct truhlička s kadidlom, sll palma s kokosom.
**Pravidlá:** návšteva sa zapíše práve raz, spolu s výplatou úseku (`trip.settle`), aj na ceste so zastávkami za každý úsek; domov, zavretie hry a druhý vstup nič nepridajú ani nestratia. Stupne podľa počtu návštev v dátach (návrh 1, 3, 6). `SAVE_VERSION` 7 s migráciou, začína prázdne.
**Ako:** čisté pravidlá v `systems/` s Node testom; modely ako jedna geometria na suvenír, stupeň mení len farbu a lesk; album je vlastný pohľad (vzor hangár), najviac 20 vykreslení. Vo výplate sa zmestiť do rozpočtu letiska a neprekryť kôpky, kartu letu ani domček v oknách 1280 × 800, 1024 × 900 a 1600 × 720.
**Snímky:** všetkých 25 suvenírov v troch stupňoch, album prázdny, rozrobený a plný, výplata so suvenírom cez deň a v noci, obe krajné okná.
**Hotovo:** `PRECACHE` a `CACHE_VERSION` +1, súbory do 300 riadkov, PROGRESS, ARCHITECTURE, BACKLOG `[x]`, jeden commit, celý robot raz na pozadí s pevným limitom. Bez pushu, `docs/STATE.md` nemeniť.

## [x] S2: Úroveň pilota (balík 5, Sonnet)
**Výsledok (30. 12.):** prahy 2 až 8 letov (po 475 letoch úroveň 63, nie asi 40; rozhodol architekt: medzera najviac 8), save 8. Podrobnosti v PROGRESS.
Plán najprv architektovi.
- **Úroveň rastie za dokončené lety,** nie za mince. Prahy v `data/` sa postupne predlžujú (prvá úroveň po 2 letoch, neskôr asi po 8), spolu asi 40 úrovní na 480 letov.
- **Obraz:** odznak s číslom a krúžkom postupu na 3D letisku a pri výplate. Nová úroveň: krátka oslava (konfety, hlas, najviac 3 s, dá sa preťuknúť) a ozdoba na letisko, ktorú si syn vyzdvihne do zásoby. Ozdoby sa ukladajú do save už teraz, umiestni ich S3; v S2 sa ukážu v zásobe v albume.
- **Ozdoby** (`data/`, 12 druhov, dajú sa získať viackrát): kvetinový záhon, lampa, lavička, strom, živý plot, vlajkový stožiar, fontánka, socha lietadla, balóny, smerovník, kvetináč, piknikový stôl. Poradie podľa úrovne je pevné, nie náhodné.
- **Tempo:** Node test odohrá 600 letov rozumným hráčom (dnešné ceny, dolet a mestá) a vypíše, po koľkých letoch príde každá úroveň, stupeň zbierky a lietadlo; hranice stráži.
**Hotovo:** `PRECACHE` a `CACHE_VERSION` +1, súbory do 300 riadkov, PROGRESS, ARCHITECTURE, BACKLOG `[x]`, jeden commit, celý robot raz na pozadí s pevným limitom. Bez pushu, `docs/STATE.md` nemeniť.

## [x] S3: Stavanie na letisku (balík 5, Sonnet)
Plán najprv architektovi. Najťažšia úloha balíka. Rozdelená na S3a (v91, základ a 4 stavby) a S3b (v92, kladivko, police, bonus, hlasy): hotové obe, pozri PROGRESS.

Do S3b (architekt, po kontrole S3a):
- Kúpa, ktorá počas návštevy prekročí strop asi o 900 trojuholníkov, je v poriadku, vyrovná sa pri ďalšom vstupe.
- Skrytie mrakov poistkou sa ešte nikdy nespustilo: overiť ho umelým znížením stropu, aj návrat.
- Slabý hráč (1 hviezdička, 1 úsmev) má prvú stavbu až po 27 letoch. Ceny a prahy ladí S4, v S3b ich nemeniť.
**Čo syn uvidí**
1. V Bratislave na 3D letisku tlačidlo s kladivkom. Po ťuku sa ukážu voľné miesta (čiarkovaný obrys) a dole police so stavbami a ozdobami, ktoré má. Zamknutá stavba ukazuje, ktorú zbierku treba.
2. Vyberie vec, ťukne na miesto, vec tam radostne vyrastie. Stavba stojí mince (veľké tlačidlo s cenou, ako v hangári), ozdoba nič.
3. Ťuk na postavené ho zdvihne a dá sa presunúť na iné voľné miesto alebo vrátiť do zásoby. Zadarmo, nič sa nestratí.
**Stavby:** sedem, každá za jednu zbierku a v troch podobách (bronz, striebro, zlato = väčšia a bohatšia, vylepšenie za mince na tom istom mieste). Návrh: nástupný most, druhé parkovisko, približovacie svetlá, hasičská stanica, kaviareň s terasou, vyhliadka, radar. V S3 hotové prvé štyri v prvej podobe, zvyšok S4.
**Miesta:** pevné v `data/port/` (asi 7 veľkých a 16 malých), mimo dráhy, stojiska, ciest a pohľadu na lietadlo. Presne určené stavby (most, svetlá, parkovisko) majú svoje miesto, ostatné si syn vyberie.
**Ako:** `three/builds.js` má z prototypu tri miesta, v hre vypnuté (`builds: false`); použiť, čo sa dá, `proto3d/` nesmie prestať fungovať. V hre všetko postavené spojiť do jednej geometrie, ktorá sa prestaví len pri zmene, a vykreslenie navyše ušetriť inde. V cudzom meste sa nekreslí nič. Save prežije zmenu dát (neznáma vec alebo miesto sa vráti do zásoby).
**Bonus:** veľká stavba pridá k výplate 1 mincu, spolu najviac 10, na karte výplaty je vidno, odkiaľ sú. Pravidlo v `economy.js`, suma v dátach.
**Snímky:** prázdne miesta, rozostavané, plné letisko cez deň, v noci a v snehu, police, obe krajné okná.
**Hotovo:** `PRECACHE` a `CACHE_VERSION` +1, súbory do 300 riadkov, PROGRESS, ARCHITECTURE, BACKLOG `[x]`, jeden commit, celý robot raz na pozadí s pevným limitom. Bez pushu, `docs/STATE.md` nemeniť.

## [x] S4: Zvyšné stavby, oslava zbierky a tempo (balík 5, Sonnet)
**Výsledok (30. 12.):** S4a (v93, tempo, oslava poličky) a S4b (v94, 7 stavieb v 3 podobách). Novú hru od začiatku po prvú stavbu robot neprešiel (tempo stráži Node test). Podrobnosti v PROGRESS.
- Zvyšné stavby a ich tri podoby, rozpočet letiska s úplne plným letiskom vo všetkých scénach, ktoré ho kreslia.
- Hotová zbierka: krátka oslava pri výplate (polica albumu sa rozsvieti, ukáže sa stavba, ktorú odomkla) a cesta rovno k stavaniu, keď je syn v Bratislave.
- Doladiť ceny a prahy podľa testu tempa: prvá stavba do 15 letov, ďalšia odmena asi raz za 5 až 8 letov, všetko asi po 480 letoch, žiadna medzera dlhšia ako 12 letov bez novej veci.
- Prejsť novú hru od začiatku robotom aspoň po prvú stavbu.
**Hotovo:** `PRECACHE` a `CACHE_VERSION` +1, súbory do 300 riadkov, PROGRESS, ARCHITECTURE, BACKLOG `[x]`, jeden commit, celý robot raz na pozadí s pevným limitom. Bez pushu, `docs/STATE.md` nemeniť.

## [x] O2: Prechod zo zverejnenej v66 na v94 a nová hra po prvú stavbu (po balíku 5, Sonnet)
**Prečo:** medzi v66 a v94 je 28 verzií, 3D let, album, stavanie a štyri zmeny save (6 → 10). Pred „zverejni" musí byť isté, že synovi na ostrej adrese nič nezmizne. V STATE sa táto úloha volá aj V1 (31. 12.).
**Základ:** stará verzia je `origin/master` (3c2fe07, v66). **Lokálny `master` je v51, nepoužívať.** Starý strom rozbaliť do dočasného priečinka mimo repa (`git archive`), nie prepínať vetvu. Overiť, že ostrá adresa naozaj podáva v66 (`docs/NASADENIE.md`). Podobný prechod už robila L4 a zverejnenie v66 (PROGRESS). Scenár `aktualizacia` len premenúva značku toho istého kódu, nedokazuje nič o v66.

**Časť A: prechod**
1. Jeden server na jednej pevnej adrese aj porte, `max-age=600`, najprv podáva strom v66, potom v94. Profil prehliadača ostáva ten istý.
2. Save vyrobiť **hraním v kóde v66**, nie rukou: nová hra s pár letmi; mince, lietadlá a vylepšenia (mince smie doplniť test, kúpa ide cez hangár v66); rozletená cesta so zastávkou; pristátý nevyplatený let (`due`); rozrobené odbavenie; záložný súbor z v66 obnovený vo v94.
3. Po prechode: save 6 → 10, mince, lietadlá, vylepšenia, miesto, cesta aj dlh sedia, dlh sa vyplatí práve raz, album a úroveň začnú od nuly, nič sa nezamkne. Pri prvom otvorení ide v66, pri druhom v94.
4. **Zmes verzií (najpravdepodobnejšia chyba).** Nový service worker môže prevziať cache, kým ešte beží stará stránka. Vyskúšať zámerne: (a) stránka v66, ktorá si uprostred štartu alebo hrania vypýta súbory a dostane ich z v94; (b) čo urobí `save.js` z v66, keď nájde save verzie 10 (ignoruje, spadne, alebo **prepíše prázdnym**). Prepísanie alebo strata postupu je chyba, ktorá bráni zverejneniu.
5. Bez internetu po prechode (server zastavený): celý let, výplata so suvenírom, album, stavanie v Bratislave. Každý zvuk (mp3 aj wav) je v cache v94, stará cache hry je preč, cache `proto3d` ostala.
6. Prerušená inštalácia (výpadok siete v polovici) nechá hrateľnú v66 a neskôr sa dokončí.

**Časť B: nová hra**
Od prázdneho save skutočným hraním, bez vložených mincí, po kúpu a postavenie prvej stavby (podľa testu tempa 9 až 13 letov). Zapísať, po koľkom lete prišlo čo (suvenír, úroveň, hotová polica, stavba), kde robot nevedel, čo ďalej, a chyby v konzole.

**Ako:** scenáre len ručné cez `--only=`, mimo predvoleného behu robota (ten má 491 z 540 s), každý s vlastným pevným limitom. Bez závislostí, súbory do 300 riadkov, dlhé behy na pozadí s limitom.
**Postup:** najprv krátky plán architektovi. Potom testy a **zoznam nájdených chýb s príčinou architektovi, hru zatiaľ nemeniť.** Opravy až po jeho súhlase.
**Hotovo:** commit s testami (hra bez zmeny, `CACHE_VERSION` ostáva v94). Ak bude oprava hry: zvlášť commit, v95, `PRECACHE`, Node test na opravu, celý robot raz (do 540 s) a overený prechod v94 → v95 so save z v94 (syn hrá testovaciu adresu). PROGRESS, ARCHITECTURE časť 7 (ako scenáre pustiť), BACKLOG `[x]`. Bez pushu, `docs/STATE.md` nemeniť.

## [x] Balík 6: väčšie letisko (schválil Paľo 2026-12-31) — hotové (v100), tablet OK, zverejnené 2027-01-01
**Poradie:** K1 rukáv a parkovisko → K2 väčší terminál → K3 druhá runway → K4 veľké cudzie letiská (K4a, K4b). Po jednej, plán vždy najprv architektovi.
**Rozhodol Paľo:** strop **500 kreditov** (len hlasy a zvuky); parkovisko zarába 1, 2 a 3 mince podľa podoby; rukáv v Bratislave slúži až po postavení mosta; väčší terminál odomkne úroveň pilota a postaví sa za mince, každý stupeň dá k výplate 1 mincu; druhá runway je len na pohľad; veľké budú Londýn, Paríž, Amsterdam, Istanbul a Dubaj. Upozornenie na prázdnu nádrž nevybral, nové mestá sú stále až vo finále.
**Spoločné pre K1 až K4**
- Všetko kódom vo vzhľade 3D letiska, obsah, ceny a čísla v `data/`. Bez 3D beží hra ďalej.
- **Rozpočet:** 22 vykreslení a 62 246 trojuholníkov, dnes takmer bez rezervy, platí pre všetky scény, ktoré letisko kreslia (letisko, nástup, hádanka, vzlet, pristátie, vlajky, výplata, prestávka). Strop sa nezvyšuje, čo treba, ušetriť inde. Snímky a meranie s úplne postavaným letiskom, Albatrosom a snehom.
- **Save:** syn hrá testovaciu verziu. Nič získané sa nestratí, zmena save len s migráciou a Node testom, vrátane zálohy a prechodu z v66.
- **Zakázané:** časovače, čakanie, tresty, texty okrem čísel a mien miest.
- **Robot:** v95 trvá 462 s, strop 540 s. Kontroly prednostne do existujúcich scenárov.
- **Hlasy:** nová veta len keď nestačí existujúca. Text a dôvod napísať architektovi do plánu, nahrávky vyrobí on a vyberie Paľo. Úloha na ne nečaká (chýbajúci súbor = ticho).
- **Hotovo pre každú:** `PRECACHE` a `CACHE_VERSION` +1, súbory do 300 riadkov, Node testy, celý robot raz na pozadí s limitom 12 min, ručný `prechod-verzie` z predošlej verzie na teste, PROGRESS, ARCHITECTURE, BACKLOG `[x]`, jeden commit. Bez pushu, `docs/STATE.md` nemeniť. Dlhé behy, ktoré na sebe nezávisia, púšťať naraz, ale nie popri celom robote.

## [x] K1: Nástupný rukáv naozaj slúži, parkovisko zarába (balík 6, Sonnet)
**Čo syn uvidí:** keď má v Bratislave postavený most, stredné a veľké lietadlo pri nástupe nečaká na schody. Syn rovnakým ťahom prstom pristaví k dverám rukáv, cestujúci prejdú presklenou chodbou z terminálu do lietadla a rukáv sa odsunie. Vrábček má nízke dvere, ostáva mu schody. Kým most nestojí a v cudzom meste, sú schody ako dnes.
- Dnes sa stojaci most pri nástupe, hádanke a svitaní nekreslí (`builds.json` → `scenes`), lebo stojí cez bránu. Pohyblivý rukáv s vysúvaním je v `three/bridge.js` (prototyp), nástup v `three/boarding/` a `data/port/boarding.json`.
- Tri podoby mosta majú byť pri nástupe poznať (aspoň farbou a výbavou). Pravidlá nástupu, počty, úsmevy, rozrobené odbavenie aj zastávky sa nemenia. Pokazené dáta rukáva = schody.
- Overiť dvere všetkých lietadiel, kameru, zakrytie cestujúcich a cestu dlane na malom okne. Pripraviť tak, aby K4 vedela ten istý rukáv použiť v cudzom meste.
- **Parkovisko:** `bonusReady` → `bonus` (1, 2, 3), `bonus.max` podľa skutočného súčtu tak, aby K2 mohla pridať 2 mince. Test tempa musí ostať v hraniciach.
**Snímky:** nástup rukávom, stredné a veľké, tri podoby, deň, noc, sneh, obe krajné okná, schody bez mosta, výplata s parkoviskom v tretej podobe.

## [x] K2: Väčší terminál (balík 6, Sonnet)
**Čo syn uvidí:** v kladivku je karta terminálu. Prvý stupeň pridá poschodie, druhý presklené krídlo. Stupeň odomkne úroveň pilota (karta ukáže odznak s číslom, ktoré treba) a postaví sa za mince na mieste dnešného terminálu. Po kúpe radostne vyrastie.
- Úrovne a ceny navrhnúť podľa testu tempa: prvý stupeň v prvých dňoch hrania po prvých stavbách, druhý ako dlhodobý cieľ. Mince sa po 150 letoch hromadia, terminál ich má zmysluplne míňať.
- +1 minca za stupeň do výplaty rovnakou cestou ako stavby. Save + migrácia. Terminál sa nedá presunúť ani vrátiť do zásoby.
- Nesmie zakryť lietadlo, bránu, rukáv z K1, ikonu a bublinu nad terminálom, vlajku ani miesta na stavby. Ťuk na terminál funguje na celej novej ploche. `flightClear` musí prejsť.
- Tvar pripraviť ako dáta, aby ho K4 použila pre cudzie letiská.
**Snímky:** všetky stupne, deň, noc, sneh, nástup, výplata, karta zamknutá, pripravená a hotová, obe krajné okná.

## [x] K3: Druhá runway na pohľad (balík 6, Sonnet)
**Čo syn uvidí:** v Bratislave je druhá dráha a občas z nej vzlietne cudzie lietadlo. Je tam od začiatku, nič nestojí.
- Miesto bez kopcov, stromov a stavebných miest, nesmie si ju pomýliť s dráhou, na ktorú sa pristáva (ďalej, užšia, bez navádzacích svetiel). Vidno ju z letiska, zo vzletu aj z pristátia bez skoku.
- Cudzie lietadlo len na letisku v pokoji, nikdy počas pristátia, vzletu, stavania ani výplaty. Bez ťuku, bez hlasného zvuku, nerušiť hlas. Rozpočet vykreslení drží aj s ním, inak sa lietadlo neukáže.
**Snímky:** letisko, pohľad zhora, vzlet, priblíženie, noc, sneh.

## [x] K4: Veľké cudzie letiská (balík 6, Sonnet)
Dve časti, plán naraz: **K4a** základ, dva typy a prvé dve mestá, **K4b** ostatné mestá a ladenie.
- Londýn, Paríž, Amsterdam, Istanbul a Dubaj dostanú väčší terminál a rukávy, každé má byť na prvý pohľad iné (tvar strechy, farby). Ostatné mestá sa nemenia. Typ letiska v `data/port/places.json`.
- Stredné a veľké lietadlo tu nastupuje rukávom vždy, aj keď syn doma most nemá. Vrábček schodmi.
- Vlajka, okolie, počasie, uvoľňovanie cesty, pristátie, výplata a zastávka fungujú ako dnes. Rozpočet zvlášť pre každé z piatich.
**Snímky:** päť miest, deň, noc a ich počasie, nástup, pristátie, výplata.

## [x] Balík 7: nové destinácie (schválil Paľo 2027-01-01)
**Poradie:** N1 opravy → N2 Island a Grónsko → N3 New York → N4 Dillí → N5 Keňa a Maldivy → N7 palivo → N6 ozdoby, tempo a prechod. Po jednej, plán vždy najprv architektovi (N1 stačí jednou vetou).
**Rozhodol Paľo:** 6 miest na dvoch nových poličkách; veľké letiská New York a Dillí; za stupeň novej poličky nový druh ozdoby; hlasy slovensky v dvoch verziách na výber, navyše pokyny po islandsky a hindsky; **strop 500 kreditov**, len hlasy. Hviezdička pri lete zozadu sa už nezopakovala, nič sa nemení.

| id | Mesto (`name`) | krajina, vlajka | `lang` | `geo` (letisko) | počasie | suvenír | polička |
|---|---|---|---|---|---|---|---|
| `kef` | Reykjavík | Iceland / Ísland, is | is | 63.99, −22.62 | dážď | papuchalk | `atlantik` |
| `goh` | Nuuk | Greenland / Kalaallit Nunaat, gl | – | 64.19, −51.68 | sneží celý rok | ľadový medveď na kryhe | `atlantik` |
| `nyc` | New York | United States, us | en | 40.64, −73.78 | slnko | Socha slobody | `atlantik` |
| `nbo` | Nairobi | Kenya, ke | en | −1.32, 36.93 | slnko | žirafa | `dialky` |
| `del` | Dillí | India / भारत, in | hi | 28.57, 77.10 | slnko | slon | `dialky` |
| `mle` | Maldivy | Maldives / ދިވެހިރާއްޖެ, mv | – | 4.19, 73.53 | slnko | morská korytnačka | `dialky` |

**Overené architektom (`routes.plan`, 2 zastávky):** z Bratislavy Reykjavík od doletu 1500, Nuuk od 2000, Dillí od 2600, New York, Nairobi a Maldivy pri 3200. Všetkých šesť miest spolu nezmení ani jednu doterajšiu trasu ani najbližšie mesto pri doletoch 900 až 3200. Pri 2000 a 2600 sa do Nuuku letí jedným dlhým úsekom (pravidlo L5), prijaté. Peking, Tokio a Praha zamietnuté: Peking ruší 13 trás z Ulanbátaru, Praha mení 86.

**Spoločné pre N1 až N6**
- **Syn hrá ostrú verziu v100 (save 11).** Nič získané sa nestratí, nové mesto nesmie zobrať stupeň hotovej poličky ani stavbu. Zmena save len s migráciou, Node testom a zálohou.
- Všetko kódom vo vzhľade 3D letiska, žiadne obrázky. Mestá, vlajky, suveníry, okolie, ceny a čísla v `data/`. Bez 3D beží hra ďalej.
- **Plochá mapa (náhrada bez 3D)** nové mestá nemá kde ukázať (`maps` je povinné pole, mapa končí pri Európe, Ázii a severe Afriky). Mesto bez miesta na mape sa na nej neukáže a nič nespadne, ani keď v ňom lietadlo stojí alebo cez ňu vedie cesta so zastávkou; domov sa dá letieť vždy.
- **Rozpočet:** 22 vykreslení a 62 246 trojuholníkov vo všetkých scénach s letiskom, strop sa nezvyšuje. Meranie s Albatrosom, večer, v počasí mesta.
- **Zakázané:** časovače, čakanie, tresty, texty okrem čísel a mien miest a krajín, výbuchy (sopka je pokojná, nanajvýš para).
- **Hlasy** dodá architekt (kľúče `dest_`, `land_`, `sou_`, `st_*_is`, `st_*_hi`), vyberá Paľo. Úloha na ne nečaká: kľúč v dátach áno, chýbajúci súbor = ticho; do `PRECACHE` len súbory, ktoré existujú.
- **Kam s hlasmi (od N1):** `data/voice/`, mestá a suveníry do `cities.json`, `st_*_is` a `st_*_hi` do `lang.json`. Vybrané nahrávky sú v `assets-raw/voice-b7/vybrane/{sk,is,hi}/`, úloha svojho mesta ich skopíruje do `assets/audio/voice/<jazyk>/` a zapíše do `docs/AUDIO.md`.
- **Stupne nových poličiek sa do save nezapisujú** (rozhodol architekt, 2027-01-01): syn dostane `atlantik` aj `dialky` naraz hotové, pokles pri pribudnutí mesta sa môže ukázať len na testovacej adrese.
- **Tempo:** so šiestimi mestami má bežný hráč všetko asi po 608 letoch (dnes 503). Horná hranica `bezny.all` v `tempo.test` sa zdvihne z 560 na 640 v úlohe, ktorá ju prvá prekročí (aj `FLIGHTS` s rezervou); prvá stavba a najdlhšie čakania ostávajú.
- **Robot:** dnes 92 scenárov asi 500 s, strop 540 s. Kontroly prednostne do existujúcich scenárov alebo Node testov.
- **Hotovo pre každú:** `PRECACHE` a `CACHE_VERSION` +1, súbory do 300 riadkov, Node testy, celý robot raz na pozadí s limitom 12 min, ručný `prechod-verzie` z predošlej verzie na teste, PROGRESS, ARCHITECTURE, AUDIO.md (ak pribudol hlas), BACKLOG `[x]`, jeden commit. Bez pushu, `docs/STATE.md` nemeniť. Snímky architektovi pred celým robotom.

## [x] N1: Opravy pred novými mestami (balík 7, Sonnet)
- **Bublina v Istanbule** je asi 17 px vpravo od ikony lietadla. Ikona má vlastné miesto (`places.json` → `cities.ist.terminal.icon`, `z` 7,4), bublina (`scenes/Port.js` → `placeIcon`, `three/play.js` → `iconSpot`) stojí na osi terminálu. Má stáť nad ikonou, ostatné mestá bez zmeny. Node test alebo kontrola v existujúcom scenári.
- **`data/voice.json`** má 304 riadkov a balík pridá asi 31 kľúčov. Rozdeliť na viac súborov tak, aby hra, testy, `PRECACHE`, service worker a nástroje v `tools/` čítali všetky. Žiadny kľúč, text ani súbor sa nezmení (porovnať zlúčený obsah pred a po).
- **Poistka trás:** Node test, ktorý stráži, že pridanie mesta nezmení dnešné trasy (uložené trasy všetkých dvojíc pri doletoch 900 až 3200 ako dáta testu alebo odtlačok).
**Snímky:** Istanbul s bublinou v oknách 1280 × 800, 1024 × 900 a 1600 × 720, jedno iné veľké mesto na porovnanie.

## [x] N2: Island a Grónsko, druhá strana albumu (balík 7, Sonnet)
**Čo syn uvidí:** na glóbuse pribudne Reykjavík a Nuuk. Na Islande stojí za letiskom zasnežená sopka a gejzír, z ktorého občas vyjde para. V Grónsku je ľad a sneh celý rok, more s kryhami a farebné drevené domčeky. Domov si privezie papuchalka a ľadového medveďa. Album má druhú stranu s novou poličkou.
- **Album:** prvá strana je plná (7 poličiek a ozdoby). Druhá strana na veľkú šípku alebo potiahnutie prstom, bez textu, do 20 vykreslení. Poličke `atlantik` ukázať aj tretie miesto (New York) ako obrys až v N3, polička v N2 má dve mestá. Pripraviť miesto pre obe nové poličky. Prahy `tiers` nových poličiek navrhnúť podľa testu tempa.
- **Stupeň už hotovej poličky sa pridaním mesta v N3 nesmie znížiť** ani stratiť už získanú vec.
- **Sneh celý rok:** dnes sneží len v sezóne (`systems/weather.js` → `at`, `ui/season.js`). Nuuk sneží vždy; všetky scény sa pýtajú `weather.at`, hlas `land_goh_snow`. Vianočné veci sa tým mimo sezóny nezapnú.
- **Glóbus:** `tests/globe.test.mjs` chce mesto na pevnine, Nuuk leží tesne vedľa zjednodušeného pobrežia. Medze otáčania a značky pri Grónsku overiť (`view.json`).
- Dva nové typy okolia v `places.json` (sopečný ostrov, ľad), let aj pristátie ich použijú. Polička nemá stavbu, hra to musí zniesť (`builds.json` → `shelf`).
**Snímky:** obe mestá deň, súmrak, noc, dážď na Islande, pristátie, glóbus so všetkými značkami severu, vlajky, suveníry v troch stupňoch, obe strany albumu v troch oknách.

## [x] N3: New York, veľké letisko (balík 7, Sonnet)
**Čo syn uvidí:** prvý let do Ameriky. Za letiskom rad vysokých mrakodrapov a Socha slobody pri vode, vlastný terminál a rukáv (ako K4). Zo zahraničia znejú hotové anglické pokyny.
- Typ strechy a dominanta ako záznam v `three/roofs.js` a `three/landmarks.js`, rukáv v `boarding.json` → `bridge.cities`. Má byť na prvý pohľad iný než Londýn a Dubaj.
- Vlajka USA čitateľná aj malá (značka na glóbuse, hádanie vlajky). Mesto leží v zjednodušenom pobreží vo vode, posunúť `geo` na pevninu čo najmenej; trasy a dolety musia ostať ako v tabuľke.
- Dokončí poličku `atlantik` (Socha slobody).
**Snímky:** ako K4 (deň, večer, noc, nástup rukávom a schodmi, pristátie, výplata), glóbus s trasou Bratislava – Reykjavík – Nuuk – New York, polička.

## [x] N4: Dillí, veľké letisko (balík 7, Sonnet)
**Čo syn uvidí:** teplá farebná India: palác s kupolami za letiskom, vlastný terminál a rukáv, slon ako suvenír. Po slovenskej vete zaznie hindčina.
- Nesmie vyzerať ako Istanbul (kupoly, mešita): iný tvar aj farby, napríklad červený pieskovec, oblúky, malé altánky na streche. Dominanta je palác alebo brána, nie chrám.
- Založí poličku `dialky` (v N4 jedno mesto, miesto pre tri).
- Hindské pokyny `st_*_hi` vrátane rukáva.
**Snímky:** ako N3.

## [x] N5: Keňa a Maldivy (balík 7, Sonnet)
**Rozhodol Paľo (2027-01-01):** Maldivy syn vidí už teraz, ale doletí tam až hydroplánom (balík 8).
**Čo syn uvidí:** v Keni savanu s akáciami, v diaľke zasneženú horu a zopár zvierat ďaleko od dráhy. Na glóbuse Maldivy so zámkom a malým hydroplánom; po ťuknutí väčší hydroplán a hlas „Na Maldivy letí hydroplán. Ten ešte nemáme.“
- Dôvod zámku je v dátach (`needs: "hydroplan"`), nie v kóde podľa mesta. Žiadne dnešné lietadlo tam nedoletí ani cez zastávku, Maldivy nie sú ani najbližšie mesto zadarmo, ani zastávka. Hra nespadne, ani keby bola poloha `mle`.
- Maldivy v `land.json` nie sú: na glóbus pridať malý ostrovček kódom alebo dátami (nie sťahovať súbor), `globe.test` ho musí poznať.
- Letisko, krajina a pristátie na Maldivách, aj hlasy `dest_mle`, `land_mle`, `sou_mle` (hotové v `assets-raw/voice-b7/vybrane/sk/`), prídu až v balíku 8.
- Zvieratá v Keni sú na radosť: nikdy na dráhe, neutekajú pred lietadlom ani sa im nič nestane. Anglické pokyny v Nairobi sú hotové.
- Polička `dialky`: slon, žirafa a korytnačka ako obrys, dokončí sa až v balíku 8. Testy „všetko dosiahnuteľné“ a tempo počítajú len s dostupnými mestami.
**Snímky:** Nairobi ako N2, žirafa v troch kovoch, polička s obrysom korytnačky, glóbus s Maldivami a ťuknutie na ne.

## [x] N7: Tankovať aj na krátky let (balík 7, Sonnet, pred N6)
**Rozhodol Paľo (2027-01-01):** syn zistil, že s prázdnou nádržou lieta na krátke lety. Odteraz treba palivo aj do najbližšieho mesta. Keď nemá dosť mincí, chýbajúce palivo dostane zadarmo. Domov do Bratislavy sa dá letieť vždy.
- **Dosiahnuteľnosť sa nemení:** najbližšie mesto je ďalej dostupné, aj keď je za doletom (Ulanbátar, Astana). `routes.plan`, `legal`, `skipFree` a `routesKept.test` bez zmeny. Mení sa len palivo: `economy.pinState` a `routes.legFuel` (najbližšie mesto: potrebné km, najviac plná nádrž). Do Bratislavy ostáva 0.
- **Nikdy neuviazne:** pri priamom lete bez cesty dnes `economy.refuel` bez `need` nedá nič zadarmo. Kto nemá dosť mincí na úsek do najbližšieho mesta, dostane ťukom na nádrž presne chýbajúce km zadarmo (pravidlo ako `need` na ceste so zastávkami). Platí pre 0 mincí, málo mincí aj dolet 900. Mesto ďalej ako najbližšie sa zadarmo netankuje.
- Ťuk na mesto s kvapkou: dnešné `st_fuel_need` a rozblikaná nádrž, na glóbuse aj plochej mape, tlačidlo cesty na letisku ukáže tankovanie. Žiadny nový hlas ani text.
- **Prechod:** rozletená cesta z v100, ktorej ďalší úsek bol zadarmo, sa po aktualizácii dá dokončiť (natankovať alebo zadarmo). Save bez zmeny.
- Node test: z každého mesta, každé lietadlo a stupeň doletu, prázdna nádrž a 0, 5 a veľa mincí: vždy sa dá pokračovať. Upraviť `trip`, `shortcut`, `tempo`, `pilotTempo` a scenáre robota; prvá stavba a čakania v tempe ostanú v hraniciach.
**Snímky:** glóbus s prázdnou nádržou (najbližšie mesto s kvapkou, Bratislava voľná), letisko na zastávke s tankovaním.

## [x] N6: Ozdoby za nové poličky, tempo a prechod (balík 7, Sonnet)
**Čo syn uvidí (zmenil Paľo 2027-01-01):** za PRVÚ NÁVŠTEVU nového mesta dostane nový druh ozdoby na letisko, nie za stupeň poličky. Umiestni si ju ako ostatné ozdoby. Reykjavík snehuliak, Nuuk iglu, New York žltý taxík, Dillí slon, Nairobi žirafa. Slnečník s lehátkom za Maldivy príde v balíku 8, dovtedy sa neukazuje.
- Ozdoba sa pripíše práve raz na stupeň, v tom istom zápise ako výplata (`trip.settle`), aj spätne, ak stupeň už mal pred touto verziou. Ukáže sa v oslave poličky a v albume. Save s migráciou, ak treba. Každá najviac 200 trojuholníkov, `flightClear` musí prejsť na všetkých miestach.
- **Tempo:** `tempo.test` a `pilotTempo.test` s novými mestami a ozdobami, hranice z balíka 5 ostávajú. Dnes: prvá stavba 9 až 13 letov, najdlhšie čakanie na niečo nové 8 letov aj s úrovňami.
- **Prechod zo zverejnenej v100:** `prechod-verzie` a všetky `prechod-*` z v100 (9b08f6e) na túto verziu, save 11 s plnými poličkami, rozletenou cestou, rozrobeným odbavením, zálohou a bez siete. Nič získané sa nestratí.
**Snímky:** všetky nové ozdoby deň a noc, oslava, album, krabica ozdôb.

## [ ] Balík 8: hydroplán a vodné ciele (schválil Paľo 2027-01-02)
**Poradie:** W1 hydroplán → W2 voda a Maldivy → W3 Bled a Loch Ness → W4 Geirangerfjord a Viktóriino jazero → W5 Vancouver a Bajkal → W6 ozdoby, tempo a prechod. Po jednej, plán vždy najprv architektovi.
**Rozhodol Paľo (2. 1.):** najprv hydroplán, vystupovanie a veľké lietadlá sú balík 9; okrem Maldív, Bledu a Loch Ness všetky štyri ponúknuté ciele (spolu sedem vodných); cena hydroplánu okolo 5000 mincí, presné číslo podľa tempa; hlasy slovensky v dvoch verziách na výber, navyše pokyny po slovinsky a nórsky; **strop 500 kreditov**, len hlasy.

| id | Miesto (`name`) | krajina, vlajka | `lang` | `geo` (voda) | suvenír (návrh) | polička | ozdoba (návrh) |
|---|---|---|---|---|---|---|---|
| `mle` | Maldivy | už v hre | – | 4.19, 73.53 | morská korytnačka (hotová) | `dialky` | slnečník s lehátkom |
| `bled` | Bled | Slovenia / Slovenija, si | sl | 46.36, 14.09 | drevená loďka | `jazera` | zvonica s kostolíkom |
| `ness` | Loch Ness | Scotland, škótska vlajka | en | 57.32, −4.42 | priateľská Nessie | `jazera` | Nessie v jazierku |
| `baj` | Bajkal | Russia / Россия, ru | – | 51.85, 104.87 | tuleň nerpa | `jazera` | tuleň s loptou |
| `gei` | Geirangerfjord | Norway / Norge, no | no | 62.10, 7.09 | vikingská loď | `fjordy` | vodopád na skale |
| `vik` | Viktóriino jazero | Uganda, ug | en | 0.05, 32.50 | hroch | `fjordy` | hroch |
| `van` | Vancouver | Canada, ca | en | 49.29, −123.11 | veľryba | `fjordy` | totem s orlom |

**Počasie (podľa nahratých viet):** Loch Ness a Vancouver dážď, ostatné slnko.
**Vety:** „Letíme na jazero Bled / na Loch Ness / na Bajkal / do fjordu Geiranger / na Viktóriino jazero / do Vancouveru.“; „Na jazere Bled svieti slnko.“, „Na Loch Ness prší.“, „Na Bajkale svieti slnko.“, „Vo fjorde Geiranger svieti slnko.“, „Na Viktóriinom jazere svieti slnko.“, „Vo Vancouveri prší.“; suveníry „Drevená loďka z jazera Bled.“, „Nessie z jazera Loch Ness.“, „Tuleň z Bajkalu.“, „Vikingská loď z fjordu Geiranger.“, „Hroch z Viktóriinho jazera.“, „Veľryba z Vancouveru.“

Id nesmú kolidovať s dnešnými. Názov poličky `fjordy` je len kľúč, text sa neukazuje. Vlajku Ruska má už Moskva: kvíz vlajok nesmie mať dve správne odpovede (Omán s dvoma mestami už v hre je, použiť to isté pravidlo).
**Vzdialenosti:** najbližšie mesto k Bledu je Bratislava 310 km, k Loch Ness Dublin 448, k Bajkalu Ulanbátar 466, ku Geirangeru Štokholm 646, k Viktóriinmu jazeru Nairobi 516, k Maldivám Salála 2556, k Vancouveru New York 3906 (Nuuk 4380). Hydroplán preto potrebuje najvyšší dolet aspoň 4000; do Vancouveru sa letí ako samostatná cesta z New Yorku.

**Spoločné pre W1 až W6**
- **Syn hrá ostrú verziu v107 (save 11) od 2. 1. 2027.** Nič získané sa nestratí, hotová polička ani stavba neklesne. Zmena save len s migráciou, Node testom a zálohou.
- **Platia všetky spoločné pravidlá balíka 7:** kódom a v `data/`, žiadne obrázky, bez 3D hra beží ďalej, plochá mapa bez miesta nespadne, 22 vykreslení a 62 246 trojuholníkov, žiadne časovače ani tresty, robot do 540 s, „Hotovo pre každú“. Ručný prechod je z v107.
- **Nikdy neuviaznuť.** Lietadlo stojace na vode, prázdna nádrž, 0 mincí, rozletená cesta, obnovená záloha: vždy sa dá pokračovať aj vrátiť domov. Na vodnom mieste sa nedá prepnúť na lietadlo, ktoré z vody nevzlietne.
- **Trasy ostatných lietadiel sa nezmenia** (`routesKept` bez zmeny odtlačku): vodný cieľ nie je pre ne cieľom ani zastávkou ani najbližším mestom.
- **Voda je pokojná a bezpečná:** žiadne potopenie, búrka ani nebezpečné zviera. Nessie a hroch sú priateľskí.
- **Hlasy** dodá architekt do `assets-raw/voice-b8/vybrane/`, vyberá Paľo. Úloha na ne nečaká. Hotové z balíka 7: `dest_mle`, `land_mle`, `sou_mle`, `need_hydro`.

## [x] W1: Hydroplán v hangári, na letisku a v lete (balík 8, Sonnet)
**Čo syn uvidí:** v hangári pribudne štvrté lietadlo s plavákmi aj kolesami. Našetrí si naň, kúpi ho, vylepší a lieta s ním do všetkých dnešných miest.
- **Najprv** rozdeliť `src/systems/data.js` (298 riadkov) bez zmeny správania.
- Lietadlo ako dáta v `data/planes.json` (`water: true`), model kódom vo vzhľade ostatných, podobný značke hydroplánu, ktorú syn už pozná z glóbusu. Cena okolo 5000, kapacita a vylepšenia podľa tempa, najvyšší dolet aspoň 4000.
- Všetky scény, kde lietadlo vystupuje: hangár a výber, letisko, tlačenie, nástup po schodoch, vzlet, let, pristátie na dráhe, výplata, prestávka, glóbus, kabína a prístroje, záložné 2D sprity.
- Pravidlo „kam smiem“ podľa lietadla (`routes.flyable`): vodné miesta zatiaľ zamknuté pre všetkých, pravidlo pripraviť tak, aby W2 len otvoril dáta. Hláška `need_hydro` nesmie klamať, keď ho syn už má.
- Posúdiť zvýšenie `SAVE_VERSION` (ARCHITECTURE, „Nové lietadlá“).
**Snímky:** hangár so štyrmi lietadlami v troch oknách, letisko deň a noc, nástup, vzlet, let, pristátie, výplata, glóbus.

## [x] W2: Pristátie na vode, mólo a Maldivy (balík 8, Sonnet)
**Stav (2027-01-02):** hotové. W2a (v109): celá slučka na vode a otvorené Maldivy. W2b (v110): slnečník a album pre 12 ozdôb, hangár na vode, chatky, loďky a slnečníky, uvoľnenie peny a tieň hydroplánu. Doladenie vĺn a peny nebolo v rozsahu W2b, ktorý určil architekt. Detaily v `docs/PROGRESS.md`.
**Čo syn uvidí:** hydroplán pristane na vode, spraví vlny a penu a dopláva k mólu. Prvý cieľ sú Maldivy s palmami, chatkami nad vodou a tyrkysovým morom.
- Vodné miesto namiesto letiska: mólo, domček, hladina. Pristátie a vzlet rovnakým ovládaním ako na dráhe, len na vode. Zastávka, tankovanie, nástup po móle, odlet, výplata, vlajka, album. Typ miesta v dátach, aby W3 až W5 pridávali len údaje a okolie.
- Maldivy sa otvoria pre hydroplán, polička `dialky` sa dá dokončiť, slnečník s lehátkom za prvú návštevu.
- Prepnutie lietadla na vode, prázdna nádrž na vode, cesta cez vodné aj pozemné miesta, rozrobený let: navrhnúť a otestovať.
**Snímky:** priblíženie, dosadnutie, mólo deň, súmrak a noc, nástup, vzlet, výplata, glóbus.

## [x] W3: Bled a Loch Ness (balík 8, Sonnet)
**Stav (2027-01-02):** hotové (v111). Detaily a návod na ďalšie vodné miesto v `docs/PROGRESS.md`.
**Čo syn uvidí:** Bled s ostrovčekom, kostolíkom a hradom na skale, hneď vedľa domova. Loch Ness s hradom a priateľskou Nessie, ktorá občas vykukne.
- Nová polička `jazera` na tretej strane albumu (tretie miesto Bajkal príde vo W5), prahy podľa tempa; stupeň poličky sa do save neukladá (rozhodol architekt: balík 8 sa zverejní až po W5 a W6, syn tretie mesto dostane v rovnakom vydaní). Suveníry, vlajky, kvíz, pokyny po slovinsky (`st_*_sl`).

## [ ] W4: Geirangerfjord a Viktóriino jazero (balík 8, Sonnet)
**Čo syn uvidí:** fjord s vysokými skalami a vodopádmi, jazero v Afrike s hrochmi pri brehu.
- Nová polička `fjordy` (tretie miesto Vancouver príde vo W5). Suveníry, vlajky, kvíz, pokyny po nórsky (`st_*_no`).

## [ ] W5: Vancouver a Bajkal (balík 8, Sonnet)
**Čo syn uvidí:** prístav hydroplánov s mrakodrapmi, horami a veľrybou, a jazero Bajkal s tuleňmi.
- Obe poličky sa doplnia na tri miesta. Kvíz s ruskou vlajkou. Cesta do Vancouveru z New Yorku a späť domov bez uviaznutia.

## [ ] W6: Ozdoby vodných miest, tempo a prechod (balík 8, Sonnet)
- Šesť ozdôb za prvú návštevu (tabuľka), miesta v albume, krabica. Tempo so štvrtým lietadlom a siedmimi miestami, cena hydroplánu dolaďená podľa výpočtu.
- **Prechod zo zverejnenej v107:** `prechod-verzie`, `v100-*` prerobené na základ v107, save 11 so všetkým získaným, rozletená cesta, rozrobené odbavenie, záloha, bez siete.

## [ ] Balík 9: vystupovanie, obrie a nadzvukové lietadlo (rozsah vybral Paľo, zadania ešte nie sú)
- **Vystupovanie po pristátí:** len v cieli cesty, nie na zastávkach. Syn pritiahne schody alebo rukáv, otvorí bránu a cestujúci vyjdú (ako nástup, `scenes/Boarding.js`, opačne), pred výplatou. Odhad 20 až 30 s navyše.
- **Obrie dvojposchodové** (veľa cestujúcich) a **nadzvukové** (najrýchlejšie), drahšie než hydroplán, do New Yorku bez zastávky. Preveriť kapacitu haly a nástupu, rozpočet trojuholníkov, `routes.plan` pri veľkom dolete.

## Odložené nápady
- **Suveníry do zbierky** (namiesto albumu pohľadníc): originálny suvenír ako odmena za vzdialenú destináciu. Neskôr, treba kresby alebo Magnific.
- **Želania cestujúcich:** zatiaľ nie. Ak by každý zo 6 cestujúcich chcel inam, rozhodovanie je pre 6-ročného ťažké; systém treba najprv doladiť (napr. jedno spoločné želanie na let).
- **Pilot máva:** zamietnuté.
- **Nové druhy odmien** (po S4): nové druhy ozdôb pribúdajú len do 75. letu a 14 malých miest je plných asi po 91. lete.
  Ďalší kus známej ozdoby sa rátal v tempe ako nová vec; čo by dávalo nové veci neskôr, treba vymyslieť.
