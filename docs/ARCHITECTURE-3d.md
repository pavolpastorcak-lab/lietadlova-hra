# Architektúra: 3D letisko, pokračovanie

Doplnok k `docs/ARCHITECTURE.md` (tá má 300 riadkov). Nové časti o 3D letisku idú sem.

## Stavanie na letisku (S3)

Stav: S3a (dáta, pravidlá, save 9, vrstva stavieb, 4 stavby). Kladivko, police a bonus vo výplate prídu v S3b.

- **Dáta:** `data/port/builds.json`: mesto (`bts`), ceny podľa poradia stavby, bonus, veci (`shelf` = zbierka, ktorá
  stavbu odomyká, `at` = pevné miesto), miesta (`spots`), veľkosti, `look`, stropy trojuholníkov, čo sa v ktorom zábere
  nekreslí (`scenes`) a strop poistky (`budget`). Overuje `systems/buildData.js` (bez importov). Malé miesto je 8×8 a
  ozdoba sa zväčšuje `look.decorScale` (2,4): test stráži, že nepresiahne miesto a že v mieste nestojí cesta, lampa,
  dom ani strom. `port/builds`, `souvenirs` a `decor/models` sa čítajú ako text (`data.js`): bez nich alebo s pokazeným
  súborom hra beží bez stavieb, resp. bez albumu či ozdôb, a save sa nemení.
- **Pravidlá:** `systems/builds.js` (bez DOM). Save 9: `build: { open: {id: stupeň}, got: {id: stupeň}, spots: {miesto: id} }`.
  `open` len rastie (`sync` po `trip.settle` v tom istom zápise a pri vstupe na letisko). Neznáme miesto alebo vec ostáva
  v save a počíta sa ako zásoba. `buy`, `put`, `store`, `stock`, `bonus` sú hotové, v hre ich zavolá S3b.
- **Obraz:** `three/build/models.js` (modely), `layer.js` (vrstva `world.built`), `budget.js` (poistka). Postavené sa
  spojí do geometrie `things`, takže nepribúda žiadne vykreslenie; prekladá sa len pri zmene zoznamu, mesta, počasia
  alebo záberu. Svetlá pred dráhou pridávajú body do svetiel letiska (`world.lightList`). V cudzom meste sa nekreslí nič.
  Chyba vo vrstve nezhodí letisko, ostane bez stavieb.
- **Zábery:** nástup, hádanka a svitanie nekreslia most (stál by cez bránu). Nástup a prestávka majú pevnú kameru,
  preto `show({ scene, cameras })` vynechá aj stavby mimo záberu. Vzlet, pristátie a výplata kreslia všetko; keby S4
  potrebovala vo vzlete ubrať, stačí mu zavolať `show` s jeho kamerami.
- **Poistka rozpočtu:** kamera letiska je voľná, preto `budget.tidy` spočíta všetko viditeľné a pri prekročení
  `budget.triangles` skryje najprv druhé háje (`extraTrees`), potom mraky. Rozhoduje raz pri vstupe na letisko (za
  oponou), pri odchode `release`. `world.applyQuality` rozhodnutie rešpektuje.
- **Testy:** `tests/builds.test.mjs` (pravidlá, save, záloha, tempo, stropy trojuholníkov modelov).
