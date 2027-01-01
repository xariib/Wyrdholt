# The Four Paths · Waystones og Wyrdsteel

Isoleret økonomiforsøg for fase 2, 2. januar 2027, med `main` ved `195aec7` som udgangspunkt. [Masterplanens priser](../project/WYRDOHLT_MASTER_ROADMAP.md) er uændrede. [Scriptet](../../tools/sim/path-study.mjs) bruger ingen spillerdata og skriver ingen filer.

**En fuld Pathfinder-gren før Library flytter den femte plads fra dag 60 til dag 73 ved daglig deltagelse.** Ved tre besøg om ugen er forskellen 28 dage. For Wyrdsteel er den største effekt garantien. På Normal hæver den den langsigtede fundrate fra 2 % til omtrent 6 % pr. kvalificeret sejr.

## Metode

Kør fra projektroden med Node 24.

```sh
node tools/sim/path-study.mjs
```

Resultatet er JSON med 10., 50. og 90. percentil for 1.024 seeds fra 1 til 1.024. [Kernens PRNG](../../packages/game-core/src/math/prng.ts) giver separate sekvenser for Path, Vault og Wyrdsteel. Vi sammenligner samme potentielle rul pr. dato eller sejr, så en oversprunget dag eller tvungen gevinst ikke flytter senere rul mellem scenarier.

De to delstudier er uafhængige. Vi sætter dagene for adgang og antallet af kvalificerede sejre på forhånd. Tallene kan bruges til at vurdere priser. De siger intet om de fire klassers sejrschancer eller tiden i kamp.

## Waystones

Vi antager en mandag som dag 1. The Wandering Path er tilgængelig fra dag 1 efter Greenfields 2 og The Cursed Vault fra dag 4 efter Greenfields 15. Begge kan give én betaling hver pr. UTC-døgn. På en besøgsdag gennemfører spilleren alle tilgængelige aktiviteter. Hver betaling er et uafhængigt, jævnt fordelt heltal fra 5 til 10. Udeblevne betalinger overføres ikke. Daglige kister, førstegangsbonus og alle andre kilder er udeladt.

Det giver 7,5 Waystones i forventning pr. gennemført aktivitet med daglig betaling. Når begge er tilgængelige, svarer det til 105 pr. uge ved daglig deltagelse og 45 ved besøg mandag, onsdag og lørdag. En uges forsinkelse af Vault koster i forventning henholdsvis 52,5 og 22,5.

| Dag | Daglige besøg · P10 / median / P90 | Tre besøg om ugen · P10 / median / P90 |
|---:|---|---|
| 1 | 5 / 8 / 10 | 5 / 8 / 10 |
| 7 | 75 / 82 / 90 | 25 / 30 / 35 |
| 30 | 412 / 429 / 444 | 170 / 181 / 190 |
| 90 | 1.299 / 1.328 / 1.358 | 551 / 570 / 590 |
| 180 | 2.635 / 2.679 / 2.721 | 1.112 / 1.140 / 1.167 |
| 365 | 5.395 / 5.453 / 5.509 | 2.301 / 2.339 / 2.378 |
| 730 | 10.840 / 10.929 / 11.011 | 4.627 / 4.679 / 4.731 |
| 1.825 | 27.218 / 27.355 / 27.485 | 11.630 / 11.717 / 11.804 |

### Hvad koster det at vente med Library?

Plads 1 er gratis. Vi sætter adgang til plads 2–5 ved gennemført Greenfields, Darkwood, Ashen Mountains og Wisp Fen til henholdsvis dag 7, 14, 30 og 60. Det er valgte datoer til dette budgetforsøg. Spilleren køber i fast rækkefølge ved første mulige besøg, beholder restsaldoen og sparer op til næste prioritet, også mens adgangen er låst.

