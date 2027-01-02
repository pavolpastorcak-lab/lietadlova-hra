# AUDIO: hlas do hry (postup pre laika)

Hra hlas prehrá, len keď existuje súbor. Bez súboru je ticho a nič sa nepokazí. Hlasy sú teda voliteľné a môžeš ich pridávať postupne.

## 1. Čo treba nahrať

Každý riadok = jeden mp3 súbor. **Názov súboru musí byť presne ako v tabuľke** (malé písmená, bez medzier a diakritiky).

| Názov súboru | Čo má hlas povedať |
|---|---|
| `st_checkin.mp3` | Ukáž letenku. |
| `st_bags.mp3` | Daj kufre na pás. |
| `st_security.mp3` | Čo do lietadla nepatrí? Daj to do koša. |
| `st_xray_go.mp3` | Ak je všetko v poriadku, ťukni na zelené tlačidlo. (3D hala, kontrola kufrov) |
| `st_xray_ok.mp3` | Výborne, kufor môže letieť. (3D hala, kontrola kufrov) |
| `st_xray_help.mp3` | Ťukni na lampu, pomôžem ti. (3D hala, kontrola kufrov) |
| `find_macko.mp3` | Nájdi macka. (3D hala, kontrola kufrov) |
| `find_kniha.mp3` | Nájdi knihu. (3D hala, kontrola kufrov) |
| `find_auticko.mp3` | Nájdi autíčko. (3D hala, kontrola kufrov) |
| `find_lopta.mp3` | Nájdi loptu. (3D hala, kontrola kufrov) |
| `find_topanka.mp3` | Nájdi topánku. (3D hala, kontrola kufrov) |
| `find_sluchadla.mp3` | Nájdi slúchadlá. (3D hala, kontrola kufrov) |
| `find_okuliare.mp3` | Nájdi okuliare. (3D hala, kontrola kufrov) |
| `find_fotoaparat.mp3` | Nájdi fotoaparát. (3D hala, kontrola kufrov) |
| `st_apron.mp3` | Uvoľni cestu. Ťukni na auto, ktoré môže odísť. |
| `st_apron_turn.mp3` | Potiahni prstom a pozri sa z druhej strany. (3D uvoľňovanie, prvé tri hádanky) |
| `st_boarding.mp3` | Pritiahni schody k lietadlu. |
| `st_bridge.wav` | Potiahni rukáv k lietadlu. (namiesto schodov, keď stojí most; K1) |
| `st_term_level.wav` | Keď budeš lepší pilot, postavíme väčší terminál. (ťuk na zamknutý terminál v kladivku; K2) |
| `st_gate.mp3` | Otvor bránu. |
| `st_fuel_need.mp3` | Natankuj lietadlo. (ťuk na špendlík, na ktorý treba natankovať) |
| `st_fuel_full.mp3` | Nádrž je plná. (ťuk na plnú nádrž) |
| `st_rest.mp3` | Lietadielko si teraz oddýchne. Oddýchni si aj ty. (začiatok prestávky, ťuk na spiace lietadlo ho zopakuje) |
| `st_home.mp3` | Ťukni na lietadlo a poletíme. (3D letisko, prvé otvorenie a nečinnosť) |
| `st_trip_via.mp3` | Cestou si natankujeme. (glóbus, výber mesta so zastávkou, po mene mesta) |
| `st_trip_fuel.mp3` | Tu natankujeme. (letisko zastávky, treba natankovať; aj pri nečinnosti namiesto `st_home`) |
| `st_trip_go.mp3` | Letíme ďalej. (letisko zastávky po natankovaní) |
| `st_takeoff.mp3` | Potiahni páku hore. |
| `st_brake.mp3` | Potiahni páku dole. |
| `st_stand.wav` | Nájdi stojisko číslo. |
| `st_land_steer.mp3` | Drž lietadlo v strede dráhy. (3D pristátie L3: keď sa oblak rozostúpi na 1. pokus) |
| `st_land_flaps.mp3` | Vysuň klapky. (3D pristátie L3: keď sa rozsvieti tlačidlo klapiek) |
| `st_land_gear.mp3` | Vysuň kolesá. (3D pristátie L3: keď sa rozsvieti tlačidlo kolies, Vrábček ich má pevné) |
| `st_land_again.mp3` | Nevadí, skúsime to ešte raz. (3D pristátie: na začiatku obletu, keď sú klapky aj kolesá vonku, ale lietadlo je mimo stredu) |
| `st_land_noflaps.mp3` | Zabudli sme na klapky. Skúsime to znova. (3D pristátie L6: oblet bez klapiek) |
| `st_land_nogear.mp3` | Zabudli sme na kolesá. Skúsime to znova. (3D pristátie L6: oblet bez kolies, klapky boli vonku) |
| `st_land_great.mp3` | Krásne pristátie! (3D pristátie L3: po dosadnutí na 1. pokus, potom `st_brake`) |
| `num_1.wav` až `num_9.wav` | Jeden. Dva. Tri. Štyri. Päť. Šesť. Sedem. Osem. Deväť. (každé číslo zvlášť) |
| `num_10.wav` až `num_99.wav` | Desať. až Deväťdesiatdeväť. (celé číslo naraz; 3D stojisko do 99, M1). `49` a `80` až `89` sú vyrobené nanovo kvôli výslovnosti. |
| `pay_time.mp3` | Pozri, ako dlho a ako rýchlo si letel. (karta vo 3D výplate, M3) |
| `fly_turb.mp3` | Pozor, turbulencie! Drž lietadlo pevne. (3D let, raz za let pri varovaní pred prvým poryvom, M4) |
| `fly_rear.mp3` | Teraz letíme za lietadlom. Pozbieraj hviezdy! (3D let, medzihra „Pohľad zozadu“, M5) |
| `weigh_heavy.mp3` | Tento kufor je priťažký. Vyber z neho niečo von. (váženie kufrov, M2) |
| `weigh_ok.mp3` | Výborne! Kufor váži presne toľko, koľko má. |
| `weigh_light.mp3` | Teraz je príliš ľahký. Niečo mu vráť. (najviac raz za úlohu) |
| `dest_lon.mp3` | Letíme do Londýna. |
| `land_lon.mp3` | V Londýne prší. |
| `dest_ber.mp3` | Letíme do Berlína. |
| `land_ber.mp3` | V Berlíne svieti slnko. |
| `land_bts.mp3` | V Bratislave svieti slnko. |
| `land_bts_snow.mp3`, `land_ber_snow.mp3`, `land_zur_snow.mp3`, `land_ast_snow.mp3`, `land_uln_snow.mp3` | V Bratislave / V Berlíne / V Zürichu / V Astane / V Ulanbátare sneží. (v zimnej sezóne namiesto `land_<id>`) |
| `dest_rim.mp3` | Letíme do Ríma. |
| `land_rim.mp3` | V Ríme svieti slnko. |
| `dest_par.mp3` | Letíme do Paríža. |
| `land_par.mp3` | V Paríži prší. |
| `dest_dub.mp3` | Letíme do Dublinu. |
| `land_dub.mp3` | V Dubline prší. |
| `dest_mad.mp3` | Letíme do Madridu. |
| `land_mad.mp3` | V Madride svieti slnko. |
| `dest_lis.mp3` | Letíme do Lisabonu. |
| `land_lis.mp3` | V Lisabone svieti slnko. |
| `dest_zur.mp3` | Letíme do Zürichu. |
| `land_zur.mp3` | V Zürichu svieti slnko. |
| `dest_ams.mp3` | Letíme do Amsterdamu. |
| `land_ams.mp3` | V Amsterdame prší. |
| `dest_sto.mp3` | Letíme do Štokholmu. |
| `land_sto.mp3` | V Štokholme prší. |
| `dest_ath.mp3` | Letíme do Atén. |
| `land_ath.mp3` | V Aténach svieti slnko. |
| `dest_ist.mp3` | Letíme do Istanbulu. |
| `land_ist.mp3` | V Istanbule svieti slnko. |
| `dest_fin.mp3` | Letíme do Helsínk. |
| `land_fin.mp3` | V Helsinkách prší. |
| `dest_mos.mp3` | Letíme do Moskvy. |
| `land_mos.mp3` | V Moskve prší. |
| `dest_ast.mp3` | Letíme do Astany. |
| `land_ast.mp3` | V Astane svieti slnko. |
| `dest_uln.mp3` | Letíme do Ulanbátaru. |
| `land_uln.mp3` | V Ulanbátare svieti slnko. |
| `dest_cai.mp3` | Letíme do Káhiry. |
| `land_cai.mp3` | V Káhire svieti slnko. |
| `dest_dxb.mp3` | Letíme do Dubaja. |
| `land_dxb.mp3` | V Dubaji svieti slnko. |
| `dest_mct.mp3` | Letíme do Maskatu. |
| `land_mct.mp3` | V Maskate svieti slnko. |
| `dest_sll.mp3` | Letíme do Salály. |
| `land_sll.mp3` | V Salále prší. |
| `dest_tun.mp3` | Letíme do Tunisu. |
| `land_tun.mp3` | V Tunise svieti slnko. |
| `dest_alg.mp3` | Letíme do Alžíru. |
| `land_alg.mp3` | V Alžíri svieti slnko. |
| `dest_rak.mp3` | Letíme do Marakéša. |
| `land_rak.mp3` | V Marakéši svieti slnko. |
| `dest_tbs.mp3` | Letíme do Tbilisi. |
| `land_tbs.mp3` | V Tbilisi svieti slnko. |
| `dest_gyd.mp3` | Letíme do Baku. |
| `land_gyd.mp3` | V Baku svieti slnko. |
| `quiz_flag.mp3` | Ktorá vlajka sem patrí? (kvíz po pristátí, zaznie po `land_*`) |

