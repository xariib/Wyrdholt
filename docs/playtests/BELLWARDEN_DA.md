# Klokkens vogter · lokal prøve

## Rejsen

| Hvornår | Hvor valget var uklart | Det spilleren nu kan gøre |
| --- | --- | --- |
| Første besøg | Er en konto nødvendig? Skal jeg vente på andre? | Åbn Clan fra Adventure for at se arenaen og læse spillereglerne. Fortsæt solo uden login, eller knyt testfiguren til denne verden. |
| Første nederlag | Et nyt forsøg med uændret figur kan give samme resultat. | Se beholdt bytte og rest-HP. Brug et ledigt point, skift gear, vælg en region i Beacons eller lad Farm køre. Retry starter et nyt Push. |
| Første døgn | Nye fund skjulte genvejen til træning. | Vælg Train, et relevant Gear-fund eller Push direkte ved hjemkomst. Continue lader den aktuelle aktivitet fortsætte. |
| Første uge | Det gamle raid kræver tre samtidige spillere. | Start en klan alene eller deltag i en åben klan. Et personligt forsøg tæller straks. Se både dit bidrag og fælles mål. |
| Midtspil | Det var svært at vurdere et build mellem forsøg. | Læs fasetippet, genspil seneste kamp og sammenlign skade, skjold og overlevelse. Det er muligt at vende tilbage efter fire timer eller flere dage. |
| Slutspil | Hvad er der tilbage efter et fælles mål? | Saml tre sider, hent Gold fra tidligere klaner og hjælp nye medlemmer gennem næste rejse. De almindelige klanaktiviteter fortsætter ved siden af. |

## Lokal evidens og begrænsninger

Kør `node --import tsx tools/sim/first-rematch.mjs 8` og `node --import tsx tools/sim/first-session.mjs 8`. De 32 figurer fordelte sig over fire klasser. Én kom længere med en uændret omkamp, alle 32 med et Attack-point. Efter 12½ timers fravær klarede 31 af 32 Greenfields med udstyr alene og 32 med point alene. Det bygger videre på [første spilgang](FIRST_SESSION_DA.md).

`node --import tsx tools/sim/bellwarden.mjs` modellerer 512 forløb med forskudte besøg, 1, 3, 6 og 20 medlemmer og 2, 8, 24 og 48 timer mellem besøgene. Alle gennemførte. En enkelt ny figur brugte seks forsøg på henholdsvis 20, 40, 120 og 240 timer. Modellen holder figurerne faste og fordeler besøg jævnt. Den estimerer ingen sandsynlighed for at spillere vender tilbage.

Efter QA-build tester `node --import tsx tools/smoke/expedition-check.mjs` en disponibel browserkonto, en afbrudt kvittering, genspil, tre faser, rotation og afhentning. Kun testserverens ur flyttes. `tools/visual/bellwarden-check.mjs` bruger de faktiske kamphændelser. Se [kunstgennemgang](../art/VISUAL_AUDIT.md).

## Browserprøver på pc, 1. januar 2027

| Prøve | Observation |
| --- | --- |
| `first-steps-check.mjs` | Efter et Attack-point og et nyt Push gik de valgte Monk-, Ranger- og Mage-figurer fra trin 3 til 4. Warrior nåede trin 5. Første fund, sammenligning og skift af udstyr blev afprøvet med Monk. |
| `return-find-check.mjs` og `welcome-back-check.mjs` | Korte og lange besøg med disponibel browserfigur. Efter 24 simulerede timer åbnede Gear det foreslåede fund. Efter 48 timer viste skærmen loftet på 24 timer og Push startede et nyt forsøg. |
| `expedition-check.mjs` | Klanoprettelse, fokus i journal og efter replay, Escape og Back, afbrudt svar efter gennemført forsøg, tre faser, ny rejse og 50 Gold afhentet i en anden rækkefølge. 320×568, 360×640, 390×844, 412×915 og 640×320. |
| `save-integration-check.mjs`, `cloud-save-check.mjs` og C3-flow | Alle 16 lagringsprøver bestod i Chromium 141, inklusive schema 1, offline-boss og sæsonskifte. Offline klasseskift, genopkobling og afvisning af en forældet klient bestod også. Forge, låse og salvage bestod i Chrome 159. |

Ved genkørsel i Chrome 159 bestod 17 lagringsprøver. Testen ved Ashen King fremtvang en pause mellem sletning og omdøbning i to IndexedDB-transaktioner. Hovedfilen manglede midlertidigt, mens den kontrollerede midlertidige fil og backup fandtes. Efter endt skrivning matchede hovedfilen den midlertidige fil byte for byte. Testen venter nu på en stabil læsning og kontrollerer fortsat hovedfilen. Den oprindelige sporadiske fejl blev ikke fanget med samme instrumentering.

Den første cloud-prøve sammenlignede 26 XP med 20 XP fra et tidligere tidspunkt. Testen sammenligner nu første gendannelse med game-core ved samme afregningstidspunkt, inklusive checksum. En forsinket loginprøve gav 38 XP efter 48.251 ms fra et udgangspunkt på 20 XP, præcis som beregnet. Testene ændrer hverken save-format eller offline-afregning. En gammel klient er dækket gennem ældre kommandoer og saves. GitHubs separate Android-prøve fra 0.17.108 til 0.17.109 bestod. [Den gamle webklient mod den nye authority](LEGACY_SOCIAL.md) er siden testet særskilt.

## Vagtblus i landsbyen

Bed spilleren vælge et nyt regionalt mål under Village → Beacons. Kontrollér om forskellen mellem det første blus for en sejr og sideblussene for klassens unikke fund er til at se. Lad spilleren markere en manglende genstand, gå tilbage og vælge mellem Farm og Push. Spørg hvad spilleren forventer der sker ved et klasseskift.

## Tre korte mennesketests, endnu åbne

1. **Første nederlag, 5 minutter.** Lad en ny spiller nå nederlaget uden hjælp. Spørg hvad der er beholdt, hvad der kører nu og hvad de ville gøre inden næste Push. Notér første tryk, om spilleren selv finder træning, og hvad de forventer at ændre.
2. **Klan, 5 minutter.** Lad spilleren finde et fælles mål med alle andre offline. Bed dem forklare, hvem der får Gold og hvornår. Afprøv Back fra journal og replay, og spørg hvad bølgen betyder. Gentag med reduceret bevægelse og TalkBack.
3. **Tilbage efter 24–48 timer, 5 minutter.** Giv ingen påmindelser i spillet. Lad en anden testkonto afslutte fasen imens. Se om spilleren finder optjent Gold, forstår offline-loftet på 24 timer og vælger mellem udstyr, træning, Farm og Push. Spørg hvilken grund de selv ser til at komme igen.

Notér kun observationer og tider uden login eller saves. Test ved lav lysstyrke og med store skrifttyper. Mål opvarmning og batteri over længere tid på en fysisk telefon.
