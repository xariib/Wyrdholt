# Elder Arms · Opsparing og samtidige aktiveringer

Fase 0, 1. januar 2027, med `main` ved `bca3bea` som udgangspunkt. [Studiet](../../tools/sim/elder-study.mjs) afprøver de oprindelige tal fra [masterplanen](../project/WYRDOHLT_MASTER_ROADMAP.md) uden at ændre spillet, gemte karakterer eller serveren.

**Ved fuld deltagelse tog opsparingen til 60 sekunder i median 144 dage efter erhvervelsen af de tre økonomivåben.** Fra spilstart var medianen 259 dage. Ved begrænset deltagelse voksede de to tal til 261 og 467 dage. Placeringen af våbnene i tilbuddene har derfor stor betydning for, hvornår en spiller kan begynde at arbejde med alle tre.

## Metode

Kør fra roden med Node 24. Første kommando giver resultaterne som JSON. Anden kommando viser alle 166 grupper med våbennavne og eksakt interval i sekunder. Tredje kommando beregner fælles virketid i millisekunder. Alle tre kan køres uden netværk og uden at skrive filer.

```sh
node tools/sim/elder-study.mjs
node tools/sim/elder-study.mjs --periods
node tools/sim/elder-study.mjs --windows
```

Vi bruger 4.096 parrede seeds fra 1 til 4.096 for hvert af to forløb, med [kernens PRNG](../../packages/game-core/src/math/prng.ts) og særskilte sekvenser for tilbud og kister. Begge forløb har samme tilbud og samme potentielle kisterul pr. dato. Et fravalgt rul giver intet og forskyder ingen senere rul.

| Antagelse | Fuld deltagelse | Begrænset deltagelse |
|---|---|---|
| Eventpoint på 14 dage | 750 → 24 Sparks | 500 → 14 Sparks |
| The Crucible hver uge | Stage 25 → 8 Sparks | Stage 15 → 4 Sparks |
| Tre gennemførte ordrer og én åbnet Daily Chest | Dagligt | Mandag, onsdag, fredag og søndag |
| Forventet indkomst over 30 dage i gennemsnit på langt sigt | 91,71 Sparks | 50,57 Sparks |

Dag 1 er en mandag ved starten af et nyt 14-dages event. Eventpoint fordeles jævnt gennem perioden og afrundes ned pr. opgjort dag. Hver tærskel betaler straks ved første passage. The Crucible betaler på dag 7 i hver uge. Hver åbnet kiste har 10 % chance for to Sparks. Øvrige ressourcer indgår ikke. Den første måned har kun to hele events og fire ugentlige afslutninger. Derfor kan den afvige fra langtidsraten.

Alle starter med nul Sparks og adgang til disse tre kilder. Vi antager, at spilleren når de angivne eventmål. Studiet måler valuta og tidsintervaller. Kampstyrke, klassevalg, kravet om tre ordrer, reel spilletid, servervalidering og gemte timers tilstand skal testes ved integrationen.

### Valg og udgifter

Hvert køb har ét fast tilbud med tre forskellige ikke-ejede våben, eller alle resterende når færre er tilbage. Ved femte valg medtages alle hidtil usete økonomivåben. Spilleren tager det første tilbudte økonomivåben, ellers det første våben på listen. De tre ønskede våben er Worldtree's Blessing, Treasure Rift og Starfall.

Spilleren køber straks, når saldoen rækker. Efter tredje økonomivåben sparer spilleren 440 op, køber hele 60-sekunders planen og fortsætter derefter med oplåsninger. Resterende saldo bevares. Ingen andre opgraderinger købes. Et separat sammenligningspunkt viser dagen for alle ti, hvis spilleren først køber våben. Begge rækkefølger koster tilsammen 3.190 Sparks.

## Resultater

Tabellen viser samlet optjening før køb med 10., 50. og 90. percentil. Våben er medianen for antal ejede. Synkronisering angiver andelen med alle tre **købt ned til 60 sekunder**. Det præcise første fælles slag afhænger af timerne.