*(R4b1) Hlasy nových miest `dest_mos` … `land_gyd` (24 riadkov vyššie): mp3 dodá architekt v R4b2, dovtedy ticho.*

Navyše jeden **zvuk** (nie hlas): `assets/audio/sfx/bump.mp3`, krátke jemné „bum-bum" (do ~0,5 s) pri náraze do mraku alebo vtáka počas letu. Nie je to hlas, tak ho nedávaj do priečinka `voice/sk`, ale do `assets/audio/sfx/`.

Ďalšie dva **zvuky** (nie hlas) pre vzlet, tiež do `assets/audio/sfx/`: `engine.mp3` (motor lietadla, plynulá **slučka** ~2 s bez ticha na konci, hra mení jeho výšku podľa rýchlosti) a `takeoff.mp3` (nábeh a odlepenie, ~2 s).

Pre pristátie jeden **zvuk** do `assets/audio/sfx/`: `touchdown.wav` (zaškrípanie pneumatík pri dosadnutí, ~0,5 s, bez úderu, hlasitosť 0,5). Motor sa pri pristátí používa ten istý `engine.mp3`. Pre 3D pristátie (L3) navyše `gear.mp3` (`sfx_gear`, vysunutie kolies a klapiek, 1 s, hlasitosť 0,6).

Zvuky v hre (4c), všetky v `assets/audio/sfx/`, hlasitosť je v `data/voice/sfx.json` (pole `volume`):

