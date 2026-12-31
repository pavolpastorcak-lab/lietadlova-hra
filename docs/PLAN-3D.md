# Plán: domáce letisko v 3D a obnova hry (schválil Paľo 2026-12-22)

## Rozhodnutia
- **Skutočné 3D, postupne.** Knižnica Three.js (MIT) lokálne vo `vendor/`, bez buildu a CDN. Dnešná 2D hra (Phaser) beží ďalej a časti sa vymieňajú po jednej, takže hra je hrateľná po každej úlohe.
- **Modely kódom, nie cez Magnific.** Jeden 3D model z Magnificu stojí 580 až 1035 kreditov, geometria v kóde 0. Magnific len na hlasy a zvuky.
- **Jeden zdroj grafiky:** z 3D modelov lietadiel sa vyrenderujú aj 2D sprity pre staré scény. Štýl tak sedí aj počas prechodu. Synove sprity sa nahradia, súbory ostanú v repozitári.
- **Letisko je vymyslené**, má vlastný názov a začína malé. Krajina okolo je vymyslená.
- **Lietadlá** od malého vrtuľového po veľké štvormotorové. Tvarom pripomínajú skutočné typy, názvy a nátery sú vlastné (hra je verejne na webe).
- **Testovacia adresa: Netlify**, vetva `test`, vlastný save a cache. Ostrá hra ostáva na GitHub Pages (sťahovanie by zmazalo postup, save je viazaný na adresu).
- **Ovládanie dotykom.** V 3D letisku (zmena po teste Paľa 2026-12-22): jeden prst **posúva**, dva prsty približujú a pootočením otáčajú, ťuk vyberá, ťuk na lietadlo ho sleduje. Otáčanie má aj tlačidlo s ikonou, aby šlo jedným prstom. Výnimka z pravidla jedného prsta platí len tu, všetko podstatné musí ísť aj jedným prstom. Minihry a let ostávajú na jednom prste.

## Čo zasahuje do kostry hry
Bez zmeny sa prenesú pravidlá, dáta (26 miest, ceny, trasy), save, ekonomika a všetky hlasy. V kóde je to asi 650 z 4 070 riadkov. Scény a kreslenie sú viazané na Phaser a pri prechode sa píšu nanovo.

| Nápad | Závisí od 3D? | Kedy |
|---|---|---|
| Vianoce, záloha, rodičovský kútik, testovací robot | nie | hneď |
| Kontrola kufrov nanovo, váženie kufrov, čas a rýchlosť letu | nie | pred 3D letiskom |
| Budovanie letiska, parkovisko, nové lietadlá, hangár | áno, je to jadro 3D | po schválení prototypu |
| Pamiatky pri pristátí, riadiaca veža, umývanie, zvláštne lety | áno, v 2D by sa robili dvakrát | po 3D letisku |

## Balík 2 v 3D (SCHVÁLENÝ, Paľo 2026-12-22)
**Odpovede Paľa:** letisko prvé; v cudzine letisko daného mesta (vlajka, iné okolie, lietadlo na ňom vždy stojí); strop 1000 kreditov; zverejniť až s celým balíkom 2, ostrá hra je dovtedy v51.
Poradie: **D1a ✔ → D1c ✔ → test na tablete ✔ → D2a ✔ → D2b ✔ → D1b ✔ → G1 ✔ → G2 ✔ → G3 ✔ → D3 ✔ → D4 ✔ → D5 ✔.** (G1 až G3 pridal Paľo 2026-12-23.) Nahradí balík 2 a časť balíka 3 nižšie. Hra ostáva hrateľná po každej úlohe, pravidlá, ceny, save a výplata sa nemenia.