| Dag | Fuld · Sparks | Våben | Synkronisering | Begrænset · Sparks | Våben | Synkronisering |
|---:|---|---:|---:|---|---:|---:|
| 1 | 2 / 2 / 2 | 0 | 0 % | 0 / 0 / 0 | 0 | 0 % |
| 7 | 17 / 19 / 21 | 1 | 0 % | 9 / 9 / 11 | 0 | 0 % |
| 30 | 84 / 88 / 92 | 2 | 0 % | 46 / 50 / 52 | 2 | 0 % |
| 90 | 259 / 267 / 275 | 4 | 0 % | 141 / 147 / 153 | 3 | 0 % |
| 180 | 528 / 538 / 548 | 5 | 7,0 % | 291 / 297 / 305 | 4 | 0 % |
| 365 | 1.100 / 1.116 / 1.130 | 6 | 93,9 % | 604 / 614 / 624 | 5 | 15,1 % |
| 730 | 2.208 / 2.228 / 2.250 | 8 | 100 % | 1.214 / 1.230 / 1.244 | 6 | 93,9 % |
| 1.825 | 5.537 / 5.571 / 5.603 | 10 | 100 % | 3.049 / 3.073 / 3.099 | 9 | 100 % |

### Tid til køb

Hver række angiver 10., 50. og 90. percentil af antal dage. Vi beregner opsparingstiden pr. spiller før sortering. De sidste køb i det begrænsede forløb kræver yderligere dage efter femårsopgørelsen. Beregningen fortsætter højst til dag 2.030, hvor de garanterede eventbelønninger alene dækker begge købsmål.

| Milepæl | Fuld deltagelse | Begrænset deltagelse |
|---|---|---|
| Første våben | 6 / 7 / 7 | 7 / 9 / 9 |
| Alle tre økonomivåben | 35 / 113 / 192 | 63 / 210 / 343 |
| Opsparingstid efter tredje økonomivåben | 140 / 144 / 147 | 254 / 261 / 266 |
| Alle tre på 60 sekunder fra spilstart | 182 / 259 / 336 | 322 / 467 / 604 |
| Alle ti, hvis de købes først | 896 / 903 / 910 | 1.619 / 1.633 / 1.647 |
| Alle ti og første synkronisering | 1.036 / 1.046 / 1.053 | 1.878 / 1.895 / 1.909 |

**Tilbudsgarantien efterlader en risiko.** Alle 4.096 havde set de tre mål ved femte tilbud. Tredje økonomivåben blev købt ved valg 3, 4, 5, 6, 7 og 8 af henholdsvis 613, 1.017, 1.825, 391, 187 og 63 spillere. Dermed manglede 641 spillere (15,65 %) stadig et eller flere efter femte køb trods konsekvent prioritering. Flere af målene kan være vist samtidigt, og spilleren kan kun vælge ét. Afprøv som separat variant at tilbyde et uvalgt økonomivåben igen ved næste valg. Bevar de oprindelige priser i sammenligningen.

## Fælles aktiveringer ved samtidig start

Første aktivering sker efter en fuld cooldown. For en gruppe med fælles start er det første præcise sammenfald det mindste fælles multiplum af perioderne. Scriptet bruger største fælles divisor og heltal med kontrol af delelighed og minimalitet. Det gennemløber ingen lang tidslinje.

| Størrelse | Unikke grupper | Korteste interval | Længste interval | Sammenfald inden for 15 min. |
|---|---:|---:|---:|---:|
| To våben | 45 | 36 s | 2.640 s | 38 |
| Tre våben | 120 | 90 s | 13.200 s | 63 |
| Alle ti | 1 | 39.600 s | 39.600 s | 0 |