| Súbor | Kde hrá |
|---|---|
| `cruise.mp3` | slučka počas celého letu (motory veľkého lietadla), výška tónu sleduje pohyb do strán |
| `star.mp3` | zber hviezdičky v lete |
| `coins.mp3` | ťuk na kôpku mincí pri výplate |
| `fuel.mp3` | čerpanie paliva ~1 s (`sfx_fuel`, hlasitosť 0,8), hrá pri tankovaní na mape |
| `upgrade.mp3` | úspešná kúpa upgradu v hangári (pneumatický uťahovák) |
| `airport.mp3` | slučka, šum haly počas celej scény Letisko (potichu) |
| `belt.mp3` | slučka, kým je aktívna stanica batožiny (pás) |
| `gate.mp3` | otvorenie brány na letisku |
| `rain.mp3` | **CHÝBA (dodá architekt)**; slučka, jemný dážď, hrá v búrke počas letu do daždivých miest (hlasitosť rastie so zatiahnutím, 0,5), zastaví sa pri odchode zo scény; do dodania je ticho |
| `wind.mp3` | jednorazový poryv vetra ~2 s (`sfx_wind`, hlasitosť 0,6), hrá raz na začiatku varovania pred poryvom vetra počas letu (úseky nad 850 km a lety do dub, mad, lis); súbor existuje |
| `bin.mp3` | zakázaná vec padne do koša pri bezpečnostnej kontrole |
| `drive.mp3` | vozidlo odchádza v hádanke Arrows (`sfx_drive`, hlasitosť 0,7) |
| `honk.mp3` | ťuk na zablokované vozidlo v hádanke (`sfx_honk`, hlasitosť 0,6) |

Zdroj pravdy sú súbory v `data/voice/` (tam sú tie isté texty; od v101, predtým jeden `data/voice.json`). Ak chceš text zmeniť, zmeň ho v oboch miestach, alebo napíš mne.

### Island a Grónsko (N2)

Súbory sú `.wav` v `voice/sk/`: `dest_kef` (Letíme do Reykjavíku.), `land_kef` (V Reykjavíku prší.), `dest_goh` (Letíme do Nuuku.), `land_goh_snow` (V Nuuku sneží.). Islandské texty pokynov nižšie sedia s nahrávkami, rodený hovorca ich neoveril.

### New York (N3)

Súbory sú `.wav` v `voice/sk/`: `dest_nyc` (Letíme do New Yorku.), `land_nyc` (V New Yorku svieti slnko.), `sou_nyc` (Socha slobody z New Yorku.). Pokyny po anglicky sú tie isté ako v Londýne (`voice/en/`).

### Dillí (N4)

Súbory sú `.wav` v `voice/sk/`: `dest_del` (Letíme do Dillí.), `land_del` (V Dillí svieti slnko.), `sou_del` (Slon z Dillí.). Pokyny po hindsky sú v tabuľke nižšie (`voice/hi/`).

### Keňa a Maldivy (N5)

Súbory sú `.wav` v `voice/sk/`: `dest_nbo` (Letíme do Nairobi.), `land_nbo` (V Nairobi svieti slnko.), `sou_nbo` (Žirafa z Nairobi.), `need_hydro` (Na Maldivy letí hydroplán. Ten ešte nemáme.). Pokyny po anglicky sú tie isté ako v Londýne. Hlasy `dest_mle`, `land_mle`, `sou_mle` sú v hre od W2a (tabuľka nižšie); `need_hydro` odvtedy na Maldivách nahradili `need_water` a `use_hydro`.

### Maldivy a pristátie na vode (W2a)

Súbory sú `.wav` v `voice/sk/` (anglická lávka v `voice/en/`). Do cache idú cez `data/voice/*.json`, do `PRECACHE` sa jednotlivo nepíšu.

| Názov súboru | Čo má hlas povedať |
|---|---|
| `dest_mle`, `land_mle`, `sou_mle` | Letíme na Maldivy. · Na Maldivách svieti slnko. · Morská korytnačka z Maldív. |
| `need_water` | Sem letí len hydroplán. Ten ešte nemáme. |
| `use_hydro` | Sem letí hydroplán. Vyber si ho v hangári. |
| `st_water_only` | Z vody vzlietne len hydroplán. |
| `st_land_steer_water` | Drž lietadlo medzi bójkami. |
| `st_stand_water` | Nájdi mólo číslo. |
| `st_boarding_water`, `st_boarding_water_en` | Pritiahni lávku k lietadlu. · Pull the gangway to the plane. |

### Bled a Loch Ness (W3)

Súbory sú `.wav` v `voice/sk/`, slovinské pokyny v `voice/sl/`. Na Loch Ness sú pokyny po anglicky tie isté ako v Londýne.

| Názov súboru | Čo má hlas povedať |
|---|---|
| `dest_bled`, `land_bled`, `sou_bled` | Letíme na jazero Bled. · Na jazere Bled svieti slnko. · Drevená loďka z jazera Bled. |
| `dest_ness`, `land_ness`, `sou_ness` | Letíme na Loch Ness. · Na Loch Ness prší. · Nessie z jazera Loch Ness. |
| `st_checkin_sl`, `st_bags_sl`, `st_security_sl`, `st_gate_sl`, `st_boarding_water_sl`, `st_takeoff_sl` | Po slovinsky to isté, čo slovenský pokyn: lístok, kufre na pás, čo nepatrí do lietadla, brána, lávka, vzlet. |

### Geirangerfjord a Viktóriino jazero (W4)

Súbory sú `.wav`: mestá v `voice/sk/`, nórske pokyny v `voice/no/`. Na Viktóriinom jazere sú pokyny po anglicky ako v Londýne. Slovinské texty v `voice/lang.json` boli upravené na presné znenie nahrávok.

| kľúč | veta |
|---|---|
| `dest_gei`, `land_gei`, `sou_gei` | Letíme do fjordu Geiranger. · Vo fjorde Geiranger svieti slnko. · Vikingská loď z fjordu Geiranger. |
| `dest_vik`, `land_vik`, `sou_vik` | Letíme na Viktóriino jazero. · Na Viktóriinom jazere svieti slnko. · Hroch z Viktóriinho jazera. |
| `dest_van`, `land_van`, `sou_van` | Letíme do Vancouveru. · Vo Vancouveri prší. · Veľryba z Vancouveru. |
| `dest_baj`, `land_baj`, `sou_baj` | Letíme na Bajkal. · Na Bajkale svieti slnko. · Tuleň z Bajkalu. |
| `st_checkin_no`, `st_bags_no`, `st_security_no` | Vis billetten din. · Legg koffertene på båndet. · Hva kan ikke være med på flyet? Legg det i kurven. |
| `st_gate_no`, `st_boarding_water_no`, `st_takeoff_no` | Åpne porten. · Dra landgangen bort til flyet. · Dra spaken opp. |