| # | Úloha | Čo syn uvidí | Veľkosť |
|---|---|---|---|
| D1a | **3D základ v hre a letisko ako domov.** Moduly z `proto3d/` do hry, spoločné plátno, dotyk, zvuk, offline, kvalita podľa zariadenia. | Hra začne na 3D letisku, stojí na ňom jeho lietadlo, ťuk naň otvorí mapu. | M |
| D1b | **Letisko mesta:** vlajka krajiny (z D2), iné okolie, počasie a ročné obdobie podľa mesta (`weather.at`), rovnaké ako pri pristátí. | Po pristátí stojí v Londýne, nie doma. | M |
| D1c | **Odbavenie cez terminál** (Paľo 2026-12-22): lietadlo → mapa → destinácia → odbavenie. Po odchode z rozrobeného odbavenia je nad terminálom ikona cestujúcich, ťuk na terminál pokračuje. | Vidí, čo treba dokončiť, a nepríde o rozrobený let. | S |
| D2a | **Vlajky kódom**, kresba v dátach. Opraví 5 zlých vlajok. Plus bezpečná aktualizácia hry. | Nové vlajky na mape, v kvíze a v hangári. | S |
| D2b | **Tlačidlá a ikony kódom** v štýle 3D letiska (domov, mince, glóbus, nádrž, hviezda, smajlík…). | Jednotné tlačidlá vo všetkých scénach. | M |
| D3 | **3D odbavovacia hala:** cestujúci skladaní z častí (zakaždým iní), check-in, rôzne kufre a batohy, pás. Rovnaké pravidlá ako dnes. | Živá hala namiesto obrázkov. | M |
| D4 | **Röntgen nanovo:** kufor ide cez röntgen, veci sú skryté za sebou, náročnosť rastie, úloha je zakaždým iná. | Kontrola, ktorá nenudí. | M |
| D5 | **Nástup do 3D lietadla** (schody alebo rukáv, brána) a výmena starého odbavenia za nové. | Celé odbavenie v 3D. | M |
| G1 | **3D glóbus namiesto mapy:** otáčanie prstom, zoom, vlajky a bodky podľa priblíženia. | Zemeguľa v štýle 3D letiska, Omán sa dá ľahko trafiť. | M |
| G2 | **Trasa a potvrdenie:** ťuk na mesto nakreslí oblúk letu, veľké tlačidlo ho potvrdí. | Vidí, kam poletí, a môže si to rozmyslieť. | S |
| G3 | **Medzipristátie:** na ďaleké mesto hra navrhne zastávku na dotankovanie. | Doletí aj ďalej, než má dolet. | M |