Startværdierne 90, 60 og 100 sekunder mødes præcis efter 900 sekunder. Worldtree og Treasure Rift ved 90/60 mødes hvert tredje minut. Første køb til 85/60 ændrer dette til hvert 17. minut (1.020 sekunder). Ved fælles start på 60/60/60 mødes de hvert minut. Alle ti våben ved deres begyndelsesværdier mødes først efter 11 timer.

### Fælles virketid over otte timer

Til forsøget den 2. januar valgte vi **12 sekunder for Worldtree og 10 for Treasure Rift** som eksempler. De to varigheder er åbne balancevalg. Starfall følger planens seks sekunder. Hver effekt starter efter første fulde cooldown. Beregningen inkluderer starttidspunktet, udelader udløbstidspunktet og stopper lige inden otte timer. En aktivering ved præcis otte timer hører til næste periode.

| Cooldowns i sekunder | Forskudt start i sekunder | Præcise fælles aktiveringer | Tid med alle effekter aktive |
|---|---|---:|---:|
| 90 / 60 | 0 / 0 | 159 | 26 min. 30 sek. |
| 85 / 60 | 0 / 0 | 28 | 11 min. 14 sek. |
| 90 / 60 / 100 | 0 / 0 / 0 | 31 | 3 min. 6 sek. |
| 60 / 60 / 60 | 0 / 0 / 0 | 479 | 47 min. 54 sek. |
| 60 / 60 / 60 | 0 / 1 / 2 | 0 | 47 min. 54 sek. |
| 60 / 60 / 60 | 0 / 12 / 0 | 0 | 0 sek. |

I eksemplet med et og to sekunders forskydning når hele Starfall-mærket stadig at virke under begge økonomibonusser. En advarsel baseret alene på samtidige aktiveringer ville skjule dette. Ved 12 sekunders forsinkelse af Treasure Rift begynder dens effekt præcis ved udløbet af Worldtree.

Beregningen flytter kun videre ved effektgrænser. En uafhængig optælling millisekund for millisekund kontrollerer 1.024 små tidsforløb. En ekstra test deler de otte timer op, bl.a. midt i en virketid og på en aktivering, og kontrollerer både varighed og antal mod det sammenhængende forløb. Integrationen skal stadig håndtere spillerens gemte timere, køb midt i en periode, genaktivering, drab og belønningsregler.

## Prioriteringer før implementering

1. **Beskyt første opsparingsmål.** Seks trin for Worldtree giver 240 og otte trin for Starfall 200. De 440 svarer til omtrent fem måneders målrettet opsparing efter oplåsning ved fuld deltagelse. Gør det muligt at gemme målet og købe samlet. Delkøb kan koste et ellers nyttigt interval.
2. **Vis prisen for at vælge bredde.** Ved fuld deltagelse giver alle ti først adgang til Ascension på mediandagen 903. Ved prioritering af 60 sekunder kommer alle ti på mediandagen 1.046. Tallene er uden udgifter til Ascension. Vis i Today, hvordan et køb påvirker det valgte mål.
3. **Undersøg slutspillet separat.** Efter 60 sekunder koster de seks næste fælles trin 80, 105, 135, 175, 225 og 285 pr. våben. Alle ti oplåsninger og 30-sekunders synkronisering koster 2.750 + 3.455 = 6.205 Sparks. Det er 634 mere end medianen efter fem års fuld deltagelse. Fuld Ascension koster yderligere 12.500. Samlet 18.705 svarer til godt 17 år ved 90 pr. måned, selv før øvrige opgraderinger. Afprøv, om de første Ascension-niveauer giver meningsfulde alternativer længe før alt er maksimeret.

Scriptets indbyggede kontroller dækker de opgivne priser, garanterede udbetalinger, tilbudsgarantien, ejerskab, saldi, rækkefølge af milepæle og alle intervalgrupper. Resultaterne er et isoleret regneforsøg. Der er ikke udført browser-, Android- eller menneskelig spiltest af disse foreslåede systemer.