### Suveníry (S1, album a výplata)

Súbory sú `.wav` (nie mp3), názov `sou_<mesto>.wav` a `alb_*.wav`.

| Názov súboru | Čo má hlas povedať |
|---|---|
| `sou_ber`, `sou_zur`, `sou_ams`, `sou_par` | Brandenburská brána z Berlína. · Kravský zvonec zo Zürichu. · Veterný mlyn z Amsterdamu. · Eiffelova veža z Paríža. |
| `sou_rim`, `sou_ath`, `sou_ist`, `sou_tun` | Koloseum z Ríma. · Chrám so stĺpmi z Atén. · Mešita s kupolou z Istanbulu. · Modré dvere z Tunisu. |
| `sou_lon`, `sou_dub`, `sou_mad`, `sou_lis` | Big Ben z Londýna. · Harfa z Dublinu. · Gitara z Madridu. · Žltá električka z Lisabonu. |
| `sou_sto`, `sou_fin`, `sou_mos` | Drevený koník zo Štokholmu. · Sob z Helsínk. · Matrioška z Moskvy. |
| `sou_alg`, `sou_rak`, `sou_cai` | Ťava z Alžíru. · Lampáš z Marakéša. · Pyramída z Káhiry. |
| `sou_tbs`, `sou_gyd`, `sou_ast`, `sou_uln` | Hlinený džbán z Tbilisi. · Ohnivé veže z Baku. · Veža so zlatou guľou z Astany. · Jurta z Ulanbátaru. |
| `sou_dxb`, `sou_mct`, `sou_sll` | Vysoký mrakodrap z Dubaja. · Truhlička s kadidlom z Maskatu. · Palma s kokosom zo Salály. |
| `sou_kef`, `sou_goh` (N2) | Papuchalk z Reykjavíku. · Ľadový medveď z Nuuku. |
| `sou_nyc` (N3) | Socha slobody z New Yorku. |
| `sou_del` (N4) | Slon z Dillí. |
| `sou_nbo`, `need_hydro` (N5) | Žirafa z Nairobi. · Na Maldivy letí hydroplán. Ten ešte nemáme. |
| `alb_new`, `alb_silver`, `alb_gold` | Máš nový suvenír! · Teraz máš strieborný suvenír! · Teraz máš zlatý suvenír! |
| `alb_shelf`, `alb_open`, `alb_missing` | Celá polička je plná! · Toto sú tvoje suveníry. · Toto ešte nemáme. Musíme tam doletieť. |
| `lvl_up`, `deco_open` (S2, úroveň pilota) | Si ešte lepší pilot! · Toto sú tvoje ozdoby na letisko. |
| `st_build_open`, `st_build_place` (S3, stavanie) | Poďme stavať! · Ťukni, kam to dáš. |
| `st_build_coins`, `st_build_done` (S3, stavanie) | Ešte nazbieraj mince. · Hurá, stojí to! |
| `st_build_up` (S4b, zdvih stavby, ktorá sa dá vylepšiť) | Toto môžeme vylepšiť! |

### Pokyny v miestnom jazyku (R4a)
Keď lietadlo štartuje zo zahraničia (`save.location` mimo Bratislavy), pokyny staníc zaznejú najprv po slovensky a po pauze 400 ms (`airport.json` → `localVoicePauseMs`) v jazyku mesta (`destinations.json` → `lang`). Kľúč `<pokyn>_<lang>` (napr. `st_checkin_fr`), súbor `voice/<lang>/<pokyn>.mp3`. Bez súboru zaznie len slovenská veta. Nápoveda po nečinnosti je len slovenská. Jazyky: en (Londýn, Dublin, New York), de (Berlín, Zürich), fr (Paríž), it (Rím), es (Madrid), pt (Lisabon), nl (Amsterdam), sv (Štokholm), el (Atény), tr (Istanbul), fi (Helsinki), is (Reykjavík), hi (Dillí). Nairobi má anglické. Nuuk má len slovenské pokyny.