### Nové odbavenie D3 až D5 (rozhodol Paľo 2026-12-23)
- **Pohľad:** kamera šikmo zhora, zblízka na aktuálnu stanicu, k ďalšej sa posunie sama. Prstom sa neovláda.
- **Cestujúci:** hračkárske figúrky (väčšia hlava, oblé telo, jednoduchá tvár s úsmevom), pri každom lete iní.
- **Viditeľnosť:** aj na testovacej adrese ostáva staré odbavenie, kým nie je hotové D5. Nová hala sa dovtedy otvorí len odkazom `?hala=1`. (Od v69, 2026-12-24, hrá nové odbavenie každému.)
- **Röntgen (D4):** na veľkej obrazovke farebné obrysy vecí poukladané cez seba, syn ich prstom odsúva a čo do lietadla nepatrí, potiahne do koša.
  - **Náročnosť rastie podľa počtu letov** („syn je celkom šikovný"), so stropom v dátach.
  - **Poistka:** keď vec dlhšie nenájde alebo sa viackrát pomýli, ukáže sa tlačidlo pomoci; po ťuku hra zakrúžkuje, čo treba odstrániť. Pomoc nič neberie.
  - **Striedanie:** asi 20 druhov vecí; niekedy je kufor v poriadku a pustí sa zeleným tlačidlom (asi 2 hlasy); občas treba nájsť stratenú vec podľa obrázka (asi 6 až 10 hlasov). Spolu asi 85 kreditov, len po slovensky.
- **Nástup (D5):** vonku na 3D letisku mesta, s vlajkou a počasím, syn pritiahne schody. Schody majú všetky lietadlá, rukáv ostáva ako odmena za stavanie v balíku 3.
- **Bez 3D** (rozhodol architekt): staré 2D odbavenie ostane ako náhrada aj po D5, tak ako plochá mapa pri glóbuse.

### Glóbus a medzipristátie (Paľo 2026-12-23)
Zadanie Paľa: mapa posúvateľná a so zoomom, „ideálne ak by to bola rovno zemeguľa v našom 3d štýle", pri oddialení vlajky zmenšené alebo len bodky, pri výbere trasa letu a tlačidlo na potvrdenie, pri dlhej trase návrh letiska na medzipristátie a dotankovanie. Rozhodol: **po D1b, pred odbavením** a **na zastávke cestujúci ostanú sedieť**.
- **Jeden glóbus** nahradí obe ploché mapy aj prepínač. Polohy miest sa počítajú z `geo` v `data/destinations.json`, nie z ručných súradníc. Otvorí sa nad miestom, kde stojí lietadlo.
- **Ovládanie:** jeden prst otáča, dva prsty približujú, dvojťuk priblíži. Medze otáčania a zoomu v dátach, aby sa syn nestratil nad prázdnym oceánom.
- **Vlajky a bodky:** kde je miesto, je vlajka, inak bodka. Ťuk na zhluk bodiek priblíži, nikdy nevyberie náhodné mesto. Najbližšie dvojice: Londýn a Paríž 350 km, Dubaj a Maskat 350 km.
- **Výber:** prvý ťuk ukáže oblúk z aktuálneho letiska a povie mesto, druhý ťuk na veľké tlačidlo potvrdí. Ťuk inam výber zruší.
- **Medzipristátie:** ak je mesto ďalej než dolet, hra nájde trasu s najmenej zastávkami, z nich najkratšiu, a nakreslí ju po úsekoch. Ak trasa neexistuje, ukáže na nádrž v hangári (väčší dolet).
- **Na zastávke:** každý úsek je skutočný let s pristátím. Cestujúci ostanú sedieť, syn len natankuje na 3D letisku a letí ďalej. Odmena za oba úseky. Rozletená cesta sa uloží ako rozrobené odbavenie (D1c) a dá sa v nej pokračovať neskôr. Bez mincí sa na zastávke natankuje zadarmo, aby cesta neuviazla.
- **Spočítané z dnešných dát (z Bratislavy):** dolet 2 600 km: Maskat cez Tbilisi (4 650 km), Dubaj cez Tbilisi, Salála cez Tbilisi a Dubaj, Ulanbátar cez Moskvu a Astanu, do všetkých 25 miest najviac 2 zastávky. Dolet 900 km (začiatok hry): 10 miest nedosiahne ani so zastávkami, dôvod na upgrade ostáva.
- **Otvorené pred briefom:** G3 mení výplatu a save, preto plán schvaľuje architekt a pred ním funguje záloha (T2a). Limit zastávok (návrh: 2). Obrysy pevnín kódom z voľných dát (Natural Earth), stiahnutie súboru potvrdí Paľo. Výkon na tablete pod letiskom z D1a. Hra bez 3D potrebuje náhradu, návrh: dnešná plochá mapa.

### Nápad na neskôr: skutočný deň a noc na glóbuse (Paľo 2026-12-23, NESCHVÁLENÉ, po teste glóbusu)
Paľo: syn by videl, že keď je u nás deň, inde je noc. Pýtal sa na náročnosť a či sa to hodí.
- **Návrh architekta:** áno, ale až po G3, k bodu o čase a rýchlosti letu (balík 3). Odhad 1 až 2 úlohy.
- **Smer letu netreba počítať.** Poloha slnka z hodín tabletu (dátum a čas UTC) a `geo` mesta povie, či je tam deň, západ alebo noc. Funguje offline.
- **Jedno pravidlo:** ako vyzerá mesto na glóbuse, tak sa v ňom pristane a tak vyzerá jeho letisko. Dĺžka letu sa nepripočítava, inak by po pristátí glóbus ukazoval niečo iné.
- **Napojenie:** dnes o dni a noci rozhoduje dĺžka trasy (`flights.json` → `byKm[].time`, `ui/daytime.js` → `timeOf`), kresba dňa, západu a noci už existuje. 3D letisko dnes strieda deň a večer samo (`data/port/day.json`), muselo by sa riadiť mestom.
- **Hlavné riziko:** v zime je okolo 17:00 nášho času tma takmer v celej Európe, takže pri podvečernom hraní by syn lietal stále v noci. Preto noc svetlá a čitateľná a v rodičovskom kútiku voľba „skutočný čas / ako doteraz“.
- **G1:** osvetlenie glóbusu spraviť tak, aby sa nočná strana dala pridať neskôr. Nič viac teraz.

### Nové destinácie až vo finále (Paľo 2026-12-23)
Paľo: destinácie budeme pridávať až na konci, keď hra funguje ako má a základ je hotový, aby lietanie ostalo lákavé. USA bol len príklad.
- Dovtedy nové mestá nenavrhovať ani nezadávať.
- **Dôsledok pre G1 a G3:** glóbus kreslí celý svet a mesto sa pridáva len záznamom v dátach (`geo`, vlajka, hlas), bez ručných súradníc na mape. Hľadanie zastávok nesmie počítať s pevným počtom miest.

- **Technika:** D3 a D4 vznikajú za prepínačom, staré odbavenie sa vymení až v D5, keď fungujú všetky stanice. Hala je všeobecná (dá sa z nej letieť z každého mesta), nie domáce letisko. Pevná kamera, jeden prst.
- **Výkon na tablete overený (Paľo 2026-12-22, v57):** letisko v hre 60 snímok/s, najmenej 57, kvalita 1/5 (najvyššia). Hala (D3) sa drží pod týmto letiskom: do 20 vykreslení a 56 tis. trojuholníkov.
- **Výkon bol hlavné riziko:** prototyp má na tablete 30 až 33 snímok/s pri ~62 tis. trojuholníkoch. Hala musí byť výrazne ľahšia. Po D1 krátka kontrola na tablete (2 minúty) skôr, než sa stavia ďalej.
- **Lietadlá:** zelené, modré, červené dostanú 3D podobu troch typov z prototypu. Ceny, dolet a upgrady ostanú.
- **Robot:** takmer všetky scenáre idú cez odbavenie, preto je jeho úprava súčasťou D3 až D5.
- **Zverejnenie:** až po D5 na „zverejni". Od D1a hra potrebuje `vendor/three/`, staré pravidlo „zverejniť bez 3D" už neplatí. Vianoce trvajú do 6. 1., v ostrej hre sú v podobe z v51.
- **Zachovať:** po ťuku na lietadlo ho kamera sleduje (Paľovi sa to páči). Let okolo letiska sa vráti v balíku 3 (živý ruch) a 5.
- **Kredity:** strop 1000, len hlasy a zvuky, odhad ~120. Dnešné pokyny staníc vrátane 11 jazykov sa použijú znova, nové pokyny sú len po slovensky.
- **Potom balík 3:** stavanie za mince, parkovisko, živý ruch, váženie kufrov, čas a rýchlosť letu.

## Roadmapa po balíku 2 (SCHVÁLENÁ, Paľo 2026-12-24)
Paľo 2026-12-24: pred rozširovaním letiska prerobiť do 3D uvoľňovanie cesty a celý let (lietadlo, vzlet, krajina, vtáky, pridávanie a spomaľovanie), lebo staré sprity nesedia k zvyšku. Prípadne jedna nová minihra počas letu. Uvoľňovanie: otáčanie kamery, šípku nie je vždy vidno, vyššia obtiažnosť (terajšia je ľahká, syn perfektne hrá Arrows z Google Play aj na vysokých stupňoch). **Toto poradie nahrádza poradie v časti „Balíky".** Strop balíka 3 je potvrdený (500), strop balíka 4 je len návrh.

### Nový balík 3: uvoľňovanie cesty a let v 3D (5 úloh, strop 500 kreditov, ZAČATÝ 2026-12-24)
**Rozhodol Paľo 2026-12-24:**
- **Kredity:** strop 500, len hlasy a zvuky.
- **C1, otáčanie:** úplne voľne, pohľad ostane tam, kde ho syn pustí (aj tlačidlom). Dôsledok na vyriešenie v C1: z každého uhla sa musí dať trafiť auto a spoznať jeho predok.
- **L3, navádzanie:** dve veľké šípky vľavo a vpravo a medzi nimi **3D knipel** (riadiaca páka lietadla), ktorý sa nakláňa podľa toho, na ktorú šípku syn ťukne.
- **Modely:** predvolený Sonnet. Pred L1 a pred L3 sa architekt zastaví a opýta sa na Opus.
- **Zverejnenie:** nič do ostrej hry, kým Paľo nenapíše „zverejni". Novinky idú na testovaciu adresu.

| # | Úloha | Obsah |
|---|---|---|
| T3 | Robot rýchlejší | Celý beh má 463 s z 510 s a skoro každý scenár letí. Najprv urobiť miesto, nič nevyhodiť. |
| C1 | **Uvoľňovanie cesty v 3D** | Autá na 3D letisku, ťah prstom (aj tlačidlo) otáča pohľad úplne voľne, ťuk pošle auto. Smer sa pozná podľa predku auta, šípku môže zakryť iné auto. Levely skladá generátor s kontrolou riešiteľnosti (`apron/board.js` ju už vie). Náročnosť rastie podľa počtu vyriešených hádaniek, nie podľa dĺžky trasy; strop v dátach. Dnes 4 až 12 áut na mriežke najviac 5 × 4. Dlhé vozidlá a **vláčiky s kuframi zabočené cez viac políčok** (Paľo). Bez životov a časomiery. **Ostáva krátkou minihrou** (Paľo: obrovské levely ako v Arrows netreba, „nie aby na to strávil desiatky minút"); návrh architekta: aj najvyšší stupeň asi do 2 minút. Predloha: `design-notes.md`. |
| L1 | **Let v 3D** | 3D model lietadla, krajina, mraky, vtáky a hviezdy, tie isté pravidlá a obtiažnosť. Prekážka sa musí na prvý pohľad líšiť od mrakov v pozadí. Pripraviť kameru, aby neskôr mohla ísť aj za lietadlo. |
| L2 | **Vzlet v 3D** | Z dráhy letiska, kde lietadlo stojí; pridávanie plynu ostáva, páka je nová. |
| L3 | **Pristátie s navádzaním** (nová minihra) | Letisko cieľa pred lietadlom, veľké šípky vľavo a vpravo a medzi nimi 3D knipel, ktorý sa nakláňa podľa ťuknutej šípky, držia lietadlo na strede dráhy, vietor ho mierne odsúva. V správnej výške tlačidlo podvozku a klapiek, dosadnutie je automatické. Potom brzdenie a stojisko 1 až 9 ako dnes. Posledný krok: zapnúť celý 3D let naraz. |

- **Zapnúť naraz:** vzlet, let a pristátie na seba plynulo nadväzujú. Vznikajú za prepínačom ako D3 až D5, inak by sa lietadlo počas letu menilo z 3D na kresbu.
- **Bez 3D:** starý 2D let ostáva ako náhrada, takže jeho obrázky ostanú v hre.
- **Pristátie sa smie nepodariť (zmena 2026-12-28, predtým „nejde pokaziť"):** keď je lietadlo pri dráhe priďaleko od stredu, nedosadne, samo pridá plyn, obletí krátky okruh a syn to skúsi znova. Žiadna nehoda, nič sa nestráca. Pri ďalšom pokuse je vietor slabší, po druhom nepodarenom hra pomôže tak, že sa pristáť podarí. Presnosť a prvý pokus dajú odmenu navyše. Čísla navrhne brief L3.
- **Overené v kóde:** Vrábček má pevný podvozok (dostane len klapky), Lastovička a Albatros ho zaťahujú. Klapky žiadny model nemá, treba ich dorobiť. Zostup a dosadnutie okolo letiska už vie `three/hero.js`.

### Nový balík 4: zvyšok hry v 3D a nové minihry (SCHVÁLENÝ, Paľo 2026-12-29, 8 úloh)
**Rozhodol Paľo 2026-12-29:** všetko naraz a jeden test na konci (vie, že je to viac ako bežných 3 až 5 úloh); strop **500 nových kreditov**, len hlasy a zvuky; stojisko s číslami **do 99** (nie 999); hangár len s dnešnými tromi lietadlami; parkovné ostáva v balíku 5; v79 zatiaľ **nezverejniť**.

| # | Úloha | Obsah |
|---|---|---|
| H1 | **3D hangár** | Dnešné tri lietadlá v 3D, prstom sa dajú otáčať, výber, kúpa a vylepšenia. Ceny, dolet a save bez zmeny. |
| H2 | **Hádanie vlajky a výplata v 3D** | `Landing` (vlajka, názov krajiny, kvíz) a `Payout` (kôpky mincí) vo vzhľade 3D letiska. Pravidlá a sumy bez zmeny. |
| H3 | **Prestávka v 3D** | `Rest`: spiace lietadlo na nočnom 3D letisku, potom svitanie. |
| M1 | **Stojisko do 99** | Hlas povie číslo, syn ho poskladá z rozhádzaných číslic, stojisko sa rozsvieti. Kontroluje sa len zhoda, zlá číslica sa vráti, nič sa nestráca. |
| M2 | **Váženie kufrov** | Na odbavení váha; ťažký kufor treba odľahčiť, kým nie je v rovnováhe. |
| M3 | **Čas a rýchlosť letu** | Po pristátí skutočný čas letu a rýchlosť podľa typu lietadla. |
| M4 | **Turbulencie** | Dnešný poryv vetra na viac trasách a v 3D ho viditeľne cítiť. |
| M5 | **Pohľad zozadu** | V strede letu kamera zájde za lietadlo, syn zbiera hviezdy bez prekážok. Najťažšia úloha: hviezdy sú dnes navrhnuté len na pohľad zboku a pravidlá letu stráži záznam z v70. |

**Poradie:** H1 → H2 → H3 → M1 → M2 → M3 → M4 → M5. Hlasy čísel pripraví architekt vopred, Paľo ich schváli uchom pred M1.

### Nový balík 5: suveníry a stavanie (SCHVÁLENÝ, Paľo 2026-12-30, 5 úloh)
**Rozhodol Paľo:** T4 rýchlejší robot → S1 suveníry a album → S2 úroveň pilota → S3 stavanie na letisku → S4 zvyšné stavby a tempo. Stavby len v Bratislave, odomkne ich zbierka a postavia sa za mince, veľké dajú malý bonus. Strop 500 kreditov. Syn hrá testovaciu verziu a po dokončení začne odznova, preto sa starý postup neodmeňuje spätne. Zadania: BACKLOG, „Balík 5".

### Nový balík 6: väčšie letisko (SCHVÁLENÝ, Paľo 2026-12-31)
**Rozhodol Paľo:** K1 rukáv a parkovisko (1/2/3 mince) → K2 väčší terminál (úroveň pilota a mince, +1 minca za stupeň) → K3 druhá runway na pohľad → K4 veľké cudzie letiská (Londýn, Paríž, Amsterdam, Istanbul, Dubaj). Strop 500 kreditov, len hlasy a zvuky. Upozornenie na nádrž nechcel, nové mestá ostávajú vo finále. Zadania: BACKLOG, „Balík 6".

### Potom
- **Zo starého balíka 3 ostáva:** parkovisko s výberom parkovného a živý ruch (zatiaľ nezaradené).
- **Balík 6:** nové lietadlá (starý balík 4; 3D hangár s dnešnými lietadlami je v balíku 4 ako H1).
- **Finále:** pamiatky, riadiaca veža, zvláštne lety, skutočný deň a noc, nové destinácie.

### Nápady na väčšie letisko (Paľo 2026-12-30, NESCHVÁLENÉ do balíka, ponúknuť po teste balíka 5)
Paľo: väčší terminál alebo poschodie, nástupný rukáv, najznámejšie cudzie letiská väčšie a s rukávmi, väčšie parkovisko s vyšším parkovným, druhá runway hoci len na pohľad.
- **Rukáv, ktorý naozaj slúži pri nástupe** (M): S3 stavia „most" len ako stojacu stavbu, pri nástupe sa skryje. Syn by ho pri nástupe pristavil k dverám namiesto schodov (pohyblivý rukáv je v `three/bridge.js`). Overiť vykreslenia a všetky typy lietadiel (malé majú nízke dvere, tým ostanú schody).
- **Väčší terminál** (M až L): stupne na mieste dnešného, poschodie, potom krídlo. Pozor na zakrytie, ikonu a bublinu nad terminálom, bránu nástupu a trojuholníky.
- **Veľké cudzie letiská** (M až L): iný terminál a rukávy pre 4 až 5 známych miest (návrh Londýn, Paríž, Amsterdam, Istanbul, Dubaj), ostatné ostanú. Typ letiska v `data/port/places.json`, vlastný rozpočet a robot. Až po rukáve a termináli, použije ich.
- **Parkovisko** (S): vyššie stupne = viac áut a viac mincí za let. Podoby robí S4, výšku bonusu treba potvrdiť. Zber parkovného ťukaním na autá je starší odložený nápad.
- **Druhá runway na pohľad** (S až M): rovná plocha je lacná, ale treba miesto bez kopcov a stromov a nesmie pliesť, na ktorú sa pristáva. Môže na nej občas vzlietnuť cudzie lietadlo (živý ruch).
- Poradie podľa architekta: rukáv → terminál → runway → veľké cudzie letiská.

### Postup a náročnosť (Paľo 2026-12-28, ešte nie je rozvrhnuté do úloh)
**Čo syn hrá a zvláda:** úspešne hrá **Township** (leveluje, zbiera, vylepšuje budovy, predáva), vysoké stupne Arrows a od 27. 12. skúša **Minecraft** (survival bez príšer), ktorý sa mu tiež veľmi páči. Hra preto smie mať viac vrstiev postupu, ako sa zvyčajne dáva šesťročnému.

**Zadanie Paľa:** postup ho má motivovať **lietať viac** alebo **zbierať suveníry**; po nejakej zbierke sa zdvihne úroveň alebo sa niečo odomkne. **Nesmie sa stať, že po 2 hodinách má letisko, lietadlá, destinácie a všetko odomknuté.** Na náročnosť sa ho architekt smie pýtať kedykoľvek.

**Dnešný stav (hrubý výpočet architekta 28. 12., nemerané na synovi):** všetko stojí 15 200 mincí. Pri kupovaní vždy najlacnejšej veci to je asi 220 až 320 letov, pri 5 minútach na let (predpoklad) 18 až 27 hodín; všetkých 26 miest navštívi asi po 85 až 120 letoch. Rýchle odomknutie dnes teda nehrozí. Slabina je iná: jediný cieľ sú mince, medzi nákupmi dlho nič nepribudne, prvé nové lietadlo príde neskoro a letisko sa nemení.

**Rozhodol Paľo 2026-12-28:**
- **Hranie:** 20 až 45 minút za deň, teda asi 5 až 8 letov. Úroveň alebo hotová zbierka asi raz za hranie.
- **Výdrž:** všetko odomknuté asi po **40 hodinách** (pri 5 minútach na let asi 480 letov).
- **Hlavný ťah:** suveníry a letisko. Suveníry plnia album, hotová zbierka odomkne stavbu alebo ozdobu, ktorú si syn sám umiestni.
- **Poradie:** až po minihrách (balík 4), teda spolu s rozširovaním letiska v balíku 5.
- **Smie sa niečo pokaziť a treba to zopakovať** („myslím, že by to bolo ok, nútilo by ho to viac skillovať svoje zručnosti"). Platí pre nové minihry a pristátie (L3). Opakuje sa len krátky kúsok (pokus), nie celý let; nič získané sa neodoberá, nič nevybuchne, prehra nie je definitívna. Po druhom nepodarenom pokuse hra pridá pomoc, aby sa syn nezasekol. Doplnené po teste 28. 12.: aj nevysunuté klapky alebo kolesá znamenajú oblet, na treťom pokuse pomôžu (L6). Lepší výkon dá lepšiu odmenu.

**Návrh architekta (podrobnosti sa schvália pred balíkom 5):**
- Tri vrstvy cieľov naraz: **krátky** (každý let niečo dá: suvenír, kúsok do zbierky), **stredný** (úroveň pilota alebo hotová zbierka asi raz za hranie, vždy odomkne niečo viditeľné), **dlhý** (nové lietadlo, veľká budova letiska).
- **Suveníry:** každé mesto má svoje, zbierajú sa do albumu; zbierka krajiny alebo oblasti odomkne vec na letisko alebo náter lietadla.
- **Úroveň:** rastie za lety, nie za mince, takže sa nedá preskočiť nákupom. Odomyká oblasti sveta, stavby a lietadlá.
- **Stavanie z Minecraftu:** syn si sám vyberá, čo a kam na letisku postaví. Postavené sa nedá stratiť.
- Bez časovačov, čakania, energie, denných trestov a náhodných balíčkov. Dlhšie to trvá preto, že je čo robiť, nie preto, že sa čaká.
- **Čo už syn má, sa nikdy nezamkne** (prechod zo starého save).
- Čísla v dátach a Node test, ktorý odohrá stovky letov a stráži, po koľkých letoch čo príde.

### Otvorené otázky pre Paľa
Pre balíky 3 a 4 žiadne, všetko je rozhodnuté (29. 12.).

## Balíky
S = 1 úloha, M = 2–3, L = 4 a viac. Po každom balíku jeden test na tablete.

### Balík 1: základ (strop 500 kreditov)
1. ✔ **V1** Vianoce v dnešnej hre (S, termín 24. 12., v51)
2. ✔ **T0** prototyp 3D letiska, oddelený od hry (S–M). **Brána splnená 2026-12-22:** Paľo na tablete „vyzerá to perfektne“, najmenej 30 snímok/s (zblízka pri prvom parkovisku), druhý test najmenej 33. Ide sa do skutočného 3D. **Synovi sa 3D prototyp veľmi páči, oveľa viac ako pôvodné sprity, nevie sa dočkať** (Paľo 2026-12-22). Dlhšie hranie (zahrievanie) ešte nevieme.
   - **T0b** posúvanie jedným prstom v prototype (S), na konci balíka 1, aby sa ovládanie vyskúšalo pred balíkom 3.
3. **T1** testovacia adresa a robot, ktorý prejde celú hru (M)
4. **T2** rodičovský kútik: záloha a obnova, hlasitosti, prestávka po X letoch, prehľad hrania (M). Otvára sa podržaním 3 s na minciach.

### Balík 2: svieže minihry (nezávisí od brány)
1. **Odbavenie kreslené kódom** (Paľo 2026-12-22: „chcem to inak cez kód, nech sa ľudia menia, nech tam máme iné kufre, pás, röntgen"). Namiesto spritov: cestujúci skladaní z častí (postava, vlasy, oblečenie, doplnky), pri každom lete iní; rôzne kufre a batohy; nový pás a röntgen. Návrh architekta: ide prvé, lebo body 2 a 3 na ňom stavajú. Štýl a rozdelenie na úlohy schváli Paľo pred briefom (M–L)
2. Kontrola kufrov nanovo: röntgen, veci skryté za sebou, rastúca náročnosť, viac druhov, zakaždým iná úloha (M)
3. Váženie kufrov: rovnováha na váhe, ťažký kufor treba odľahčiť (S)
4. Po pristátí skutočný čas letu a rýchlosť podľa typu lietadla (S)

### Balík 3: domáce letisko v 3D ako domov hry
1. Letisko nahradí štart hry: stojisko, terminál, dráha, hangár, vlastný názov, odtiaľ na mapu a let (M)
2. Rozširovanie za mince na stavebných miestach: terminály, stojiská, parkoviská, dlhšia dráha, zostupové svetlá, hasiči, cisterny, schody, nástupné rukávy. Každá stavba niečo mení, napríklad kapacitu alebo väčšie lietadlá (L)
3. Parkovisko: autá pribúdajú medzi letmi, potiahnutím cez ne sa vyberie parkovné. Strop výberu, nič neprepadne, žiadne časovače ani tlak na návrat (S)
4. Živý ruch: autá, autobusy, lietadlá, deň a noc (M)

### Balík 4: nové lietadlá a hangár v 3D
Rad 6 až 7 lietadiel od malého po veľké, obzeranie v hangári, prenos dnešných lietadiel a upgradov bez straty (L). Umývanie a odmrazovanie (S–M).

### Balík 5: let, vzlet a pristátie v 3D
Pamiatky pri pristátí, počasie, svetlá dráhy (L). **Mraky v lete sa generujú kódom v 3D a sprite lietadla v lete nahradí 3D model** (Paľo 2026-12-22). Platí aj pre búrkové mraky; prekážka musí ostať na prvý pohľad odlíšiteľná od mrakov v pozadí a obtiažnosť sa nemení. Čísla počasia z P1 (`systems/weather.js`) sa dajú použiť ďalej, kreslenie (`ui/weatherFx.js`) sa vymení. Riadiaca veža bez zrážok (M). Zvláštne lety (M).

### Smer: celá hra z kódu a 3D modelov (POTVRDENÉ, Paľo 2026-12-22)
„ideme cestou generovaných cez kod prvkov a 3d modelov, viac realistickejší vzhľad - teda tak ako máme prototyp 3d letiska".
- **Rozsah:** všetko, aj lietadlo v lete, mraky, vlajky, mapa sveta, tlačidlá a ikony. Dôvod (Paľo): „lahsie mení a spravuje, variuje". Vzhľad a varianty preto patria do dát (`data/`), kreslenie do spoločných modulov.
- **Magnific len na hlasy a zvuky**, žiadne obrázky. Synove kresby sa v hre nahradia, súbory v `assets/` ostanú, kým ich scéna používa.
- **Štýl:** vzhľad prototypu `proto3d/` (Three.js), nie pastelky. Platí pre každú novú alebo prerábanú vec.
- **Dovtedy:** staré scény bežia ďalej so spritmi a vymieňajú sa po jednej. Na obrázky sa nemíňajú kredity, staré sprity a ich chyby sa už neopravujú, ak nebránia hraniu.
- **Dôsledok (návrh architekta, treba schváliť pred balíkom 2):** odbavenie sa má robiť rovno v 3D vzhľade, nie v 2D, inak by sa robilo dvakrát. Najprv teda spoločný 3D základ (scéna, svetlo, materiály, kvalita podľa zariadenia) z prototypu, potom odbavenie, letisko, let a mapa.
- **Ešte otvorené:** poradie a strop kreditov (hlasy a zvuky).

### Kedykoľvek
- **Všetky vlajky kódom** (Paľo 2026-12-22: „počítajme s tým že všetky vlajky budú cez kod generovane"). 30 vlajok `flag_<kód>.png` nahradí kreslenie z dát (tvary a farby v `data/`), v mape, kvíze, Landing aj hangári. Zatiaľ existuje len jednoduchá záloha `ui/flagShape.js` + `flagFallback` (pásy a kríž, 11 krajín, bez znakov). Opraví to aj chybu obrázkov: Egypt, Fínsko, Gruzínsko, Omán a Tunisko majú namiesto bielej priehľadné miesta, takže v noci, pri podvečere a v daždi majú zlé farby. PNG sa už neopravujú. Štýl podľa smeru (3D vzhľad), či pred zverejnením, určí Paľo.
- **Mapa sveta kódom** (Paľo 2026-12-22: „nezabudnime na pregenerovanie cez kód aj mapu sveta"). Dnes sú mapy obrázky (`map_01_europa.jpg`, `map_03_europa_azia_afrika.jpg`), tá svetová sa v hre zväčšuje 2×. Štýl podľa smeru (3D vzhľad), poradie určí Paľo pred briefom. Miesta, ceny a save sa nemenia. **Nahradené 2026-12-23:** 3D glóbus, úlohy G1 až G3 v balíku 2 vyššie.
- Aktuálne počasie nad letiskom z Open-Meteo, len keď je internet, inak vymyslené. Hra musí ďalej fungovať offline. Posielajú sa iba súradnice letiska.
- R4b3: pokyny v 6 jazykoch (36 hlasov, asi 230 kreditov).
- Schválené skôr: dúhové prstence, vlastné farby lietadla (v 3D takmer zadarmo).

## Riziká
- **Výkon na tablete.** Preto brána po prototype: aspoň 30 snímok za sekundu, krátke načítanie, tablet sa neprehrieva.
- **Strata postupu.** Záloha musí byť hotová pred prvou zmenou save v balíku 3.
- **Pretlak noviniek.** Medzi balíkmi nechať syna hrať, podľa neho sa mení poradie.
