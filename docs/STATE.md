# STATE: stav orchestrácie (pre architekta po /clear)

Aktualizované 2026-12-23. Architekt (Opus/Fable) riadi, Sonnet implementuje (CLAUDE.md, sekcia Režim orchestrátora).

## Práve teraz (2026-12-22, čítaj ako prvé)
- Plán: `docs/PLAN-3D.md`, rozhodnutia o nápadoch: BACKLOG, sekcia „Rozhodnutia o návrhoch". Platí samostatný režim z CLAUDE.md.
- **V1 Vianoce zverejnené** 2026-12-22: ostrá verzia je v51 (`master` = f99129d). Od v66 je v `master` aj `proto3d/` (brána splnená 22. 12., jeho service worker má vlastný rozsah a maže len svoju cache).
- **T0 prototyp 3D hotový** (9dab7d9, `proto3d/`, Three.js 0.185.1 vo `vendor/three/`), architekt ho videl v prehliadači a vzhľad je dobrý. **BRÁNA SPLNENÁ 2026-12-22:** Paľo asi 2 minúty na tablete, všetky rozšírenia, let aj pristátie, „vyzerá to perfektne“, minimum 30 (zoom na prvé parkovisko) a 33 snímok/s. Páči sa mu sledovanie lietadla po ťuku (zachovať). Chýba mu posúvanie jedným prstom → T0b. Výkon je na hranici: pri väčšom letisku v balíku 3 strážiť rezervu (tiene a stromy podľa zariadenia). Syn: 3D sa mu páči oveľa viac ako sprity. Neoverené: dlhšie hranie. PC: 58 snímok/s podľa session, v skrytom paneli architekta tesne po načítaní len 13–20 (na tablete overiť pozorne), 14–33 vykreslení, 60–70 tis. trojuholníkov, ~237 kB. Poučenia pre balík 3: skrátiť let (dnes 91–110 s), okruh viesť bližšie ku kamere, kvalitu (tiene, stromy) uberať podľa zariadenia.
- **Netlify funguje** (overené 22. 12.): `https://lietadlova-hra.netlify.app` = vetva `master` (~15 z 300 kreditov za zverejnenie), `https://test--lietadlova-hra.netlify.app` = vetva `test`. Novinky na test: `git push origin HEAD:test`. Agenta Codex v Netlify nepoužívať.
- **Balík 1 je naprogramovaný a na vetve `test`, ale NEZVEREJNENÝ.** Paľo ho 2026-12-22 otestoval na tablete: „Všetko funguje", vzápätí „pár detailov ale nesedelo". Chyba na opravu: počasie medzi scénami (P1). Na prerobenie povedal odbavenie, mapu sveta a celkovo celú hru kódom (PLAN-3D). (hra v54, `proto3d-v2`, vetva `test`): T1a a6a26c9, T1b a794f5b + c41e586 + 3cbff08, T2a ed696e2, T2b 86642b5, T0b fe7fb44, T2c e2fba63. Architekt pred nahratím: robot 19/19, všetky `tests/*.test.mjs` aj `pan.test.mjs` OK. Do `master` len na „zverejni"; až potom sa dá zálohovať synov postup z ostrej verzie.
- Návod na test obsahoval kútik, hlasitosti, prestávku s hlasom `st_rest`, zálohu a obnovu, tri lety po sebe, veľkú mapu a 3D posun. Snímky za sekundu po T0b Paľo neuviedol.
- **P1 Počasie hotové** (a604ce3, v55, vetva `test`, NEZVEREJNENÉ). Architekt: diff, robot 21/21, všetky `tests/*.test.mjs`, snímky 10 trás z finálneho kódu. Neoverené: tablet (rýchlosť výroby zimných textúr, hlasitosť dažďa oproti hlasu, nadväznosť zvuku), 5 nových hlasov nikto nepočul. Snímky počasia: `ROBOT_SHOTS=1 node tests/robot/run.mjs --only=pocasie`, potom `--only=pocasie-sneh`.
- **Známe a zámerne neopravené** (vymení sa za kreslenie kódom): vlajky eg, fi, ge, om, tn majú priehľadné miesta namiesto bielej; v uln v noci svietia okná na palme; veža má pri snehu zelený podstavec.
- **SMER POTVRDENÝ (Paľo 2026-12-22):** celá hra z kódu a 3D modelov, realistickejší vzhľad prototypu `proto3d/`, vrátane mapy, tlačidiel, vlajok, mrakov a lietadla v lete. Žiadne nové obrázky. Synovi sa 3D páči oveľa viac ako sprity. Detaily: PLAN-3D „Smer".
- **BALÍK 2 V 3D SCHVÁLENÝ** (Paľo 2026-12-22, PLAN-3D „Balík 2 v 3D"): strop 1000 kreditov, minuté 26 (`st_home` 6, `dest_bts` 6, `st_trip_*` 14). Prvá časť (balík 1, D1, D2, G1 až G3, Z1, Z2) ZVEREJNENÁ 2026-12-23 ako v66 na Paľovo „zverejni", pred testom na tablete. Zvyšok (D3 až D5) až na ďalšie „zverejni".
- **D1a hotové** (b12ce16, v56): hra začína na 3D letisku. **D1c hotové** (179f395, v57): rozrobené odbavenie, ikona cestujúcich nad terminálom. Obe na vetve `test`, NEZVEREJNENÉ. Architekt: diff, snímky, všetky testy, robot 26/26.
- **TABLET v57 OK** (Paľo 2026-12-22): „toto som už testoval, funguje" (letisko, ikona nad terminálom, počasie Bratislava → Zürich → Paríž → Bratislava, návrat na letisko). 3D letisko 60 snímok/s, najmenej 57, kvalita 1/5. P1, D1a a D1c brať ako otestované. Nepovedal samostatne, či syn ikone rozumie a ako znejú nové hlasy, výhradu nemal.
- **D2a hotové** (e36481e, v58, vetva `test`, NEZVEREJNENÉ): 30 vlajok kódom z `data/flags.json`, `sw.js` pri inštalácii obchádza cache prehliadača. Neoverené: tablet, ostrá adresa.
- **D2b hotové** (5869cff, v59, vetva `test`, NEZVEREJNENÉ): tlačidlá, ikony a počítadlo mincí kódom z `data/icons.json`, hangár farebný. Architekt videl snímky, sú dobré. Neoverené: tablet. Na mape sveta sa špendlíky v hustých miestach (Omán) prekrývajú ako predtým, vyrieši G1.
- **D1b hotové** (bac1576, v60, vetva `test`, NEZVEREJNENÉ): letisko mesta, vlajka na stožiari (aj v Bratislave), 7 typov okolia a mrakodrapy z `data/port/places.json`, dážď a sneh. Architekt: diff, snímky 13 pohľadov sú dobré, všetky testy, robot 30/30. PC: 20–22 vykreslení, najviac asi 57 tis. trojuholníkov, prestavba 58 ms, pamäť po 10 zmenách bez rastu. Neoverené: tablet (plynulosť dažďa a snehu, čas prestavby, či syn mestá rozozná). Do 6. 1. sneží v Bratislave, Berlíne, Zürichu, Astane a Ulanbátare; Štokholm, Helsinki a Moskva majú v dátach vždy dážď (sneh by chcel aj nové hlasy, Paľo o tom vie).
- **Aktualizácia:** nová verzia sa ukáže až pri druhom otvorení hry. Niekedy čaká, kým stará dokončí sťahovanie, potom naskočí po úplnom zatvorení hry. **Známe malé riziko:** ak nová verzia prevezme cache počas štartu starej stránky, 3D časť sa môže načítať z novej. Hra by v najhoršom otvorila mapu namiesto letiska do ďalšieho otvorenia, nikto to nevidel. Rozhodnutie architekta: nechať tak.
- **Občas padajú testy bez zmeny kódu:** `prestavka-rodic` („podržanie 1 s") a raz `rozrobene` (odchod zo schodov). Samé prejdú. `pocasie` s `ROBOT_SHOTS=1` a `letisko` sa session občas zasekli, aj pri výstupe do súboru, príčina neznáma.
- **Robot na testovacej adrese:** najviac 1 až 2 scenáre naraz, inak hosting robotovi odpovie 403. `letisko-mesta` tam nepúšťať celé: stránku načíta osemkrát, hosting vrátil 403 až pri kontrole snehu, všetko predtým prešlo (v60, 21 súborov zhodných).
- **G1 hotové** (ca42a8e + fc9864a, v62, vetva `test`, NEZVEREJNENÉ): 3D glóbus namiesto mapy, hranice štátov pri priblížení (sporné sa nekreslia), voľné mestá majú pri otvorení vlajku. Architekt: diff a snímky sú dobré, Node testy 14/14, testovacia adresa podáva v62 a 22 súborov je zhodných. Robot v session 35/35, vlastný beh architekta: 35/35 (seed 7, 252 s). PC: najviac 8 vykreslení a 48 531 trojuholníkov. Neoverené: tablet (plynulosť, dva prsty, dvojťuk, viditeľnosť hraníc, či syn trafí mestá).
- **`aktualizacia` občas padá** na `Page.navigate: prehliadač neodpovedal do 30 s` (aj pred hranicami štátov, vo v61). Príčina neznáma, samostatne väčšinou prejde.
- **T1c hotové** (045d4cd, len robot, hra sa nemení): robot sa po limite sám ukončí (scenár 5 min = CHYBA, celý beh 10 min = kód 2, `--limit=minúty`) a vypíše, čo sa zaseklo. Architekt vyskúšal zablokovaný proces aj visiaci scenár, oboje bez zvyškov, a celý robot 35/35 (seed 7, 250 s). V behoch session (seed 1) 33 a 34 z 35: padli `rozrobene`, `chyby` a `aktualizacia`, samostatne prešli. Keď zlyhá len niektorý z nich, zopakovať ho samostatne. Príčina pôvodného zamrznutia sa nenašla.
- **Z1 Oprava štartu** (6740b5c, v63, vetva `test`, zverejnené vo v66): Paľo 23. 12. na tablete (v62, testovacia adresa) po zatvorení hry videl modrú obrazovku. Príčina zmeraná na PC: `sw.js` s `ignoreSearch` pri každej požiadavke prešiel všetkých 396 súborov, letisko o 8 až 17 s, po oprave do 1 s. Tablet NEOVERENÝ: ak modrá ostane aj na v63, príčina je inde. Ostrá v51 má to isté pomalé hľadanie (menej súborov), opraví sa zverejnením balíka alebo zvlášť na Paľovo „zverejni".
- **G2 hotové** (f52a000, v64, vetva `test`, zverejnené vo v66): ťuk na mesto nakreslí oblúk, let potvrdí veľké zelené tlačidlo (prvých 0,7 s nereaguje). Architekt: diff, snímky sú dobré, všetky Node testy, robot 38/38 (seed 11, 252 s). Neoverené: tablet (plynulosť, či syn tlačidlo nájde), hlas `dest_bts` uchom.
- **G3 hotové** (eef7033, v65, save verzia 6, vetva `test`, zverejnené vo v66): cesta s najviac 2 zastávkami, výplata po každom úseku, na zastávke tlačidlo natankovať / letíme ďalej. Architekt: diff, snímky, 17/17 Node testov, robot 47/47 (seed 11, 337 s). Prechod v64 → v65 na testovacej adrese (PC): postup ostal, save 5 → 6, letisko do 0,8 s. Neoverené: tablet, hlasy `st_trip_*` uchom.
- **Z2 hotové** (a8e7e2a, v66, vetva `test`, zverejnené vo v66): priamy let zapíše pri pristátí dlh `due` ako úsek cesty, domov ani zatvorenie hry na pristátí už o mince nepripraví. Architekt: diff, 17/17 Node testov, robot 49/49 (seed 11). Neoverené: tablet.
- **ĎALEJ (nový chat začni tu):**
  1. **D3 → D4 → D5** (PLAN-3D, nové odbavenie v 3D). Začni briefom pre D3, model Sonnet; Opus len po novom Paľovom súhlase. Pred zadaním zistiť, ako dopadol tablet s v66 (modrá obrazovka, G2, G3, Z2).
- **Dohľad nad sessions (Paľo 2026-12-23):** 23. 12. robot zamrzol a session naň čakala 2,5 hodiny, všimol si to Paľo. Odvtedy to stráži architekt: pri každom dlhom behu overiť, že proces pracuje (CPU, čas posledného výstupu), a pustiť vlastné sledovanie s limitom, ktoré ho zobudí. Do každého briefu: dlhé behy len s pevným limitom.
- **`ROBOT_SHOTS=1` pre celého robota nepoužívať** (zamŕza). Celý robot bez snímok, snímky zvlášť cez `--only=`.
- **Modely (Paľo 2026-12-23):** predvolený je Sonnet. **Vyšší model (Opus) až po Paľovom schválení pred každým spustením**, aby si pozrel voľné limity. Architekt ho odporúča pre G2 (trasa) a G3 (mení výplatu a save), inde napr. keď sa tá istá oprava dvakrát nepodarí. Voľný reset limitu má do 25. 12.
- **Kontrola po každej úlohe:** naraz `node tests/robot/run.mjs` a všetky `tests/*.test.mjs`; pri zmene 3D aj `node proto3d/tests/pan.test.mjs`.
- Kredity Magnific balíka 1: 193 z 500 (20 za hlasy „sneží“, dávka 11).

## Kde sme
- Vetva `claude/architect-orchestrator-setup-7d8f3d` (worktree `.claude/worktrees/architect-orchestrator-setup-7d8f3d`). Hlavný priečinok projektu je na `master`.
- `master` = v66 od 2026-12-23 (predtým f99129d = v51; návrat späť len novou verziou s vyšším `CACHE_VERSION`, a starý kód save verzie 6 nepozná cestu so zastávkami), GitHub `pavolpastorcak-lab/lietadlova-hra`, Pages: https://pavolpastorcak-lab.github.io/lietadlova-hra/ (overené v51).
- Vetva je oproti master navyše len o zápisy v STATE.md.
- Hotové úlohy 3g–8b (BACKLOG [x]). Neurobené z BACKLOG: 9a, 9b, 10, 11a–11d.
- Obsah: 14 destinácií (bts, lon, ber, rim, par, dub, mad, lis, zur, ams, sto, ath, ist, fin), 8 hádaniek, počasie (par, lon, dub, ams, sto, fin), vietor (dub, mad, lis), doletové stupne 1500/2000/2600.
- Prvý test na tablete prebehol. Paľo: hra sa rýchlo obohrá, chýba progres.

## Pripomienky z tabletu (2026-11-11)
1. Hádanka s vozidlami: na začiatku zaznie „Uvoľni… Uvoľni cestu" (2x). Kód `src/scenes/Apron.js:59` volá `audio.play('st_apron')` len raz, `idleCheck` (r. 119) neskôr; mp3 `assets/audio/voice/sk/st_apron.mp3` má 4 s. Príčina zatiaľ neznáma (nahrávka vs. dvojitý štart scény/audio unlock).
2. Chýba let späť na Slovensko: vždy sa letí z Bratislavy. Má sa letieť odtiaľ, kde lietadlo pristálo (SK→GR, potom GR→?).

## Roadmapa (SCHVÁLENÁ Paľom 2026-11-11, briefy R1a–R4b v BACKLOG.md)
Odpovede Paľa: dolet sa meria od miesta pristátia, Bratislava vždy dosiahnuteľná; dvojité „Uvoľni" je pri každej hádanke; Magnific dávka `land_bts` + prípadne nový `st_apron` schválená (generuje architekt po R1a/R1b).
Stav: R1a hotová (fd0999d, v32), R1b hotová (672d232, v33), `land_bts.mp3` doplnený (v34), R2a hotová (07bb02a, v35), R2b hotová (9e596cd, v36; na tablete pozrieť opakovanie skyline a veže), R2a2 hotová (3417825, v37, NEotestovaná v prehliadači: navigácia na localhost zamietnutá). R2c hotová (19f2020, v38). Tablet test R1a–R2c prešiel (Paľo 2026-11-11). R2e hotová (6c509d0, v39). R3a hotová (4985d42, v40; simulácia: všetky upgrady po ~53 letoch). R3b hotová (6442e7f, v41; vizuál mapy NEotestovaný v prehliadači). Dávka Magnific 7 (zvuky paliva) doplnená (v42). Tablet test R2e–R3b prešiel (Paľo 2026-11-12). R2d hotová (02a6520, v43). R3c1 hotová (0942337, v44; celá slučka v prehliadači neprejdená). Odpovede k R3c (2026-11-12): Magnific v štýle syna, modré 1500 / červené 3500, väčšie+ďalej+rýchlejšie, upgrady zvlášť. Dávka 6 spritov lietadiel hotová (318 kreditov). R3c2 hotová (70b9316, v45). R4a hotová (96aee25, v46) + 66 hlasov (dávka 8, ~410 kreditov). R4b rozdelená na R4b1–R4b3 (Paľo 2026-11-12: existujúca map_03, glóbus, 12 miest, jazyky zvlášť). R4b1 hotová (25b1ea8, v47; prehliadač neotestovaný, súradnice overené vykreslením). Dávka R4b2 hotová (11 vlajok + 24 hlasov, ~705 kreditov). R4b2 hotová (6bd4ee1, v48). Test v48 na mobile: chyby R5a (hlasy) a R5b (zoom mapy). R5a hotová (d99fc2a, v49; len Node test). R5b hotová (be60129, v50). Čaká test R5a+R5b na mobile, potom R4b3 (36 hlasov, schválenie Magnific).
Odpovede Paľa k R3a (2026-11-11): tempo ~40 letov (upgrady spolu ~3000+), štart doletu 900 km, motor 3 stupne. Návrh čísel architekta (doplniť do briefu R3a po commite R2e): kapacita 4 → 6 (200) → 8 (500); dolet 900 (0) → 1100 (100) → 1300 (200) → 1500 (300) → 2000 (450) → 2600 (650); motor 1 → 0,9 (300) → 0,8 (600); spolu 3300; výplata bez zmeny. Migrácia doletu: starý index 0/1/2 (1500/2000/2600) → nový 3/4/5.

Poradie: **1a → 1b → 2a → 2b → 2c → 3a → 3b → 2d → 3c → 4a → 4b**. Tablet test po 2c a po 3b.

| # | Úloha | Náročnosť | Magnific |
|---|---|---|---|
| 1a | Oprava dvojitého „Uvoľni" (diagnostika, oprava kódu alebo pregenerovanie vety) | malá | možno 1 hlas |
| 1b | Let z miesta pristátia: save `location`, mapa „Si tu", Bratislava ako cieľ, parametre letu (dĺžka, rýchlosť, payMult, hádanky) počítané zo vzdialenosti (súradnice v destinations.json namiesto ručných trás bts-x), rekordy `from-to`, migrácia starého save | veľká (základ pre 3b, 4a, 4b) | 1 hlas („V Bratislave svieti slnko.") |
| 2a | Pri pristátí pod vlajkou názov krajiny: medzinárodný + lokálny (Finland / Suomi), texty v dátach | malá | – |
| 2b | Paralaxa: panoráma mesta pri pristátí sa posúva pomalšie ako dráha | malá | – |
| 2c | Počasie aj počas pristávania (dážď, mraky, tmavšia obloha), zhodné s hlásením | malá–stredná | – |
| 3a | Hangár: nový upgrade Motor (rýchlejší, kratší let), viac stupňov doletu, drahšie upgrady / prísnejšie zarábanie (cieľ: desiatky letov) | stredná | 1 sfx |
| 3b | Palivo: tankovanie za mince, mapa ukáže dosiahnuteľné mestá; poistka: najbližšie mesto vždy dosiahnuteľné, bez mincí tankovanie naň zadarmo | stredná–veľká (po 1b) | 1 sfx, 2 hlasy |
| 2d | Noc (schválený nápad 11b): večerné lety, svetlá dráhy, hviezdy, okná mesta, vzlet aj pristátie | stredná | – |
| 3c | Nové lietadlá = BACKLOG 9a + 9b (iný dolet, rýchlosť, nádrž) | stredná | 6 spritov |
| 4a | Hlásenia na letisku pri odlete zo zahraničia: najprv SK, potom miestny jazyk; ~6 hlásení × 11 jazykov (en, de, fr, it, es, pt, nl, sv, el, tr, fi) | stredná (dáta) | ~66 hlasov |
| 4b | Nová mapa: Rusko, bývalé ZSSR, Blízky východ, sever Afriky (Omán, SAE, Egypt, Mongolsko…), 2–3 úlohy, prvá 6–8 miest | veľká | mapa, vlajky, skyline, hlasy |

Minihry ostávajú ako sú, priorita je obsah a progres.

## Postup architekta
1. Po schválení zapísať roadmapu do `docs/BACKLOG.md` ako samostatné briefy (cieľ, súbory, akceptačné kritériá, čo sa nesmie zmeniť, test) a do tabuľky Poradie.
2. Pred úlohou nejasnosti naraz cez AskUserQuestion (napr. 1b: čo sa stane s rekordmi a odomknutím, 3a: konkrétne ceny).
3. Každá úloha = nová Sonnet session (`start_session`, model `claude-sonnet-5-6`, context fresh, `use_worktree: false`, cwd tento worktree), končí commitom + PROGRESS.md. Po nej skontrolovať diff, &lt;300 riadkov, obsah v `data/`, CACHE_VERSION +1.
4. Po každej úlohe Paľovi návod na test (pravidlo 11; server `hra-worktree` port 8090 v `.claude/launch.json`).

## Trvalé pravidlá od Paľa
- **Od 2026-12-22 platí samostatný režim** (CLAUDE.md): balíky úloh, strop kreditov na balík, jeden test na konci. **Plán: `docs/PLAN-3D.md`** (schválený 2026-12-22, skutočné 3D postupne, vymyslené letisko, Netlify na test). **Balík 1** (strop 500 kreditov, minuté 173). Bežia sessions V1 (Vianoce, Sonnet) a T0 (prototyp 3D v `proto3d/`, Opus): V1 Vianoce (termín 24. 12.), prototyp 3D letiska, testovací robot, záloha postupu.
- **Žiadne nové obrázky z Magnificu** (Paľo 2026-12-22): všetko viditeľné kódom a 3D modelmi, viď PLAN-3D „Smer". Magnific (hlasy, sfx) len v rámci stropu schváleného balíka, inak po schválení dávky. Hlas: Katarína Horváthová (id 357), eleven_v4; obrázky Nano Banana 2.1 + remove_background, štýl „Cute children's drawing style, thick black marker outline…"; orezanie skriptom trim.ps1 cez PowerShell tool.
- Merge do master a push len na výslovné „zlúč do master" / „zverejni" (postup: docs/NASADENIE.md, časť C).
- Na tablete nikdy neradiť mazanie údajov stránky (zmaže save).
- Pri vizuálnej kontrole môže architekt navrhovať vylepšenia, Paľo schvaľuje.
- Odložené: suveníry (neskôr), priania pasažierov (zatiaľ nie), mávajúci pilot (nie).