| Súbor (v `assets/audio/`) | Čo má hlas povedať |
|---|---|
| `voice/is/st_checkin.wav` (N2) | Sýndu miðann þinn. |
| `voice/is/st_bags.wav` | Settu töskurnar á bandið. |
| `voice/is/st_security.wav` | Hvað má ekki fara í flugvélina? Settu það í körfuna. |
| `voice/is/st_gate.wav` | Opnaðu hliðið. |
| `voice/is/st_boarding.wav` | Dragðu stigann að flugvélinni. |
| `voice/is/st_takeoff.wav` | Dragðu stöngina upp. |
| `voice/hi/st_checkin.wav` (N4) | अपना टिकट दिखाओ। |
| `voice/hi/st_bags.wav` | सूटकेस पट्टे पर रखो। |
| `voice/hi/st_security.wav` | हवाई जहाज़ में क्या नहीं जा सकता? उसे टोकरी में डालो। |
| `voice/hi/st_gate.wav` | गेट खोलो। |
| `voice/hi/st_boarding.wav` | सीढ़ी को हवाई जहाज़ के पास खींचो। |
| `voice/hi/st_bridge.wav` | जेट ब्रिज को हवाई जहाज़ के पास खींचो। |
| `voice/hi/st_takeoff.wav` | लीवर को ऊपर खींचो। |
| `voice/en/st_checkin.mp3` | Show your ticket. |
| `voice/en/st_bags.mp3` | Put the suitcases on the belt. |
| `voice/en/st_security.mp3` | What doesn't belong on the plane? Put it in the bin. |
| `voice/en/st_gate.mp3` | Open the gate. |
| `voice/en/st_boarding.mp3` | Pull the stairs to the plane. |
| `voice/en/st_bridge.wav` | Pull the jet bridge to the plane. (namiesto schodov, keď mesto má rukáv; K4) |
| `voice/en/st_takeoff.mp3` | Pull the lever up. |
| `voice/de/st_checkin.mp3` | Zeig dein Ticket. |
| `voice/de/st_bags.mp3` | Leg die Koffer auf das Band. |
| `voice/de/st_security.mp3` | Was gehört nicht ins Flugzeug? Wirf es in den Korb. |
| `voice/de/st_gate.mp3` | Öffne das Tor. |
| `voice/de/st_boarding.mp3` | Zieh die Treppe zum Flugzeug. |
| `voice/de/st_takeoff.mp3` | Zieh den Hebel nach oben. |
| `voice/fr/st_checkin.mp3` | Montre ton billet. |
| `voice/fr/st_bags.mp3` | Mets les valises sur le tapis. |
| `voice/fr/st_security.mp3` | Qu'est-ce qui ne va pas dans l'avion ? Mets-le dans la poubelle. |
| `voice/fr/st_gate.mp3` | Ouvre la porte. |
| `voice/fr/st_boarding.mp3` | Approche l'escalier de l'avion. |
| `voice/fr/st_bridge.wav` | Approche la passerelle de l'avion. (namiesto schodov, keď mesto má rukáv; K4) |
| `voice/fr/st_takeoff.mp3` | Tire le levier vers le haut. |
| `voice/it/st_checkin.mp3` | Mostra il tuo biglietto. |
| `voice/it/st_bags.mp3` | Metti le valigie sul nastro. |
| `voice/it/st_security.mp3` | Cosa non va sull'aereo? Mettilo nel cestino. |
| `voice/it/st_gate.mp3` | Apri il cancello. |
| `voice/it/st_boarding.mp3` | Avvicina la scala all'aereo. |
| `voice/it/st_takeoff.mp3` | Tira la leva in alto. |
| `voice/es/st_checkin.mp3` | Enseña tu billete. |
| `voice/es/st_bags.mp3` | Pon las maletas en la cinta. |
| `voice/es/st_security.mp3` | ¿Qué no va en el avión? Ponlo en la papelera. |
| `voice/es/st_gate.mp3` | Abre la puerta. |
| `voice/es/st_boarding.mp3` | Acerca la escalera al avión. |
| `voice/es/st_takeoff.mp3` | Tira de la palanca hacia arriba. |
| `voice/pt/st_checkin.mp3` | Mostra o teu bilhete. |
| `voice/pt/st_bags.mp3` | Põe as malas no tapete. |
| `voice/pt/st_security.mp3` | O que não pode ir no avião? Põe no cesto. |
| `voice/pt/st_gate.mp3` | Abre o portão. |
| `voice/pt/st_boarding.mp3` | Puxa a escada até ao avião. |
| `voice/pt/st_takeoff.mp3` | Puxa a alavanca para cima. |
| `voice/nl/st_checkin.mp3` | Laat je ticket zien. |
| `voice/nl/st_bags.mp3` | Zet de koffers op de band. |
| `voice/nl/st_security.mp3` | Wat hoort niet in het vliegtuig? Gooi het in de bak. |
| `voice/nl/st_gate.mp3` | Open de poort. |
| `voice/nl/st_boarding.mp3` | Trek de trap naar het vliegtuig. |
| `voice/nl/st_bridge.wav` | Trek de slurf naar het vliegtuig. (namiesto schodov, keď mesto má rukáv; K4) |
| `voice/nl/st_takeoff.mp3` | Trek de hendel omhoog. |
| `voice/sv/st_checkin.mp3` | Visa din biljett. |
| `voice/sv/st_bags.mp3` | Lägg väskorna på bandet. |
| `voice/sv/st_security.mp3` | Vad får inte följa med på planet? Lägg det i korgen. |
| `voice/sv/st_gate.mp3` | Öppna grinden. |
| `voice/sv/st_boarding.mp3` | Dra trappan till planet. |
| `voice/sv/st_takeoff.mp3` | Dra spaken uppåt. |
| `voice/el/st_checkin.mp3` | Δείξε το εισιτήριό σου. |
| `voice/el/st_bags.mp3` | Βάλε τις βαλίτσες στον ιμάντα. |
| `voice/el/st_security.mp3` | Τι δεν επιτρέπεται στο αεροπλάνο; Βάλ' το στο καλάθι. |
| `voice/el/st_gate.mp3` | Άνοιξε την πύλη. |
| `voice/el/st_boarding.mp3` | Τράβηξε τη σκάλα στο αεροπλάνο. |
| `voice/el/st_takeoff.mp3` | Τράβηξε τον μοχλό προς τα πάνω. |
| `voice/tr/st_checkin.mp3` | Biletini göster. |
| `voice/tr/st_bags.mp3` | Bavulları banda koy. |
| `voice/tr/st_security.mp3` | Uçağa ne giremez? Onu sepete at. |
| `voice/tr/st_gate.mp3` | Kapıyı aç. |
| `voice/tr/st_boarding.mp3` | Merdiveni uçağa çek. |
| `voice/tr/st_bridge.wav` | Körüğü uçağa çek. (namiesto schodov, keď mesto má rukáv; K4) |
| `voice/tr/st_takeoff.mp3` | Kolu yukarı çek. |
| `voice/fi/st_checkin.mp3` | Näytä lippusi. |
| `voice/fi/st_bags.mp3` | Laita matkalaukut hihnalle. |
| `voice/fi/st_security.mp3` | Mikä ei kuulu lentokoneeseen? Laita se koriin. |
| `voice/fi/st_gate.mp3` | Avaa portti. |
| `voice/fi/st_boarding.mp3` | Vedä portaat koneen luo. |
| `voice/fi/st_takeoff.mp3` | Vedä vipu ylös. |

