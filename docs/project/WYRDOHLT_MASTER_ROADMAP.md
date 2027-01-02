# Wyrdholt · Idle — masterplan

Planen for de 16 faser tager udgangspunkt i [xariib/Wyrdholt](https://github.com/xariib/Wyrdholt), `main` ved `bca3bea` den 1. januar 2027. [Tidligere milepæle](../ROADMAP.md) og [udviklingsloggen](DEVELOPMENT.md) dokumenterer forhistorien.

## The Long Road · 2. januar 2027

Fem opdateringer i rækkefølge efter målingen på 0.17.156. Ejeren har godkendt udgivelse efter bestået fjernprøve for alle fem. Kontrollér server, opdatering med disponibel karakter og stabile filer. Ingen lokal emulator.

1. [x] XP-overgang ved 25 og mere ensartet progression på de fire klasser. Bevar eksisterende levels, XP og igangværende kampe.
   - Katalog 0.39. Trinvis sats for stage og cache i Darkwood til Worldtree. Warrior og Mage kompenseres med op til 30 % og 15 % baseret på de målte tider fra level 25 til 26. 54 % fra level 40. Uændrede engangsbelønninger, Mastery, save og eksisterende XP. Tidligere kataloghash fastholdt. Browserkontrol ved 320, 360, 390 og 412 px.
   - Udgivet 0.17.160 (199), 6198518, Realms 47. 2.737 tests. Fjernprøve fra 195 i Actions 53331673366, offentlig installation 53332876062. Stabil SHA-256 d6e65e1575c9d948207b0a9ac83da074b92c8a16e122def1b0fa1530b14a0e06.
2. [x] Første uge. Mildere Darkwood og mere indhold, udstyr og modstand i Moonveil og Ironroot. Kontrollér Ashen.
   - Katalog 0.40. Hollow Matron får 37 % pr. manglende level op til 15. Tre gradvist sværere elitekampe og stærkere bosser i begge overgange. Farm giver klassehandsker på tredje sejr og hjelm på tiende, med synlig fremdrift. Kontrol af særskilte engangsudbetalinger, manuel indgang, gemte kampe og 320–412 px.
   - Udgivet 0.17.162 (201), edc5857, Realms 48. En forældet test forventede 18. Dækningen omfatter nu både 15 og den gamle 18-grænse. Fjernprøve fra 199 i Actions 53333350659 bestået ved gentagelse efter timeout. Offentlig installation 53335315800. Stabil SHA-256 54a0d16677092f1f5f9a57e4cc1141802c92247b729743fafca371aba69d80b9.
3. [x] Klassebalance. Sammenlign flere talentvalg med samme seeds. Warrior mod Skadiir og i Hollow Realm, Ranger sent, Monk på hurtige gennemløb.
   - Katalog 0.41. Prøve med 100 ens seeds × fire grene × fire klasser × fem bosser ved 27/18 og 30/20, før og efter. 32.000 kampe uden forudgående HP-tab, almindeligt Legendary-sæt. Med level 30 gav de sidste fire bosser ud af 1.600 kampe pr. klasse Warrior 688 → 1.510, Mage 1.330 → 1.470, Ranger 548 → 1.196 og Monk 1.600 → 1.600. Ranger kræver fortsat mere træning på de to første grene. Gælder før næste kampagneændring.
   - Udgivet 0.17.163 (202), 8a0d3e6, Realms 49. Fjernprøve fra 201 i Actions 53335344898, offentlig installation 53336538352. Stabil SHA-256 7cfa58a01f206d8a2ca9973ed084014c90d69064968a87a8088c58410a4e4302.
4. [x] Længere kampagne med aktive delmål, fjender og belønninger. Afprøv de foreslåede regionstider dag 1/3/5/7/10/14/21/30/45/60 uden kalenderlåse.
   - Katalog 0.42. 28 Watchfires og tre elitevarianter med ekstra Gold og Mastery, kun på første gennemspilning. Farm og allerede optjente belønninger er bevaret. Første prøve ved 60 døgn på seeds 1–4 gav level 35–37 dag 30 og Worldtree efter 46–49,5 døgn. Derefter tilpasset Journey-satserne nedad og tilføjet et trin i Wisp Fen og Cinder Spire. Resultatet efter pakke 5 står nedenfor.
   - Udgivet 0.17.164 (203), 79c5e41, Realms 50. Fjernprøve fra 202 i Actions 53336579004, offentlig installation 53337710505. Stabil SHA-256 beb78554b5830d1a77ada95802b16a3af6b7506daaaa4f7c000da067e4bfb2f6.
5. [x] Bossfremskridt efter nederlag, råd og alternative aktiviteter. Simulér 60 døgn for alle fire klasser. Sammenlign med baseline og dokumentér resterende afvigelser.
   - Katalog 0.43. Resolve hjælper på det konkrete trin efter tre nederlag. Træning ved at klare den foregående region i Farm tæller også offline. Maksimalt fem rangtrin. En tidlig prøve på seks aktive forløb gav 8,5–20 døgn uden nyt trin trods hjælpen. Monk med seed 4 sad længst ved den sidste boss i Hollow Realm. Den endelige måling bruger stærkere første elitekampe fra Cinder Spire og ekstra hjælp efter længere træning.
   - Kontrol ved level 37 og Mastery 25, fire talentgrene, Legendary og fuldt liv. 100 seeds pr. gren og fem bosser, i alt 16.000 kampe. Mod Hollow Realm ændrede Resolve på rang fem uden lang træning antallet af sejre ud af 400 fra 100 til 200 for Warrior, 100 til 165 for Mage, 0 til 174 for Ranger og 0 til 200 for Monk. Alle vandt de tre tidligere bosser hver gang. Ingen vandt Worldtree på det niveau med dette testsæt. De isolerede forsøg giver hverken den ekstra hjælp efter 1.800 træningssejre eller den kombination af udstyr og forskning, der optjenes i længere forløb.
   - Spillerens gemte kamp, tidligere katalog, kredit på præcis den 30. Farm-sejr online og offline, loft, nulstilling, genindlæsning, gyldig servergendannelse og afvist overtræning er dækket af automatiske tests. Browser med disponible karakterer ved 320/360/390/412 px. Ingen lokal emulator, fysisk Android eller menneskelig spiltest.
   - Gentagelse af seks 60-dagesforløb med samme seeds 1–6. Samme Monk kom fra 20 døgn foran sidste boss i Hollow Realm til 3. Længste ophold på et trin faldt fra intervallet 8,5–20 døgn til 4,5–6,5. Alle seks klarede Worldtree efter 40–50,5 døgn. 2.751 automatiske tests bestået, webbuild til WebView 97, typekontrol, kontrol af grafik og afhængigheder i game-core bestået. Realms 51.
   - Gentaget særskilt Warrior 73, som før tabte 96 gange over 15 døgn til Skadiir. Nu 9 nederlag over 1,01 døgn ved Skadiir, level 35 og ni regioner klaret efter 30 døgn, Worldtree efter 38,5 døgn, level 40 ved 60 døgn. Udeladt fra medianerne. Browserprøven pauser nu kun testuret under indlæsning, da langsom opstart kunne udløse Welcome Back før nederlagsskærmen.
   - Udgivet 0.17.165 (204), 1fca737, Realms 51. Fjernprøve fra 203 i Actions 53338072755. [Offentlig installation 53339269126](https://github.com/xariib/Wyrdholt/actions/runs/53339269126) fandt [0.17.165](https://github.com/xariib/Wyrdholt/releases/tag/android-v0.17.165-204) i opdateringsfeedet, installerede APK’en og genåbnede testkarakteren. Stabil SHA-256 f45391ad41dbdf7b5c583c5da52e60f233e6e7d47389cdbffe486fc24ca608a6. Den offentlige APK og checksum blev hentet igen efter udgivelsen.
   - Fire motorer kontrollerede replay i Actions 53332902507, 53335346781, 53336579210 og 53338072124. WebKit på Windows hang ved sideoprettelse. De fire kontroller kørte derfor på Linux i Actions. Alle Android-installationer blev afprøvet automatisk på fjernserver med disponible karakterer. Ingen lokal emulator, fysisk Android eller menneskelig spiltest.

### Resultater på katalog 0.43 · 60 døgn

Simuleret med 1fca737, 12 aktive forløb fra level 1 med seeds 1–12, tre pr. klasse, og fire korte med seeds 1–4. Aktive forløb starter med 30 minutter, derefter fem minutter hver morgen, 30 minutter hver aften fra dag 1. Korte forløb starter med 30 minutter, derefter fem minutter dagligt. Begge bruger samme startklasse hele vejen, første talentgren, optjent udstyr, Forge, Hunts og offline Farm. Kun de aktive bruger også bl.a. udvalgte Challenges, forskning, Shrine og 14 Days. Effekten af antal besøg kan derfor ikke isoleres. 6.542.296 og 1.895.768 kampe ifølge tællerne. Ingen tabt Farm-tid til loftet. Valideret gem/genindlæs på dag 1, 7, 14, 30, 45 og 60. De 16 forløb bruges til at finde problemer, ikke til at forudsige fastholdelse. Små grupper og forskellige seeds pr. klasse.

| Klasse | Level dag 7 / 14 / 30 / 45 / 60 | 25 → 26 | Ashen klaret | Worldtree klaret | Kort spil dag 60 |
|---|---|---:|---:|---:|---|
| Warrior | 25 / 29 / 34 / 37 / 39 | 2,07 d | 4,52 d | 45 d | Lv 36, 9 af 11 |
| Mage | 25 / 29 / 34 / 37 / 40 | 1,97 d | 4,50 d | 40 d | Lv 37, 9 af 11 |
| Ranger | 26 / 29 / 34 / 37 / 39 | 1,59 d | 3,50 d | 40,5 d | Lv 35, 9 af 11 |
| Monk | 25 / 28 / 33 / 37 / 39 | 2,25 d | 4,50 d | 50,5 d | Lv 36, 10 af 11 |

De første fire talkolonner er medianer ved aktivt spil. Sidste kolonne er en enkelt karakter pr. klasse. Tider for regioner er døgn fra spilstart. Dag 1 slutter efter 24 timer.

- 0.17.156 havde 7,14–10,05 døgn for 25 → 26 og level 27–28 dag 30 i en større gruppe med 25 pr. klasse. Nu er medianen for 25 → 26 samlet 2,10 døgn. Dag 30 ligger klassernes medianer inden for målet 32–35, og alle 12 har klaret ni regioner. Darkwoods boss tog omkring 12 timer. Efter Darkwood tog de to overgange tilsammen cirka tre døgn til mediansejren i Ironroot. Med korte besøg blev Ashen klaret efter 7–8 døgn.
- Aktive medianer fra start i døgn. Greenfields 0,008, Darkwood 0,51, Moonveil 2,00, Ironroot 3,50, Ashen 4,50, Wisp 6,50, Cinder 12,50, Frostveil 18,00, Sunken 25,00, Hollow 36,00 og Worldtree 45,00. Alle 12 klarede kampagnen inden dag 60, typisk 15 dage før det oprindelige pejlemærke. Bevar den frie progression. Undgå at strække tiden med kalenderlåse.
- Alle 12 aktive havde mindst tre døgn på samme trin, ingen nåede syv. Det længste var 6,48 døgn og 43 nederlag ved Sunken Kingdom 20 for Monk. Medianen ved Worldtree 20 var 4,50 døgn. Ved korte besøg gik to af fire i stå mindst en uge. Ranger brugte 7,00 døgn på Frostveil 20 og Monk 10,00 på Sunken 20. Mage lå lige under syv ved Hollow 15. Målingen tæller fra første afgjorte kamp til første afgjorte forsøg på næste trin eller sejr, og slutter ved dag 60. Tid efter Worldtree tæller ikke som stilstand.
- Næste balanceprøve bør prioritere Monk i Sunken Kingdom, færre nødvendige aktive genforsøg for korte besøg og tempo efter sejr. Seks af 11 aktive, der nåede level 39, tilbragte mindst syv døgn på det level. Kun tre nåede 40. Prøv flere talentgrene og en større stikprøve før en ny ændring. Ingen fysisk eller menneskelig spiltest i denne måling.

Gentag med et nyt mappenavn ved ændringer i motoren. Resultater og HTML bliver i artifacts. Rapporten kontrollerer rækkefølge og tidsregnskab. HTML-kontrollen dækkede 80 kombinationer på 390 og 1100 px.

```sh
node --import tsx tools/sim/first-month.mjs 3 6 active road60 60
node --import tsx tools/sim/first-month.mjs 1 2 light road60light 60
node --import tsx tools/sim/first-month-report.mjs artifacts/road60/active-8cfb04ab46a2 12
node --import tsx tools/sim/first-month-report.mjs artifacts/road60light/light-8cfb04ab46a2 4
node tools/sim/first-month-view.mjs artifacts/road60/active-8cfb04ab46a2 artifacts/road60light/light-8cfb04ab46a2 artifacts/road60/Wyrdholt-60-dage.html
node tools/sim/first-month-check.mjs artifacts/road60/Wyrdholt-60-dage.html 60 3 1
```

## The Road to Ashen · 2. januar 2027

Fire særskilte signerede udgivelser på main i denne rækkefølge. Ejeren har godkendt udgivelse efter bestået fjernprøve for alle fire. Verificér altid stabilt feed og checksum efter udgivelse. Ingen lokal emulator.

1. [x] **Tidlig progression.** Historisk kampkatalog, XP og Mastery online og offline, første elite- og bossbelønninger, Caldera Drake, Wisp Fen, spillerforklaring. Mål tempo og fire klasser, kontrollér saves, Realms og opdatering fra 189.
   - Katalog 0.35. Baseline med 100 seeds pr. klasse ved level 23 og 24 gav 0 og 50 sejre ud af 400. Med 15 % levelstraf gav samme startbuild 141 og 393 i den isolerede bossprøve. Darkwood og Ashen giver ×1,5 XP før level 18 og ×3 til og med 24, ×1,5 Mastery før 25. Første eliter og bosser giver flad XP. Wisp Fen har 12 % mindre HP og samme levelstraf som Drake. Ingen ændring af gemte XP eller levelkrav. Browserkontrol af alle fire klasser ved 320–412 px og særskilt test af første sejr, gamle kampe og offline.
   - Udgivet 0.17.153 (192), d9909af, Realms 41. Fjernprøve fra 189 i Actions 53317467225 og liveinstallation i 53318533914. Offentligt feed, APK og checksum bekræftet. SHA-256 60bc89c356d043cd4938f2059f15235055ae884982418f74d719c3b799041af6.
2. [x] **Moonveil Marsh.** Efter Darkwood, 20 kampe, tre eliter, The Mire Queen, Moonveil Regalia, Hunt, Beacons, Bestiary, egne pixelmiljøer, fjender og musik. Bevar åbne områder i eksisterende saves.
   - Katalog 0.36. Moonveil har to skiftende Hunts, 40 klassefund fra Moon Heron og 24 dele af Moonveil Regalia. Våben, bryst, ring og støvler ved første sejr i 5/10/15/20, hjelm og handsker fra Hunts, 10 % ekstra sæt-rul pr. boss. Rejsen fortsætter manuelt. De ni Tavern-kapitler og oprindelige belønningstrin er bevaret. Tidligere åbne regioner beholder adgang og ranglisteplacering. 100 seeds pr. klasse ved både 18 og 20 giver 800/800 sejre med optjent milepælsudstyr. Median ved 18 fra 192.133 til 253.294 XP/time i Farm. Egne Wet Pixels-animationer, PixelFX, musik og breve. Browser 320–412, test af online/offline, ældre saves, server, grafik og determinisme i fire runtimes. Realms 42. Udgivet 0.17.154 (193), ae0707e. 2.690 tests, fjernprøve fra 192 i Actions 53319338168 og offentligt feed verificeret. Liveinstallation i 53320536854. SHA-256 2f39e5cbe64a547d5474f844aa6304cd8fbf1f7c66cea1badf7952b3675d0923.
3. [x] **Ironroot Pass.** Efter Moonveil, 20 kampe, tre eliter, The Iron Colossus, Ironroot Bastion, Hunt, Beacons, Bestiary, egne pixelmiljøer, fjender og musik. Kontrollér overgangen til Ashen og gamle saves.
   - Katalog 0.37. To skiftende Hunts, 40 klassefund fra Brass Ram, 24 Ironroot Bastion-dele med samme garanterede kilder som i Moonveil. Egne kampfigurer, musik, breve og pixelmiljø. Korrigeret afstand til slag ved enkeltfjender i begge områder og HP på små skærme. 2.716 tests bestod, grafik og browser ved fire bredder, determinisme i fire runtimes. 100 seeds pr. klasse ved 21 og 23 gav 800/800 sejre. Ved 23 gav Ironroot 360–408k XP/time, men næste region kun 115–128k. Højere træningsgrundlag i Ashen og Wisp Fen til og med level 24, derefter almindelige værdier. Nye områder falder tilbage til mellemtrin efter 24. Ashen giver nu 429–478k ved 23, målt på vellykkede Farm-runs. Ved 23 vandt 270/400 over Caldera Drake, ved 24 vandt 400/400 med de testede builds. Reproducér med `node --import tsx tools/road-balance.mjs ashen_mountains 23 24`. Udgivet 0.17.155 (194), 02d0b88, Realms 43. To forsøg stoppede ved navnefeltet på gammel APK. Testrettelse c15b06a og bestået fjernprøve fra 193 i Actions 53321972880 og liveinstallation i 53322428531. Offentligt feed, APK og checksum verificeret. SHA-256 a9f45554f29607b57b3d222e30271a7467ec0e2831cd3a89b42745ce7b277b9a.
4. [x] **The First 14 Days.** Vedvarende gameplay-mål og belønninger til nye og eksisterende karakterer. Ingen udløb. Dag 1 Epic, 2 forskning, 3 Companion, 4 kort, 5 valgfrit våben, 7 specialevent med 10 Sparks, 10 relikvie, 12 våbeneffekt, 14 klasse-Legendary. Test UTC, pauser, gentagelser og serverafregning.
   - Katalog 0.38, save 27 ved første afhentning. Today → 14 Days viser klar belønning, våbenvalg, særskilt Seven Fires-regnskab og Firstlight. Ingen tidsfrist eller nulstilling. Kontrol af UTC, afbrudt synkronisering, gamle anmodninger, dobbelttryk, komplette samlinger, alle klasser, 400 nye profiler og fire mobilbredder. 2.732 tests og 33 målrettede efterkontroller. Se [regler](../design/GAMEPLAY_SYSTEMS.md). Udgivet 0.17.156 (195), b4a4712, Realms 44. Den oprindelige workflowkørsel stoppede ved navnefeltet. En prøve mistede ADB-forbindelsen efter installationen. Særskilte beståede fjerninstallationer med gendannet testkarakter fra 193 (53323471939) og 194 (53322136216). Offentlig APK og checksum verificeret. In-game updater fandt selv det stabile feed og installerede direkte fra 189 (53323936795) og 194 (53323909550). Begge genåbnede testkarakteren. SHA-256 57a2944dc458ca1bd43922a47dd7ebc38f35b79f8bb2459a649f3972ab3f1856.

For alle fire opdateringer er installation og genåbning automatiseret på GitHub Actions med disponible karakterer. Ingen lokal emulator, fysisk telefon eller menneskelig spiltest. Browserprøver brugte en separat QA-side. Balanceprøver er isolerede builds med optjent milepælsudstyr og fordelt talentvalg. De måler ikke faktisk fastholdelse eller samlet spilletid fra en ny karakter. Næste målepunkt er overgangen fra træningsbonus til almindelig XP ved level 25 samt klassernes spredning på level 23.

### Første måned på 0.17.156 · 2. januar 2027

- [x] 100 nye karakterer fra level 1, 25 pr. klasse, forskellige seeds 1–100. 30 døgn pr. karakter, 21.459.032 kampe i profilernes tællere. 30 minutter ved start, derefter fem minutter hver morgen, 30 minutter hver aften fra dag 1. Offline Farm, optjent udstyr, første talentgren, Hunts, Forge, udvalgte Challenges, forskning, Shrine og 14 Days. Ingen klasseskift. Validering og gem/genindlæs på dag 1, 7, 14 og 30. Automatiseret effektiv spillestil uden tab af Farm-tid til loftet. Ingen måling af menneskelig fastholdelse.

| Klasse | Worldtree inden 7 døgn | Inden 30 døgn | Median til sejr blandt vindere | Medianlevel dag 30 | Median 25 → 26 |
|---|---:|---:|---:|---:|---:|
| Warrior | 12/25 | 24/25 | 6,77 d | 27 | 10,05 d |
| Mage | 21/25 | 25/25 | 5,53 d | 27 | 8,44 d |
| Ranger | 11/25 | 25/25 | 10,00 d | 28 | 7,23 d |
| Monk | 24/25 | 25/25 | 4,52 d | 28 | 7,14 d |

- 97 ventede mindst 48 timer ved Darkwoods boss. Efter Darkwood tog det typisk 8,4 minutter at klare begge nye regioner og 12 timer at klare Ashen regnet fra samme tidspunkt. Cinder-bossen tog typisk 1,5 døgn. Ni karakterer tilbragte mindst 72 timer på samme kamptrin, fire mindst en uge, alle fire Warrior. Seed 73 tabte 96 gange over 15 døgn til Skadiir og stod ved Hollow Realm på dag 30.
- 92 klarede Worldtree før sidste gave i 14 Days. Medianen steg fra 11 timer for 24 → 25 til 7,62 og 7,75 døgn for de næste to levels. Ved level 25 ophører træningsbonussen i de relevante regioner, og Adventure anvender 54 % af grundsatsen. 84 brugte mindst en uge på 25 → 26. Fire kontrolforløb med fem minutter dagligt efter start og færre sideaktiviteter klarede Worldtree efter 12–25 døgn. De fire eksempler kan ikke isolere effekten af spilletid.
- [x] Afprøv en gradvis XP-overgang ved level 25, kortere ventetid i Darkwood og målrettede ændringer for Warrior ved Skadiir og Hollow Realm. Sammenlign Ranger og Monk i de sidste fire regioner med samme seeds og flere talentvalg. Ingen balanceændringer besluttet i denne måling.

Gentag med [first-month.mjs](../../tools/sim/first-month.mjs) via `node --import tsx tools/sim/first-month.mjs 25 7 active first-month` og `1 4 light first-month` som kontrolparametre. Brug et nyt outputnavn efter ændringer i spilmotoren, da eksisterende profiler genbruges. Kør [rapporten](../../tools/sim/first-month-report.mjs) med `node --import tsx` og hver resultatmappe samt forventet antal 100 eller 4. [HTML-visningen](../../tools/sim/first-month-view.mjs) tager de to mapper og en HTML-sti. Hold rå resultater i artifacts.

## Challenges og Wallet · 2. januar 2027

Denne ændring erstatter kravet om en spillerrettet Build Lab i fase 6 og de senere henvisninger til den. Tidligere leverancer nedenfor er historik.

- [x] Fjern Build Lab fra Gear, Challenges, Elder Arms, Synergy Codex og Library samt den separate skærm, worker og grafik. Bevar gemte udstyrssæt, Sync Timeline, opgraderingsplaner og kompatibilitet med tidligere cloudkommandoer. Simulationer i udviklingsværktøjerne bevares.
- [x] Giv alle syv Challenge-kategorier en kort forklaring og en guide med mål og belønninger. Forklar de fire ruter, Journal, Shrine, Ancient Forge og Maps. Vis den garanterede Wyrdsteel-chance ved 19 missede rul.
- [x] Åbn Wallet fra alle kategorier. Vis saldo og formål for otte valutaer med kilder ved et tryk. Brug samme Spark-saldo som Elder Arms. Forklar personlige Clan Tokens og fælles marks i Clan. Ingen ændring af køb, priser, dropchancer eller saveformat.
- [x] Browser på isoleret testside ved 320, 360, 390 og 412 CSS-pixels. Alle fire klasser. Kontrollerede hver kategori, rute og valuta med uændret save efter læsning. Spillede kampe og sammenlignede Wallet med gemte saldi efter Shrine-køb og Forge-belønning. Kontrollerede Spark-kredit før Ascension. Flyttede guiden under Shrine-køb for at holde alle seks valg over navigationen. Wallet ruller den åbnede forklaring ind i billedet på korte skærme.
- [x] 2.661 automatiserede tests, typecheck, purity, grafik, assetinventar, webbyg og opdateringstest i browseren bestod. Supplerende browsertest dækkede Challenge Journal, skjulte kampe, Ancient Forge, Synergy Codex, Library, Crucible, Elder Arms, klanbutik og en lokal server med disponible konti.
- [x] [Signeret kandidat 0.17.150 (189)](https://github.com/xariib/Wyrdholt/releases/tag/android-v0.17.150-189) fra `8499d8f`. APK 35.612.472 bytes. Kontrolleret filindhold og SHA-256 `8f4c3684bc1c22c6a4d4daf972d1646b5b6ab0c0433d6e0f381b5cad39a6c9cb`.

- [x] [Fjernprøve på Android API 35](https://github.com/xariib/Wyrdholt/actions/runs/53308507832). Fra 187 med cachede kandidatoplysninger hentede og verificerede spillet den rigtige APK. Android installerede 189, og UpdateFixture blev indlæst igen. Ingen fysisk enhed eller menneskelig spiltest.
- [x] **Udgivet i spillet.** Efter ejerens besked om at udgive nu blev den fjernprøvede 189 gjort stabil uden fysisk test. Det offentlige feed viste 0.17.150 (189). APK og checksum blev hentet igen via de stabile downloadlinks. Begge filer var identiske med den testede kandidat. Den normale udgivelsesproces er uændret.

- [x] [Fjerninstallation fra det stabile feed](https://github.com/xariib/Wyrdholt/actions/runs/53312036549) bestod på Android API 35. Version 187 fandt selv opdateringen, Android installerede 189, og spillet genindlæste testkarakteren UpdateFixture.

## Opfølgning efter de 16 faser · 2. januar 2027

Ejeren har bedt om kortere progression, bedre slutkamp, ydelse, de øvrige fjender og lyd gennem hele spillet. Den nye udgivelse må gå til stabilt feed efter verificeret fjerninstallation uden fysisk telefon. Godkendelsen gælder denne opdatering. Projektets normale indstillinger bevares.

- [x] **Priser.** 5.027 Sparks for alt, heraf 1.080 til alle oplåsninger og 1.000 til 50 Ascension-køb. De første 440 til økonomisynkroniseringen er uændrede. Hver af de seks senere fælles synkroniseringer koster samlet 30, 42, 54, 66, 78 og 90. Hver spiller beholder våben, niveauer og timere. Den første gennemførte handling i Elder Arms med de nye priser krediterer én gang forskellen mellem den gamle udgift og de nye priser. En uændret karakter eller en ældre kølagt kommando bruges efter de gamle regler. En gemt numerisk opsparing ændres ikke automatisk.
- [x] **Simulation.** Ved 100 seeds og 1.825 dage, seks ordrer og kiste dagligt og otte ugentlige Crucible Sparks giver 92,96 per måned 4,51 år til alt mod tidligere 34,68. Medianen til første 60 s var dag 237 med 145 dages opsparing efter våbnene. Tre ordrer uden yderligere eventpoint og samme Crucible giver 6,94 år. Forløbene er regneeksempler. Mål faktisk deltagelse og undgå at gøre gennemførelse afhængig af alle køb.
- [x] **Slutkamp.** Kun med aktiv Ascension efter prisændringen får Aldren modstand mod direkte træffere i de tre sekunder under Last Root. Våben rammer med 25 % og andre direkte træffere med 60 %. Løbende skader fortsætter normalt. Nye kampe gemmer reglen i våbnets starttilstand. Gamle replays følger tidligere regler. Gentag med tools/sim/worldtree-loadouts.mjs med og uden --legacy. Ved forskudte timere steg kampens gennemsnit fra 5,07 til 6,62 s og 346 til 3.572 ud af 4.000 udløste Last Root. Samtidige våben kan stadig afslutte hurtigt. Samme 5.600 sejre i begge prøver med en samtidig åbning, fra 2,87 til 3,50 s.
- [x] **Kampgrafik.** 30 nye sæt med 18 bevægelsesbilleder pr. sæt, herunder de ni unikke møder. De 57 kombinationer dækker hovedregionerne. Nye lag på de eksisterende kroppe bevarer fødder, angrebstid og grundtegning. Tilføjet kontrol af alle 57 ved fire bredder. Pixi Canvas bruger desynchronized på softwareadaptere. WebGL er uændret.
- [x] **Lyd.** Otte nye arrangementer med det eksisterende Web Audio-system, ni Adventure-temaer, respons på tryk og separate Sound og Music-indstillinger. Camp Music har forrang. Gamle præferencer bevares. Lyd påvirker hverken simulation eller tilfældighed.
- [x] **Kontrol.** 2.661/2.661 tests i 165 filer, TypeScript, purity, grafik og webbuild bestod. 39 deterministiske scenarier og de supplerende replaykontroller stemte på tværs af Node, Bun, Chromium og WebKit. Den installerede Playwright-version afveg fra låsefilen. WebKit 26.0 blev kørt med låsefilens Playwright 1.56.0. WebView 97-kompatibilitetskontrol bestået.
- [x] **Browser.** QA-figurer ved 320/360/390/412 px, 228 kontroller af kropsbevægelser inkl. træf, rekyl, død og reduceret bevægelse. Højeste grafikforbrug 25.650.712 byte af 32 MiB i figurgalleriet. 128 skift mellem Darkwood og Greenfields uden tab af kontekst eller vækst i antal teksturer. Ved 360 × 640, DPR 2, Mage med ti Elder Arms på Chromium 159 Canvas gik p95 fra 118 til 23 ms og fra 101 til 23 ms med reducerede effekter. Den almindelige Adventure-måling havde p95 18,8 ms både før og efter trace. WebKit 26 med WebGL gav 21 ms p95 både med og uden reducerede effekter, 32 sceneskift og ingen konteksttab. Målingerne er fra en stationær browser.
- [x] **Lydprøve.** tools/visual/region-audio-check.mjs tester alle ni regionale arrangementer, menu, karakter, udstyr, udfordringer, bibliotek, våben, legender, landsby, nederlag, Camp Music, baggrundsskift og gemt lydvalg. Testprofilens tidligere kampe skal dække registrerede sejre i Bestiary. Uddrag af alle otte nye arrangementer er gengivet i Web Audio og kontrolleret. Lokalt galleri med lyd og 30 kampserier ligger i artifacts/Wyrdholt-Sound-and-Foes.html.
- [x] **Server.** Realms v40 på https://wyrdholt-realms.xarib.chatgpt.site svarer med temperVersion 1. Kontrollerede offentligt eventkald fra Android-origin. Ingen databaseændringer. Køb og genforsøg er afprøvet på lokale konti.
- [x] **Udgivelse.** [Android 0.17.148 · 187](https://github.com/xariib/Wyrdholt/releases/tag/android-v0.17.148-187), kilde cb92d89. [Signering og fjerninstallation](https://github.com/xariib/Wyrdholt/actions/runs/53303478692) fra 185 til 187 med bevaret testfigur. Kandidaten brugte lokalt gemte metadata og hentede den rigtige APK. Tjekkede pakkens indhold inklusive 57 animationsark og alle ni rækker i effektarket. Udgivet med ejerens godkendte undtagelse og uændrede indstillinger. Det offentlige API og begge stabile downloadadresser gav 187 med matchende filer. APK 36.066.700 byte, SHA-256 `1ced81efb6efd318ede5f2b7371c41697ca4193ce5794e9e78f50eb22ced9e91`.
- [x] **Stabilt feed.** [Anden installation fra 185 til 187](https://github.com/xariib/Wyrdholt/actions/runs/53304482338) fandt opdateringen direkte gennem spillet 13.36 UTC den 2. januar. Installationen fuldførtes og samme prøvefigur blev genåbnet kl. 13.37 UTC.
- **Afgrænsning.** Fjernprøven bruger Android API 35 uden lyd. Hverken fysisk Android med Play Protect, telefonhøjttalere eller længere menneskelig spiltest er afprøvet. Der blev ikke kørt lokal emulator. Ved længere spil bør man kontrollere lydstyrken i forhold til effekter, hvor ofte spillere gennemfører Crucible og balancen ved særligt kraftige åbningsangreb.

## Tidligere leverance · 2. januar 2027

De ti arbejdspakker for fase 0–15 er gennemført på `main` med den aftalte automatiske udgivelsesprøve. De 74 implementeringspunkter er afkrydset. Fysisk telefon og menneskelig spiltest står separat. [0.17.146 (185)](https://github.com/xariib/Wyrdholt/releases/tag/android-v0.17.146-185) fra `4350950` er udgivet på den stabile Android-kanal og afløser **0.17.145 (184)**. [Realms](https://wyrdholt-realms.xarib.chatgpt.site) kører version 39. Se de sidste arbejdsnoter for de faktiske kontroller.

[APK](https://github.com/xariib/Wyrdholt/releases/download/android-v0.17.146-185/Wyrdholt-Idle.apk) · [Checksumfil](https://github.com/xariib/Wyrdholt/releases/download/android-v0.17.146-185/Wyrdholt-Idle.apk.sha256) · [Prøveplan til fysisk Android og menneskelig spiltest](../playtests/MASTER_ROADMAP_DA.md)

SHA-256 for den signerede APK 185 er `b6cc6c7d17daba6ae44f7c74ef76e7196163b78a84686d9551c147af89e9f103`.

1. **Android.** Ejeren godkendte udgivelse efter bestået fjernprøve og verifikation for de ti arbejdspakker nedenfor. Kontrollér stadig Play Protect, versionsnummer og figur efter genstart, når en fysisk telefon bliver tilgængelig. Bevar den normale [udgivelsesprocedure](../technical/BUILD_AND_DEPLOY.md) for øvrige udgivelser.
2. **Menneskelig vurdering.** Greenfields-stilen er godkendt. Vurdér oplevelsen af kampkontakt og de nye menuer ved længere spil. Afprøv også på en lille telefon med langsom grafik. Brug en frisk figur til de første fire aktiviteter og en særskilt testfigur til samspillet mellem fuldt udstyr, forskning og Elder Arms.
3. **Balance ved Build 185.** Det gamle overslag på 34,7 år er afløst af den nye prismodel ovenfor. Efterprøv især om den første økonomisynkronisering motiverer i omtrent fem måneder. Mål spilleres faktiske deltagelse, før priser ændres. Før log over hurtige sejre på Worldtree og prøveforløb hvor de ti våben rammer samtidig.

## Færdiggørelse · 10 arbejdspakker fra 932819b

**Ejerens valg, 2. januar 2027.** Efterbilledet af Greenfields ved 390 px i mobilgalleriet er godkendt som visuel reference. Ejeren har bedt om selvstændig gennemførelse i nedenstående rækkefølge og godkendt udgivelse efter bestået fjernprøve og verifikation uden fysisk test for præcis disse ti pakker. Bevar projektets normale indstillinger. Undlad at attestere en fysisk test. Den særlige tilladelse gælder kun disse leverancer. Den afløser ingen krav til signatur, verifikation af den faktiske APK og checksum eller serverkompatibilitet. Kontrollér også opdatering via det offentlige feed efter udgivelse.

| Nr. | Fase | Arbejde og konkret efterprøve | Status |
|---|---|---|---|
| 1 | 3–6 | Ret klasseskift og Mastery i Build Lab. Vis aktiveringer, valgfri synkroniseringsperiode og resultatforskelle. Gør Daily Chest tilgængelig efter tre færdige ordrer. Kontrollér køb, gentagelse, midnat, lagring og cloud | Udgivet i 182 |
| 2 | 0 | Godkendt Greenfields som reference. Genafprøv udstyr, elite, boss, kontakt, kritisk, loot, Elder-forhåndsvisning og lav bevægelse ved mobilstørrelse | Godkendt, genafprøvet og brugt i 182 |
| 3 | 1, 10, 15 | Gennemgå fire helte, udstyrsmaterialer, dragter, særskilte klassevåben og greb. Afprøv tomme hænder, blandinger, alle angrebsnøgler og kølagt skift | Udgivet i 183 |
| 4 | 1, 8, 9, 14 | Gennemgå ni hovedregioner, monstre og bosser. Tegn bedre silhuetter, varsler, reaktioner, miljø og bevægelse. Efterprøv jordkontakt og budget | Udgivet i 184 |
| 5 | 2, 11 | Giv de fire almindelige Paths egne kampmiljøer og vogtere. Anvend samme steder i Build Lab og afprøv skjulte ruter | Udgivet i 184 |
| 6 | 1, 6, 7 | Gennemgå de resterende effekter og skærme i rækkefølge efter tekstmængde. Kontrollér trykflader, resultater, én hånd, ikoner, læsbarhed og reduceret visning | Udgivet i 185 |
| 7 | 9, 11, 14 | Udvid Bestiary med fund i hemmelige områder, skab varierede journalmål uden tab af tidligere præmier og giv eventfjender egen identitet | 28 fund, 28 udmærkelser og seks trofæer udgivet i 185 |
| 8 | 2–15 | Isolér klasser, blandede sæt, forskning, relikvier, Crucible, ugeøkonomi, første synkronisering, Ascension og sværhedsgrad ved maksimal styrke. Dokumentér før/efter og konsekvens for bestående saves | Simuleret og analyseret, ingen ændring af tal eller saves |
| 9 | 0–15 | Mobilkontrol, ydelse, intensiv kamp, offlineparitet, migration og serverfejl. Kør morgen- og aftenforløb med testprofiler. Angiv hvilke resultater der er automatiserede | Automatiske prøver bestået, se resultater og afgrænsning nedenfor |
| 10 | 0–15 | Samlet kontrol og stabil distribution. Registrér hvert build, SHA-256, fjerninstallation og offentligt feed. Dokumentér resterende fysiske og menneskelige observationer separat | 182–185 verificeret efter udgivelse, senest fra 184 til 185 |

## Genoptag arbejdet

1. Kontrollér `git remote -v`, `git status --short --branch`, `git log -5 --oneline` og `git log --oneline origin/main..HEAD`. Hent nyeste `origin/main`, kontrollér forskellen og bevar lokalt arbejde. Arbejd på `main` efter ejerens instruktion. Hold andre worktrees og forsøg adskilt.
2. Læs [AGENTS.md](../../AGENTS.md), [README](../../README.md), [spilreglerne](../design/GAMEPLAY_SYSTEMS.md), relevante kontrakter og [arkitekturen](../ARCHITECTURE.md). Kontrollér altid aktuelle integrationer, tests og den rigtige skærm mod ældre designnoter.
3. Find første åbne delopgave i statusoversigten og den nyeste arbejdsnote nederst. Et kryds betyder dokumenteret udførelse af den enkelte opgave. En fase er først udgivet, når udgivelseskontrollen nedenfor er opfyldt. Opdatér begge steder ved hvert delresultat og hver udgivelse.
4. Giv ejeren korte statusopdateringer på dansk. Bevar engelsk overalt i spillet, inklusive tilgængelige navne, fejl og forklaringer. Afventer et delområde vurdering, fortsæt med uafhængige tekniske opgaver, målinger og rettelser.

| Fase | Leverance | Forudsætninger | Status |
|---|---|---|---|
| 0 | Teknisk gennemgang og spilbar Greenfields-reference | Eksisterende kamp, grafikkontrakter, isoleret testside | Greenfields godkendt af ejer 2. januar. Reference genafprøvet ved fire bredder |
| 1 | Kamp, fire helte, udstyr, UI og Today | 0 og ejerens vurdering før bred udskiftning af grafik | Angreb for alle fire klasser, Matron, PixelFX, Forge, Challenges og Today testet. Grafik og UI gennemgået i pakke 3–6 |
| 2 | The Four Paths, Wallet, Waystones og Wyrdsteel | 1, parallel Farm, sikre køb og kvitteringer | Fire aktiviteter, Wallet, Shrine og Thornbound Ring testet. Opskrifter implementeret i fase 10 |
| 3 | The Grand Library, Research Slots og Aether Dust | 2, separat tidsafregning og Gold-reserver | 104 linjer med 729 niveauer. Kø, betaling og offlineafregning genafprøvet i pakke 9 |
| 4 | The Crucible, Daily Chest og Special Events | 2–3, servervalidering og fælles regler for midlertidige våben | Dagskiste, mærker, titler og ugepræmier testet. 2.088 lokale verificeringer over 261 uger |
| 5 | Elder Awakening | 4, permanente køb, kampregistre og tidsmodel | Ti våben og permanente køb. 45 par, 120 trioer og alle ti sammen testet |
| 6 | Sync Timeline, Upgrade Planner og Build Lab | 5, isoleret simulation og samlede køb | Fire tilstande, sammenligning, klasseskift og køb testet. Fire perioder på tidslinjen |
| 7 | Elder Arms Research og Synergy Codex | 3, 5 og 6 | 30 projekter med 150 niveauer og seks kombinationer testet |
| 8 | The Buried Forge og Legendary Encounters | 2, Tavern, Beacons og offlinefund | Buried Forge, otte hændelser og bevarede fund testet. Fjernprøver bestået |
| 9 | Living Bestiary og Monster Research | 3 og 8 | Bestiary, ni hovedregioner, ni skjulte områder og 24 klasseprojekter testet |
| 10 | The Ancient Forge, klassevåben og sæt | 2, 6, 9 og eksisterende Workshop | Fire sæt, fire våben, Dawncoil, Awakening og Aurora testet |
| 11 | Nightmare, Mythic, skjulte områder og Challenge Journal | 2, 6 og 10 | Fire hemmelige ruter, 48 betalte mål, 28 udmærkelser og ni projekter testet |
| 12 | Ancient Relics, skattekort, Runestones og Runewords | 6, 10 og 11 | Otte relikvier, kompas, 24 kort, otte runer og 12 ord testet |
| 13 | Village Construction, markeder og Companions | 2, 3, 8 og 12 | Fem bygninger, markeder, 12 ledsagere, forsyninger og 17 nye studier testet |
| 14 | World Events og de otte øvrige Forgotten Paths | 4, 8, 9 og 13 | Ni regioner med 18 ruter og seks visuelle begivenheder med fjendetrofæer testet |
| 15 | Mythic Transformations og Elder Ascension | 5–7, 10, 12 og 14 | Ti mekanikker, 50 rangkøb, fire klassedragter og femårsøkonomi testet |

## Spillerens mål

Fem minutter om morgenen skal række til at hente nattens udbytte, vælge en forbedring og se næste mål. En time om aftenen skal give plads til at forfølge et sjældent fund, sammenligne builds, konkurrere eller finde et skjult område. Selv efter seks måneder skal der være valg mellem forskning, en permanent investering, et nyt samlerobjekt og en mekanisk udfordring. Mål udviklingen over fem år.

Bevar én vedvarende karakter med to lærte og spilbare klasser, delt level og separat Mastery. Warrior, Monk, Mage og Ranger skal hver kunne klare alt soloindhold. Kamp er automatisk. Spilleren vælger selv nye områder, beholder optjente belønninger ved nederlag og kan fortsætte sikker Farm. Ingen tvungen prestige, nulstilling, multiplayer, betalte forsøg eller købte konkurrencefordele. Brug langsigtet forskning, sjældne ressourcer og timingen mellem permanente våben som mekanisk inspiration fra *The Tower – Idle Tower Defense*. Wyrdholt beholder sine egne figurer, motiver, historier og regler.

### Udgangspunkt på main

| Findes allerede | Udbyg uden at miste |
|---|---|
| Ni kampagneregioner med 20 møder hver, eliter 5/10/15, boss 20, Channel Mana, Push, Farm og Trail | Startbuild, kølagte ændringer, manuel rejse, checkpoints og eksisterende 24 timers loft for offline Adventure |
| [Today](../reports/DAILY_ADVENTURES.md), daglig øvekamp, to ordrer hver ottende time, fire Weekly Chests, personlige mål og ét lokalt fastgjort mål | Udvid samme skærm, bevar målet, dagens modstander og delte udbetalinger med Seasons |
| Hunts, Rifts, Promotion Trials, Seasons, [Solo Boss](../design/C4_SOLO_BOSSES.md), Clan og The Bellwarden | Tilføj nye aktiviteter og deres regnskaber separat. Bevar progression og frivillige sociale aktiviteter |
| Seks udstyrspladser, [sæt](../design/GEAR_BUILD_OPTIONS.md), kopier, udseender, låse, Forge, [Workshop](../reports/WORKSHOP.md) og eksisterende brystpladeruner | Bevar kopi-ID’er, reserverede kopier og ændringer ved klasseskift. Nye runepladser kræver en udtrykkelig kompatibilitetsbeslutning |
| Village, Tavern, Beacons, syv Lantern Spirits, samlinger og automatiske [Unique Zone Encounters](../design/UNIQUE_ZONE_ENCOUNTERS.md) | Byg videre på opdagelser og historier. Nye Legendary Encounters skal kunne gemmes til senere |
| Daglig sparring og analyseværktøjer i kernen. Den gamle Training Grounds-skærm er fjernet | Genbrug simulationen til Build Lab og bevar indgangen til Beacons |

Alle nye priser, chancer og tider er **udgangspunkter til afprøvning**. Dokumentér progression, økonomi, balance og saveformat som særskilte beslutninger med før/efter-tal, konsekvenser for gamle spillere og en regressionstest. Uafklarede forslag i denne plan er ikke aktive spilregler.

## Fase 0 · Spilbar reference

- [x] Kontrollér gren, fjernlager, lokale commits og ændringer. Ved start var `main` lig med den lokale `origin/main` på `bca3bea`, uden ændringer eller lokale forspring.
- [x] Registrér plan, afhængigheder, eksisterende systemer og risici. Læs de seks projektskills og deres relevante referencer.
- [x] Gennemgå aktive grafikfiler og deres anvendelse. Registrér de mest teksttunge skærme, animationernes ankre, udstyrsplacering, billedtider, hukommelse og tidsforbrug før ændringer.
- [x] Kontrollér Wet Pixels med `doctor` og PixelFX med `node tools/render.mjs fire/torch` fra skillens mappe. Åbn kontaktarkene og vælg virkemidler fra kataloget.
- [x] Byg en spilbar Greenfields-kamp med Warrior i synligt udstyr, almindelig fjende, elite, bossangreb, kritisk træffer, animeret baggrund og sjældent loot. Vis en Elder Arm-effekt som tydelig forhåndsvisning uden nye kampfordele, valuta eller falske belønninger.
- [x] Sammenlign samme build, seed, tidspunkt og udsnit før og efter i mobilstørrelse. Åbn billeder, kontaktark og animationer, justér og gentag. Kontrollér reducerede effekter, determinisme og ressourcebudget.
- [x] Forelæg benchmark for ejeren før masseproduktion. Fortsæt uafhængigt med testværktøjer, teknisk analyse og simulationsforsøg imens.
- [x] Ejerens valg er registreret særskilt øverst under færdiggørelse. Greenfields efter ændringen er reference for den videre grafik.

**Accept** kræver et faktisk spilforløb, læsbar våbenkontakt, kamp uden visuelle udfaldsændringer og en reproducerbar før/efter-sammenligning. Registrér separat hvilke hændelser der kom fra spillet og hvilke der blev fremvist kontrolleret.

## Fase 1 · Kamp og brugerflade

- [x] Tegn alle fire helte med særskilt kropsbygning og vægtoverførsel. Warrior lægger skulderen i hugget, Monk driver slaget fra hoften, Mage leder med hånden og fokusset, Ranger trækker til kinden. Tegn hænder, led og støttefødder i bevægelse. Bevægelse af en stiv hel figur kan ikke stå alene.
- [x] Indarbejd bevægelige våben og handsker i de fire klassers angrebsnøgler og giv Mythic-dragterne særskilte silhuetter. Afprøv kølagt skift og sammenlign ikon med figur.
- [x] Giv hvert våben, rustning, hjelm og kappe individuel form, materiale og pasform. Synkronisér våben, hoved, bryst, handsker, støvler og ring med portræt, ikon, kamp og valg af udseende. Kontrollér også tomme hænder, blandedragter og kølagt skift.
- [x] Indfør regionsbestemt vejr og lys, animerede bosser med varsler, varianter, ny vegetation i Greenfields og eventudsmykning i Village.
- [x] Differentier monstre, eliter og markant større bosser gennem silhuet, bevægelse og varsler. Opgradér vegetation, træer, vand, refleksioner, regn, tåge, sne, lys, skygger og baggrundslag. Fasthold lokal identitet i hver region og i Village.
- [x] Integrér PixelFX for sværd, hammer, næver, projektiler, pile, kritiske træffere, skjold, blokering, heling, livsdræn, gift, ild, frost, lyn, magiske eksplosioner, støv, gnister, bossangreb, reaktion, død, sjældent loot og level-up. Genbrug de afprøvede ankre til UI, forskning og Elder Arms i deres egne faser.
- [x] Gennemgå Forge, Today, Challenges og de nye skærme med disponible figurer. Saml daglige handlinger, belønninger og forskningsstatus i Today.
- [x] Gennemgå hele UI, først skærmen der viser mest tekst ad gangen. Erstat lange forklaringer med originale pixelikoner, illustrationer, belønningsvisning, animerede fremskridtsmålere og visuelle forskelle mellem udstyrsvalg. Vis præcise tal og regler med ét tryk. Korte engelske labels, tilgængelige navne, tydeligt næste mål, stor trykflade og én hånd.
- [x] Udvid Adventure → Today med Daily Adventures, op til tre personlige mål, nye udstyrsfund og manglende sætdele. Bevar Daily Orders og Weekly Chests.
- [x] Tilføj aktive projekter i fase 3, The Crucible-rekord og Elder Sparks-saldo i fase 4 og opsparingsmål i fase 5–6. Vis kun virksomme indgange.
- [x] Justér pladsen mellem Matron og hendes følge på 320 px i Darkwood og Wisp Fen. Begge har eksisterende overlap. Bevar jordkontakt og adskilte livsbjælker.

**Accept** kræver at hver klasse kan angribe og blive ramt med alle relevante greb, at spilleren kan reducere både effekter og bevægelse, og at rutinehandlinger og udbytte så vidt muligt kan ses sammen på en kort telefon. Mål rulning og læsbarhed før og efter.

## Fase 2 · The Four Paths og Wallet

[Studiet af Waystones og Wyrdsteel](../reports/PATH_STUDY.md) regner på 1.024 seeds. Ved tre kvalificerede sejre om dagen tog det i median 56 dage at spare op til en tilfældig sætdel på Normal og 13 på Mythic. Med de angivne adgangsdage udsatte Pathfinder før Library den femte plads med 13 dage ved daglig deltagelse. Afprøv kvalificerede sejre pr. time og tid til de fire adgange med alle klasser, før tal omsættes til regler.

Nye aktiviteter åbner ved **vundet** Greenfields-trin. Giv allerede kvalificerede karakterer adgang ud fra eksisterende fremskridt. Bevar normal Farm i baggrunden med én afregning af hvert tidsrum.

Integrationsnote fra fase 0. I `adventure/run.ts` er `bestStage` det højeste nåede trin, så sejr på trin 2 svarer til `cleared || bestStage >= 3`. Undgå den eksklusive bossaktivitet, der forbruger Farms tid. Undersøg `encounter/sparring.ts` og `replay/bellwarden.ts` til et selvstændigt kampregister. Gennemgå alle versionsgrænser i `save/codec.ts`, især de eksisterende kontroller ved version 12. Gem valg, forsøgsnummer, døgn, sejrsbonus og garanti i én transaktion. Serveren skal genafspille kommandoerne og kontrollere importerede ruter i `authority/cloud.ts`. Afprøv en gentaget anmodning med samme requestId efter netværksbrud. Udrul kompatibel server først.

| Status | Aktivitet | Åbner efter | Spillerens valg og udbytte |
|---|---|---|---|
| Testet | The Wandering Path | Stage 2 | Forgrenet pixelkort, 3–7 kampe, alternative ruter, midlertidige velsignelser, mystiske altre, healing camps, eliter, hemmelige områder og alternative minibosser. 5–10 Waystones dagligt |
| Testet | The Last Stand | Stage 4 | 50 bølger med resterende HP. Vælg forbedring efter hver tredje. Elite og checkpoint hver femte, boss hver tiende. Daglig Mastery XP og eksklusivt Thornbound-udstyr |
| Testet | The Forgotten Forge | Stage 10 | The Anvil til våben, The Furnace til rustning, The Foundry til tilbehør. Særlige vogtere, målrettet jagt, garanteret dagligt gear og Wyrdsteel. Registrér hver rutesejr til fase 8 |
| Testet | The Cursed Vault | Stage 15 | Kombinér Frailty, Silence, Fury, Ironhide, Swarm og Blood Moon. Flere forbandelser øger udbyttet og kan åbne hemmelige kamre. 5–10 Waystones dagligt |

- [x] Indfør permanente sværhedsgrader Normal, Veteran og Elite, med særskilte førstegangsbelønninger, gentagelige sjældne fund, gratis genforsøg og forskellige levedygtige builds. Fase 11 fuldfører Nightmare, Mythic, hemmeligheder og 12 individuelle journalmål pr. aktivitet. Registrér relevante resultater fra første udgivelse.
- [x] Udbetal daglig grundbelønning én gang pr. aktivitet pr. UTC-døgn på tværs af rute, klasse og sværhedsgrad. Tillad fri fortsættelse uden energi. Dokumentér præcist, hvilke sejre der kvalificerer til et nyt Wyrdsteel-rul, og hvordan checkpoints undgår gentagen betaling. Skeln mellem The Forgotten Forge som udfordring og The Ancient Forge som værksted.
- [x] Vis alle relevante saldi samlet i Wallet. Læs de eksisterende saldi direkte, tilføj nye valutaer i takt med kilder og forbrug. Ingen ny sjælden valuta må købes direkte for Gold.

| Valuta | Anvendelse |
|---|---|
| Gold | Forge, forskning, butikker, landsby |
| Forge Scrap | Crafting |
| Rift Shards | Rift Arts |
| Vigil Seals | Seasons |
| Waystones | Waystone Shrine, forskningspladser, skattekort, kompas, Companions og Ancient Relics |
| Wyrdsteel | Eksklusivt udstyr, Awakened og kosmetisk våbeneffekt |
| Elder Sparks | Kun permanente Elder Arms-køb og videreudvikling |
| Aether Dust | Acceleration af forskning pr. plads |

### Waystone Shrine

- [x] Tilføj permanente niveauer med priserne **10, 20, 35, 50, 75, 100, 140, 180, 230, 300** Waystones. Pathfinder bruger kun de fem første. Vis pris, præcis virkning og niveau inden køb.

| Opgradering | Niveauer | Samlet maksimum |
|---|---:|---|
| Heart of Oak | 10 | +10 % HP |
| Hunter's Edge | 10 | +5 % Attack |
| Iron Roots | 10 | +10 % Armor |
| Scholar's Flame | 10 | +20 % Adventure XP |
| Ancient Wisdom | 10 | +20 % Mastery |
| Pathfinder | 5 | +5 procentpoint almindelig dropchance |

Prøvesum 1.140 pr. lang gren og 190 for Pathfinder giver 5.890 Waystones. Undersøg især Pathfinder på de lave normale dropchancer, kombinationen med Treasure Rift og mængden af automatisk behandlet udstyr. Hold sjældne valutaer og særlige puljer udenfor.

### Wyrdsteel

- [x] Giv Normal **2 %**, Veteran **5 %**, Elite **10 %**, Nightmare **15 %**, Mythic **25 %** pr. kvalificeret sejr. Garanter fund senest ved sejr 20 uden fund. Gem tæller, rul og nulstilling sammen. Afprøv skift af aktivitet og sværhedsgrad tæt på garantien.
- [x] Tilbyd en tilfældig eksklusiv sætdel for **10**, selvvalgt del **25**, klassevåben **60**, eksklusiv ring **80**, Awakened **100** og kosmetisk våbeneffekt **40**. Åbn hver opskrift med tilhørende indhold. Gør de første eksklusive fund brugbare i fase 2 og fuldfør sætkataloget i fase 10.

**Accept** kræver gratis gentagelser efter daglig belønning, uændret Farm-tid, fuld gendannelse af valg og checkpoints samt identisk udbetaling efter genstart, dobbelttryk, midnat og tabt serversvar. Mål reelt antal sejre pr. fund inklusive garantien.

## Fase 3 · The Grand Library

- [x] Betal Gold og brug reel tid. Forskning fortsætter offline ud over Farms loft. Afregn afslutninger, samtidige projekter og køb i en dokumenteret rækkefølge. Nye virkninger anvendes fra en sikker kampgrænse.
- [x] Åbn plads 1 gratis efter Greenfields Stage 5. Efter gennemført Greenfields, Darkwood, Ashen Mountains og Wisp Fen kan plads 2–5 købes for henholdsvis 25, 100, 250 og 500 Waystones. Samlet 875.
- [x] Giv hver plads Auto Research, Research Queue, pause og fortsættelse uden tab, egen Gold-reserve og visuel fremdrift. Tilføj favoritter, Research History, afslutningseffekt, Today og Aether Dust. Forklar ventetid ved manglende Gold.
- [x] Første udgivelse skal have de 15 virksomme projekter markeret med fed i kataloget nedenfor. Indfør flere attraktive projekter end ledige pladser, fra minutter over timer og dage til uger, højst 30 dage pr. niveau. Forskning åbner nye mekanikker uden automatisk at ændre købte cooldowns.
- [x] Giv Aether Dust fra Challenges, Rifts, Hunts, Unique Encounters, ugentlige aktiviteter og Daily Chest i fase 4. Kun aktiv forskning bruger betalt acceleration. Mål det resterende tidsrum efter pause, projektskift, tom kø og offlineafregning.

| Faktor | 1 time | 8 timer | 24 timer |
|---|---:|---:|---:|
| ×1,5 | 2 | 14 | 40 |
| ×2 | 5 | 36 | 100 |
| ×3 | 15 | 110 | 300 |
| ×4 | 40 | 300 | 800 |

**Accept** kræver samme resultat opdelt og samlet over 1, 8, 24 og mere end 24 timer, også når en tidsbonus udløber midt i et projekt, Gold netop slipper op, eller næste projekt ændrer hastighed eller pris.

### Forskningskatalog på 104 implementerede linjer og 729 niveauer

De 15 første navne og de ni angivne økonomivåbenlinjer følger opdraget. Øvrige engelske arbejdsnavne er **forslag**. Fastlæg virkning, opnåelighed, loft, Gold, varighed, ikon og test for hver linje før udgivelse. Introducér kun virksomme projekter sammen med deres system.

| Gruppe | Antal | Linjer |
|---|---:|---|
| Library Research | 8 | **Research Speed**, **Research Cost**, **Research Queue**, **Scholar's Efficiency**, **Ancient Manuscripts**, Marginal Notes, Twin Lecterns, Dust Preservation |
| Combat Research | 8 | **Weapon Mastery**, **Attack Speed**, **Critical Precision**, Keen Edge, Opening Strike, Broken Guard, Finisher Timing, Echo Control |
| Survival Research | 8 | **Vitality**, **Reinforced Armor**, **Healing Efficiency**, Ward Weaving, Camp Recovery, Last Breath, Ember Resistance, Venom Resistance |
| Economy Research | 8 | **Adventure XP**, **Class Mastery**, **Equipment Discovery**, **Forge Efficiency**, Salvage Sorting, Cache Appraisal, Expedition Stores, Village Trade |
| Class Research · Warrior | 6 | Bleeding Edge, Shield Discipline, Tempered Stance, Breaker Rhythm, Riposte, Battle Scars |
| Class Research · Mage | 6 | Ember Memory, Mirror Facets, Charged Staff, Frost Runes, Ward Renewal, Twin Cinders |
| Class Research · Ranger | 6 | Venom Reserves, Forked Flight, Deadeye Focus, Trail Signs, Nock Speed, Quarry Mark |
| Class Research · Monk | 6 | Stone Breathing, Dawn Reach, Gale Steps, Quiet Guard, Hollow Resonance, Rhythm of Renewal |
| Monster Research | 9 | Root Anatomy, Brood Patterns, Drake Scales, Lantern Lore, Basalt Hearts, Ice Tracks, Tidal Signs, Veil Sight, First Bark |
| Challenge Research | 9 | Trail Reading, Altar Lore, Campcraft, Thorn Guard, Endurance, Guardian Studies, Smelting, Curse Reading, Hidden Chambers |
| Elder Arms Research · fase 7 | 30 | Tre linjer pr. våben i tabellen i fase 7 |

## Fase 4 · Special Events, Daily Chest og The Crucible

- [x] Begræns Elder Sparks til tre kilder i kernen og serverens validering. Udeluk almindelig Farm, Challenges, Rifts, Hunts, Gold, crafting og alle bonusmultiplikatorer. Vis kilder, næste mål, saldo og ugerekord i Today.
- [x] **14-dages Special Event** giver ved 50, 150, 300, 500 og 750 eventpoint henholdsvis 2, 3, 4, 5 og 10 Sparks, i alt 24. Definér optjening af point, test at 750 kan nås, og bevar eksisterende Seasons, optjente Vigil Seals og deres belønningsspor.
- [x] **Daily Chest** åbner efter tre gennemførte Daily Orders samme UTC-døgn. Giv altid Gold og Forge Scrap. Rul 50 % for Aether Dust, 20 % for Waystones og 10 % for **to** Elder Sparks. Gem udfaldet, så genindlæsning eller tabt svar aldrig kan give nyt rul. Dokumentér grænsen mellem gennemført og afhentet ved midnat. Bevar Weekly Chests ved 3/8/16/30 ugentlige afhentninger.
- [x] **The Crucible** er ugens særlige soloevent. Alle starter med samme level, Mastery, klassevalg, udstyr, midlertidige Elder Arms, fjender og seed. Brug et versionslåst eventbuild uden nogen permanente spillerfordele. Indfør den nødvendige del af våbensimulationen her og genbrug den i fase 5.
- [x] Lad spilleren prøve gratis og ubegrænset i 50 kampe. Vælg én af tre forbedringer hver tredje kamp. Elite hver femte og boss hver tiende. Gem ugens bedste resultat.
- [x] Serveren genafspiller samtlige konkurrenceresultater fra det fælles udgangspunkt og validerede valg. Vis globale, venne- og klanranglister. Sortér efter højeste vundne kamp, laveste resterende fjende-HP ved nederlag og korteste samlede kamptid. Definér fuld lighed og afsluttet kamp 50. Brug ikke spillerens lokale ventetid til rangering.
- [x] Giv **1, 1, 2, 2, 2** Sparks ved henholdsvis kamp **5, 10, 15, 20, 25**, højst otte pr. uge. Senere milepæle og topplaceringer giver kosmetik, trofæer og titler. Genforsøg må forbedre rekorden uden gentagen udbetaling.

**Accept** kræver identiske startvilkår for en ny og en fuldt udbygget figur, afvisning af ugyldige valg, placeringer og beløb samt korrekt periodeskift ved genforbindelse. Spil kræver ingen gruppe. Konkurrenceplacering kræver servervalidering.

**Balancekontrol** ved fuld deltagelse er 30 × (24/14 + 8/7 + 0,10 × 2) ≈ 91,7 Sparks på 30 dage i gennemsnit over mange perioder. Målet er ca. 90 om måneden. Mål også ufuldstændig deltagelse, variation i kistefund og forskellige startdatoer. Antagelsen er én daglig kiste og fuld udnyttelse af hvert event.

## Fase 5 · Elder Awakening

- [x] Tilbyd tre tilfældigt valgte, forskellige, endnu ikke ejede våben, eller alle resterende når færre er tilbage. Fasthold tilbud frem til køb på tværs af enheder. Registrér tilbudshistorik, så alle tre økonomivåben er vist mindst én gang senest ved femte valg.
- [x] Oplåsning nr. 1–10 koster **10, 30, 60, 100, 150, 225, 325, 450, 600, 800** Elder Sparks. Gem permanente niveauer i tre grene pr. våben. Ingen gratis tilbagebetaling eller valg af tidligere cooldown efter køb. Dokumentér endnu uspecificerede grenomkostninger gennem simulation.
- [x] Tillad alle ti samtidigt. Aktivér automatisk med uafhængige timere. Individuel deaktivering og genaktivering med ny fuld cooldown. Gem aktive valg i loadouts. Bevar tilstand mellem Adventure-kampe, Farm-runs, genstart og offline. Afprøv skift, kampgrænser og perioder ud over Farm-loftet. Gentagen anvendelse af uændret loadout må ikke forskyde timere.
- [x] Bind effekter, aktiveringsøjeblikke og fælles visuelle signaler til loggen. Vis de konkrete købsfølger og advar om brudt synkronisering fra første irreversible køb. Fase 6 udvider visningen til fuld planlægning.

| Elder Arm | Start → minimum i sekunder | Gren 1 | Gren 2 | Gren 3 |
|---|---|---|---|---|
| Worldtree's Blessing | 90 → 30 | XP og Mastery | Varighed | Cooldown |
| Treasure Rift | 60 → 20 | Almindelige loot-rul | Varighed | Cooldown |
| Starfall | 100 → 30 | Meteorskade | Antal meteorer | Cooldown |
| Stormcaller | 18 → 4 | Lynskade | Kædetræffere | Cooldown |
| Eclipse Blade | 45 → 12 | Skadeforstærkning | Varighed | Cooldown |
| Heart of the Inferno | 36 → 10 | Brandskade | Varighed | Cooldown |
| Heartwood Guardian | 50 → 12 | Skjoldstyrke | Varighed | Cooldown |
| Winter's Grasp | 40 → 12 | Angrebsreduktion | Varighed | Cooldown |
| Bloodreaver | 55 → 12 | Lifesteal | Varighed | Cooldown |
| Spirit Pack | 48 → 10 | Ulveskade | Antal ulve | Cooldown |

**Økonomikombinationen** består af Worldtree's Blessing, Treasure Rift og Starfall. Efter meteorskaden efterlader Starfall et mærke i seks sekunder, som ganger de to aktive økonomivåbens bonusdel med 1,25. Verificér start og udløb ved samme millisekund som drab, kampafslutning og nyt mål. Ingen effekt på sjældne valutaer.

### Priser for synkronisering

| Våben | Ændring i trin på 5 sekunder | Sparks pr. trin | I alt |
|---|---|---|---:|
| Worldtree's Blessing | 90 → 60 | 15, 25, 35, 45, 55, 65 | 240 |
| Starfall | 100 → 60 | 5, 10, 15, 20, 25, 30, 40, 55 | 200 |
| Treasure Rift | Starter ved 60 | Ingen køb til første mål | 0 |

Første fulde økonomisynkronisering koster **440** efter oplåsning. Det svarer til ca. **4,9 måneder** ved 90 om måneden uden andre køb. Køb sænker hele cooldownperioden. Den faktiske næste fælles aktivering afhænger også af timernes startpunkter.

| Fælles mål i sekunder | Ekstra Sparks for alle tre | Pris pr. individuelt køb | Samlet siden de tre blev låst op |
|---:|---:|---:|---:|
| 60 | 440 | Se trinene ovenfor | 440 |
| 55 | 240 | 80 | 680 |
| 50 | 315 | 105 | 995 |
| 45 | 405 | 135 | 1.400 |
| 40 | 525 | 175 | 1.925 |
| 35 | 675 | 225 | 2.600 |
| 30 | 855 | 285 | 3.455 |

**Accept** kræver gemte tilbud, alle ti funktionelle våben, dokumenteret rækkefølge ved samtidige effekter, sikre permanente køb og uændrede sjældne belønninger. Mål udfald med og uden synergi samt kombinationer med klasseskift, nedkøling, loadouts og offlineafregning.

## Fase 6 · Sync Timeline, Upgrade Planner og Build Lab

[Tidsforsøget](../reports/ELDER_STUDY.md#fælles-virketid-over-otte-timer) dækker forskudte starter og faktisk virketid med to foreløbige varigheder. Bevar begge mål i planlæggeren. Ved 60/60/60 kan to sekunders forskydning fjerne alle præcise fælles aktiveringer og stadig give den fulde overlaptid.

- [x] Tegn aktiveringer, varigheder, Starfall-mærke og faktisk fælles virketid i et valgt tidsrum. Vis forskellen på synkrone starter og overlappende virkning. Beregn fra de gemte timerforskydninger, også når fælles start aldrig forekommer. Undgå gennemløb af hvert millisekund og taloverløb ved lange intervaller.
- [x] Kontrol ved fælles start giver 90/60/100 første fælles aktivering efter **900 sekunder**. Worldtree og Treasure Rift ved 90/60 mødes hvert **180. sekund**. Ved 85/60 bliver intervallet **1.020 sekunder**. Vis advarsel før skiftet fra tre til 17 minutter.
- [x] Lad spilleren planlægge flere køb, sammenligne med nuværende opsætning, afprøve fremtidige niveauer, fastgøre opsparing i Today og købe planen samlet. Kontrollér saldo, priser, tilbud og niveauer igen i én transaktion. Et forældet køb må ikke gennemføre enkelte trin.
- [x] Åbn Build Lab fra Gear, Elder Arms og Challenges. Sammenlign nuværende og planlagt gear, sæt, klasser, skills, statpoint, Rift Arts, Elder Arms, cooldowns, synkronisering og forskning. Udvid med relikvier og runer, når de bliver tilgængelige. Tillad prøve af fremtidige køb uden ejerskab.
- [x] Tilbyd én synlig kamp, 100 reproducerbare kampe med parrede seeds, 30 minutters Farm og otte timers offline-Farm. Vis sejrsrate, DPS, resterende HP, modtaget skade, healing, absorberet skade, aktive effekter, Elder Arms-skade, XP, Mastery og loot.
- [x] Kør alle forsøg på isolerede kopier, også ved annullering, fejl og genstart. Tilbyd Apply Build, Save Build og Try Again for ejede, gyldige builds. Genvalidér valgte kopier og ressourcer ved anvendelse. Udfør et reelt skift gennem den normale kommando ved sikker kampgrænse.

**Accept** kræver samme køb, pris og timere som forhåndsvisningen og byte-identisk rigtig karakter, seed, ressourcer, forsøg, loot og progression før og efter hvert forsøg ved samme simulationstid. Almindelig Farm fortsætter uafhængigt.

## Fase 7 · Elder Arms Research og Synergy Codex

- [x] Introducér tre yderligere forskningsgrene for hvert våben. De første tre rækker følger opdraget, resten er arbejdsforslag. Hver gren skal have en særskilt målelig virkning uden at ændre købt cooldown automatisk.

| Våben | Gren 1 | Gren 2 | Gren 3 |
|---|---|---|---|
| Worldtree's Blessing | Ancient Knowledge | Extended Bloom | Harvest Stacks |
| Treasure Rift | Rift Fortune | Rare Discovery | Portal Stability |
| Starfall | Celestial Harvest | Burning Ground | Cosmic Echo |
| Stormcaller | Forked Current | Lingering Charge | Thunderhead |
| Eclipse Blade | Umbra | Crescent Cut | Dusk Wounds |
| Heart of the Inferno | Coal Bed | Ash Trail | Rekindling |
| Heartwood Guardian | Bark Layers | Living Rampart | Sap Return |
| Winter's Grasp | Hoarfrost | Brittle Guard | Deep Winter |
| Bloodreaver | Red Harvest | Blood Reserve | Crimson Reach |
| Spirit Pack | Pack Tactics | Moonlit Hunt | Last Howl |

- [x] Vis fundne synergier i en illustreret Synergy Codex med betingelser, begrænsninger, konkrete tidsvinduer og genvej til afprøvning i Build Lab. Vis signal ved fælles aktivering. Begræns gentagne følgeeffekter og kontrollér sjældne belønninger.

**Accept** kræver samme udfald i kamp, Codex-eksempel og Build Lab ved samme start samt tests af alle par, tripler og alle ti aktive.

## Fase 8 · The Buried Forge og Legendary Encounters

- [x] Åbn den første hemmelige region ved gennemført Greenfields, Branns homecoming og sejr på alle tre ruter i The Forgotten Forge. [Branns eksisterende mål](../../packages/game-core/src/village/index.ts) er to gennemførelser af Greenfields. En vist eller sprunget dialog giver ingen progression.
- [x] Plant spor i Tavern og Beacons, så løsningen findes i spillet. Giv hver hemmelig region **ti kampe, to alternative ruter, nye fjender, original grafik, én unik bossmekanik, en eksklusiv samlerbelønning, et historieafsnit og en synlig ændring i Village**. Genbrug strukturen i fase 14. Spilleren vælger indgang eksplicit.
- [x] Tilføj The Golden Caravan, The Sleeping Giant, The Starfall, The Wandering Blacksmith, The Lost Adventurer, The Crimson Moon, The Ancient Door og The Spirit Migration. Gem offlinefund, indtil spilleren selv vælger at opleve dem. Adskil dem fra automatiske Unique Encounters.
- [x] Mål i gennemsnit én Legendary Encounter pr. 8–16 timers effektiv kamp. Fastlæg kvalificeret kamptid, udeluk dobbelt optjent tid ved parallel Farm og kontrollér flere udestående fund gennem genstart og cloud.

| Fase | Kampagneregion | Hemmelig region | Boss |
|---|---|---|---|
| 8 | Greenfields | The Buried Forge | The Hollow Smith |
| 14 | Darkwood | The Forgotten Watch | The Sixth Warden |
| 14 | Ashen Mountains | The Silent Kiln | The Bellmaker |
| 14 | Wisp Fen | The Drowned Lanterns | The Nameless Ferryman |
| 14 | Cinder Spire | The Broken Crown | The Exiled Prince |
| 14 | Frostveil Peaks | The White Silence | The Pale Huntress |
| 14 | Sunken Kingdom | The City Below | The Sleeping Leviathan |
| 14 | Hollow Realm | The Mirror Kingdom | The Other Self |
| 14 | Worldtree | The First Root | The Architect |

**Accept** kræver at hver manglende betingelse holder smedjen skjult, begge ruter virker, sporene kan følges uden en ekstern guide og et offlinefund kun kan indløses én gang.

## Fase 9 · Living Bestiary og Monster Research

- [x] Giv varig viden ved 1, 10, 50, 250, 1.000 og 5.000 besejrede almindelige modstandere. Afprøv reducerede tærskler for bosser. Medregn verificerbare eksisterende data og dokumentér manglende historik uden at gætte.
- [x] Giv Ancient, Corrupted, Ethereal, Gilded og Albino individuelle visuelle kendetegn. Kombinér illustrative opslag og konkrete opdagelser med Monster Research fra fase 3.

**Accept** kræver, at spilleren kan skelne varianter ved mobilstørrelse og se næste videnstrin. Genafspilning, Build Lab og ny indlæsning må ikke øge tællere.

## Fase 10 · The Ancient Forge

- [x] Fuldfør Wayfarer's Oath, Thornbound, Molten Legacy og Crimson Pact med seks dele i hvert sæt. Giv alle bonusser ved to, fire og seks dele samt et unikt talent ved fuldt sæt. Bevar sammenligning og visning af manglende dele i Gear og Today.
- [x] Tilføj Warrior — Oathbreaker, Mage — Starweaver, Ranger — Moonpiercer og Monk — Hands of Eternity. Giv hvert våben særskilt ikon, greb, angreb og tydelig klassefunktion.
- [x] Tilføj Awakened-udvikling med Wyrdsteel, den eksklusive ring og de øvrige opskrifter fra fase 2. Afklar valg af del og klasse, tilfældig pulje, kopi-ID, modifikationer, låse, gemte builds, udseende og virkninger ved fejl.

**Accept** kræver alle 24 sætpladser, fire klassevåben, kombinerede 2+4-sæt, fulde talenter, sikre opgraderinger og levedygtige blandede builds i alle fire klasser.

## Fase 11 · Sene udfordringer og Challenge Journal

- [x] Fuldfør alle fem permanente sværhedsgrader pr. aktivitet med Nightmare og Mythic. Aktivér deres Wyrdsteel-rater. Afprøv alternativer til maksimal skade, herunder forsvar, healing og kontrol.
- [x] Udvid hemmelige områder, minibosser og kamre. Giv hver af de fire aktiviteter 12 individuelle Challenge Journal-mål, 48 samlet. Vis spor, nøjagtig fremdrift og førstegangsbelønning.

**Accept** kræver adgang på tværs af genstart, opfyldelse af mål efter den daglige betaling, bevaring af checkpoints og ingen betalte eller tidsbegrænsede genforsøg.

## Fase 12 · Ancient Relics, skattekort og Runewords

- [x] Tilføj Bloodfang, Thornheart, Stormglass, Ashen Hourglass, Moonstone, Iron Soul, Executioner's Eye og Phoenix Feather. Man kan eje alle otte og aktivere ét pr. klasse. Hold adskilt fra Seasonal Relics og Ashen Crown.
- [x] Tilføj Treasure Maps og Enchanted Compass med priserne i fase 13, læselige spor, entydig betaling og gemt fremdrift.
- [x] Legendary får én sokkel, Mythic to og Awakened tre. Tilføj Runestones for Thorns, Venom, Embers, Shelter, Precision, Hunger, Echoes og Unity. Bevar eksisterende Workshop-modifikationer og kontrollér udtagning, forbrug, lås og opgradering pr. kopi.
- [x] Design 12 originale Runewords med hver sin mekaniske synergi og ledetråde i Encyclopedia. De kræver tre forskellige runer i én Awakened-genstand. Gør rækkefølgereglen entydig og vis virkningerne i Build Lab.

**Accept** kræver tests af alle gyldige ord, ukendte kombinationer, dubletter, for få sokler, gamle kopier og mulige uendelige kæder med klasseskills, sæt, relikvier og Elder Arms.

## Fase 13 · Village Construction, markeder og Companions

- [x] Brug Gold til Black Market med fire dagligt roterende tilbud, Travelling Merchant fredag–søndag, Expedition Supplies, forskning og permanent byggeri. Skalér markedspriser med regionsprogression og dokumentér forholdet til faste grundpriser. Fasthold tilbud ved genstart.
- [x] Giv Blacksmith, Marketplace, Tavern, Cartographer og Shrine fem synlige niveauer hver. Trin koster 50.000, 150.000, 500.000, 1.500.000 og 5.000.000 Gold. Samlet 7,2 mio. pr. bygning og 36 mio. Gold for alle fem. Bevar eksisterende adgang til funktioner.
- [x] Treasure Map koster 15 Waystones **og** 50.000 Gold, Enchanted Compass 25 Waystones, en Companion 75 Waystones og et Ancient Relic 150 Waystones.
- [x] Tegn og animér 12 kosmetiske Companions individuelt. Moonfox, Ember Wolf, Tiny Treant, Frost Owl, Crystal Beetle, Shadow Lynx, Golden Hare, Ancient Dragonling, Mushroom Sprite, Storm Raven, Lantern Deer og Starborn Wisp. Bevar de eksisterende ledsagere.

**Accept** kræver pris og saldo på samme skærm, korrekt weekend og rotation ved UTC-grænser, atomiske betalinger med to valutaer, synlige bygningsændringer og uændrede kampresultater med hver Companion.

## Fase 14 · World Events og de øvrige Forgotten Paths

- [x] Tilføj Blood Moon, The Great Hunt, Winter's Arrival, The Falling Stars, Festival of Lanterns og The Awakening. Variér vejr, lys, miljø, landsbyudsmykning og særlige fjender. Skeln mellem ændret udseende og eventregler. Ingen ekstra kilde til Sparks.
- [x] Lever de otte øvrige regioner i tabellen i fase 8, hver med samme omfang og sit eget sted i Tavern og Beacons. Kontrollér opdagelse, frivillig rejse, begge ruter, boss, samlerbelønning og landsbyændring før næste region.
- [x] Fordel vedvarende visuelle milepæle over hele forløbet med våbenglød, kapper, auraer, runer, portrætrammer og trofæer.

**Accept** kræver ni hemmelige regioner med 90 kampe samlet, synlig forskel på events, stabil overgang ved eventslut og korrekt fortsættelse af en kamp, der startede under det tidligere event.

## Fase 15 · Mythic Transformations og Elder Ascension

- [x] Konkretisér Mythic Transformations på grundlag af udstyrs- og udseendesystemet. Adgang, pris og eventuelle mekaniske virkninger er åbne designbeslutninger. Bevar den vedvarende karakter, genkendelighed og udseendevalg.
- [x] Åbn Elder Ascension efter ejerskab af alle ti Elder Arms. Tilføj fem niveauer pr. våben til 100, 150, 225, 325 og 450 Elder Sparks. Hvert våben får en ny mekanik og en særlig visuel udvikling.
- [x] Afprøv fremtidige niveauer i Build Lab, dokumentér dem i Synergy Codex og gentag langtidsmålingerne med alle forskningslinjer, udstyr og våben på maksimum.

**Accept** kræver ti særskilte mekanikker, 50 permanente niveauer, sikker overgang fra ni til ti ejede våben og målbare valg efter et halvt, ét, to og fem år.

## Tværgående tekniske krav

| Ansvar | Krav ved hver ændring |
|---|---|
| [Kernen](../technical/DETERMINISM.md) | Kun `packages/game-core` afgør kamp, økonomi og progression. Brug hændelser i heltalsmillisekunder, HP i hundrededele og chancer i basispoint. Indfør separate navngivne tilfældighedssekvenser pr. nyt system. Dokumentér rækkefølge ved sammenfald, afrunding, lofter og tilladte følgeeffekter. Forebyg uendelige kæder og taloverløb |
| Data og replay | Versionsstyr regler, indhold i `packages/game-content` og kontrakter i `packages/shared-types`. Gem kampens oprindelige build, genstande, relevante effekter, aktive timere, seeds, regler, indholdshash og position. Afslut gamle kampe mod deres oprindelige regler og bevar gamle referenceresultater |
| [Klienten](../technical/CLIENT_RUNTIME.md) | React og PixiJS viser resultater og indsender kommandoer gennem sessionen. Capacitor bevares. Ingen ekstra simulationsløkke. Brug TypeScript til kontrakter og JavaScript til enkel tooling |
| Gemte spil | Bevar Emberbound-ID’er og eksisterende [skemaer og versioner](../../packages/game-core/src/rules/version.ts), ved start til og med Workshop-skema 12. Udvid trinvist, test manglende felter, afvis ukendte nyere skemaer sikkert, læs tilbage før succes og kontrollér midlertidig fil, hovedfil og backup ved afbrydelse |
| [Online og Realms](../technical/ONLINE_AUTHORITY.md) | Validér alle økonomikommandoer på serveren. Bind aktør, revision, tidspunkt, køb, deterministisk udfald og kvittering til samme transaktion. Genbrug samme svar ved tabt forbindelse. Afvis forældet state uden delvis betaling. Bevar uafsendt journal ved opgradering. Udrul kompatibel server før afhængig klient |
| Udstyr | Følg [effekter](../design/C3_ITEM_EFFECTS.md), [låse](../design/C3_ITEM_LOCKS.md), [enkeltvis salvage](../design/C3_SALVAGE.md) og [batch](../design/C3_BULK_SALVAGE.md). Respektér konkrete kopier, udstyrede, låste, kølagte og gemte builds, modifikationer, optjente belønninger og kvitteringer |

### Balanceproblemer til isoleret afprøvning

1. **Elder Sparks over fem år.** Alle oplåsninger koster 2.750. Samlet synkronisering til 30 sekunder koster 3.455 efter oplåsning. Fuld Ascension koster 1.250 pr. våben og 12.500 i alt. Delregningen på 18.705 svarer ved 90 om måneden til godt 17 år før øvrige opgraderinger. Fem år giver ca. 5.400, under de 6.205 til både alle oplåsninger og synkronisering til 30 sekunder. Mål tid til *første* Ascension og valg mellem specialisering og bredde separat. Justér først, når målinger viser effekten af en ændring.
2. **Wyrdsteel-garanti.** Ved tvunget fund på sejr 20 og nulstilling efter fund er forventet interval ved konstant chance p lig med `(1 − (1 − p)^20) / p`. På Normal er det ca. 16,62 sejre, svarende til ca. 6,02 % fund pr. sejr. Sammenlign derfor fund pr. spilletid og risiko på alle fem niveauer, især ved meget korte genforsøg.
3. **Waystones.** Shrine og alle forskningspladser kræver tilsammen 6.765. Med alene de to daglige kilder à 5–10 bliver det ca. 339–677 dage uden andre køb. Undersøg udskydelse af plads 3–5 ved tidlige Shrine-køb, kister og køb af kosmetik.
4. **Tidskonflikter.** Afklar rækkefølge ved vundet kamp, forskning, Auto Research, døgnskift, prisændring, offlinegrænse og eventslut i samme øjeblik. Kontrollér udløb af effekter ved præcis grænse og fordeling af Gold ved samtidige køer. Et skift til en anden aktivitet må ikke tælle samme kamp to gange.
5. **Overlappende navne.** Bevar ældre indholds-ID’er for bl.a. Thornbound, Starfall og Stormcaller. Brug separate ID’er og entydige forklaringer for nye sæt, våben, encounters og events. Undgå at blande World Event, Special Event og Season ved udbetaling.

### Visuelt arbejde

- [Wyrdholt Pixel Art Director](../../.agents/skills/wyrdholt-pixel-art-director/SKILL.md) fastlægger [retning](../art/ART_DIRECTION.md), [kvalitetskrav](../art/QUALITY_STANDARDS.md) og [review](../../.agents/skills/wyrdholt-pixel-art-director/references/review.md). Kontrollér [inventar](../art/ASSET_INVENTORY.json), [Darkwood-kontrakten](../art/darkwood-production-v1/RUNTIME_CONTRACT.md), [helte](../design/REFINED_PIXEL_CHARACTERS.md) og [fjender](../design/REFINED_PIXEL_ENEMIES.md) mod den faktiske renderer. Registrér ophav, kilder, ankre, palet, timings og reproduktion i [grafikloggen](../art/ART_PROGRESS.md) og [audit](../art/VISUAL_AUDIT.md).
- [Wet Pixels](../../.agents/skills/pixel/SKILL.md) bruges lokalt med Python 3.10+ og Pillow 10+. Brug `doctor`, `import`, `proof`, animér og `export --no-godot` efter behov. Følg [stage-guiden](../../.agents/skills/pixel/scripts/wet_pixels/addons/wet_pixels/README.md). Brug originale pixeltegninger, ingen generative billed- eller videomodeller og ingen ny runtime. Kontrollér billeder mod metadata, fodlinje, pivot og begge retninger.
- [PixelFX](../../.agents/skills/pixelfx/SKILL.md) bruges til [katalog](../../.agents/skills/pixelfx/docs/CATALOG.md), [tilpasning og nye effekter](../../.agents/skills/pixelfx/docs/AUTHORING.md). Gennemfør mindst tre runder med rendering, visuel inspektion og forbedring for nye effekter. Kontrollér kontaktark, animation ved normal hastighed, første og sidste billede, gentagelse, partikelmængde og afslutning. Tilpas effekterne til spillets palet og transparensregler.
- Brug detaljeret nordisk dark fantasy, skove, mos, ruiner, runer, krystaller, læder og oxideret metal. Lad ansigter, gløder og smedelys stå varmt mod kolde omgivelser. Giv hænder og våben roligt modlys og fri silhuet. Bevar Greenfields’ lyse høst og de øvrige regioners særpræg.
- Vis forberedelse, opsving, fysisk kontakt, anslag, reaktion og tilbagevenden til udgangsstilling. Brug native pixelstørrelse, heltalspositioner, nearest-neighbour og forankrede fødder. Kontroller silhuet, gråtoner og forstørrelse ved idle, alle angrebsfaser, træffer og død. Prøv uden gear, hver plads alene, komplet og blandet sæt. Ingen visuel forsinkelse må flytte et kampresultat.

## Test og udgivelse for hver spillerrettet leverance

1. **Kvalitet.** Følg [code-review-and-quality](../../.agents/skills/code-review-and-quality/SKILL.md) på hele ændringen inklusive lokale filer. Kør Node 24, `npm run typecheck`, `npm run check:purity`, `npm test`, `npm run check:art` og `npm run build:web`. Kør relevante tværgående replaytests med `npm run parity` og kontrollér grafikinventaret med `node --import tsx tools/art/build-asset-inventory.mjs --check`. Sammenlign med baseline.
2. **Fejl.** Følg [debugging-and-error-recovery](../../.agents/skills/debugging-and-error-recovery/SKILL.md). Fasthold første relevante fejl, commit, testmiljø, klasse, seed, zone, handling og tid. Isolér årsagen i det ansvarlige lag, tilføj en regressionstest og gentag det oprindelige forløb.
3. **Balance og determinisme.** Brug mindst 100 seeds ved centrale balancevalg, alle fire klasser og sammenlignelige builds. Rapportér variation, valg og tid til mål på dag 1, 7, 30, 90, 180, 365, 730 og 1.825. Test alle 45 våbenpar, 120 tripler, alle ti samtidigt, maksimal forskning og udstyr, købsforhåndsvisning, synkronisering, offline mod kontinuerlig simulation og forskellige tidsintervaller. Skeln mellem beregning, simulation og menneskers valg.
4. **Lagring og servervalidering.** Test aktive kampe, checkpoints, klasseskift, kølagte ændringer, tidligere skemaer, afbrudt skrivning, gendannelse fra cloud på anden enhed, dobbeltkøb, gentaget udbetaling, tabt netværk, ur der går tilbage og daglige, ugentlige og 14-dages skift. Brug [testvejledningen](../technical/TESTING.md), `npm run build:web:qa`, `npm run test:save:web` og relevante engangsservere.
5. **Browser.** Brug kun et dedikeret testsite på loopback og disponible karakterer. Kontrollér 320, 360, 390 og 412 CSS-pixels, herunder 360 × 640, korte skærme, tilgængelige navne, berøring, Back, læsbarhed, reduceret bevægelse og høj angrebshastighed. Åbn de faktiske billeder og animationer fra relevante `tools/visual`-tests. Ret og gentest.
6. **Ydelse.** Følg [performance-optimization](../../.agents/skills/performance-optimization/SKILL.md). Gentag `npm run build:web` og `npm run check:devtools` ved 360 × 640 før og efter, sammenlign Adventure med Gear åben, og kør `npm run bench:offline` ved simulationsændringer. Registrér browser, buildtype, varighed, CPU-begrænsning, GPU, intervaller mellem billeder, hukommelse, oprydning og omkostning ved tæt PixelFX. Hold afkodet kampgrafik på højst **32 MiB**. Hold profileringsdata under ignoreret `tools/perf/out/`.
7. **Dokumentation.** Opdatér status, faglige kontrakter, risici, testresultater og arbejdsnote. Hold rå spillerdata, legitimationsoplysninger, testoutput, arkiver og byggeprodukter ude af commits.
8. **Android.** Følg [Build and deploy](../technical/BUILD_AND_DEPLOY.md) og [Android signing](../technical/ANDROID_SIGNING.md). Byg en signeret opdatering med højere versionskode, samme `com.xariib.wyrdholt` og certifikat. Kontrollér versionsnummer, signatur, APK og checksum. Afprøv Menu → App updates med et disponibelt save. Brug kun den fjernbaserede Android-test på GitHub til automatiseret installation over tidligere stabil APK og genstart med bevaret karakter. **Start aldrig en emulator på ejerens pc.**
9. **Offentliggørelse.** Følg repositoryets aktuelle automatiske eller manuelle proces. Hold kandidat og stabil udgivelse adskilt. Ved manuel promovering bruges samme fysisk afprøvede APK og SHA-256. For de ti afsluttede arbejdspakker gjaldt den afgrænsede undtagelse øverst. Kontrollér [det stabile feed](https://github.com/xariib/Wyrdholt/releases/latest), den leverede APK, dens faktiske SHA-256 mod checksumfilen og den offentlige opdateringsvej i spillet før en opdatering omtales som tilgængelig. Angiv særskilt automatisk fjernbaseret Android-test, fysisk Android-test med Play Protect, browserkontrol og menneskelig spiltest.

## Arbejdsnoter

Tilføj en dateret note ved hver del og en opsamling efter hver fase. Medtag gennemført arbejde, ændret grafik, dokumenterede tests, åbne kontroller, balanceproblemer, beslutninger, commit eller build, udgivelsesstatus og næste konkrete handling. Angiv hvilke resultater der stadig kræver fysisk enhed eller menneskelig vurdering.

### 2027-01-01 · Fase 0 påbegyndt

Den lokale gennemgang ved `bca3bea` identificerede det eksisterende Today, Village, fire klassers udstyr, replay, Workshop og serverens journal som integrationspunkter. De seks skills og relevante kontrakter er gennemgået. De foreløbige regnestykker om Sparks, Waystones og Wyrdsteel skal efterprøves i isolerede spilforløb. Næste konkrete skridt er den visuelle Greenfields-sammenligning og dokumentation af kontrollerne. Ingen udgivelse eller ejervurdering følger af denne plan.

### 2027-01-02 · Greenfields og første UI-forbedring

[Grafikloggen](../art/ART_PROGRESS.md) og [den visuelle gennemgang](../art/VISUAL_AUDIT.md) beskriver Wet Pixels, PixelFX, Warrior, tre fjender, bevægelig mølle, træffere, kiste og den visuelle Starfall-prøve i Menu → Battle effects. Reduce motion gemmes lokalt. Samme udfald med og uden effekter. Ingen ændring i spilregler, gemte karakterer eller server. Efter en gennemgang af 42 visninger fik Forge en kortere liste med synligt materialebehov, pris og resultat. Næste UI-opgave er det eksisterende Today.

2.364 automatiske tests bestod. [Browserkontrollerne](../technical/TESTING.md#greenfields-reference) brugte disponible saves og fire mobilbredder. 54 fjender, 1.620 kampopstillinger og alle fire klassers greb blev gennemgået automatisk. Før/efter-billeder er forelagt ejeren. Vurdering, Android-kontroller og menneskelig spiltest står åbne.

[Elder-studiet](../reports/ELDER_STUDY.md) regner på 4.096 parrede seeds ved to deltagelsesgrader, otte tidshorisonter og 166 kombinationer af timere. Fuld deltagelse giver i median 144 dage til 440 Sparks fra erhvervelsen af tre økonomivåben. Tilbudsgarantien sikrer ikke ejerskab ved femte valg. Undersøg langsigtede omkostninger før implementering. Der er endnu ingen Elder-køb i spillet.

### 2027-01-02 · Android 156 og Today

Commit `195aec7` gav [kandidat 0.17.117 (156)](https://github.com/xariib/Wyrdholt/releases/tag/android-v0.17.117-156). [Signering og fjernbaseret Android-opgradering](https://github.com/xariib/Wyrdholt/actions/runs/53213567998) bestod fra stabil 153, inklusive download gennem spillet med testmetadata, installation og genstart med bevaret karakter. Hentet APK har samme SHA-256 som udgivelsens checksumfil, `f012687d5b92fe73979d97935dd01bd3931e8b8e0631c8eca5d67fbe63a446f1`. Automatisk promovering er slået fra. Stabil APK 0.17.114 (153) og dens checksumfil stemte overens. Ingen fysisk test eller menneskelig spiltest.

Efterfølgende [Today-ændringer](../reports/DAILY_ADVENTURES.md) genbruger den enkelte lokale pin og tillader tre uafhængige mål pr. klasse i valgt rækkefølge. Nye fund tæller brugbare kopier. Nærmeste ufuldstændige sæt tæller unikke pladser, og et tryk viser de manglende. Ingen ny belønning, betaling eller saveversion. Browserkontrollen af 144 scener pr. build dækkede ni regioner, fire bredder og fire slags møder. Største målte grafikforbrug var 19,01 MiB. Testen for møllevinger og 560 layoutprøver bestod.

### 2027-01-02 · Samlet kandidat 157

`0865bce` omfatter Greenfields, Forge og Today. [Android 0.17.118 (157)](https://github.com/xariib/Wyrdholt/releases/tag/android-v0.17.118-157) er signeret med samme certifikat og pakkenavn. APK på 32.284.519 bytes blev hentet og sammenholdt med den udgivne checksumfil. SHA-256 er `f227bafa60eccce8f21cdb16e903ffa52ceb2624bef1247b94ef279985761e18`.

- **Automatiske kontroller** omfattede 2.372 beståede tests i 118 filer, TypeScript, grafikkontrol, afgrænsning af game-core, produktionsbuild og kompatibilitet med WebView 97. Browseropdateringen bestod med disponibel karakter og testbro.
- **Fjernbaseret Android** bestod [opgraderingen fra stabil 153 til kandidat 157](https://github.com/xariib/Wyrdholt/actions/runs/53215032922) på GitHubs Android API 35. Testen brugte gemte kandidatmetadata, faktisk download gennem spillet, Androids installationsdialog og bevaret testkarakter efter genstart. Ingen lokal emulator.
- **Stabil kanal** serverede efter testen stadig 0.17.114 (153). APK og checksumfil hentet ad den offentlige vej matchede SHA-256 `f7c43186b377edcf8918fd650ca092da79d9c157fc1b2f49558002f79f0b4299`. Automatisk promovering er slået fra. Afprøv samme 157-APK over stabil 153 med Play Protect og en disponibel karakter på fysisk telefon før manuel promovering. Kontrollér derefter offentlig opdagelse, APK og checksum igen.
- **Browser** bestod Today med alle fire klasser ved 320, 360, 390 og 412 px samt kort landskab. Rettede 23 px rulning efter første sejr i øvekampen. Tre valgte mål, nye kopier, manglende sætdele, gratis øvekampe, enkeltudbetaling, ugekiste, genstart og døgnskift blev afprøvet. Begge Greenfields-prøver bestod igen. Ved to isolerede telefonprofiler og lokal engangsserver virkede cloud-gendannelse, inklusive offline-XP og afvisning af et forældet save. De 17 browserprøver af lagring og kontrollen af Forge-transaktioner bestod på første kandidat.
- **Ydelse** er beskrevet i [den visuelle gennemgang](../art/VISUAL_AUDIT.md#rendering-measurements). To parrede kørsler viste ingen entydig forskel i billedtider. Ingen af de fire kørsler tegnede kamp bag Gear.
- **Økonomi** er kun afprøvet i selvstændige modeller. [Waystones og Wyrdsteel](../reports/PATH_STUDY.md) samt [Elder-timere](../reports/ELDER_STUDY.md) har separate kontroller og scenarier med tydelige forudsætninger.
- **Næste trin** er ejerens visuelle vurdering før bred produktion, fysisk test af kandidat 157 og menneskelig spiltest. Fortsæt fase 1 med de kompakte kampopstillinger og målinger ved mange samtidige effekter. Bevar de nuværende priser som forsøg, til de kan vurderes sammen med sejrsrater og faktisk spilletid.

### 2. januar 2027 · Fra Greenfields til The Four Paths

- **Fase 1.** Små særtegnede brood-sprites giver plads omkring Matron i Darkwood og Wisp Fen. Seks nye PixelFX-kontakter til Mage, Ranger og Monk følger det viste træf. Testen omfatter reduceret bevægelse. World-art-review med 144 scener, ni regioner og fire bredder toppede ved 20.483.624 afkodede bytes. Nye positurer og de øvrige teksttunge skærme er stadig åbne.
- **Fase 2.** Challenges → Paths giver fire aktiviteter, alle fem permanente sværhedsgrader, 48 Journal-mål, et syvtrinskort med tre til syv kampe, to minibosser, 50 bølger og checkpoints, tre smedjer samt seks forbandelser. En elite åbner vadestedet. Tre forbandelser åbner andet kammer. HP følger forsøget. Stand giver 50 Mastery gange sværhedsgradens nummer fra første daglige checkpoint, og sidste bølge giver klassens Thornbound Ring. Første ejede kopi låses. Forge giver én daglig målrettet genstand og ét Wyrdsteel, derefter 10 % udstyrschance. Wallet viser seks aktive valutaer. Seks Shrine-grene virker fra næste kamp. Rester ved små XP- og Mastery-bonusser gemmes, så tidlige niveauer har værdi.
- **Balance.** En hel sejr giver ét kvalificeret rul, også efter dagens grundbelønning. Checkpoints og nederlag giver ingen rul. Global garanti ved 20, én ekstra procentpoint pr. valgt Vault-forbandelse og 5 Waystones første gang pr. sværhedsgrad og aktivitet er foreløbige valg. Wyrdsteel opspares til de planlagte opskrifter. På 100 seeds pr. klasse gennemførte alle den lette rute uden udstyr. Ruten uden hvil på niveau 1 var hårdere for Monk og Ranger. Daglig Mastery ændrer ingen igangværende Farm-kamp. Undersøg tidsforbrug, udstyrsmætning og flere builds på de to højeste niveauer.
- **Kompatibilitet.** Første vellykkede Path-handling aktiverer schema 13, Gear History og separat revision. Ældre saves ændres ikke ved læsning. Katalog 0.33 arkiverer Worldtree 0.32 med zoner og loot-tabeller. Gemte kampe genafspilles ud fra startbuild, seed og valgmuligheder. Realms version 23 er udrullet på den eksisterende adresse med samme database. Roden svarer med pathsVersion 1. Gentaget svar, forkert checksum, for tidlig sejr, manipuleret udbetaling og gendannelse på anden enhed er afprøvet med lokal SQLite.
- **Kontrol.** Alle 2.414 tests for denne ændring er grønne. Typekontrol, purity, grafikvalidering og Node-paritet bestod. tools/visual/four-paths-check.mjs kørte med disponible profiler, alle fire klasser og 320/360/390/412 px. Første kontrol fandt forkert højde og fanefordeling. Efter rettelse viste screenshots hele kampfeltet, og genindlæsning, Farm, alter, genvej, sejr, køb samt målrettet loot bestod. Se lokale artifacts/paths/screens og artifacts/phase1-fx. Ingen fysisk enhed eller menneskelig spiltest. Android og stabilt feed rapporteres særskilt.
- **Næste trin.** Integrér bibliotekets 15 forskningslinjer, 5 pladser, Dust, Today og serverkontrol. Den isolerede tidsmotor er afprøvet ved 100 forskellige intervalinddelinger fra en time til fem år. Genbesøg de resterende klasseanimationer og Wyrdsteel-forbrug med de tilhørende genstande.

### 2. januar 2027 · Android 0.17.120 (159) og bibliotekets første udgivelse

- **Four Paths** ved `03c8280`. [GitHub Actions](https://github.com/xariib/Wyrdholt/actions/runs/53223102865) gennemførte browserkontrol af opdateringsflowet, signering og fjerninstallation med genåbning af UpdateFixture. Hentet [APK og checksum](https://github.com/xariib/Wyrdholt/releases/tag/android-v0.17.120-159) matcher SHA-256 `04400c000e8a9ebdc12625a1e09f26e9e40f52285d1f529597dafbfe413dd6a6`. Stable gav stadig 0.17.114 (153) med korrekt checksum. Ingen fysisk enhed eller menneskelig spiltest.
- **Fase 3** åbner Menu → The Grand Library. En egen bogillustration med lys og 20 ikoner viser 15 aktive linjer på i alt 284 niveauer, op til fem pladser, pause, automatisk genstart, kø, reserve pr. plads, favoritter, historik, acceleration og projekter på Today. Tidlige niveauer tager fem minutter, de sidste højst 30 dage. Første niveau koster 25–100 Gold. Alle 12 boostpriser følger planen. Efter åbning af første plads giver Path-dagsbelønninger 2 Dust, Hunt/Rift 3, Unique-sejre 4 og Weekly Chest 5. Daily Chest tilføjes i fase 4.
- **Tid og save.** Schema 14 aktiveres ved første vellykkede forskningskommando. Ingen tvungen omskrivning. For hver overgang afregnes forskning før nyt kampudbytte. Samtidige projekter færdiggøres ved den gamle hastighed før nye priser beregnes. Betal køer i pladsorden og brug kun Dust-boost under aktiv forskning. Efter Farms loft fortsætter forskningen på det resterende tidsrum. Igangværende kamp bruger sit tidligere build. Forge betaler aktuel pris ved transaktionen. XP og Mastery summerer additive basispoint med Shrine før afrunding. Net Gold og forskningsforbrug vises særskilt ved hjemkomst. Realms version 24 svarer med libraryVersion 1.
- **Prøver.** 2.440 tests, herunder 100 opdelinger pr. tidshorisont op til 1.825 døgn, aktive kampe, pause, offline over loftet, servergenafspilning, genlevering og cloud-gendannelse. Maksimal kampforskning på alle klasser over 100 seeds samt loot og Forge-rabatter er afprøvet. tools/visual/library-check.mjs dækker 320, 360, 390 og 412 px i den integrerede app med disponible saves. Projektvælgeren på 320 px er komprimeret efter første billedkontrol. Se lokale artifacts/grand-library/screens. Hold øje med om billige hastighedsforbedringer dominerer og om Auto Research efterlader nok Gold til Forge. De lange flerårige forsøg afprøver tidsmotoren, ikke hele spiløkonomien.
- **Næste trin.** Fase 4 med 14-dages spor, Daily Chest, The Crucible, validerede ranglister og Elder Sparks. Stadig åbent er eksklusivt Wyrdsteel-forbrug og udestående visuelle ændringer fra fase 1.

### 2. januar 2027 · Android 0.17.121 (160) og konkurrencer

- **Grand Library** ved `7d43a2d`. [GitHub Actions](https://github.com/xariib/Wyrdholt/actions/runs/53224281745) bestod inklusive signering, kontrol af updater, installation over 153 og genindlæsning af UpdateFixture i den fjernbaserede Android-test. [Kandidat 160](https://github.com/xariib/Wyrdholt/releases/tag/android-v0.17.121-160) er hentet og kontrolleret mod checksumfilen. SHA-256 `d66186ad8276b27942dd4f56b4474b6a2855349417c5650e614f3bce59eb2bd2`. Den stabile kanal er fortsat på 153. Ingen lokal emulator, fysisk enhed eller menneskelig spiltest.
- **Fase 4.** Today viser Daily Chest, næste milepæl, Elder Sparks og den aktuelle ugerekord. Afhent 3 Daily Orders inden samme UTC-midnat. Uafhængige rul pr. karakter og dato giver 100 Gold, 2 Scrap, 50 % for 4 Dust, 20 % for 2 Waystones og 10 % for 2 Sparks. Døgn afgrænses efter afhentningstidspunkt, og uåbnede kister overføres ikke. 10 point pr. afhentet daglig ordre og 5 pr. daglig Path-belønning. Seks daglige ordrer i 14 dage giver 840 point. De fem udbetalinger ved 50/150/300/500/750 er automatiske og ender på 24. Eksisterende Seals og Weekly Chests er bevaret.
- **Konkurrence.** Fire lige tilgængelige klasser, fast level 7 og Mastery 4, ugentligt seed, midlertidige våben, 50 bølger og 16 valg. Ingen permanente bonusser. Mandag 00 UTC skifter uge. Samme placering ved lighed på alle tre kriterier. Serveren kontrollerer ugens valg og simulerer scoren, også for tidligere betalingsgivende forløb ved første cloud-link. Realms version 25 er udrullet. Globale, gensidige venne- og nuværende klanranglister er testet med disponible profiler. Fuld gennemførelse giver Keeper of the Flame og et tællende trofæ. Udestående er særskilt belønning for endelige topplaceringer.
- **Save og økonomi.** Schema 15 er opt-in ved første nye eventhandling. Nye dagsbetalinger har en særskilt kommandomarkør, så ældre kommandojournaler får samme udbytte under genafspilning. Gemte datoer, tidligere eventpoint, ugens bedste samt historiske valg binder belønningskilder til saldoen. Ingen direkte køb af Sparks. Ugeskift, forkert score, for tidlig uge, manipuleret valuta og gengangere er testet.
- **QA.** 2.462 tests bestod. Ved samme blandede strategi over 100 ugefrø nåede alle klasser mindst 25. Antal fulde sejre var 57 Warrior, 60 Monk, 44 Ranger og 43 Mage. Det viser forskelle i sværhedsgrad og er en anledning til at afprøve flere strategier. Daily Chest er prøvet på 512 seeds. Den integrerede browserprøve gav 6 Sparks ved bølge 24 og kun de 2 yderligere ved bølge 50. Gentagelse gav 0. Kontroller ved 320/360/390/412 px og 640×360 for Today. Se artifacts/crucible/screens og artifacts/event-rewards/screens. Today blev forkortet, og kompatibilitetskontrollen fangede en CSS-selector til nyere WebView som nu er fjernet.
- **Næste trin.** Køb, cooldowns, opgraderinger og loadouts til de ti permanente Elder Arms. Brug egne tidsankre og startbuild i simulationen, og lad Crucible beholde sit versionslåste regelsæt.

### 2027-01-02 · Elder Awakening og planlægger

- **The Crucible** ved `03a1636` har en [signeret kandidat 161](https://github.com/xariib/Wyrdholt/releases/tag/android-v0.17.122-161). SHA-256 `47021c6a613c0eb1f959bfcfc1e33207fe030110f775fabf4592062947dc5261` stemmer med den hentede fil. Stabil 153 er ligeledes hentet og kontrolleret.
- **Fase 5.** Menu → Elder Arms har ti automatiske våben, tre grene hver og individuel aktivering. Udbuddet beregnes ud fra karakterens seed, købsrækkefølge og en egen v1-sekvens, så genstart genskaber præcis samme tilbud. 1.000 seeds bestod garantien ved femte valg. Alle oplåsninger koster tilsammen 2.750 Sparks. Øvrige grene følger startpriser 5/10/15/20/30/40/55/75/95/120 med loft på 10 styrkeniveauer og 5–8 sekundære niveauer. Senere cooldowntrin og alle øvrige værdier er i `packages/game-core/src/elder/arms.ts`. Det er første balanceforslag. Slutspillets forhold mellem styrkekøb og fælles cooldown kræver flere målinger.
- **Simulation og save.** Schema 16 tilvælges ved første Elder-handling. Wallet kontrollerer optjente Sparks mod restsaldo og samtlige permanente køb. Genkald af et loadout nulstiller kun ændrede valg. Køb af cooldown og genaktivering starter en ny fuld periode. Et eksisterende kampsnapshot ændres aldrig. Timerne følger simuleret tid, også i pauser mellem kampe og under offline Farm indtil loftet. Uden aktivitet optjenes ingen timer. Paths låner øjebliksbilledet ved kampstart uden at flytte Farm. The Crucible beholder sine egne faste regler. Realms v26 er udrullet med `elderVersion:1`. Revisionskontrol og serverens journal sikrer én betaling ved tabt svar.
- **Kamp.** Efter eksisterende løbende skader og udløb følger samtidige Elder-modifikatorer, sidste Inferno-tick og direkte angreb før klassens angreb. Guardian bruges før klasseskjold og gemmer resten. Direkte Elder-træf udløser ikke nye klassetræf. Worldtree og Treasure starter på +50 % i 10 og 8 sekunder. Starfall forstærker kun den aktive bonusdel i seks sekunder. Worldtree påvirker XP og Mastery ved Adventure-sejre inklusive zonekister og Hunts. Treasure påvirker kun ordinære rul ved normale Adventure-trin.
- **Fase 6.** Sync viser 15 minutter med tid til første fælles aktivering, gentagelsesinterval og reel overlaptid. Ved fælles start og 60 s på alle tre falder første samtidige aktivering fra 900 til 60 s. Der er 84 s fuldt overlap i første kvarter. Køb af 14 trin for 440 Sparks, 3 → 17 minutters advarsel, genstart med forskudte timere, ingen fælles start samt alle seks efterfølgende fælles priser er verificeret. En plan valideres og betales samlet. Today viser opsparingsmålet.
- **QA.** 2.480 tests bestod, herunder alle par, tripler, ti samtidig, 100 seeds pr. klasse, gemt aktiv kamp, gentagen betaling, otte timers loft og 15 minutters Farm med forskellige trin. Første sammenligning ramte et nederlag, hvor den eksisterende offline-regel skifter automatisk til en lettere rute. Gentest med udstyr, der kan klare samme rute, gav fuld lighed. Typecheck, purity, grafik og webbuild bestod. Tre PixelFX-runder, ti originale segl, animeret alter, 22 Pixi-forløb inkl. reduceret visning og fire mobilbredder. Højeste afkodede kampgrafik i disse forløb var 14.008.024 bytes. Browserbilleder i artifacts/elder-arms/screens og artifacts/phase5-fx/overlays. Ingen fysisk Android-måling.
- **Næste trin.** Isoleret Build Lab med fire sammenligninger, anvend og gem ejet udstyr. Derefter forskning i de ti våben, uden automatisk ændring af købte cooldowns.

### 2027-01-02 · Build Lab og endelige ranglistebelønninger

- **Android.** [The Crucible 161](https://github.com/xariib/Wyrdholt/actions/runs/53225611663) bestod den fjernbaserede Android-opdatering oven på stabil 153 og genindlæste UpdateFixture. Elder Arms ved `0660054` er signeret som [kandidat 162](https://github.com/xariib/Wyrdholt/releases/tag/android-v0.17.123-162). Hentet SHA-256 `6d98d826ef06200463e18cf41fc4cd95a349a963f8bcddfcfc59f77137266ab5` matcher filen. Stabil 153 leverer `f7c43186b377edcf8918fd650ca092da79d9c157fc1b2f49558002f79f0b4299`.
- **Fase 4.** Global top tre låser titlerne Crown of Cinders, Silver Sentinel og Bronze Vanguard op i den efterfølgende uge. Tilsvarende pokal vises i Rankings. Kun et bekræftet resultat modtaget inden mandag kl. 00 UTC tæller til podiet. Serveren gemmer højst to ugeposter pr. konto uden at hente dem fra enhedens save. Lige resultater deler plads. Førstegangslink efter fristen kan ikke ændre forrige uges liste. Titel og pokal giver ingen økonomisk bonus.
- **Fase 6.** Åbn Build Lab via Gear, Challenges eller en plan fra Elder Arms. Sammenlign nuværende og planlagt klasse, udstyr, sæt, level, Mastery, skills, statpoint, Rift Art, aktive våben, fremtidige opgraderinger og kampforskning. Nye relikvier og runer følger i fase 12. Ét synligt forsøg med replay, 100 parrede enkeltkampe, 30 min Farm og 8 t offline ligger i egen Web Worker på kopier. Kun brugerens efterfølgende Apply Build og Save Build kan ændre en figur. Den eksisterende serverjournal validerer ejerskab og aktiv klasse igen. Save bevarer navnet på den valgte plads og ændrer ikke det aktive build. Ingen skemaændring.
- **Balance.** Farm bruger almindelige nederlagsregler, så en svag figur kan stoppe tidligt. Offline tillader spillets almindelige skift til lettere områder. Resultatet viser den faktiske spilletid og eventuelle skift til lettere områder i detaljerne. Der gives ingen første-gangsgenstande. Forskning er låst på valgte niveauer. Laboratoriet ændrer aldrig den rigtige figurs seed. Samme tal i seed-feltet bruges på begge builds og ved gentagelse.
- **Browser.** tools/visual/build-lab-check.mjs og crucible-honors-check.mjs brugte disponible figurer og lokal autoritet. Gemte profiler var identiske før og efter forsøg uden Apply eller Save. Kontrollerede aktivt skift, lagerplads 2, genindlæsning, fremtidige builds og alle fire mobilbredder. Rettet beskæring ved 320 px, for stort ikon i navigation og utydelig faktisk Farm-tid. Wet Pixels-vægt med PixelFX, ikoner og spriteark fylder samlet 127.488 bytes afkodet. Se artifacts/build-lab/screens og artifacts/crucible/honors. Ingen fysisk spiltest.
- **Kontrol.** Alle 2.489 tests samt typekontrol, purity, grafik og webbuild bestod. Efter sidste justering blev de fire bredder gentestet. Realms v27 er udrullet og svarer med `labVersion:1`. Næste trin er 30 grene til Elder Arms, Synergy Codex og The Buried Forge.

### 2027-01-02 · Fase 7 · Synergy Codex og våbenforskning

- **Android.** [Elder Arms 162](https://github.com/xariib/Wyrdholt/actions/runs/53227159982) installeret oven på 153 i fjernprøven. UpdateFixture er genindlæst. [Build Lab 163](https://github.com/xariib/Wyrdholt/releases/tag/android-v0.17.124-163) ved `2652010` er signeret, hentet og kontrolleret. SHA-256 `edf97969a0e4915c87041194cf05ade8bea9b0f82fc67d7cd58ee766511bb3f8`. Stabil kanal stadig 153.
- **Forskning.** 30 nye femtrinsprojekter, 45 linjer i alt. Efter oplåsning af våbnet bruges de samme pladser, Gold-reserver, køer og offline-afregning som ved de første 15 projekter. Seks timer, et døgn, tre, syv og 14 døgn er grundtiderne. Pris fra 5.000–15.000 Gold med multiplikator 1, 2, 4, 8, 16. Overløb ved fuld varighed konverteres til styrke på Inferno, Guardian, Winter og Bloodreaver. Købt cooldown ændres aldrig. Et gemt kampur beholder sine oprindelige værdier, selv når et projekt afsluttes midt i kampen.
- **Formidling.** Elder Arms → Synergy Codex viser seks kombinationer med en ledetråd, indtil de nødvendige våben er ejet. Kernen beregner fælles aktivering og overlaptid ved fælles start samt den præcise aktive økonomibonus. Test hver kombination og den anbefalede forskningsgren i Build Lab. Originalt illustreret manuskript, otte lysbilleder og 30 projektsymboler fylder 261.120 afkodede bytes. Låste våben kan kun prøves i laboratoriet.
- **Save og server.** Schema 17 ved første våbenforskning. Samlet kontrol af ejerskab, betaling og historik. Kampversion 0.4.8 fastholder forskningsniveauerne i replays. Realms v28 med `studyVersion:1` er udrullet og kontrolleret. Duplikeret startkvittering har samme resultat, og en gammel klient kan ikke starte et nyt våbenprojekt.
- **Balance.** Kør `node --import tsx tools/sim/elder-research.mjs`. Ved fem finansierede pladser, alle våben ejet, uden acceleration eller rabat koster de 150 niveauer 7.796.500 Gold og 757,5 pladsdage. Med fem parallelle serier er der gennemført 5, 15, 40, 95, 150, 150, 150 og 150 niveauer efter 1, 7, 30, 90, 180, 365, 730 og 1.825 dage. Det er en isoleret model. Den medregner ikke ventetid på våben og Gold. 2.400 isolerede Worldtree 20-kampe med level 40, Mastery 25 og ti basisvåben. Med komplet Legendary-udstyr vandt alle fire klasser 100/100 ved hvert af de tre forskningsniveauer. Ved kun våben, bryst og hoved vandt ingen uden forskning. Ved maksimal forskning vandt Warrior 97, Mage 85, Ranger 24 og Monk 0. Afprøv flere builds omkring 120 sekunders grænsen før ændringer.
- **QA.** 2.498 tests bestod, inklusive samtidige effekter, alle par og tripler, 10 aktive våben, genindlæsning og offline/live over en forskningsafslutning. Typekontrol, purity, art og webbuild bestod. tools/visual/synergy-check.mjs verificerede alle fire klasser og fire bredder to gange. På 320 px flyttede vi prøveknappen op over forklaringen. Se artifacts/codex/screens. Ingen fysisk Android- eller menneskelig spiltest. Næste trin er The Buried Forge og otte Legendary Encounters.

### 2027-01-02 · Fase 8 · The Buried Forge

- **Android.** [Build Lab 163](https://github.com/xariib/Wyrdholt/actions/runs/53228161230) bestod den fjernbaserede Android-opdatering oven på 153. UpdateFixture er genindlæst. Synergy Codex ved `9410bf9` er signeret som [kandidat 164](https://github.com/xariib/Wyrdholt/releases/tag/android-v0.17.125-164). Hentet SHA-256 `9652c1b2671e85255271049cc24ba63ed0fc05959811f558a095b5c49a7f25e8` matcher filen. Stabil 153 leverer fortsat samme APK.
- **Adgang og kamp.** Challenges → Paths viser Branns ledetråd. Greenfields skal være gennemført to gange, og de tre værksteder skal være vundet. Tavern og Beacons viser spor. De to ruter Flooded Sluice og Charcoal Rise har ti kampe hver, og hvert vundet trin giver et permanent checkpoint. Forsøg starter med fuldt HP og bruger samme seed på trinnet ved genforsøg. Det koster intet. Farm fortsætter. The Hollow Smith har et kraftigt tredje slag. Ved halv HP udløses enten Quench med fire sekunders ekstra rustning eller Flash fire med to sekunders varsel. Branns historie fortsætter i fem afsnit. Første sejr giver The Hart Lantern og en synlig ændring ved smedjen. Begge sejre giver epilogen. Ingen almindelig loot eller Sparks.
- **Holdbarhed.** Skema 18 tilvælges ved indgang. Frosset startbuild, rute og versionsmærket kamp gemmes med Paths-revisionen. Realms v29 svarer med `delveVersion:1`. Servertesten hentede en aktiv kamp, afviste afslutning ét ms for tidligt og accepterede kun én gevinst ved samme netværksanmodning. Gamle figurer behøver ikke have åbnet Elder Arms eller Special Events.
- **Visuel kontrol.** Fire originale fjender med 16 billeder hver, en animeret smedje, rutekort og lanterne. Bossens HUD viste først et forkert tidspunkt fra et andet møde. Rettet til korrekt navngivning, aktivering, nedtælling og overlap med Hammer blow. Fire mobilbredder og to ekstra formationer ved 320 px er gennemgået i tools/visual/buried-forge-check.mjs og artifacts/paths/buried/screens.
- **Test og balance.** 2.507 tests og typekontrol, purity, grafik og webbuild bestod. 32.000 simuleringer, 100 seeds pr. klasse og udstyrsgruppe. Ved level 11, Mastery 7 og Rare-udstyr klarede alle begge ruter på alle 100 seeds. Ved level 9 med Rare vandt Monk 48 % mod Quench og 100 % mod Flash fire. Den anden rute er et reelt alternativ. Næste trin er otte Legendary Encounters med offlinekø, derefter Living Bestiary.

### 2027-01-02 · Fase 8 · Legendary Encounters

- **Spil og grafik.** Otte håndtegnede scener med to valg hver, 16 journalafslutninger, genvej i Today og en permanent side under Menu. Hver blok på otte fund rummer alle otte i sin egen seedede rækkefølge. Spilleren vælger 1.000–2.100 Gold eller 12–26 Forge Scrap. Ingen Sparks.
- **Tid og save.** Schema 19 starter ved første afregnede Adventure- eller Farm-kamp med de nye regler, inklusive nederlag og offlinekampe. Ingen optjening i hvileperioder eller parallelle sideaktiviteter. Tidligere optjening efterbetales ikke. Hver tolvte kamptime med op til to timers forskydning i begge retninger giver intervaller på 8–16 timer. Kun kamptid og ét tegn pr. beslutning gemmes. Køen beregnes efter genstart, og første valg kræver det aktuelle indeks. Realms v30 validerer worldVersion 1 og journalens worldRules pr. tidsinterval. Ældre intervaller bevarer deres regler.
- **Test.** 100 seeds ved otte tidshorisonter op til 1.825 døgn, kamp i korte og lange trin, offlinegrænse, ældre journaler, kø, gendannelse, manipuleret betaling og gentagelse af mistet svar. 2.508 af 2.511 tests bestod i første gennemløb. De to testfiler med tre fejl brugte ældre klientmarkører. Alle 11 tests i filerne bestod efter opdatering. Typecheck, purity, grafik og webbuild bestod. tools/visual/legends-check.mjs åbnede alle otte fund på fire klasser ved 320/360/390/412 px og afprøvede dobbelttryk. Billeder i artifacts/legends/screens. Næste fase er Living Bestiary.
- **Android.** Hentet [The Buried Forge 165](https://github.com/xariib/Wyrdholt/releases/tag/android-v0.17.126-165) har SHA-256 `e7dd806001f5837a829a9ae53e608c6ee6b3e0fbb4f9a560011dbeed9c5947f1`, svarende til checksumfilen. [Kandidat 164](https://github.com/xariib/Wyrdholt/actions/runs/53229062395) blev installeret i første fjernprøve, men genåbning af UpdateFixture fik timeout. Nyt forsøg er bestilt på samme binærfil. Stabil kanal serverer fortsat 153. Ingen fysisk Android-test eller menneskelig spiltest.

### 2027-01-02 · Fase 9 · Living Bestiary, Monster Research og Class Research

- **Save og cloud.** Schema 20 med worldVersion 2 fra Realms v31. Tidligere journaldele afvikles med deres egne regler. Første nye kamp eller klasseprojekt overfører dokumenterede sejre fra gennemførte regioner og senest vundne Unique. Normale drab og varianter starter fra nul, da historikken ikke beviser deres antal. Hvert faktisk nedlagt mål tæller ved afregning. Ingen kreditering ved genafspilning eller fra Build Lab. Tærskler for boss og Unique er 1/3/10/25/50/100. Serverprøve dækker gamle og nye tidsintervaller i samme batch, genforsøg, gendannelse, ukendt fjende og afvisning af ældre regler.
- **Forskning.** 33 illustrerede projekter med fem trin, også i Build Lab. Klasseprojekt ved Mastery 1/5/10/15/20/25. Regionstudier giver 2 % ekstra stage Gold pr. niveau med rest i hundrededele, ingen bonus på andre kilder. Fuld lokal forskning øger samlede variantchancer med 50 % relativt. I 100.000 forsøg gik antallet fra 3.910 til 5.822. Albino går fra 0,10 % til 0,15 %. Ved nuværende priser tjener studier i Ashen Mountains, Greenfields og Worldtree sig ind efter ca. 103, 295 og 461 gennemførsler uden øvrige bonusser.
- **Balance.** To lærte klassers og ni regioners 105 trin koster 2.095.600 Gold og 192,875 forskningsdøgn på én plads inden hastighed og rabatter. 3.600 isolerede kampe. Ved Worldtree 20, level 40, Mastery 25, Legendary-udstyr og seks fulde grundprojekter vandt alle klasser 100/100. Fuld klasseforskning øgede DPS med 12,6 % Warrior, 9,4 % Mage, 20,6 % Ranger og 13,1 % Monk. Hold øje med Rangers forspring. Uden de seks grundprojekter vandt kun Mage og Monk i den prøve.
- **Visuel kontrol.** tools/visual/living-bestiary-check.mjs, field-studies-check.mjs og monster-variants-check.mjs afprøvede fire klasser og fire mobilbredder. Alle fem varianter fik egen palette og mærke. Flyttede mærker væk fra slime-silhuetten i galleriet og fra heltens HP i kamp. Største målte mængde afkodet kampgrafik var 12.745.304 byte. Skærmbilleder i artifacts/paths/field-guide/screens, artifacts/field-studies/screens og tools/smoke/out/monster-variants.
- **Android.** [164](https://github.com/xariib/Wyrdholt/actions/runs/53229062395) og [165](https://github.com/xariib/Wyrdholt/actions/runs/53231277356) bestod hver især en ny fjernprøve fra stabil 153 med samme APK og bevaret UpdateFixture. Første forsøg havde timeout ved aflæsning efter installation. Ved 165 forbedrede vi logning og genforsøg ved en blokeret UI-dump inden for samme tidsfrist. Fysisk test og menneskelig spiltest udestår. Næste fase er The Ancient Forge.
- **Automatisk kontrol.** 2.526/2.526 tests i 143 filer bestod sammen med typekontrol, purity, grafik og webbuild. Offlineafregning og 126 genindlæsninger gav samme kampe, Gold, loot, kø og Bestiary som den samlede simulation.

### 2027-01-02 · Fase 10 · The Ancient Forge

- **Indhold og udstyr.** Katalog 0.34 tilføjer 104 klassespecifikke design. Hvert af de fire sæt har seks pladser, bonusser ved to, fire og seks dele og evne for fuldt sæt. Oathbreaker, Starweaver, Moonpiercer og Hands of Eternity har individuelle mekanikker og silhuetter med klassens eksisterende kampbevægelser. Den oprindelige Thornbound Ring bevarer sin effekt og tæller i sættet. Dawncoil er den selvstændige ring. Se Gear → Forge eller Challenges → Paths. Today viser manglende pladser i det nærmeste ufuldstændige sæt. Encyclopedia viser kilden.
- **Betaling.** 10 Wyrdsteel trækker en manglende købsdel i valgt sæt til aktiv klasse. 25 vælger selv. En spiller der kun ønsker et helt sæt kan derfor nøjes med seks tilfældige køb. 60 køber klassevåben, 80 Dawncoil, 40 permanent Aurora som kan slås fra. 100 opgraderer én Legendary- eller Mythic-kopi med 15 % ekstra positive basisværdier afrundet og mindst +1. Samme kopi og modifikationer, højst én gang og aldrig på aktivt båret kamputstyr midt i et slag. Betalte og opgraderede kopier kan ikke fusioneres eller ophugges. Tre sokler får anvendelse i fase 12.
- **Save og økonomi.** Schema 21. Forbrug genberegnes fra beskyttede dele, validerede tilfældige køb og kosmetik. Realms v32 understøtter ancientVersion 1. Testet manglende kvittering, gentagelse, manipulation og cloud-gendannelse. Gamle 0.33-replays bruger det eksisterende katalog. Ældre kampdata og Crucible må ikke få nye sæteffekter. Build Lab kan afprøve et helt sæt og Awakening pr. plads uden betaling.
- **Balance.** 8.000 kampe mod Worldtree 20 med fire klasser, fulde sæt, 2+4-blandinger og kombinationer med klassevåben og ring. Molten Legacy fik justeret Cinder Shell efter 0/9/0/100 sejre pr. 100 med Warrior/Mage/Ranger/Monk. Alle fire klarede en ny kontrol med 100/100 sejre med fuldt sæt. Blandede sæt kan stadig mangle overlevelse.
- **Grafik og brugerflade.** 30 nye gearikoner, fem emaljemærker, fire sætsegl, animeret smedje og våbenglød. Kontrol af køb, dobbelttryk, genåbning, låse, 5/6-dele, opgradering og Lab på 320/360/390/412 med tools/visual/ancient-forge-check.mjs. Fjernede overlappende segl og dublerede tal. tools/visual/aurora-check.mjs viste klassevåben med glød på alle fire helte og op til 14.120.072 byte afkodet kampgrafik. Billeder i artifacts/paths/ancient-ui/screens og tools/smoke/out/aurora. Lokalt overblik i artifacts/Wyrdholt.html.
- **Android.** [Legendary Encounters 166](https://github.com/xariib/Wyrdholt/actions/runs/53231054376) er signeret som 0.17.127 med SHA-256 `36d367e31576121c5aa61130d5afe1dce23a50a3012e2f402711b7c369e28ed3`. Den hentede fil, checksum og fjerninstallation over 153 med bevaret UpdateFixture er verificeret. Ingen fysisk Android-test eller menneskelig spiltest. Næste fase er udvidede skjulte ruter, Journal og Challenge Research.
- **Regressioner.** Første suite fandt 13 fejl ved katalogudvidelsen. Rettede sættællinger, kildeindeks, mærker og gamle testfigurer som direkte tildelte købsbeskyttet gear. Der er nu 1.324 aktive design. 2.547/2.547 tests i 145 filer, typekontrol, purity, grafik og webbuild bestod derefter. Mobile browserprøver bestod også efter den visuelle rettelse og med 100 kampes forhåndsvisning pr. klasse i Build Lab.

### 2027-01-02 · Fase 11 · Challenge Journal og skjulte ruter

- **Aktiviteter.** Fem permanente sværhedsgrader og Wyrdsteel-rater fra fase 2 er fortsat gældende. The Silk Hollow, The Black Rampart, The Crucible Pit og The Mirror Cell åbner ved henholdsvis sejr via vadestedet, bølge 25, alle tre værksteder og tre forbandelser. Den sidste kræver mindst fire forbandelser ved indgang. Needle Widow, Gaolkeeper, Ashbinder og Red Reflection har hver sin mekanik, belysning, mærke og rum. Første skjulte sejr giver 5 ekstra Waystones. Hver skjult sejr giver 100 Gold × sværhedstrin. Alle 48 eksisterende mål får eget spor, præcis fremdrift og 500 Gold én gang, også for tidligere optjente mål.
- **Research og Lab.** Ni projekter med fem niveauer efter en sejr i relevant aktivitet eller bølge 5 i The Last Stand. I Build Lab kan man under Region prøve sidste kamp i alle fire aktiviteter, sætte sværhedsgrad og vælge skjult rute, vogter, værksted eller forbandelser. Én kamp eller 100 forsøg ved fuldt liv uden rutevelsignelser. Ingen reelle præmier, journalmål eller checkpointændringer.
- **Save og betaling.** Schema 22 ved nye projekter, afhentning eller skjult indgang. Ét bit pr. mål i fast rækkefølge. Realms v33 med challengeVersion 1. Serverprøve for genforsøg, gendannet aktiv Ashbinder og tidligt indsendt resultat. Enheden kontrollerer sluttiden igen, hvis en timer vågner tidligt. Ved tilvalg og fjerde forbandelse rulles til belønning og adgang.
- **Balance.** I 16.000 isolerede slutkampe vandt ingen med den testede Legendary-opsætning i Mythic Mirror Cell med seks forbandelser. I fulde ruter med overført HP og maks. forskning, Shrine og Awakened Tempo vandt alle klasser 100/100 med fire forbandelser. Med seks klarede Mage og Monk 0/100 med Tempo, men 100/100 med Thornbound eller Crimson Pact. Afprøvede separat Thornbound i 1.600 fulde skjulte Mythic-forløb, 23.200 kampe. Alle klasser vandt 100/100 i hver aktivitet. Slut-HP i Vault var 52/45/45/37 % i rækkefølgen Warrior, Mage, Ranger, Monk. Andre tre ruter endte ved fuldt liv. Undersøg for nemt slutspil ved udvikling af flere effekter.
- **Browser.** tools/visual/challenge-journal-check.mjs og artifacts/paths/journal-ui/screens dækker alle fire klasser ved 320/360/390/412, dobbeltafhentning, genstart, registrerede kampe, skjulte vogtere, 48 mål, forskning og isolerede Lab-prøver. Rettede for bredt ikon i Lab og gav mere plads til knappen ved 320. Næste fase er Ancient Relics og Runewords.
- **Android.** Living Bestiary `a6534e2` blev [0.17.129 (168)](https://github.com/xariib/Wyrdholt/actions/runs/53231958230). SHA-256 `c3e81ac3a5987693abf7a1120b5c84dee0a57ced3999122b29b82a08c8c57e83` og fjerninstallation over 153 inklusive genåbning af UpdateFixture er verificeret. Ingen fysisk Android- eller menneskelig spiltest. Stabil kanal serverer fortsat 153.
- **Automatisk kontrol.** Alle 2.562 tests i 148 filer bestod. Typekontrol, purity, grafik og webbuild bestod også. Den sidste browserkørsel målte fuld synlighed af adgangsknappen og korrekt bossmateriale ved fire bredder.

### 2027-01-02 · Fase 12 · Ancient Relics og Runestones

- **Spil.** Gear og Challenges åbner Runes & Relics. Otte relikvier til 150 Waystones hver, ét aktivt pr. klasse. Kompas købes en gang for 25 og målretter næste fund. Ét kort ad gangen til 15 og 50.000 Gold med en af de åbne aktiviteter som mål. Første efterfølgende sejr gør skatten klar. Hver gruppe på otte kort giver alle runer en gang. Ved tre komplette sæt stopper kortsalget. Man kan flytte sten gratis. En kopi med sten er låst mod ophugning og fusion. Tre forskellige i vilkårlig rækkefølge på en Awakened-kopi kan udløse et af 12 ord. Hvert ord udløses højst én gang pr. build. Encyclopedia husker fund. Fremtidige valg kan afprøves i Build Lab.
- **Balance.** L40, M25, Legendary, ét Awakened hovedstykke uden studier mod Worldtree 20. I 100 forsøg pr. klasse med seed 82517 vandt ingen uden relikvier, alle vandt alt med det oprindelige Bloodfang eller Moonstone alene. Reducerede de gentagne effekter fra 15 og 10 % til 3 og 2 % af angreb, Hunger fra 5 til 1 % og dæmpede Cinder Veil, Dusk Feast og Black Sun. Nye sejre for Warrior/Mage/Ranger/Monk med Bloodfang var 17/100/0/100 og med Moonstone 0/100/0/100. Bør følges op med forskelligt udstyr til Ranger og Warrior. Beholdt levedygtige builds fra fase 10 og 11.
- **Sikkerhed.** Skema 23 ved første køb. Fastlåsning ved kampstart, valideret replay og serverjournal for kopier, materialer og kort. Gendannelse efter mistet svar og gentaget betaling testet. Realms v34 og efter balancejustering v35 med relicVersion 1. Ingen frigivet klient i mellemtiden.
- **Kontrol.** Alle 2.572 tests i 150 filer bestod. Efter balanceændring bestod 10 målrettede kerne- og serverprøver. tools/visual/runestones-check.mjs og rune-lab-check.mjs på alle fire klasser ved 320/360/390/412 med isolerede saves. Rettede rulning til ord og ledetråde samt fjernede text-wrap af hensyn til WebView 97. Phoenix Feather fik tydeligere vingefang ved heltens bryst. tools/visual/lore-fx-check.mjs registrerede redning ved 1 HP, 9.878.408 afkodede byte og ingen effekt ved reduceret visning. Næste fase er landsbyudbygning.
- **Android.** [0.17.130 (169)](https://github.com/xariib/Wyrdholt/actions/runs/53233097728) fra 58d2276 med SHA-256 8c612958f542d29a7d665150dbd505bccebc90eac84c95e767de55904219cdf8 og [0.17.131 (170)](https://github.com/xariib/Wyrdholt/actions/runs/53234354968) fra 562265a med 87ad9353494b65b86aa33fc2b060d1ab58a400ccc78f3bdc1c591ac92cb259d5 er begge verificeret mod udgivet checksum og fjerninstalleret over 153 med bevaret UpdateFixture. Stabil kanal serverer 153. Fysisk test og menneskelig spiltest afventer.

### 2027-01-02 · Fase 13 · Landsby, markeder og flere studier

- **Town.** Fem bygninger fra grundtrin til femte udbygning koster præcis 36 mio. Gold. Blacksmith øger Forge Scrap i tilbud, Marketplace sænker priser, Tavern forbedrer udbyttet af nye ekspeditioner, Cartographer forkorter ruten og Shrine sænker prisen. Pr. gennemført hovedregion stiger grundpriserne med 25 procentpoint før rabatter. Ingen adgang til sjældne valutaer via Gold. Fire tilbud hver dag og to ekstra fra fredag 00.00 til mandag 00.00 UTC. Separat dagligt seed med klasserelevant normalt gear og Forge Scrap. Solgte pladser er fælles for klasserne. Uændret tilbud kræver samme klasse, adgang til gear og pris. Køb valideres igen før betaling.
- **Forsyninger.** 2.500 Gold ved start, 100 nye sejre giver 40 Forge Scrap. Krav og belønning fastlåses ved køb. Kun én aktiv ekspedition. Ingen gratis gentagelse eller medregning af sejre før købet. Ved femte byggetrin er kravet 50. Offline Farm tæller.
- **Ledsagere.** 12 animerede ledsagere med hver otte håndtegnede billeder og en købspris på 75 Waystones. Skift mellem dem og tidligere Lantern Spirits uden tab af ejerskab. Alle tolv gav identisk offline-afregning. Ingen kampbonus.
- **Library.** 17 flere projekter, heraf 11 relevante for Build Lab. I alt 104 linjer med 729 niveauer. Nye linjer har fem trin på 1, 4, 16, 48 og 120 timer. 424.700 Gold ved fuld pris for de nye trin. Undersøgelse med 11.200 Lab-kampe fandt for stærkt gentaget skjold fra Ward Weaving. Ved femte trin giver det nu 5 % HP som startskjold og 1,25 % af angreb hver ottende træffer. L40/M25 Legendary uden anden forskning, maks. nye studier, Worldtree 20 endte med 8/31/9/29 % HP for Warrior/Mage/Ranger/Monk mod tidligere 65/100/58/96 %. Alle fire vandt 100/100.
- **Save.** Skema 24 ved første landsbykøb eller nyt forskningsvalg. Realms v36 med townVersion 1. Prøvede forfalsket pris, gentaget betaling, tabt svar, gendannet salg og ledsager i den lokale autoritet. 400 uafhængige figurer ved weekendens grænser. Kontrollerede genindlæsning og udbygning efter køb.
- **Visuel kontrol.** Wet Pixels i tools/art/wharf.py, companions.py og market.py. tools/visual/town-check.mjs og field-studies-check.mjs ved 320/360/390/412, samt companions-check.mjs med Frost Owl og Ember Wolf i bosskamp ved 390 og 320. Rettede prisplacering for lange navne. Testede 46, 48, 52 og 54 Scrap i forskellige ekspeditioner. Næste fase er verdensbegivenheder og de otte øvrige hemmelige regioner.
- **Regression.** 2.585 tests i 153 filer bestod. Typekontrol, purity, grafik og webbuild til WebView 97 bestod. [0.17.132 (171)](https://github.com/xariib/Wyrdholt/actions/runs/53235947362) fra 9ce8422 er verificeret mod SHA-256 feed4356cd2fbe6210cd5bbc14699de9bae4e584b652d97fa070cfa3a6018d56. Stabil 153 er uændret. Fjernprøve af 171 kører.

### 2027-01-02 · Fase 14 · The Forgotten Paths og World Events

- **Historie.** Otte nye hemmelige regioner efter The Buried Forge. I alt 90 steder med to gennemløb hver. Rejs manuelt efter regional historie og en rute i forrige kapitel. Se krav, spor, souvenirs og historie i Tavern, Beacons, Paths og Village. 24 nye fjendetyper med 384 tegnede billeder, otte kampmiljøer, otte dobbelte rutekort og otte landsbyfund. Separate angrebsvarsler, auraer og projektilankre.
- **Verden.** Seks temaer skifter hver 14. dag ved samme UTC-grænser som de eksisterende Special Events. Verden har sin egen cyklus, ingen ekstra valutakilde. I Adventure får forreste fjende en særlig titel, farver og et mærke hver femte kamp og ellers med 20 % chance på separat seed. Bestiary-varianter har forrang. Vejr og lys i kamp og landsby, tryk på det nye vævede banner i Village for detaljer. Animationerne kører højst otte opdateringer pr. sekund og står stille ved begrænset bevægelse. World Events er kosmetiske. En grænse kan ikke ændre en kamps stats, tid eller belønning.
- **Balance.** 6.400 bosskampe på 100 seeds pr. klasse, region og rute med L40/M25 Mythic Tempo uden øvrige bonusser gav 0 sejre for Monk i finalen. Efter justering af skade pr. sekund fra 60,60 til 55,75 i The First Root vandt alle klasser alle gentagelser ved en ny prøve med samme 6.400 kampe. Slut-HP på de to ruter mod The Architect var i snit 30/28 % Warrior, 78/72 % Mage, 16/12 % Monk og 39/32 % Ranger. Slutspillet ved flere maksimerede systemer er stadig til den nemme side.
- **Teknik.** Skema 25 ved første nye rute. Realms v37 med forgottenVersion 1. Serverprøver med gamle og nye ruter, for tidlig afslutning, genindlæsning af aktiv kamp og gentagen betaling. tools/visual/forgotten-check.mjs ved alle fire bredder, alle otte nye bosser, historier og trofæer. tools/visual/world-events-check.mjs viste alle seks årstider i kamp og i byen, højst 9.396.696 afkodede byte i det valgte Greenfields-scenarie. Fjernede en tvetydig vending om et vindue i Nessa-historien, som purity-kontrollen læste som adgang til en browserglobal. Næste fase er Elder Ascension og Mythic Transformations.
- **Android.** [0.17.132 (171)](https://github.com/xariib/Wyrdholt/actions/runs/53235947362) og [0.17.133 (172)](https://github.com/xariib/Wyrdholt/actions/runs/53236887077) bestod installation over 153 og genindlæsning af UpdateFixture i den automatiske Android-prøve. APK 172 fra 8cf46ab svarer til udgivet SHA-256 c7c97efb352f1e6c5eb43ce272c3d278e00b458579905e5824f5c166de609b69. Ingen fysisk enhed, menneskelig spiltest eller ændring af stabil kanal.
- **Regression.** 2.592 tests i 155 filer, typekontrol, purity, grafik og webbuild bestod. Ny mobilprøve efter de otte bossvarsler og vejr på VillageMap bestod ved alle fire bredder.

### 2027-01-02 · Fase 15 · Elder Ascension og Mythic Transformations

- **Regler.** Elder Arms → Ascend åbner for rangkøb ved alle ti ejede. Hver af de fem rækker koster 100, 150, 225, 325 og 450 Elder Sparks pr. våben. Mekanikkerne i packages/game-core/src/elder/ascension.ts er Golden Bough, Star Gate, Skybreaker, Thunderclap, Umbra Mantle, Funeral Pyre, Thornwall, Diamond Dust, Red Tithe og Pack Leader. Ingen ændring af købte cooldowns eller nye Sparks-kilder. Synergy Codex og Build Lab viser effekterne og kan afprøve fremtidige niveauer. 100 kampe bruger samme starttimere. Brug en Farm-periode til sammenhængende forløb.
- **Udseende.** Ancient Forge → Mythic. Bær mindst tre Mythic- eller Awakened-kopier på aktiv klasse og køb Suncrest, Starmantle, Leafwing eller Votive Silk for 40 Wyrdsteel. Kosmetisk valg gemmes pr. klasse, kan slås fra og til gratis og beholdes ved udstyrsskift. Alle fire afprøvet med og uden våben, ved manglende adgang, dobbelttryk og genindlæsning.
- **Save.** Skema 26 ved de nye permanente valg. Realms v38 med ascensionVersion 1. Saldo, køb og låse genberegnes ved synkronisering. Begge serverprøver for idempotent retry, gammel klient og gendannelse bestod. Økonomi i aktive kampe bruger starttidspunktets build.
- **Fem år.** tools/sim/ascension-study.mjs, 100 seeds ved dag 1/7/30/90/180/365/730/1.825 med seks ordrer og kiste dagligt samt Crucible 25 ugentligt. Ca. 92,96 Sparks/md., femårsmedian 5.577. Økonomi først giver den ønskede trio dag 113 og 60 s dag 260. Medianen af forskellen er 144 dage. Alle ti våben dag 1.044 og 35 s efter fem år uden Ascension. Bredde først giver alle dag 901, første Ascension dag 933 og 21 rangkøb efter fem år. Storm først giver alle dag 1.515, første Ascension dag 1.548 og fire rangkøb. Med alle grene er listeprisen 38.680 Sparks, ca. 34,7 år. Bevar målet om den første synkronisering og følg særskilt spilleres lyst til specialisering. Maksimering af alt er ikke et realistisk femårsmål.
- **Balance.** 3.200 slutkampe med fire klasser inklusive 100 seeds med maksimal forskning, alle ti våben og seks Awakened Mythic Tempo-dele. Ved fuld styrke vandt alle med fuldt HP og typisk 16–17 sekunders kamptid. Ved straksaktivering faldt tiden til 4–8 s. Senere udfordringer bør teste både modstand mod hurtig skade og længere kampe uden at svække almindelige builds eller skabe flere kilder til Sparks.
- **Visuel kontrol.** tools/visual/ascension-check.mjs og ancient-forge-check.mjs på alle fire klasser og fire bredder. Forkortede overskriften, gjorde plads til Lab-genvejen på 320 px og tilføjede korrekt forklaring af timere. elder-fx-check.mjs --ascension afprøvede individuelle effekter, samtidig aktivering, genindlæsning, blandede niveauer og reducerede effekter. Browseren målte højst 15.745.316 afkodede byte i de blandede prøver. Dette er ingen måling af fysisk frame pacing.
- **Regression og Android.** 2.609 tests i 157 filer samt typekontrol, purity, grafik og webbuild bestod. [0.17.134 (173)](https://github.com/xariib/Wyrdholt/actions/runs/53238099988) fra 647eafb har verificeret SHA-256 c5ce2fcea05912d629fd1327877182003d647217af16e3c2340cf42779f202b6 og bestod fjerninstallation over 153 med UpdateFixture. Fortsæt arbejdet med bevægelsesnøgler, visuelle effekter og små skærme i fase 1 før sidste kvalitetskontrol. Fysisk test og menneskelig spiltest afventer.

### 2027-01-02 · Fase 1 efter fase 15 · Kampstillinger, belønningsanimationer og Today

- **Bevægelse.** Wet Pixels i tools/art/guard.py eksporterer Monks nye underarm og håndpositioner til guardCels.ts. Mage fører staven op og frem, og Ranger trækker til kinden før slippet. Vi bygger oven på de oprindelige kroppe, farver, tøjlag og otte stillinger. Under nærkontakt er knytnæven og det ubevæbnede slag foran modstanderens silhuet. Støvet følger jorden, også når helten trækker sig tilbage. PixelFX i tools/art/combat-pulses.mjs tilføjer tegn for blokering, heling, livsdræn, ild, gift og støv. Bevægelses- og effektvalg ændrer udelukkende visningen.
- **Kampprøve.** combat-pulses-check.mjs i en disponibel browser ved 320 px med kontrollerede hændelser målte højst 20.144.200 byte afkodet kampgrafik, ca. 19,2 MiB. Vi inspicerede de renderede billeder med næver, stav, bue, armbrøst og kampstav. attack-readability-check.mjs --armory omfattede 20 våben, 276 greb, alle otte billeder, tre samtidige fjender og reduceret visning. Den gamle kontrol af præcis ni våben overså at flere design har samme greb. Testen sammenholder nu alle design med kataloget og sikrer fortsat alle ni grebstyper.
- **Første cloudforbindelse.** Ved første import kontrollerer serveren nu den tidligst mulige optjening af Daily Orders, kister, eventpoint og forskning. Delvise bølger og den eksisterende tolerance på 60 s tæller med. Forskning regnes med højeste opnåede hastighed og uafbrudt ×4 på alle pladser, så lovlige offlineforløb kan indlæses. Vi afstemmer Aether Dust fra kister præcist før første forskningsplads. Ældre saves har ingen fuld historik over acceleration og andre kilder efter dette tidspunkt. Der kan vi kontrollere sandsynligheden af forløbet og afstemme nye handlinger ved genafspilning. Intet nyt saveformat, ingen ændring i priser, gevinster eller kampens tid.
- **Android fra fase 15.** [0.17.135 (174)](https://github.com/xariib/Wyrdholt/actions/runs/53239037542) fra ac8e346 har verificeret SHA-256 acb7199b9e004b2eb73854113ec2eed9963aef92125ab47462f22478ec0ea697. Den fjernbaserede Android-prøve installerede kandidaten over 153 og genindlæste UpdateFixture. Stabil kanal serverede fortsat 153.
- **Today og belønninger.** Alle tre ordrer, to kister, fem projekter, event, Paths, Crucible, Legendary Encounter, tre personlige mål og sættets fremskridt er synlige i samme 320 × 568-visning. På den korte telefon ligger øvekampen under folden. Alle fire Paths er synlige over navigationen. today-paths-check.mjs og progress-seals-check.mjs bestod ved 320, 360, 390 og 412 px. daily-check.mjs dækkede desuden indløsning, fælles ordrer, ugepræmie og genindlæsning. Animerede PixelFX-segl til level-up og forskning blev kontrolleret i både statisk og animeret tilstand.
- **Kold start.** I et billede med fremspolet ur var helten stadig en lille reservefigur. CombatView begynder nu at indlæse krop og udstyr samtidig med Pixi-modulet og venter højst 220 ms på grafikken alene. Spillets ur påvirkes ikke. cold-hero-check.mjs med almindelig billedafvikling viste nul midlertidige billeder i fire kolde starter, en pr. klasse. Ved bevidst tilbageholdelse af grafik viste testen en reservefigur i tre billeder og derefter den normale Monk. Dette er observerede målinger i browseren.
- **Kvalitet.** 2.614 tests i 158 filer, typekontrol, purity, grafik og webbuild bestod. Efter ændring af indlæsning og ringe bestod også mobilens TypeScript, webbuild med WebView 97-kontrol, check:art og en ny prøve af begge belønningsanimationer. Realms v39 er i drift med uændret databasemodel, og statuskontrollen returnerede alle 14 versionsfelter inklusive worldVersion 2.
- **Udstyr.** gear-skins-check.mjs afslørede at Thornbound Ring havde samme gråtoneikon på alle fire klasser. Den nye håndtegnede fatning har perler til Monk, stjerner til Mage, nittede økseblade til Warrior og torne til Ranger. Ved gentagelse bestod testen af fire forskellige silhuetter, 101 dragter, 1.919 billeder og 26.856 kontroller af udstyrets placering. Blandt 1.492 kombinationer af klasse og genstand fandt den ingen dubletter, afskårne dele, løse dele eller dækkede øjne. Både de nye ringe og 36 dragter fordelt på tre specialiseringer er inspiceret visuelt.
- **Afgrænsning.** Bevar den eksisterende grundstil indtil ejerens vurdering af Greenfields. En senere samlet vurdering af hver ældre skærm, genstand, fjende, miljøanimation og overgang på telefon er fortsat åben. Der er leveret spilbare dele i fase 0–15. Det erstatter hverken fysiske kontroller eller menneskelig spiltest af balance og læsbarhed. Næste tekniske kontrol er den samlede kandidats signatur, opdateringssti, afkodede grafik og billedtider.
- **Omklædning.** Alle fire klasser bestod udstyrsskift midt i Farm. Portræt, hovedfelt og kampfigur fulgtes ad efter kampen og ved genindlæsning. Genopbygning af de otte portræt- og tomgangsbilleder gav identiske filer. Grafikregisteret blev kontrolleret igen.

### 2027-01-02 · Samlet kontrol efter 7c18638

- **Animationer og udstyr.** Den lange kørsel af attack-readability-check.mjs på dette commit bestod alle 432 våben, 4.008 greb med og uden handsker, kontaktdybde i kampe mod én og tre fjender samt PixiJS-afspilning. Ingen afklipning, gentagne angrebsbilleder eller overlap ved ansigt. Gennemgå motionen sammen med de otte nøglebilleder. Det lokale galleri under `artifacts/Wyrdholt.html` samler 44 visninger, bevægelseseksempler og en sammenligning af tre opsparingsstrategier. Det er lokalt testmateriale og ligger uden for Git.

#### Hvad kan en aktiv spiller have råd til?

Isoleret prøve med 100 seeds, seks ordrer og én kiste hver dag, Crucible til og med kamp 25 ugentligt. De tre strategier bruger de samme indtægter. Målepunkterne viser medianen for optjente Sparks, gennemsnittet af antal våben og medianen af det fælles tidsinterval for strategien økonomi først.

| Dag | Sparks i alt | Våben ved økonomi først | Våben ved bredde først | Våben ved Stormcaller først | Fælles interval ved økonomi først |
|---:|---:|---:|---:|---:|---:|
| 1 | 10 | 1 | 1 | 1 | Trio mangler |
| 7 | 19 | 1 | 1 | 1 | Trio mangler |
| 30 | 96 | 2,19 | 2,19 | 1,74 | Trio mangler |
| 90 | 275 | 3,91 | 4 | 2,41 | Trio mangler |
| 180 | 544 | 4,57 | 5 | 2,58 | 900 s |
| 365 | 1.122 | 6,07 | 7 | 2,68 | 60 s |
| 730 | 2.234 | 8 | 9 | 4,79 | 60 s |
| 1.825 | 5.577 | 10 | 10 | 10 | 35 s |

Efter seks måneder er der typisk nok til den første gruppe af tre økonomivåben. Den næste opsparing til 440 Sparks er stadig i gang. Den store forskel efter to år ligger i fordelingen af investeringerne. Følg senere op med faktiske spilleres aktivitetsniveau og resultater i Crucible. Prøven antager et fast resultat hver uge og kan derfor overvurdere de første ugers indtjening.

#### Browserens billedtider

tools/perf/combat-profile.mjs på lokal QA-build, samme seed 17 i Greenfields, 360 × 640, enhedsskala 2, softwaregrafik, seks gange CPU-begrænsning, 12 s pr. klasse efter opvarmning. 95-percentilen angiver hvilken grænse 95 % af målingerne lå under.

| Klasse | Tegnetid p95 | Afstand mellem billedkald p95 | Pauser over 50 ms | Højeste afkodede grafik | Tegninger bag Gear |
|---|---:|---:|---:|---:|---:|
| Monk | 20,8 ms | 55,3 ms | 19 | 8.437.904 byte | 0 |
| Mage | 21,8 ms | 49,9 ms | 18 | 8.713.040 byte | 0 |
| Warrior | 15,5 ms | 37,8 ms | 6 | 7.411.880 byte | 0 |
| Ranger | 17,6 ms | 41,8 ms | 11 | 8.321.424 byte | 0 |

De tungere effektprøver ovenfor har også plads under 32 MiB. Undersøg især Monk og Mage på en fysisk telefon. Denne korte prøve med kunstig CPU-begrænsning giver hverken et løfte om 60 billeder i sekundet eller en måling af varme og batteriforbrug.

#### Kandidat 175 og menuens plads på en telefon

[0.17.136 (175)](https://github.com/xariib/Wyrdholt/actions/runs/53241571367) fra 7c18638 bestod 2.614 tests lokalt og i GitHub Actions, webkontrol af opdateringsforløbet, signatur, pakkenavn og versionskontrol. Den hentede fil på 34.278.169 byte matchede SHA-256 c0673dada7e5573de689982394a2a0fbd006154411cd1f6d708127ea425573f8. Den fjernbaserede Android-prøve installerede kandidaten via spillet med på forhånd indlæste versionsdata over 153 og genindlæste UpdateFixture. Seneste stabile APK var stadig 153 med SHA-256 f7c43186b377edcf8918fd650ca092da79d9c157fc1b2f49558002f79f0b4299. Ingen fysisk Android-prøve eller menneskelig spiltest.

- **Opdagelse.** mobile-review.mjs gennemgik 105 skærmbilleder i syv formater inklusive 320 × 568, 412 × 915 og liggende 640 × 360. Den disponible figur har 2.574 kopier af udstyr. Vi udelod særskilte køb med regnskab, som ikke kan tilføjes i dubletter. De automatiske mål bestod. Ved visuel kontrol af den korte telefon viste menuen de samme to billeder to gange, og Encyclopedia krævede rulning.
- **Rettelse i fase 1.** Menuen har nu fire tydeligt forskellige steder i to rækker med egne udsnit af Wyrdholts bibliotek, Elder-sal, mølledam og Village. Flammen, portalen og ildfluerne bruger de eksisterende pixelanimationer og følger valget om reduceret bevægelse. Et ventende event har sit eget mærke og antal med tilgængeligt navn. Ingen påvirkning af simulation, køb eller lagring.
- **Efterprøve.** legends-check.mjs klarede otte hændelser og deres belønninger med alle fire klasser. Både hovedindgange og Encyclopedia kan nu ses uden rulning på 320 × 568 med en figur uden fastgjort genstand. Inspicerede også 360, 390 og 412 px. Den nye prøve kontrollerer animationernes antal, om hele knappen er inde i visningen, og om teksten kan være der. Fjernede en CSS-egenskab, som var for ny til understøttede Android WebViews. Galleriet har nu også før- og efterbilleder af menuen.

### 2027-01-02 · Samtidig autolagring og bosskamp

- **Kandidat 176.** [0.17.137 (176)](https://github.com/xariib/Wyrdholt/actions/runs/53242850287) fra 361a18c har den nye menu. Den hentede fil matchede SHA-256 4d643181a2f06b8596a5c317fc31f8f91175b25f9ab9add45b835d21278ee185. Alle 105 skærmkontroller bestod igen efter reduktionen af menuens højde.
- **Fund.** På 412 × 915 px med 2.574 udstyrskopier viste et af de gennemgåede billeder en fejlbesked efter start af Ashen King. En reproducerbar test standsede autolagringen under skrivning af den midlertidige fil og satte starten af kamp 1 i kø. Før rettelsen udløste den ældre handling advarslen `Save failed (stale-commit).`, selv om filen var verificeret, og den nye handling kunne gemme ovenpå. Testen påviste ingen tab af data.
- **Rettelse.** Behold den tidligere kvittering til kalderen. Undlad kun den gamle advarsel ved overtagelse på samme aktive profil og samme skrivbare lagergeneration. Den nye handling meddeler stadig selv sit resultat. Ingen ændring af SaveGuard, server, transaktionskø, saveformat, priser, simuleret tid eller kampudfald. Skærmtesten kontrollerer nu også for advarsler om fejlslagen lagring.
- **Efterprøve.** 144 målrettede tests i session-boss.test.ts og session-saveguard.test.ts bestod. Prøven læser Ashen Kings aktive kamp fra hovedfilen med netop ét forsøg. Fejl ved tilbagelæsning og tab af lagergeneration giver fortsat advarsler. `npm run parity` bestod på Node, Bun, Chromium og WebKit med identiske resultater i de 39 fælles prøver og de supplerende replaykontroller.

### 2027-01-02 · Samlet kandidat 177 · ac90a32

- **Indhold.** Kandidaten samler ændringer fra fase 0–15, inklusive menuen i 361a18c og rettelsen af den forældede advarsel i ac90a32. Versionskode 176 blev også installeret fra 153 og genåbnede UpdateFixture i den automatiske Android-prøve. [Prøvevejledningen](../playtests/MASTER_ROADMAP_DA.md) adskiller fysisk installation fra menneskelig vurdering. Brug 177 til begge, så begge rettelser er med.
- **Automatiske kontroller.** 2.615 tests i 158 filer lokalt. Samme antal tests bestod i [udgivelsesjobbet](https://github.com/xariib/Wyrdholt/actions/runs/53243592840). Android-projektets test og build samt verifikation af eksisterende signeringscertifikat, pakkenavn `com.xariib.wyrdholt`, versionsnavn og kode bestod. Updaterens browserprøve kontrollerede opstart, afbrudt netværk, genstart med påkrævet opdatering, åbning efter installation og bevaret figur ved overdragelse.
- **Browser.** Efter rettelsen bestod de 105 skærmkontroller igen med den nye kontrol for gemmeadvarsler. På det gennemgåede 412 × 915-billede er belønningen synlig under Ashen King. De to dele af test:save:web blev kørt mod en isoleret QA-mappe. Alle fem C3-forløb bestod, inklusive beskyttede kopier, smedning, genforsøg og genindlæsning efter en bevidst læsefejl.
- **Lagring.** De 17 integrationsprøver omfatter bl.a. afvisning af beskadigede og ikke-understøttede saves uden overskrivning, offlinebosser, sæsonskift og en bevidst IndexedDB-skrivefejl. Den første prøve af en forsinket omdøbning læste to gyldige snapshots med 13 ms mellemrum. Et periodisk autosave kunne nå at skrive lige inden testens baggrundshændelse. Testen standser nu browseruret og afventer den forrige skriver, inden den forsinker filoperationen. Den kræver fortsat samme profil og byte for byte samme gemte fil.
- **Filkontrol.** Den hentede [APK](https://github.com/xariib/Wyrdholt/releases/tag/android-v0.17.138-177) er 34.279.141 byte. SHA-256 stemmer overens med både udgivelsens metadata og checksumfilen. Stabile `latest` leverede fortsat 153 ved kontrol af versionskode, APK og checksum.
- **Gentagelse.** Begge gennemløb af de 17 prøver med den isolerede omdøbning bestod, også ved kontrol af de præcise byte, afvisning af skrivefejl og indlæsning efter genstart. Den samlede TypeScript-kontrol bestod igen.
- **DevTools.** Chrome 159 ved 360 × 640 i det almindelige spillerbuild med en ny figur. I første femsekunders optagelse var 95-percentilen for afstand mellem billedkald 99,7 ms. Gentagelse med `npm run check:devtools -- --compare-trace` gav 19,7 ms før optagelse, 96,8 ms under og 20,0 ms efter. Optagelse alene påvirker resultatet markant her. Ingen konsolfejl. Tallene er adskilt fra prøverne med begrænset CPU og skal efterprøves på telefon.
- **Fjerninstallation.** I [første forsøg](https://github.com/xariib/Wyrdholt/actions/runs/53243592840) var APK 177 installeret, men efter tryk på Open stod Android på startskærmen. Testen kunne ikke bekræfte UpdateFixture og fejlede med rette. Der var ingen registrerede WebView- eller kørselsfejl. Open havde topkoordinat 215 mod 834 på 174, 175 og 176, sandsynligvis en bevægelig dialog. Testværktøjet kræver nu samme pakke, tekst og placering i to på hinanden følgende aflæsninger af installationsknapperne. Ingen ændring af timeout, APK eller kravet om genindlæsning. Fire isolerede prøver af flyttet knap, forkert pakke, forsvundet dialog og almindelige knapper bestod med simulerede skærmdata. Kør dem med `python -B tools/deploy/test_android_update.py`. Lagringsprøven bestod også en ekstra gang i en frisk browser.
- **Android-resultat for præcis 177.** [Gentagelsen med det gamle testværktøj](https://github.com/xariib/Wyrdholt/actions/runs/53244772539) nåede Open, men hverken aflæsning af UI eller ADB-log svarede inden fristen. Årsagen kan ikke bestemmes fra dette forsøg. [Prøven med værktøjet fra d6f88fb](https://github.com/xariib/Wyrdholt/actions/runs/53244914622) bestod på GitHubs disponible Android API 35. Begge forsøg brugte samme APK og 153 som udgangspunkt. I det beståede forsøg oprettede spillet UpdateFixture i 153, brugte forudindlæste versionsoplysninger om kandidaten, hentede og kontrollerede den rigtige APK, installerede den, åbnede den fra installationsdialogen og genindlæste figuren. APK 177 blev ikke genbygget mellem forsøgene.
- **Status og næste trin.** Kandidat 177 er afprøvet i browser og ved fjerninstallation. Den er ikke tilbudt som obligatorisk opdatering. Play Protect, fysisk opdatering over 153, varme og længerevarende ydelse samt menneskelig spiltest og vurdering af den visuelle reference står åbne. Ingen lokal emulator er anvendt. Der er fortsat konkrete åbne grafik- og UI-opgaver i fase 1. Se toppen af dokumentet, før der træffes beslutning om stabil distribution eller yderligere udskiftning af eksisterende grafik.

### 2027-01-02 · Stabil Android-udgivelse 0.17.138 (177)

- **Udgivelse.** Efter ejerens udtrykkelige godkendelse af en engangsundtagelse blev den eksisterende signerede [APK 177](https://github.com/xariib/Wyrdholt/releases/tag/android-v0.17.138-177) gjort stabil uden genbygning. Der blev ikke attesteret en fysisk prøve. Automatisk distribution og arbejdsgange er uændrede.
- **Offentlig kontrol.** Spillets [stabile feed](https://api.github.com/repos/xariib/Wyrdholt/releases/latest) returnerede `android-v0.17.138-177` som offentlig stabil version. Download fra feedets to adresser stemte med GitHubs SHA-256-værdier, og checksumfilen matchede APK'en på 34.279.141 byte. GitHubs generelle `latest/download` henviste kortvarigt til 153. Ved ny kontrol pegede begge omdirigeringer på 177, og APK og checksum blev hentet og verificeret på ny.
- **Fjerninstallation efter udgivelse.** [Android API 35 på GitHub](https://github.com/xariib/Wyrdholt/actions/runs/53274100034) bestod. Testen oprettede UpdateFixture i 153. Spillet fandt 177 via det offentlige feed ved *Check for updates*, hentede opdateringen og åbnede Androids installationsdialog. Efter *Update* og *Open* indlæste spillet samme figur i 177. Der blev ikke anvendt forudindlæste versionsoplysninger. Fysisk telefon med Play Protect og menneskelig spiltest står åbne.

### 2027-01-02 · Ny kontrol før arbejdspakke 1

- Udgangspunktet er en ren main på 932819b og stabil Android 177. De 17 ekstra projekter i fase 13 er også med i den samlede optælling. Kroppen af kataloget indeholder stadig de oprindelige arbejdsnavne. Brug spillets RESEARCH_IDS og general-research.test.ts til den leverede optælling.
- Forskning på Warrior kan blive hængende i en plan efter valg af Monk. Simulationskernen afviser korrekt den ugyldige kombination. Ret editoren. Sync Timeline bruger aktuelt 900 sekunder. Daily Chest kræver særskilt afhentning.
- Wet Pixels 0.3.0 med Pillow 13 og PixelFX-kontaktarket for fire/torch fungerer lokalt. Produktion i Chrome 159 ved 360 × 640 gav p95 på 19,1 / 70,7 / 19,7 ms før, under og efter DevTools-optagelse. Ingen konsolfejl. Ingen telefon tilgængelig. Ingen lokal emulator.

### 2027-01-02 · Arbejdspakke 1–2 · Build Lab, daglig kiste, Crucible og Greenfields

- **Build Lab.** Fejl før ændring med Warrior, Bleeding Edge, skift til Monk og seed 42, reproduceret ved 320 × 568. Klasseskift og lavere Mastery fjerner kun ugyldige projekter i den lokale plan. Detaljerne viser faktisk antal aktiveringer, inklusive våben uden aktiveringer, og forskelle i tal eller procentpoint. Afprøv også gemte og planlagte builds ved ændring af regler.
- **Sync.** 3 og 15 minutter samt 1 og 8 timer. Tælleren medtager en fælles aktivering præcis ved slutningen, mens virketiden slutter samme øjeblik. 90/60/100 s giver 32 fælles starter og 186 s virketid på 8 timer. Overlap er efterprøvet mod 128 korte simuleringer med millisekundtrin. Genstart i Lab skal respektere den valgte gruppe. I den isolerede prøve skal Starfall beholde 38 s, når kun Worldtree og Treasure Rift genstartes. Et sådant forsøg kan ikke anvendes som et gratis køb.
- **Daily Chest.** Tre aktive færdige Daily Orders er nok. Allerede indløste ordrer tæller resten af UTC-døgnet. Manglende indløsninger vælges efter nærmeste udløb og vises inden åbning. Én lokal gemning af ordrer og kiste, eksisterende kommandoer i journalen og samme afregning på server. Ordrer bevarer deres frist og kan stadig hentes enkeltvis. Kontrollér dobbelttryk, overfyldt saldo, skrivefejl, ugeskift, midnat og gensendelse efter tabt svar. Ingen ændring af saveformat, serverprotokol eller sandsynligheder.
- **The Crucible.** Fem kosmetiske mærker på bølge 30, 35, 40, 45 og 50. Spillet viser det højeste på ugens rangliste ud fra den verificerede score. Hverken prisen for et våben eller loftet på otte Sparks pr. uge ændres. 12 kernetests bestod. Efter tidsudløb ved tryk på Rankings under parallel browserbelastning bestod den udvidede lokale serverprøve ved fire bredder med en aktuel deltager og sidste uges vinder. Ingen forlænget timeout. Se grafikloggen for Wet Pixels og PixelFX.
- **Greenfields.** Wet Pixels-eksport af 45 fjendebilleder og flere lag fra møllen matcher udgivelsen. PixelFX-kontrollen bestod. Den oprindelige prøve på Stage 5 ventede forgæves på en standardtekstur, når der var en eventvariant. Med variantens præcise atlasnøgle bestod testen ved 320/360/390/412 px, med våbenkontakt, mølle, Starfall-forhåndsvisning, genstart og styresystemets bevægelsesvalg. På Stage 20, seed 14, registrerede den rigtige kamp Elder Root, kritisk træffer og samme sjældne genstand ved fulde og reducerede effekter. 11.821.608 byte målt ved fuld effekt. Separat opstillet Pixi-prøve med vildsvin og elite ved 340/1.500 ms gav otte resultater og højst 12.947.040 byte. Kun figurerne og animationerne i denne prøve er kontrollerede, det viste HUD stammer fra den disponible startfigur.
- **Efterprøve.** En 320 × 568-prøve fangede sidste kurve under navigationen. Mindre 16 px-symboler på korte Sync-skærme bevarer 44 px knapper. Alle fem Sync-prøver, inklusive videregivelse af præcist udvalg ved genstart, bestod. Lab og Daily Chest bestod ved fire bredder. Første samlede kørsel gav 2.626 beståede tests i 160 filer. Den efterfølgende ekstra regression for de valgte timere fejlede før ændringen og bestod bagefter sammen med de 13 øvrige prøver i de to berørte filer. Typekontrol, purity, grafikregister, webbuild og opdatering i browser bestod. Første replaykørsel manglede Bun i kommandostien. Med den lokale Bun og Playwright-mappen med de installerede versioner bestod Node, Bun, Chromium og WebKit med identiske resultater.

### 2027-01-02 · Arbejdspakke 1–2 · Android 182

- [Bygning, signatur og fjernprøve](https://github.com/xariib/Wyrdholt/actions/runs/53290481042) for `b0e584a`. Alle 2.627 tests i 160 filer bestod i den signerede arbejdsgang. Første fjerninstallation brugte versionsoplysninger om kandidaten og hentede den signerede APK. Efter genstart var UpdateFixture bevaret.
- Ejeren havde godkendt undtagelsen for disse arbejdspakker. `android-v0.17.143-182` blev gjort stabil efter fjernprøven og kontrol af APK, checksum og kildecommit. Projektets almindelige udgivelsesindstillinger er uændrede. Begge filer fra det offentlige API og begge stabile downloadadresser blev hentet og kontrolleret. APK SHA-256 `fde8f8273c0e53546d13a578da1ac69fa02e6ad20d01404a3353cc4a672de77b`.
- [Ny Android-fjernprøve via det offentlige spilfeed](https://github.com/xariib/Wyrdholt/actions/runs/53291585817) fandt opdateringen direkte i spillet, opgraderede fra `android-v0.17.138-177` og indlæste samme disponible figur. Ingen fysisk enhed, Play Protect-vurdering eller menneskelig spiltest.

### 2027-01-02 · Arbejdspakke 3 · Klassevåben og dragter

- Warrior, Monk, Ranger og Mage har hver sin serie af otte stillinger for Oathbreaker, Hands of Eternity, Moonpiercer og Starweaver. Beklædning, dragtnåle, hovedpryd og kappe følger figurens bevægelse. Mythic har et særskilt indlæg. Se de konkrete kilder og genskabelseskommandoer i [grafikloggen](../art/ART_PROGRESS.md).
- Markeder og samling bruger 52 ikoner fra de syv kollektioner. Spillefiguren kan bære syv forskellige portrætrammer. Den første udgave slog rammerne op i den forkerte mappe. Efter rettelse består en skærmbilledkontrol af alle hjørnemotiver ved alle fire bredder, både afmontering, genmontering og genindlæsning. Sejrsgnister og ånd følger nu også spillets valg af reduceret bevægelse.
- 9 nye tests i to filer, typekontrol, kontrol af grafikken og genskabelse af Wet Pixels-tegninger bestod. 432 våben, 4.008 greb samt ekstra afspilning med de fire klassevåben og 48 greb. Den første kontrol af samtlige holdninger genbrugte almindelige armstillinger til tre særlige greb. Med særskilt mellemlagring af de korrekte kropsstillinger er 26.856 udstyrskontakter og 1.492 kombinationer uden fejl. Se [visuel QA](../art/VISUAL_AUDIT.md). Ingen nye simulationstider, belønninger, ændring af gemte data eller krav om ny server.
- Den samlede browserprøve bestod med 101 dragter og 1.919 billeder. Tomme hænder, en kølagt krone, korrekt skift efter afsluttet kamp og genindlæsning blev afprøvet i alle fire klasser. Næste pakke omfatter ni områder med egne miljøbevægelser, monstre og bosser.

### 2027-01-02 · Arbejdspakke 4–5 · Regioner og aktiviteter

- **Kampagne.** Ni områder fik hver sin animerede plante, lyskilde eller vanddetalje, mere naturlig tåge og vejrkontakt. 27 regionale udgaver har udvidede silhuetter og egen optakt, kontakt, reaktion og fald. Det er én almindelig fjende, én elite og én boss fra hvert område. De øvrige almindelige fjender beholder deres eksisterende grundtegninger. Mølle, horisont og kampbane fra den godkendte Greenfields-reference er bevaret.
- **The Four Paths.** En bro, en borg, en ambolt, en ovn, et støberi og et runehvælv er aktive i spillet og i Build Lab. Syv originale udstyrsvarianter til vogterne. De fire skjulte kamre bevarer deres egne vogtere og materialer. Ingen ændrede kampregler, frø, priser, belønninger eller gemte kampe.
- **Kontrol.** Se [metoder, afvigelser og målinger](../art/VISUAL_AUDIT.md). 144 scener før og efter, 36 miljøprøver, 108 angrebsprøver, 560 størrelsesprøver, 1.620 kampopstillinger og 22 ruteprøver. Den højeste registrerede værdi i de målrettede angrebsprøver var 23,65 MiB af 32 MiB i Chromium Canvas. Testen af Matrons følge førte til en rettelse af farverne på de små edderkopper. Genskabelse af tegninger, validering af 627 aktiver, grafikregister, otte nye enhedstests, TypeScript, de fire klasser i Paths og Build Lab bestod. Ved pres på computerens hukommelse fik en side timeout under indlæsning. Den genkørte prøve bestod uden længere frist. Kør de tunge browserprøver enkeltvis.
- **Næste pakke.** Kortlægningen af tekst og trykflader ved 320 × 568 peger især på opslagsværket, markedet, Synergy Codex og startskærmene i Paths. Afprøv også manglende effekter på særlige træffere, dødsfald og reduceret visning.

### 2027-01-02 · Arbejdspakke 3 · Android 183 · Første installation og kontrol af stabile filer

- APK SHA-256 `ea57f10053cf423bd2eedd6104a77156491db0cefef13d301419d1451883d918`.

- 2.636 tests i 162 filer bestod i [den signerede arbejdsgang](https://github.com/xariib/Wyrdholt/actions/runs/53292157104). Første fjernprøve stoppede i Pixel Launcher før oprettelse af figuren. Ved anden kørsel installerede Android 183 oven på 182 og genåbnede UpdateFixture. Først derefter blev den samme kandidat udgivet. SHA-256 og den signerede APK fra begge offentlige downloadadresser stemmer overens.
- [Efterkontrollen](https://github.com/xariib/Wyrdholt/actions/runs/53293865584) stoppede første gang ved opstart af det eksterne Android-miljø. Anden prøve fandt 183 via det offentlige spilfeed, installerede den over 182 og indlæste UpdateFixture igen. Ingen fysisk eller menneskelig prøve.

### 2027-01-02 · Arbejdspakke 4–5 · Android 184

- [Bygning, signatur og fjernprøve](https://github.com/xariib/Wyrdholt/actions/runs/53294214570) for `47c15a5`. Alle 2.644 tests på tværs af 163 filer bestod. Første fjerninstallation brugte versionsoplysninger om kandidaten og hentede den signerede APK. Efter genstart var UpdateFixture bevaret.
- Ejeren havde godkendt undtagelsen for disse arbejdspakker. `android-v0.17.145-184` blev gjort stabil efter fjernprøven og kontrol af APK, checksum og kildecommit. Projektets almindelige udgivelsesindstillinger er uændrede. Begge filer fra det offentlige API og begge stabile downloadadresser blev hentet og kontrolleret. APK SHA-256 `5a628e6ab73f55c095dab96c86e1fb4476e32b8d94ac3dd6a500a5d367aec214`.
- [Ny Android-fjernprøve via det offentlige spilfeed](https://github.com/xariib/Wyrdholt/actions/runs/53295297016) fandt opdateringen direkte i spillet, opgraderede fra `android-v0.17.144-183` og indlæste samme disponible figur. Ingen fysisk enhed, Play Protect-vurdering eller menneskelig spiltest.

### 2027-01-02 · Arbejdspakke 6 · Kampeffekter og skærme

- Gennemgik 51 telefonvisninger i rækkefølge efter tekstmængde. Samlede kategorier, regionsvalg og søgning i Encyclopedia. Fire komplette kort i Bestiary og Gear ved 320 × 568. Runewords viser alle 12 illustrationer og en ledetråd. Markedet i Seasons skelner mellem 52 ejede kosmetiske valg, tilbud og det aktive valg. Listen-handlingen i det korte forløb ligger nu ved y = 314. Synergy Codex har samlet de tre våben, timing, laboratorieknap og tre detailfaner inden for skærmen.
- Vault viser alle seks forbandelser, indgang og præcis belønning sammen. Tidligere lå Enter ved y = 599 og nederste navigation begyndte ved y = 512. Spilkernen beregner forhåndsvisning inkl. dag, første sejr, hemmeligt kammer og Wyrdsteel-garanti uden at rulle et fund. Shrine viser alle seks valg. Ingen ændrede priser eller udfald.
- Fem nye PixelFX-forløb for lyn, splitpil, hammer, ild og død. Reduceret blink er begrænset til 16 %. 20 reaktionsprøver, seks eksisterende pulser og 500 kampforløb. Højeste belastning i reaktionsprøven var 23.754.872 byte. Se [grafiklog](../art/ART_PROGRESS.md) og [visuel gennemgang](../art/VISUAL_AUDIT.md).
- Browser ved 320/360/390/412 med disponible saves. Codex, Ascension, Paths, Bestiary, Runewords, Journal, Market, Regalia, Village og Builds gennemført. Udstyrstesten brugte først et gammelt katalogtal og en udgået Forge-overskrift. Den sammenholder nu de aktive definitioner og åbner den rigtige dialog med materialer. To tidsudløb ved Menu under parallel kørsel. Separat prøve bestod uden længere frist. De 12 Paths-tests dækker bl.a. korrekt udbetaling og dagskifte.

### 2027-01-02 · Arbejdspakke 7 · Skjulte fund, udmærkelser og eventfjender

- Bestiary udleder 28 mulige ekstra kort fra klaret rum per rute i ni hemmelige områder. Hele den oprindelige samling på 46 er bevaret. Gruppefæller hos The Sixth Warden og The Architect registreres korrekt. En gentaget fjende i samme rum tæller én gang. Søgbare navne, steder, besejrede bosser og varsler følger kun de allerede gennemførte ruter. Ingen ændrede vidensgrader eller opdigtede drabstal. Kontrolleret med gamle profiler, igangværende kamp, begge stier og 160 rigtige kampe. To visuelle gennemløb ved fire bredder. Dæmpede lyset bag figurerne i anden prøve.
- De 48 oprindelige mål med Gold og engangsmarkeringer er bevaret. Hertil kommer syv egne præstationer til hvert af de fire kapitler. Hvert kapitel har dermed 12 specifikke og syv fælles mål. De fire illustrerede kendetegn har hver otte stadier. 10 kernetests inkl. seks klassepar og to fulde 50-bølgeforløb pr. par. Browserprøverne læste alle 28 trin på hver bredde. De fire betalinger var 1.500, 1.500, 2.000 og 3.000 Gold én gang. Ingen ekstra økonomiske handlinger eller ændringer i save-format og Realms.
- Seks animerede trofæer med skulderfæste for World Events. 450 stillinger efterprøvet. Der blev rettet greb og frihøjde, og trofæet forsvinder med sidste dødsbillede. Seks browserforløb gennem kamp og Village med højst 12.028.440 byte i Greenfields. Reduceret bevægelse fastholder første billede.

### 2027-01-02 · Arbejdspakke 8 · Følsomhed og langtidsspil

- Gentag med `node --import tsx tools/sim/ascension-study.mjs --participation` og [Aldren-undersøgelsen](../design/WORLDTREE_LOADOUT_STUDY.md). Ingen livekonti. Samme priser, kommandoer og saves. Ingen nulstilling af eksisterende investeringer.
- 261 forskellige uger × fire klasser × to valgstrategier gav 2.088 afsluttede forløb, alle godkendt af serverens verificeringsfunktion lokalt og alle med otte Sparks. Prioritering af Edge, Renewal, Heart, Hunt, Roots, Feast gav 149/155/104/99 sejre på bølge 50 for Warrior/Monk/Ranger/Mage. Første tilbud hver gang gav 38/27/12/6. Den lavere gevinst ved svage valg er altså primært færre udmærkelser og svagere placering. Tallene er simulationer af ét forsøg ugentligt. De måler ikke menneskers deltagelse.
- 100 seeds per scenario. Ved seks ordrer og kiste dagligt samt en ugentlig deltagelse reproduceres de otte tidligere målepunkter og 92,96 Sparks per måned. Median til 60 s var dag 260, heraf 144 dage til selve de 440 Sparks. Første Ascension med bredde først lå på dag 933. Alle køb kræver ekstrapoleret 34,68 år. Dette er ikke et krav for gennemførelse.
- Tre ordrer dagligt uden andre eventpoint sænker udbyttet til 60,39 Sparks per måned og giver 221 dages opsparing, 394 dage i alt. Med tre ordrer kun på hverdage og første tilbud i Crucible bliver det 58,69, 228 og 407. Ved seks daglige ordrer helt uden konkurrence bliver det 58,16, 224 og 411. Kilderne forbliver afgrænset til de to begivenhedstyper og Daily Chest.
- 48.000 separate kombinationer af kamp og seed i Worldtree-studiet, plus 800 kontrolgentagelser. Forskudte våben og fuldt udstyr kunne afslutte slaget på 5,07 s i gennemsnit. Kun 346 af 4.000 udløste sidste slag. En ren forsvarssatsning kan mindske værdien af Last Light. Harmonisér ikke alle builds ud fra disse prøver. Kampagnen bestod 192/192 online- og offlineforløb og bevarede 6.754 Gold, 2.275 XP, 342 Mastery samt fire genstande ved kontrolnederlaget.

### 2027-01-02 · Arbejdspakke 9 · Samlet kontrol på 4350950

- **Automatiske test.** 2.659/2.659 tests i 165 filer ved bygning af 185. Den særskilte serielle kontrol på 1.444 tests i 63 filer overlapper med denne kørsel. Server og cloud 69, mobil 325, kerne 1.050. Dækker bl.a. verifikation af ugens resultat, dags- og eventgrænser, gammelt build, tabt svar, samtidige køb, genstart af testserver, Aether Dust og køer, sikker gendannelse, ældre saves, replay og kamp på tværs af offlinegrænsen. Ingen destruktive fejlprøver på produktionsserveren. [Realms-kontrakten](../technical/ONLINE_AUTHORITY.md) beskriver grænsen for historisk Dust før første link.
- **Determinisme.** Kampsuiten afprøvede alle 45 par, 120 trioer og ti aktive Elder Arms med forskning, genoptagelse og Ascension. Den faste paritetssuite gav ens resultat i Node 24.24.0, Bun 1.2.23, Chromium 161 og WebKit 27.2. Webproduktionsbygningen bestod kompatibilitetskontrollen for WebView 97. Typekontrol og purity bestod. 638 godkendte grafikdefinitioner, 1.324 navngivne pixeludstyrsdesign og seks arkiverede ark bestod grafikkontrollen.
- **Offline.** Fem Node-kørsler med Mage på niveau tre og otte timers fravær tog i median 635,4 ms og omfattede 4.100–4.109 kampe hver. Den separate browserprøve klarede 17/17 fil-, samtidigheds- og gendannelsesscenarier på loopback. C3-forløbet bestod med 167 konkrete fund og omfattede kølagt skift, klasseafgrænsning, annullering, kvittering, fejl under tilbagelæsning, nyt forsøg og fortsættelse. Ingen dobbeltbetaling.
- **Browserforløb.** `tools/visual/overhaul-journey.mjs` oprettede en ny figur og prøvede en disponibel Monk, som kom hjem fra otte timers Farm med 195.520 Gold, 115.960 XP og 56.680 Mastery. Auto Forge, ophugning, sammenligning, udstyrsskift og talentkøb holdt gennem genstart efter første elite i Darkwood. 705 Scrap og Brambleback Sweep Wraps blev bevaret. En anden profil brugte alle 50.000 Gold til Mythic. Ved migration fra katalog 0.15 til 0.34 bevarede profilen alle 178 optjente genstande efter lukning før kvittering. App updates klarede browserprøverne med simuleret Capacitor-bro, bl.a. netudfald, to bekræftede gemninger, blokeret filadgang, fornyet installation og parring.
- **Billedrytme.** Headless Chrome 159 ved 360 × 640 og DPR 2, fem sekunder per prøve. `npm run check:devtools -- --compare-trace` med `WYRDHOLT_PERF_DIST` sat til webfiler fra den verificerede APK 184 og dernæst lokalt produktionsbuild af 185. Før, under og efter trace var p95 for billedintervallet 19,1 / 72,1 / 18,9 ms i 184 og 19,0 / 71,9 / 19,4 ms i 185. Sporingen påvirker derfor målingen tydeligt. Samme Warrior og seed 17 i de to tilsvarende QA-bygninger med 6× CPU-begrænsning og Pixi Canvas gav 49,4/50,7 ms i p95 mellem kald, 22,7/21,2 ms i selve visningen og 8.887.400/9.191.528 byte kampgrafik. Nul tegninger bag Gear i begge prøver.
- **Intensiv kamp.** `tools/perf/elder-stress.mjs` brugte Mage, Glassfire, Regalia, seed 17, 360 × 640, DPR 2 uden CPU-begrænsning. Kun fjendens liv blev øget i den isolerede prøve. Alle ti våben i rang V aktiveredes ved 580 ms fra spillets rigtige log. Seks gange to sekunder efter opvarmning med og uden reduceret visning. Begge viste ti segl og hhv. to og nul store effektlag. Chromium Canvas havde p95 119/110 ms. WebKit WebGL havde 45/38 ms. P95 for visningskoden var højst 2 ms i begge. 32 skift mellem Darkwood og Greenfields gav 17.590.512 byte, 15 atlasfiler, 47 teksturer, ét lærred, ingen ventende indlæsninger og ingen tab af grafikkontekst. Målingerne er desktopprøver med en telefonstor visning.
- **Morgen og aften i game-core.** `node --import tsx tools/sim/daily-return.mjs` oprettede en figur for hver klasse og optjente selv adgang, gear og Gold. Nattens otte timer gav i alt 25.177 kampe, 472.780 netto-Gold og 569 fund i fuld Greenfields Farm. Køen afsluttede Weapon Mastery og Reinforced Armor. Fem aktive minutter gav 259 kampe og Vitality. I den efterfølgende aktive time gav Farm 3.163 kampe. En sammenligning af 100 forsøg per klasse og forskningsvalg gav 800 isolerede kampe, og alle fire valgte Attack Speed til 45 Gold. Profilen holdt gennem 20 genindlæsninger, otte gentagne afregninger og fire gentagne køb. Ingen simuleret dagspause mellem de to aktive vinduer. Den særskilte Today-browserprøve bestod igen ved alle fire bredder med en disponibel figur, fem projekter, tre mål, kiste, træning og direkte indgange.
- **Visuel dokumentation.** Lokalt i `artifacts/Wyrdholt-185.html` kan man sammenligne de korte skærme før og efter, se våben og effekter i bevægelse og bladre gennem fire aktiviteter og seks begivenheder. Browserkontrollen af filen indlæste 24 billeder, afspillede videoen i 960 × 720 og bekræftede 320 px bredde uden vandret rulning. Galleriet er selvstændigt og ligger uden for Git.
- **Lang prøve og kontrol uden tegning.** Ved 128 sceneskift i Chromium Canvas holdt atlasantal, teksturer og grafikbudget. JavaScript-heap efter V8-oprydning voksede fra 12.903.600 til 16.414.676 byte i dette korte forløb. En særskilt observation af Pixi med normale tidsgrænser fulgte 651 udgåede grafikobjekter. Efter 74 sekunder var de stadig registreret. Efter 84,7 sekunder var alle væk. Det er foreneligt med Pixis aldersgrænse på 60 s og 30 s mellem kontroller. Ingen ændring af udløbstider. Den lange prøves p95 på 120 ms faldt til 18 ms, da alene den endelige Pixi-tegning blev sprunget over i tre kontrolvinduer. Det peger på softwaregengivelsen i dette browserforsøg. Det er ikke en måling af Android-GPU, varme eller batteri.

### 2027-01-02 · Arbejdspakke 6–8 og udgivelseskontrol · Android 185

- [Bygning, signatur og fjernprøve](https://github.com/xariib/Wyrdholt/actions/runs/53296913071) for `4350950`. 2.659/2.659 tests og signaturkontrollen bestod. Den første efterprøve mod det offentlige feed blev afbrudt af en fastlåst Pixel Launcher før oprettelse af testfiguren. Hele efterprøven blev derfor gentaget på en ny GitHub-maskine. Første fjerninstallation brugte versionsoplysninger om kandidaten og hentede den signerede APK. Efter genstart var UpdateFixture bevaret.
- Ejeren havde godkendt undtagelsen for disse arbejdspakker. `android-v0.17.146-185` blev gjort stabil efter fjernprøven og kontrol af APK, checksum og kildecommit. Projektets almindelige udgivelsesindstillinger er uændrede. Begge filer fra det offentlige API og begge stabile downloadadresser blev hentet og kontrolleret. APK SHA-256 `b6cc6c7d17daba6ae44f7c74ef76e7196163b78a84686d9551c147af89e9f103`.
- [Ny Android-fjernprøve via det offentlige spilfeed](https://github.com/xariib/Wyrdholt/actions/runs/53298074240) fandt opdateringen direkte i spillet, opgraderede fra `android-v0.17.145-184` og indlæste samme disponible figur. Ingen fysisk enhed, Play Protect-vurdering eller menneskelig spiltest.

### 2027-01-02 · Arbejdspakke 10 · Afsluttet efterprøve

Alle 16 faser er implementeret og har indgået i den stabile Android-udgave. De ti arbejdspakker i den aftalte rækkefølge er afsluttet. Det gælder projektets implementering, den automatiserede kontrol og distribution efter den aftalte undtagelse. Anvend arbejdsnoterne som historik, hvor ældre kandidatstatus og målinger afviger fra de aktuelle resultater.

| Udgave | Kilde | Opgradering | Første fjernprøve | Offentligt spilfeed |
|---|---|---|---|---|
| [0.17.143 · 182](https://github.com/xariib/Wyrdholt/releases/tag/android-v0.17.143-182) | `b0e584a` | 177 → 182 | [Bestået](https://github.com/xariib/Wyrdholt/actions/runs/53290481042) | [Bestået](https://github.com/xariib/Wyrdholt/actions/runs/53291585817) |
| [0.17.144 · 183](https://github.com/xariib/Wyrdholt/releases/tag/android-v0.17.144-183) | `c0814e6` | 182 → 183 | [Bestået](https://github.com/xariib/Wyrdholt/actions/runs/53292157104) | [Bestået](https://github.com/xariib/Wyrdholt/actions/runs/53293865584) |
| [0.17.145 · 184](https://github.com/xariib/Wyrdholt/releases/tag/android-v0.17.145-184) | `47c15a5` | 183 → 184 | [Bestået](https://github.com/xariib/Wyrdholt/actions/runs/53294214570) | [Bestået](https://github.com/xariib/Wyrdholt/actions/runs/53295297016) |
| [0.17.146 · 185](https://github.com/xariib/Wyrdholt/releases/tag/android-v0.17.146-185) | `4350950` | 184 → 185 | [Bestået](https://github.com/xariib/Wyrdholt/actions/runs/53296913071) | [Bestået](https://github.com/xariib/Wyrdholt/actions/runs/53298074240) |

Ved den sidste kontrol den 2. januar 2027 fandt spillet 185 i det offentlige feed kl. 12.41 UTC, og installation med bevaret figur blev bekræftet kl. 12.42 UTC. APK og checksum blev genbekræftet via GitHubs offentlige API og de faste downloadadresser. Appens pakke-id og signatur er uændrede. Dokumentations- og testværktøjsændringerne efter `4350950` indgår ikke i APK'en og kræver ikke en ny spillerudgivelse. Ingen ændring i automatiske udgivelsesindstillinger.

**Afgrænsning efter afslutning.** Der er ikke afviklet fysisk installation med Play Protect, måling af varme eller batteri på telefon eller en menneskelig spiltest. [Prøveplanen](../playtests/MASTER_ROADMAP_DA.md) bevares til dette. Hold fremtidig opfølgning på spilleradfærd, opsparingslyst, den sidste boss og billedrytme på svage telefoner adskilt fra de automatiske resultater. Nye udgivelser følger den normale proces.