- **Library** koster 25 + 100 + 250 + 500 = 875 Waystones.
- **Shrine** koster 190 for Pathfinder og 1.140 for hver af de fem øvrige grene med ti niveauer. Samlet 5.890.
- **Marked** er ét Treasure Map, ét Enchanted Compass, én Companion og ét Ancient Relic til 15 + 25 + 75 + 150 = 265. Vi antager tilgængelige tilbud og 50.000 Gold til kortet. Denne sammenligning forudsætter de senere faser 12–13.

Tabellen viser mediandagen for hver gennemført investering. Alle rækkefølger omfatter samme 7.030 Waystones. Vi antager uændret indkomst efter køb, så det kan måles, hvad prioriteringen alene betyder.

| Besøg | Prioritering | Plads 2 | Plads 3 | Plads 4 | Plads 5 | Pathfinder | Hele Shrine | Marked |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Dagligt | Library → Shrine → marked | 7 | 14 | 30 | 60 | 73 | 453 | 470 |
| Dagligt | Pathfinder → Library → resten af Shrine → marked | 16 | 23 | 40 | 73 | 15 | 453 | 470 |
| Dagligt | Marked → Library → Shrine | 21 | 28 | 45 | 78 | 91 | 470 | 20 |
| Dagligt | Shrine → Library → marked | 396 | 403 | 420 | 453 | 15 | 395 | 470 |
| Tre ugentligt | Library → Shrine → marked | 8 | 22 | 59 | 139 | 167 | 1.056 | 1.095 |
| Tre ugentligt | Pathfinder → Library → resten af Shrine → marked | 36 | 50 | 90 | 167 | 31 | 1.056 | 1.095 |
| Tre ugentligt | Marked → Library → Shrine | 48 | 62 | 101 | 178 | 209 | 1.095 | 43 |
| Tre ugentligt | Shrine → Library → marked | 923 | 937 | 976 | 1.056 | 31 | 918 | 1.095 |

Med Library først ligger 10.–90. percentil for sidste forskningsplads på dag 60–62 eller 134–141. At prioritere hele Shrine først flytter de intervaller til 449–457 og 1.044–1.065. Tidlige købsvalg påvirker derfor muligheden for parallel forskning langt mere end variationen i de daglige rul under disse forudsætninger.

Afprøv en valgfri opsparingsmarkør for næste plads ved siden af Shrine-prisen. Mål ved de faktiske regionale adgangsdatoer, om spillere kan bruge en del af deres saldo og stadig åbne næste plads med det samme. Ved sen adgang kan det udligne forskellen mellem de første to rækker.

## Wyrdsteel

En kvalificeret sejr giver højst én Wyrdsteel i forsøget. Et fund nulstiller tælleren. Efter 19 kvalificerede sejre uden fund giver sejr 20 altid én. Vi holder samme sværhedsgrad gennem hvert forløb og antager tre kvalificerede sejre om dagen fra første dag på den valgte sværhedsgrad. Der er ingen ekstra daglige eller garanterede smedebetalinger med i regnestykket. Et checkpoint, en genafspilning eller en gentaget kvittering tæller aldrig som en ny sejr.

Med grundchance *p* er det forventede antal sejre til et fund summen af sandsynlighederne for stadig at vente efter 0–19 sejre. Det er `(1 − (1 − p)^20) / p`. Den langsigtede fundrate er den reciprokke værdi. Sandsynligheden for at nå garantien er `(1 − p)^19`.

| Sværhedsgrad | Grundchance | Når sejr 20 | Forventede sejre pr. fund | Langsigtet rate | Simuleret rate |
|---|---:|---:|---:|---:|---:|
| Normal | 2 % | 68,12 % | 16,62 | 6,02 % | 6,01 % |
| Veteran | 5 % | 37,74 % | 12,83 | 7,79 % | 7,79 % |
| Elite | 10 % | 13,51 % | 8,78 | 11,38 % | 11,38 % |
| Nightmare | 15 % | 4,56 % | 6,41 | 15,60 % | 15,60 % |
| Mythic | 25 % | 0,42 % | 3,99 | 25,08 % | 25,08 % |

### Samlet optjening før køb