## 2. Prompt pre AI generátor hlasu

Vlož do generátora (Magnific, ElevenLabs a pod.), jazyk **slovenčina**:

```
Hlas: milá, pokojná žena alebo mladý muž, ako veselý rozprávač detských kníh.
Tempo: pomalé a zreteľné, každé slovo jasne vyslovené.
Nálada: teplá, povzbudzujúca, usmievavá. Nikdy prísna, nikdy kričiaca.
Dĺžka: len jedna krátka veta, bez dlhej pauzy na začiatku a na konci.
Slovensky, správna slovenská výslovnosť (nie česká).
Text: "Ukáž letenku."
```

Za riadok `Text:` vždy daj text z tabuľky vyššie. **Všetky súbory generuj s tým istým hlasom a nastavením**, aby znely ako jedna postava. Ak ponúka generátor „stability / style", nechaj stredné hodnoty.

Alternatíva: nahraj sa sám/sama mobilom (Diktafón) a súbor potom previď na mp3 (krok 3). Tvoj vlastný hlas je pre syna najlepší a má prednosť.

## 3. Formát súboru

- **mp3**, **mono**, **64 kbps**, ticho na začiatku najviac ~0,2 s.
- Ak generátor ponúka len iný formát (wav, m4a), previď ho na mp3 napr. cez webový prevodník alebo Audacity (Súbor → Exportovať → MP3, Mono, 64 kbps). Hlavné je, aby výsledok mal príponu `.mp3`.

## 4. Kam súbory dať

1. Otvor priečinok projektu `lietadlova-hra`.
2. Choď do `assets` → `audio` → `voice` → `sk`.
   - Ak niektorý priečinok neexistuje, vytvor ho s presne týmto názvom.
3. Skopíruj sem hotové mp3 súbory. Cesta k jednému súboru potom vyzerá takto:
   `lietadlova-hra/assets/audio/voice/sk/st_checkin.mp3`
4. Napíš mi: **„Pridal som mp3, zvýš cache."** Zvýšim verziu cache v `sw.js`, aby ich tablet načítal (bez toho môže tablet ďalej používať starú verziu bez zvuku).

## 5. Ako overiť, že hlas funguje

1. Spusti server v priečinku projektu: `npx.cmd serve -l 8080`
2. Otvor `http://localhost:8080/` v Chrome, stlač **Ctrl+Shift+R** (načíta nanovo).
3. Ťukni na Londýn. Na každej stanici letiska (check-in, batožina, schody, brána) sa má ozvať hlas. Najprv musíš ťuknúť na obrazovku (Chrome nepustí zvuk bez dotyku, na tablete to nie je problém).
   Po pristátí sa má ozvať `land_lon` (V Londýne prší) a po ťuku na vlajku ide výplata.
4. Ak hlas nehrá: v Chrome stlač F12 → záložka Network → pozri, či `st_checkin.mp3` má stav 200 (červený 404 = zlý názov alebo priečinok).
5. Na tablete: po novom nasadení otvor hru, nechaj ju chvíľu načítať, potom zapni režim lietadlo a overíš, či hlas stále hrá (súbory sa uložia do cache automaticky).

### Ladiaci log zvuku (?debug=audio)
Keď hlas nehrá, otvor hru s `?debug=audio` v adrese (napr. `http://localhost:8080/?debug=audio`). Vpravo dole nad nádržou sa zobrazí malý polopriehľadný text s posledných 8 udalostí: čas, kľúč a stav (`ok` = načítané, `zlyhal, skúšam znova` = jeden automatický opakovaný pokus, `CHYBA` = nenačítalo sa, ďalší pokus príde pri najbližšom prehratí, `hrá` = zvuk sa spustil, `uvoľnené` = hlas vyhodený z pamäte, `nový AudioContext`) a v hranatých zátvorkách stav zvukového kontextu (`running` = v poriadku, `suspended`/`interrupted` = pozastavený). Bez parametra sa nič nezobrazí. Nie je pre syna.
Postup: 5 letov za sebou (aj zo zahraničia). Pri každom lete má log ukázať `dest_<mesto> ok` + `hrá dest_<mesto>` a pri pokynoch staníc aj `..._<jazyk>`. Riadok `CHYBA` alebo `suspended` pri ticho hrajúcom hlase = zapíš kľúč a stav a pošli architektovi.

