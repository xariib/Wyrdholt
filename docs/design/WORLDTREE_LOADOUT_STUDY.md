# Aldren ved Worldtree 20

**Arbejdspakke 8 · 480 opsætninger à 100 kampe.** Alle fire klasser kan slå Aldren alene. Med stærkt udstyr og forskudte Elder Arms nåede han kun at udløse The Last Root i 8,65 % af kampene.

## Sådan gentages prøven

```sh
node --import tsx tools/sim/worldtree-loadouts.mjs
node --import tsx tools/sim/worldtree-loadouts.mjs --controls
```

Tilføj `--json` for rådata og kataloghash. Build Lab bruger `emberbound-content/0.34.0-ancient-forge`, grundseed 82517, de samme 100 kampseeds, L40/M25, fuldt liv og 120 sekunders tidsgrænse. Kørslerne dækker 440 og 48 konfigurationer med otte fælles kontroller. De 800 gentagelser gav samme målinger. Værktøjet kontrollerer uændret kildeprofil og genafspiller første kamp i hver række med og uden hændelseslog.

## Hvad hjælper på vejen til Aldren?

Hver celle viser sejre ud af 100. Grundprøven bruger samme Legendary-udstyr som [Ascension-prøven](../../tools/sim/ascension-study.mjs) uden talenter, Shrine eller Elder Arms. Relikvieprøverne har kun hjelmen Awakened.

| Opsætning | Warrior | Mage | Ranger | Monk |
|---|---:|---:|---:|---:|
| Legendary uden forskning | 0 | 0 | 0 | 0 |
| Legendary med seks fulde grundprojekter | 100 | 100 | 100 | 100 |
| Legendary og Awakened hjelm alene | 0 | 0 | 0 | 0 |
| Samme med Bloodfang | 17 | 100 | 0 | 100 |
| Samme med Moonstone eller Ashen Hourglass | 0 | 100 | 0 | 100 |
| Samme med Iron Soul | 0 | 94 | 0 | 27 |
| Samme med Executioner's Eye eller Phoenix Feather | 0 | 1 | 0 | 0 |
| Samme med Thornheart eller Stormglass | 0 | 0 | 0 | 0 |
| Mythic Tempo med Awakened hjelm alene | 100 | 100 | 100 | 100 |

Det gentager fase 12’s Bloodfang- og Moonstone-tal. Med Mythic Tempo ændrede Bloodfang hverken sejre eller gennemsnitligt slutliv. Moonstone løftede Rangers slutliv fra 85,32 til 99,96 %. Ved Legendary og seks grundprojekter steg Rangers DPS fra 1.234 til 1.487 med fuld klasseforskning, ca. 20,5 %. De øvrige steg 9–13 %.

Til sammenligning gennemførte `node --import tsx tools/sim/worldtree.mjs 12` alle 192 hele kampagneruter med almindeligt Legendary-udstyr **og valgte talenter**, fire grene pr. klasse og seeds 4001–4012. Aktiv og offline afregning matchede. Det svagere kontrolforsøg bevarede sine optjente belønninger ved nederlag.

## Sæt og to forskellige problemer

Uden ekstra fordele gav de fire komplette sæt 1.200/1.600 sejre. Molten Legacy stod for alle 400 nederlag. Den historiske fase 10-kontrol angav 400 sejre for sættet, men specificerede ikke alle øvrige valg. Med første talentgren og 40 statspoint alene vandt Molten Legacy alle 400. Forskellen dokumenterer ikke i sig selv en regression.

- De 12 ordnede blandinger med fire dele fra ét sæt og våben plus hjelm fra et andet gav 1.509 sejre, 3.069 nederlag og 222 udløbne kampe på 4.800 forsøg. Fire Crimson Pact med Thornbound-våben og -hjelm stod for 213 af tidsudløbene.
- Klassevåben og eksklusiv ring sammen med fire matchende dele gav 1.600/1.600 sejre uden forskning. Med fuld forskning vandt samtlige 20 udstyrsvalg på alle klasser, 8.000/8.000.

| Enkelt ændring fra grundudstyr | Molten Legacy, sejre af 400 | Crimson + Thornbound, sejre af 400 |
|---|---:|---:|
| Ingen | 0 | 183 |
| Weapon Mastery, Attack Speed og Critical Precision, maks. | 136 | 400 |
| Vitality, Reinforced Armor og Healing Efficiency, maks. | 100 | 78 |
| Alle seks grundprojekter, maks. | 400 | 400 |
| Alle seks dele Awakened | 12 | 395 |
| Første talentgren og 40 statspoint | 400 | 400 |

I denne blanding sænkede de tre forsvarsprojekter sejrsraten. Crimson + Thornbound nåede tidsgrænsen 322 gange. Hastighedsbonussen Last Light, som kræver højst 45 % liv, blev udløst 585 gange mod tidligere 1.913. Det er en mulig forklaring. Prøven isolerer ikke bonussen alene.

## Får Aldren brugt The Last Root?

Den stærke prøve følger den første talentgren fra [Worldtree-undersøgelsen](../../tools/sim/worldtree.mjs). Den bruger 40 statspoint, 14 færdigheder, promotion, fuld Shrine, Ashen Crown på trin 3, klassens første Rift Art på trin 3 og Stormglass. Seks Awakened-genstande har 18 runer fordelt på seks forskellige Runewords. To fordelinger dækker tilsammen alle 12 ord. Syv udstyrsvalg omfatter Mythic Tempo, alle fire hele sæt, Crimson Pact med klassevåben og ring samt fire Wayfarer's Oath med to Thornbound.

Alle 44 tilladte forskningslinjer i Build Lab for den aktive klasse er fuldt udviklet. 35 lagres til Adventure. De ni Challenge-linjer gælder ikke her. Med våben medregnes også 30 fulde Elder-projekter, ti våben med maksimale grene og Ascension V. Maksimal udvikling af disse systemer er en stresstest. Den siger intet om, hvornår en spiller har råd til kombinationen.

[The Last Root](../reports/WORLDTREE.md) varsles ved halvt liv. Udløsninger tælles via `last_root` efter tre sekunders varsel. Et afbrudt varsel tæller ikke. Alle stærke konfigurationer vandt samtlige kampe. Tider er sekunder i gennemsnit pr. kamp.

| Start for Elder Arms | Warrior | Mage | Ranger | Monk | The Last Root udløst |
|---|---:|---:|---:|---:|---:|
| Ingen Elder Arms | 32,64 | 26,77 | 27,37 | 24,79 | 5.600/5.600 |
| Fuld cooldown | 12,71 | 12,03 | 13,00 | 12,66 | 3.676/5.600 |
| Alle ti efter 100 ms | 1,95 | 1,95 | 3,61 | 3,98 | 2.773/5.600 |

Med Mythic Tempo og runefordeling A prøvede vi ti forskudte starttidspunkter pr. våben efter tidligere aktiveringer. Ingen to våben startede samtidig. Kampene varede i snit 5,07 sekunder. Aldren udløste The Last Root 346/4.000 gange, fordelt på 58, 0, 198 og 90 pr. 1.000 i tabellens klasserækkefølge. Samme udstyr fra fuld cooldown gav 400/400 udløsninger og samlet start efter 100 ms gav 186/400. Spillernes faktiske starttider er ukendte.

**Anbefaling.** Bevar den nuværende kampagne. Vis tydeligere, om et nederlag skyldes manglende overlevelse eller tidsgrænsen. Afprøv en frivillig sværere omkamp til stærke spillere, før bossens grundtal ændres. Der er intet indgreb i spilregler, saves, belønninger eller priser.