Median ved tre kvalificerede sejre dagligt. Dagene regnes fra adgang til det viste niveau. Nightmare og Mythic indgår som senere scenarier fra fase 11.

| Dag | Normal | Veteran | Elite | Nightmare | Mythic |
|---:|---:|---:|---:|---:|---:|
| 1 | 0 | 0 | 0 | 0 | 1 |
| 7 | 1 | 1 | 2 | 3 | 5 |
| 30 | 5 | 7 | 10 | 14 | 22 |
| 90 | 16 | 21 | 31 | 42 | 67 |
| 180 | 32 | 42 | 61 | 84 | 135 |
| 365 | 65 | 85 | 124 | 170 | 275 |
| 730 | 131 | 171 | 249 | 341 | 549 |
| 1.825 | 329 | 426 | 623 | 855 | 1.374 |

### Tid til hver pris

Hver celle viser **median i kvalificerede sejre / median i dage** ved tre sejre om dagen. Hver pris starter fra nul, uden andre køb. For én kvalificeret sejr om dagen er antallet af sejre også antallet af dage. Ved en anden konstant frekvens divideres sejrstallet med sejre pr. dag og rundes op.

| Køb | Pris | Normal | Veteran | Elite | Nightmare | Mythic |
|---|---:|---:|---:|---:|---:|---:|
| Tilfældig sætdel | 10 | 167 / 56 | 128 / 43 | 86 / 29 | 62 / 21 | 39 / 13 |
| Valgt sætdel | 25 | 415 / 139 | 318 / 106 | 219 / 73 | 159 / 53 | 100 / 34 |
| Kosmetisk våbeneffekt | 40 | 665 / 222 | 512 / 171 | 350 / 117 | 256 / 86 | 159 / 53 |
| Klassevåben | 60 | 998 / 333 | 768 / 256 | 524 / 175 | 384 / 128 | 239 / 80 |
| Eksklusiv ring | 80 | 1.328 / 443 | 1.023 / 341 | 700 / 234 | 511 / 171 | 318 / 106 |
| Awakened | 100 | 1.659 / 553 | 1.277 / 426 | 877 / 293 | 641 / 214 | 398 / 133 |

På Normal ligger 10.–90. percentil for den første tilfældige sætdel på 47–63 dage og for Awakened på 528–578 dage. På Mythic er de tilsvarende intervaller 9–18 og 120–148 dage. Garantien sætter et absolut loft på 200 og 2.000 kvalificerede sejre for de to priser.

### Næste balanceforsøg

1. **Mål kvalificerede sejre pr. time.** Veteran giver ca. 1,30 gange så meget Wyrdsteel pr. sejr som Normal. Hvis gennemsnitstiden pr. kvalificeret Veteran-sejr inklusive nederlag er mere end 1,30 gange tiden på Normal, er Normal mere indbringende pr. time. For Elite, Nightmare og Mythic er grænserne omkring 1,89, 2,59 og 4,17. Mål alle fire klasser og korte kontra lange ruter, før priser ændres.
2. **Fastlæg hvad en sejr er.** Afprøv hele ruter, særskilte vogtere og fuldførte bølgeforløb. En belønning pr. kamp på en rute med syv kampe giver syv gange så mange kvalificerede rul som én belønning pr. rute. Kontrollér også forløb med skift af sværhedsgrad efter 19 sejre uden fund. Dette forsøg måler kun faste sværhedsgrader.
3. **Vurder første køb sammen med de øvrige fund.** 56 dage til en tilfældig del på Normal kan være længe i begyndelsen. Mål dagligt Forge-gear, førstegangsbelønninger, dubletter og klassevalg sammen, så det fremgår, om Wyrdsteel reelt fungerer som målrettet supplering.

De indbyggede kontroller dækker de samlede priser, rådighedsbeløb, grænserne for rul og garanti, samtlige måletidspunkter og forskellen mellem simuleret og teoretisk fundrate. Ingen ændringer i gameplay, priser eller gemmeformat. Ingen browser-, Android- eller menneskelig spiltest af disse foreslåede systemer.