## 6. Zástupky z Magnificu (stav 2026-11-10)
Všetky kľúče z `data/voice/` majú súbor. Hlasové zástupky sú TTS, kým ich Paľo nenahradí vlastnými nahrávkami (rovnaký názov súboru, potom zvýšiť `CACHE_VERSION`).
- **Hlas:** Magnific → Voiceover, hlas „Katarína Horváthová" (ElevenLabs), model `eleven_v3`, rýchlosť 0,9, stabilita 0,5. Ďalšie hlasy generuj s tým istým nastavením.
- **Zvuky:** Magnific → Sound effects: `bump` (1 s), `engine` (slučka 2 s), `takeoff` (2 s), `touchdown` (2 s, potom zostrihať na 0,5 s).
- **Na vypočutie:** čísla `num_1`–`num_9` sú jednoslovné a model pri nich občas pridá ticho alebo ruch (dĺžky 0,7 až 3,9 s). Ktoré neznejú čisto, treba vygenerovať znova alebo nahrať. V O1 (2026-12-30) je ticho aj lupnutie na konci orezané (dĺžky 0,4 až 0,8 s).
- **Dávka 2 (2026-11-10):** `st_checkin.mp3` nahradený Paľovou novou verziou (model `eleven_v4`, znie prirodzenejšie; **ďalšie hlasy generuj modelom `eleven_v4`**, hlas a ostatné nastavenie rovnaké). Nové zvuky v `assets/audio/sfx/`: `cruise` (slučka, motory v lete), `star`, `coins`, `upgrade` (pneumatický uťahovák), `airport` (slučka, šum haly), `belt` (slučka, pás), `gate`. Do hry ich zapojí úloha 4c.
- **Dávka 3 (2026-11-11):** `st_security.mp3` (hlas, `eleven_v4`) a `sfx/bin.mp3` (vec padne do koša, 1 s). Zapojí úloha 5b.
- **Dávka 4 (2026-11-11):** `st_apron.mp3` (hlas, `eleven_v4`), `sfx/drive.mp3` (rozjazd vozidla, 1 s), `sfx/honk.mp3` (zatrúbenie pri zablokovanom vozidle, 1 s). Zapojí úloha 6c.
- **Dávka 5 (2026-11-11, pripomienky Paľa):** `sfx/drive.mp3` (bol piskľavý) a `sfx/upgrade.mp3` (vysoký tón) pregenerované s dôrazom na nízky, realistický zvuk (2 s každý).
- **Dávka 6 (2026-11-11):** `land_bts.mp3` (hlas, `eleven_v4`, 6 kreditov) pre pristátie v Bratislave (úloha R1b).
- **Dávka 7 (2026-11-11):** `st_fuel_need.mp3`, `st_fuel_full.mp3` (hlas, `eleven_v4`, 8 kreditov) a `sfx/fuel.mp3` (čerpanie paliva, 1 s, 5 kreditov) pre úlohu R3b.
- **Dávka 8 (2026-11-12):** 66 pokynov staníc v 11 jazykoch pre R4a (`voice/<lang>/st_*.mp3`, `eleven_v4`, ~410 kreditov). Hlasy rodených hovoriacich: en Ava Jordan (29), de Heike Lindemann (1288), fr Claire Laval (147), it Elisa Fontana (84), es Casilda Quintana (1367), pt Tomás Oliveira (616, lisabonská výslovnosť), nl Anouk Janssen (139), sv Lina Sundström (123), el Niki Papadopoulos (109), tr Elif Kaya (203), fi Jukka Virtanen (803).
- **Dávka 9 (2026-11-12):** 24 hlasov `dest_*`, `land_*` pre 12 nových miest R4b (Katarína, `eleven_v4`, ~115 kreditov). Spolu s 11 vlajkami (~590 kreditov) dávka R4b2 ≈ 705 kreditov.
- **Dávka 10 (2026-12-22):** `st_rest.mp3` „Lietadielko si teraz oddýchne. Oddýchni si aj ty.“ (Katarína, `eleven_v4`, 14 kreditov, 5 s) pre prestávku T2c. Nikto ju zatiaľ nepočul.
- **Dávka 11 (2026-12-22):** `land_bts_snow`, `land_ber_snow`, `land_zur_snow`, `land_ast_snow`, `land_uln_snow` („V Zürichu sneží.“ …, Katarína, `eleven_v4`, 20 kreditov) pre P1. Hlasitosť a dĺžka zmerané, sedia s `land_*`. Nikto ich zatiaľ nepočul.
- **Dávka 12 (2026-12-22, balík 2):** `st_home.mp3` (Katarína, `eleven_v4`, 6 kreditov) pre D1a. Nikto ho zatiaľ nepočul.
- **Dávka 13 (2026-12-23, balík 2):** `dest_bts.mp3` „Letíme do Bratislavy.“ (Katarína, `eleven_v4`, 6 kreditov) pre G2, v `data/voice.json` od v64 (výber Bratislavy na glóbuse a začiatok letu domov). Hlasitosť a dĺžka zmerané, sedia s `dest_zur`, `dest_mct` a ďalšími (súbor má 320 kb/s, 87 kB). Nikto ho zatiaľ nepočul.
- **Dávka 14 (2026-12-23, balík 2):** `st_trip_via`, `st_trip_fuel`, `st_trip_go` (14 kreditov) pre G3.
- **Dávka 15 (2026-12-23, balík 2):** röntgen D4, 11 hlasov: `st_xray_go`, `st_xray_ok`, `st_xray_help`, `find_macko`, `find_kniha`, `find_auticko`, `find_lopta`, `find_topanka`, `find_sluchadla`, `find_okuliare`, `find_fotoaparat` (Katarína, `eleven_v4`, 54 kreditov). Nikto ich zatiaľ nepočul.
- **Dávka 16 (2026-12-24, balík 3):** `st_apron_turn.mp3` „Potiahni prstom a pozri sa z druhej strany." (Katarína, `eleven_v4`, 10 kreditov) pre C1. Nikto ho zatiaľ nepočul.
- **Dávka 17 (2026-12-28, balík 3):** `st_land_steer`, `st_land_flaps`, `st_land_gear`, `st_land_again`, `st_land_great` (Katarína, `eleven_v4`, 24 kreditov) a `sfx/gear.mp3` (1 s, 5 kreditov) pre L3. Dĺžka a hlasitosť zmerané, sedia so `st_apron_turn`. Nikto ich zatiaľ nepočul.
- **Dávka 18 (2026-12-28, balík 3):** `sfx/touchdown.mp3` nahradený novým (1 s, dva pokusy, 10 kreditov). Starý bol takmer nepočuteľný (špička 0,05). Prvý pokus bol skoro celý pod 500 Hz, z malého reproduktora tabletu by ho nebolo počuť; druhý je zapískanie gumy s energiou nad 1 kHz, dlhé 0,4 s. `volume` 0,4 ho dáva na úroveň hlasu `st_land_great`, ktorý zaznie 0,3 s po dosadnutí. Uchom zatiaľ nepočutý. **Poučenie:** hlasitosť zvukov merať aj nad 500 Hz.
- **Dávka 19 (2026-12-29, balík 3):** `st_land_noflaps`, `st_land_nogear` (Katarína, `eleven_v4`, 16 kreditov) pre L6. Hlasitosť sedí so `st_land_again`. Uchom nepočuté.
- **Dávka 20 (2026-12-29, balík 3):** `sfx/touchdown.mp3` nahradený `sfx/touchdown.wav` (0,47 s, 32 kHz mono, WAV, lebo na PC nie je nástroj na mp3; hra ho číta rovnako). Paľo povedal, že zvuk z dávky 18 je čudný (skoro čistý tón, píšťalka), odmietol štyri verzie poskladané kódom (búchanie) a z piatich zostrihaných z Magnificu vybral uchom „vyššie a čistejšie". Spolu 65 kreditov aj s nepoužitými pokusmi. Zadanie, ktoré vyšlo: „Airplane tires chirp at landing: one short rubber tire screech on dry asphalt runway, quick skid squeal that fades fast". **Poučenie:** slová thump, thud a touchdown dajú dunenie; zvuk vyberá Paľo uchom z viacerých verzií, meranie a spektrogram len vyradia zlé (tenká rovná čiara = píšťalka, stĺp pod 400 Hz = úder).
- **Dávka 21 (2026-12-29, balík 4):** `num_10.wav` až `num_99.wav` (Katarína, 238 kreditov; celé čísla vybral Paľo) pre M1. Do hry ich kopíruje `node tools/nums.mjs` z `assets-raw/num/` (originály nemení) a vyrovná hlasitosť reči na `num_1` až `num_9`, špička najviac 0,95. WAV 24 kHz mono, spolu asi 4,8 MB. **`num_49` a `num_80` až `num_89` sú vyrobené nanovo kvôli výslovnosti** (Paľo si čísla vypočul; vyrobil architekt, `tools/nums.mjs` potom pustený znova). V hre ich nikto nepočul.
- **O1 (2026-12-30, nič negenerované, 0 kreditov):** `st_stand` a `num_1` až `num_9` orezané a uložené ako WAV 24 kHz mono namiesto mp3. Po „Nájdi stojisko číslo“ bolo asi 1,5 s ticha (`st_stand` mal 2,96 s, reč končila v 1,45 s); teraz je medzera pred číslom 0,12 až 0,16 s v 3D a 0,18 až 0,22 s v 2D (vypočítané zo súborov, uchom nepočuté). Nové mp3 nahrávky s tichom: `node tools/trim.mjs kľúč …` (mp3 zmaže) a prepísať kľúč v `data/voice.json`. Koniec reči stráži `tests/stand.test.mjs`.
- **Dávka 22 (2026-12-30, balík 5):** 36 hlasov, 210 kreditov, Katarína, `eleven_v4`, veselšie verzie B so značkou `[happy, excited]` alebo `[warm, cheerful]`; vybral Paľo uchom, originály v `assets-raw/voice-b5/`. V hre je 31 z nich (`sou_*`, `alb_*`, S1), WAV 24 kHz mono, reč RMS 0,14, špička najviac 0,90.
- **Dávka 23 (2026-12-30, balík 5, S2):** 4 hlasy, 30 kreditov, `eleven_v4`, originály v `assets-raw/voice-b5-s2/`; vybral Paľo (`lvl_up` verzia A, `deco_open` verzia B). V hre `lvl_up.wav` a `deco_open.wav`, WAV 24 kHz mono.
- **Dávka 24 (2026-12-30, balík 5, S3):** 4 hlasy `st_build_*` pre stavanie, `eleven_v4`, 42 kreditov spolu s dvoma nepoužitými vetami, originály v `assets-raw/voice-b5-s3/`, vybral Paľo. V hre WAV. Zamknutá karta hrá `alb_missing`, presun `st_build_place`.
- **Dávka 25 (2026-12-30, balík 5, S4b):** hlas `st_build_up`, verzia A, originály v `assets-raw/voice-b5-s4/`. V hre WAV.
- **Dávka 26 (2026-12-31, balík 6, K1 a K2):** `st_bridge` (verzia C) a `st_term_level` (verzia A), vybral Paľo na stránke `assets-raw/hlasy-balik6.html`. V hre WAV.
- **Dávka 27 (2026-12-31, balík 6, K4):** veta o rukáve po anglicky, francúzsky, holandsky a turecky (`st_bridge_en/fr/nl/tr`). Hlasy ako v dávke 8 (en 29, fr 147, nl 139, tr 203), `eleven_v4`, 68 kreditov, verzia A, vybral Paľo na stránke `assets-raw/hlasy-rukav-jazyky.html`. V hre WAV. Po arabsky (Dubaj) veta nie je, zaznie len slovenská.
- **Dávka 28 (2027-01-02, balík 8, W2a):** 7 nahrávok k vode a mólu (`need_water`, `use_hydro`, `st_water_only`, `st_land_steer_water`, `st_stand_water`, `st_boarding_water` sk aj en), Katarína a pre angličtinu hlas z dávky 8, `eleven_v4`; Paľo vybral všade verziu A (`hlasy-balik8.html`, `hlasy-molo.html`), celé hlasy balíka 8 (aj mestá a lávky pre ďalšie časti) stáli spolu 430 kreditov, originály v `assets-raw/voice-b8/vybrane/`. K nim `dest_mle`, `land_mle`, `sou_mle` z `assets-raw/voice-b7/vybrane/sk/`. Slovinská a nórska lávka patria k W3 a W4.
- **Dávka 29 (2027-01-02, balík 8, W3):** 12 nahrávok pre Bled a Loch Ness (3 + 3 mestá po slovensky, 6 pokynov po slovinsky). Kredity sú v súčte dávky 28, vybraté súbory z `assets-raw/voice-b8/vybrane/`.
- **Dávka 30 (2027-01-02, balík 8, W4):** 12 nahrávok pre Geirangerfjord a Viktóriino jazero (3 + 3 mestá po slovensky, 6 pokynov po nórsky), vybraté súbory z `assets-raw/voice-b8/vybrane`; kredity sú v súčte dávky 28. Slovinské texty v `voice/lang.json` upravené na znenie nahrávok. V hre ich nikto nepočul.
