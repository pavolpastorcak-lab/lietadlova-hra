# Plán: domáce letisko v 3D a obnova hry (schválil Paľo 2026-12-22)

## Rozhodnutia
- **Skutočné 3D, postupne.** Knižnica Three.js (MIT) lokálne vo `vendor/`, bez buildu a CDN. Dnešná 2D hra (Phaser) beží ďalej a časti sa vymieňajú po jednej, takže hra je hrateľná po každej úlohe.
- **Modely kódom, nie cez Magnific.** Jeden 3D model z Magnificu stojí 580 až 1035 kreditov, geometria v kóde 0. Magnific len na hlasy a prípadné obrázky.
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

## Balíky
S = 1 úloha, M = 2–3, L = 4 a viac. Po každom balíku jeden test na tablete.

### Balík 1: základ (strop 500 kreditov)
1. ✔ **V1** Vianoce v dnešnej hre (S, termín 24. 12., v51)
2. ✔ **T0** prototyp 3D letiska, oddelený od hry (S–M). **Brána splnená 2026-12-22:** Paľo na tablete „vyzerá to perfektne“, najmenej 30 snímok/s (zblízka pri prvom parkovisku), druhý test najmenej 33. Ide sa do skutočného 3D. Názor syna a dlhšie hranie (zahrievanie) ešte nevieme.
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
Pamiatky pri pristátí, počasie, svetlá dráhy (L). Riadiaca veža bez zrážok (M). Zvláštne lety (M).

### Smer: celá hra kreslená kódom (Paľo 2026-12-22, treba potvrdiť rozsah)
„vlastne celá má byť cez kod, a sprity by som asi vylučil". Slovo „asi" = pred balíkom 2 sa ho opýtať: (1) naozaj všetko, aj lietadlo a veci podľa synových kresieb? (2) štýl: pastelky ako dnes, alebo vzhľad 3D letiska? (3) poradie. Dnes je v `assets/sprites/` 124 obrázkov. Po potvrdení upraviť vetu „Grafika: kresby syna ako sprity" v CLAUDE.md. Dovtedy: nové veci kresliť kódom, staré sprity nemazať, na obrázky nemíňať kredity.
Návrh poradia: odbavenie → pozadia, stromy a mestá → mapa sveta → lietadlá a hangár.

### Kedykoľvek
- **Mapa sveta kódom** (Paľo 2026-12-22: „nezabudnime na pregenerovanie cez kód aj mapu sveta"). Dnes sú mapy obrázky (`map_01_europa.jpg`, `map_03_europa_azia_afrika.jpg`), tá svetová sa v hre zväčšuje 2×. Poradie a štýl (pastelky ako dnes, alebo vzhľad 3D letiska) určí Paľo pred briefom. Miesta, ceny a save sa nemenia.
- Aktuálne počasie nad letiskom z Open-Meteo, len keď je internet, inak vymyslené. Hra musí ďalej fungovať offline. Posielajú sa iba súradnice letiska.
- R4b3: pokyny v 6 jazykoch (36 hlasov, asi 230 kreditov).
- Schválené skôr: dúhové prstence, vlastné farby lietadla (v 3D takmer zadarmo).

## Riziká
- **Výkon na tablete.** Preto brána po prototype: aspoň 30 snímok za sekundu, krátke načítanie, tablet sa neprehrieva.
- **Strata postupu.** Záloha musí byť hotová pred prvou zmenou save v balíku 3.
- **Pretlak noviniek.** Medzi balíkmi nechať syna hrať, podľa neho sa mení poradie.
