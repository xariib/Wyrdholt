# Wyrdholt: Idle – udviklingsopdrag til Codex

Arbejd i [xariib/Wyrdholt](https://github.com/xariib/Wyrdholt) med den aktuelle `main` som udgangspunkt. Du har ansvar for at implementere, afprøve og integrere de fem opdateringer nedenfor i rækkefølge. Begynd at kode i første arbejdsgang. Giv mig korte statusbeskeder på dansk. Bevar engelsk som spillets sprog og følg repoets sprogbrug i kode og dokumentation.

Mit mål er et mobil-RPG, hvor jeg kan nå noget på fem minutter om morgenen, bruge en halv time på at finjustere min helt om aftenen og glæde mig til at vende tilbage næste dag. Det skal være sjovt at opdage, hvorfor et forsøg lykkedes, finde en ny kombination af udstyr og se verden ændre sig gennem mine bedrifter. Aktive valg skal fungere sammen med automatisk kamp og meningsfuld offlinefremgang.

## Sådan starter og fortsætter du

1. Kontrollér repo, gren, seneste commits og lokale ændringer med `git remote -v`, `git status --short --branch` og `git log -5 --oneline`. Hent seneste `origin/main`, når GitHub er tilgængelig. Bevar lokalt arbejde. Brug en afgrænset arbejdsgren eller worktree til hver sammenhængende leverance. Arkivgrene er historiske referencer. Den gennemgåede baseline var `41918c6`. Nyere arbejde skal med.
2. Læs `AGENTS.md`, `CLAUDE.md`, `README.md`, `docs/ARCHITECTURE.md`, `docs/design/GAMEPLAY_SYSTEMS.md`, `docs/technical/DETERMINISM.md`, `docs/technical/CLIENT_RUNTIME.md` og `docs/technical/BUILD_AND_DEPLOY.md`. Læs de relevante C3-kontrakter og `docs/technical/ONLINE_AUTHORITY.md`, når du berører udstyr eller onlinespil. Bekræft den aktuelle funktion i koden, tests og den rigtige brugerflade. Nogle ældre designtekster beskriver tidligere versioner.
3. Genbrug repoets opgavestyring. Hvis der mangler en samlet oversigt, opret én kort fil i `docs/project/` med opgave-id, afhængigheder, status, beslutninger, testresultater, relevante commits og næste konkrete handling. Gem planens omfang og acceptkriterier, så en ny Codex-session kan fortsætte fra repoet. Opdatér den ved hver afsluttet del. Ved genstart kontrollér den seneste kode og fortsæt fra første uafsluttede opgave.
4. Brug versionsnavnene 0.18–0.22 som milepæle. Følg projektets rigtige versions- og signeringsproces ved udgivelse. Del hver milepæl i små spilbare leverancer. Få den enkleste komplette spiloplevelse til at virke fra normal navigation gennem lagring og genåbning, og udvid derefter. Undgå tomme menuer, døde knapper, demonstrationsdata i produktion og store uafsluttede omskrivninger.
5. Fortsæt selv gennem implementering, test og rettelser. Stop kun for en konkret blokering eller en beslutning, der kræver mig. Hvis én del afventer godkendelse, fortsæt med uafhængigt arbejde. Hold progression, balance, gemmeformat og økonomi som særskilte beslutninger. Fremlæg et konkret forslag med konsekvenser, før en ændring af disse regler låses fast. Afprøv forslag i isolerede simuleringer, mens afgørelsen afventes.

## Spilregler og tekniske rammer

- Bevar én vedvarende karakter, to lærte klasser, separat Mastery, automatisk kamp, manuelt valg af nye zoner, optjente belønninger ved nederlag og sikker Farm efter et mislykket Push. Respektér eksisterende offlinegrænser, Channel Mana, kampens fastholdte startbuild og kølagte ændringer. Alle fire klasser skal kunne klare soloforløbet. Sociale aktiviteter er valgfrie.
- Bevar interne Emberbound-identifikatorer, eksisterende ejerskab, klassevalg, gemte builds, gamle kampe, Android-pakke og signeringsidentitet. Giv eksisterende spillere adgang til relevant nyt indhold ud fra deres faktiske fremskridt. Undgå dobbeltudbetaling og krav om at starte forfra.
- Placér kamp, belønningsregler og simulation i `packages/game-core`, indholdsdata i `packages/game-content` og delte kontrakter i `packages/shared-types`. Brug projektets heltalsenheder, seedede tilfældighed og tidsmodel. Versionér ændrede regler og indhold. Gamle replays og igangværende kampe skal stadig kunne afvikles med deres oprindelige data.
- `apps/mobile` viser resultater og sender kommandoer. React håndterer brugerfladen, PixiJS afspiller kampens log. `apps/server` validerer onlinehandlinger, adgang, tid, delte resultater og udbetalinger. Brug eksisterende kvitteringer og transaktioner, så gentagne kald kun giver belønningen én gang. Planlæg opgraderinger, så ældre klienter kan håndteres sikkert.
- Brug TypeScript til spil- og appkontrakter og JavaScript til enkel tooling. Genbrug eksisterende systemer for loadouts, Forge, loot, quests, sæsoner, kosmetik, klaner og replay. Lad gameplay fungere uden køb, tvungne annoncer eller betalte konkurrencefordele.

## 0.18 · Combat & Progression

**Første leverance er 18.1.** Målet er, at spilleren kan mærke forskellen på to forsøg og selv vælge næste handling.

### 18.1 · Første nederlag og revanche

- Start i `apps/mobile/src/game/attempts.ts`, `apps/mobile/src/ui/overlays/Overlays.tsx`, `apps/mobile/src/ui/screens/Adventure.tsx` og `apps/mobile/src/game/settlement.ts`. Læs `docs/playtests/FIRST_SESSION_DA.md`. Genskab problemet på en disponibel figur, og tilføj en regressionstest.
- Forsøgshistorikken kan vise “Same build” efter et brugt point. Sammenlign det build, der faktisk blev brugt i hvert forsøg, herunder klasse, level, Mastery, relevante udstyrsændringer, skills, statpoint, specialisering og Rift Art. Håndtér kølagte valg og ældre historik med manglende oplysninger. Markér usikre sammenligninger neutralt.
- Vis resultatet øverst med få ord og et tydeligt visuelt fremskridt. Ved et nyt trin kan spilleren fx se “Stage 3 → 5”. Ved nederlag på samme trin kan spilleren se ændringen i resterende fjende-HP, når kampene er sammenlignelige. Undgå at tilskrive ét bestemt valg hele forbedringen uden målegrundlag.
- Saml beholdt XP, Mastery, guld og loot med næste relevante handling. Brug eksisterende genveje til træning, sammenligning af nyt udstyr, Farm og Retry. Vis det ændrede valg efter træning. Markér kort, når spilleren passerer sin tidligere grænse. Undgå gentagne popups ved automatisk Farm.
- Et referenceforsøg med 32 starter pr. klasse i Greenfields på indhold 0.26 viste, at 9 af 128 nåede længere ved straks at prøve igen, mod 128 af 128 med ét point i Attack. Gentag sammenligningen med samme startværdier, uden nyt udstyr eller ventetid. Brug tallene som observationer om den testede version.

**Færdig når** en ny spiller kan tabe, forstå hvad der er beholdt, bruge et point, prøve igen og se forskellen. Kontrollér også samme trin, dårligere resultat, reelt uændret build, gammelt historikformat, genindlæsning, klasseskift og et offlineforløb. Hold denne første rettelse fri for ændringer i kampbalance, XP og loot.

### 18.2 · De første 30 minutter og næste besøg

- Gør valget af aktiv og alternativ klasse entydigt. Vis en kort animation og én styrke pr. klasse. Introducér kun næste relevante valg ad gangen. Gør første level, første brugbare fund, eliten på trin 5, første Rift og første bosssejr til tydelige milepæle.
- Vis ved tilbagekomst ét vigtigt fund, én synlig forbedring og en direkte vej til at bruge den. Bevar adgang til alle belønninger, offlineperiodens detaljer og information om eventuelt nået tidsloft.
- Mål første nederlag, første brugte point, første elite, første bossforsøg, første sejr og næste besøg for alle fire klasser. Sammenlign udstyr alene, point alene, begge og ingen ændring. Test nye spillere uden instruktioner, når mennesker er tilgængelige. Registrér hvor de tøver, og om de kan forklare, hvad de selv ændrede.

### 18.3 · Training Grounds

- Genbrug `packages/game-core/src/encounter/sparring.ts`, `prepareSparringFight`, `sparringTargets`, gemte loadouts og øvevisningen i `CombatView.tsx`. Giv adgang fra Gear og relevante nederlag. Lad senere landsbyen åbne samme funktion.
- Vælg en allerede nået modstander og sammenlign aktuelt udstyr med en ændring eller to gemte builds. Tillad en enkel prøve, før spilleren har to gemte builds. Afvikl parrene med samme fjende, startbetingelser, regelversion og seed. Forklar fuldt startliv i træning kontra medbragt HP i et rigtigt Push.
- Vis sejr, tid, resterende liv, skade pr. sekund og de vigtigste udløste effekter. Tilbyd hurtig sammenligning over 100 parrede, reproducerbare forsøg med sejrsrate og medianer. Vis en repræsentativ kamp. Hold telefonen responsiv og tillad afbrydelse. Brug faktiske resultater i alle felter.
- Kør træning på isolerede kopier. Kontrollér, at gentagelser hverken ændrer heltens rigtige build, fremtidige tilfældige udfald, ressourcer, permanente fremskridt, belønninger, missioner eller daglige forsøg. Lad spilleren aktivt vælge at anvende et gyldigt build via den normale kommando.

### 18.4 · Tempo og mål mellem levels

Genmål forløbet til level 40 med flere seeds, alle klasser, korte og lange besøg og offlineperioder. En tidligere Mage/Warrior-simulering målte knap 40 dage fra 35 til 38. Undersøg, hvor længe der faktisk går mellem meningsfulde valg. Afprøv delmål, nye taktiske valg eller målrettede jagter i lange huller. Vis før/efter for tidsforbrug, variation, skade, økonomi og ventetid, før XP-kurve eller progression ændres.

## 0.19 · Class Identity

### 19.1 · Bosser med genkendelige faser

Start med Elder Root og byg en komplet kamp fra optakt til sejrsbelønning. Vis, hvad der er ved at ske, gennem positur, lyd, ikon og en kort indikator. Giv spilleren forudsigelig modspil gennem forberedelse, udstyr og klassevalg. Kampene skal kunne afgøres automatisk, også offline.

| Boss | Ny adfærd og spillerens valg |
|---|---|
| Elder Root | Levende rødder heler bossen. Områdeskade fjerner dem, mens koncentreret skade kan overhale helingen. |
| Hollow Matron | En kokon beskytter hende, mens nye yngel kommer frem. Spilleren kan bryde kokonen eller rydde flokken. |
| Caldera Drake | Varme bygger op til en tydelig anden fase. Prøv en hurtig afslutning eller beskyttelse mod udbruddet. |
| Ashen King | Tre kampformer med forskellige rytmer, forsvar og sårbare perioder. Byg videre på den eksisterende rangstige og kronen. |
| Bell Keeper | Lad klokkeslagene bygge videre på den brændende forbandelse. Gør næste farlige slag læsbart og giv flere måder at overleve på. |

Giv hver boss en kort introduktion, unikke faseskift, dødsanimation, sejrsøjeblik og en genkendelig belønning. Genbesøg skal kunne springe introduktionen over. Bevar særregler for tidsgrænser, allerede reserveret loot og genoptagelse. Test ved præcis faseskift, samtidige hændelser og sidste tilladte millisekund.

### 19.2 · Alle 16 specialiseringer

Læs `packages/game-content/src/specializations.ts`, `talents.ts` og `docs/reports/BUILD_VERIFICATION.md`. Bevar grenens kendte spillestil og giv den et særpræget automatisk slutangreb. Følgende arbejdstitler og mekanikker er designforslag, der skal afprøves i Training Grounds.

| Klasse | Gren | Ultimativ evne og samspil |
|---|---|---|
| Warrior | Red Blade | **Crimson Harvest** udløser opbyggede blødninger og forlænger et vellykket angreb. |
| Warrior | Shieldwall | **Living Fortress** absorberer en salve og sender en afgrænset del tilbage. |
| Warrior | Ironbound | **Anvil Heart** omsætter optagede slag og rustning til et tungt hammerslag. |
| Warrior | Breaker | **Earthshatter** bryder rustning og åbner et kort skadevindue. |
| Mage | Cinderweaving | **Wildfire** spreder antændte gløder ved en kædereaktion. |
| Mage | Mirrorcraft | **Mirror Army** bruger opsparet skjold til kortvarige spejlekkoer. |
| Mage | Stormcall | **Tempest** kæder lyn mellem fjender og samler ladningen mod et enkelt mål. |
| Mage | Frostscript | **Absolute Zero** udløser et isbrud ved nok kulde. Begræns kontrollen mod bosser. |
| Ranger | Forked Bow | **Briar Volley** fordeler skud mellem mål og rammer markerede fjender igen. |
| Ranger | Adder Fang | **Venom Nova** udløser giftstakke i en eksplosion. |
| Ranger | Deadeye | **Execution** belønner vedvarende fokus med et præcisionsskud mod en såret fjende. |
| Ranger | Trailblazer | **Wild Hunt** fører fart og skade videre mellem mål. |
| Monk | Gale Fist | **Thousand Palms** belønner præcise komboserier med en storm af slag. |
| Monk | Stone Form | **Mountain Stance** samler modstået skade til et modsvar. |
| Monk | Dawn Palm | **Ascension** omsætter overskydende heling til en kraftig offensiv impuls. |
| Monk | Hollow Bell | **Final Resonance** udløser en rytmisk trykbølge, der forstærkes i grupper. |

Giv hver gren sin egen optakt, udløsning, effekt, lyd og læsbare ikonform. Differentier også mellemtrin og Hunt-valg, hvor ens mekanikker udvisker identiteten. Sæt grænser på kædereaktioner, refleksioner og kontrol. Bevar eksisterende point, respec, loadouts og gamle kampversioner.

**Færdig når** hver gren har en dokumenteret styrke, en reel afvejning og en levedygtig solovej. Sammenlign alle grene med opnåeligt udstyr mod grupper, enkeltmål, lange kampe og tidsbegrænsede mål. Test også spillere på vej mod slutangrebet.

## 0.20 · The Living Village

### 20.1 · Landsbyen og historiens første fem kapitler

Byg et sammenhængende, håndtegnet pixelmiljø i portrætformat. Vis helten i sit aktuelle udstyr. Lad landsbyen vokse gennem handlinger i spillet. Første besøg kan begynde ved et bål med en tilrejsende smed. Efter Elder Root kan nye bjælker og en levende smedje vise, hvad sejren betød. Giv erfarne spillere deres optjente landsbytrin ved første besøg.

| Sted | Spilbar funktion |
|---|---|
| Training Grounds | Åbn den eksisterende træning og gemte sammenligninger. |
| Blacksmith | Forge, materialer, sockets, runer og opgraderinger. |
| Alchemist | Potions med tydelig pris, effekt, varighed og offlineforbrug. |
| Beast Sanctuary | Find og vælg companions. Vis den valgte ledsager i landsbyen og på eventyr. |
| Adventurer’s Guild | Bounties og sidenhen ekspeditioner. |
| Trophy Hall | Vis besejrede bosser, samlinger, sjældne fund og personlige rekorder. |
| Tavern | Navngivne NPC’er med korte fortællinger, personlige quests og genbesøg. |
| Guild Hall | Åbn klaner, fælles projekter og raids via de eksisterende sociale funktioner. |

Bevar hurtige genveje til de funktioner, spilleren bruger ofte. Åbn hvert sted sammen med dets første rigtige funktion. Integrér de nuværende familiars, kosmetiske køb og klanprojekter. Giv pets egen bevægelse og reaktioner. Eventuelle kampbonusser skal vurderes særskilt.

Lad en gammel skov gradvist miste grænsen til åndeverdenen. Fortæl historien gennem korte sekvenser, NPC'er, trofæer, genstande og synlige ændringer i landsbyen. Giv hvert kapitel en karakter, et lokalt problem, en opdagelse og en konsekvens. Gør scenerne mulige at springe over og genbesøge.

| Kapitel | Område | Historisk vendepunkt |
|---|---|---|
| I | Greenfields | De første tegn på forbandelsen |
| II | Darkwood | Skovens forsvundne vogtere |
| III | Ashen Mountains | Det faldne kongerige |
| IV | Wisp Fen | De dødes hvisken |
| V | Cinder Spire | Porten til den anden verden |

### 20.2 · Samlerbog og målrettet jagt

Udvid Bestiary, udstyrssporing og samlinger med en samlet bog over fund, kilder, manglende varianter, kendte chancer og genveje til relevante aktiviteter. Skeln mellem fundet, ejet og låst op som udseende. Giv et tydeligt fremskridt mod ét selvvalgt, sjældent stykke. Sammenlign modeller for dubletter, der giver materialer eller en garanti. Bevar værdien af det almindelige drop og gør konsekvenserne for jagttid synlige. Tjek den eksisterende garantilogik for signaturudstyr, før du indfører en ny regel.

### 20.3 · Crafting og personligt udstyr

Afklar først, hvad der sker med et gemt build, når den samme genstand får en ny effekt. Vælg en tydelig regel for, om buildet følger den aktuelle kopi eller en bestemt version. Kontrollér kampcachen, `packages/game-core/src/save/codec.ts` og replays. Test to ens genstande med forskellige runer samt en ændring af effekten på samme instance-ID. Den aktive kamp skal bevare sin oprindelige effekt, og den næste skal se den nye.

1. Skab en afgrænset vej fra bossmateriale til opskrift, forhåndsvisning, bekræftelse og en ny konkret genstand. Bevar eksisterende Forge, loot-regler og salvage.
2. Tilføj sockets på udvalgte genstande og runer, som giver forskellige taktiske valg. Definér præcist, hvordan runer flyttes, fjernes og beskyttes ved fusion, automatisk oprydning eller nedbrydning.
3. Tilføj Enchanting af én egenskab og Legendary Powers, der ændrer bestemte klasseevner. Vis gevinst, tab, grænser og pris før forbrug. Sammenlign fulde sæt, blandede sæt og enkeltstående unikke fund.
4. Indfør transmog med forhåndsvisning på helten. Hold udseende og kampstatistik adskilt. Bevar oplåste designs ved udstyrsskift, klasseskift og gendannelse.

**Færdig når** den samme ejer kan finde et stykke, modificere det, afprøve det, gemme det i et loadout, spille offline og hente det på en anden enhed. Beskyt låste, udstyrede, kølagte og reserverede kopier. Genvalidér eksakte instance-ID’er ved bekræftelse. Ved afbrudt skrivning eller gentaget kald skal både ejerskab, materialer og udbetaling være konsistente.

## 0.21 · Beyond the Spire

### 21.1 · Nye regioner

Udvid kampagnen i denne rækkefølge. Færdiggør Frostveil Peaks med alle tilhørende funktioner, før du skalerer arbejdet til de øvrige.

| Kapitel | Region | Fortælling og taktisk tema |
|---|---|---|
| VI | Frostveil Peaks | De frosne guder. Kulde, rustning og rytme. |
| VII | Sunken Kingdom | Riget under havet. Tidevand og skiftende fjendegrupper. |
| VIII | The Hollow Realm | Forbandelsens oprindelse. Spejlinger og skiftende forsvar. |
| IX | Worldtree | Den sidste vogter. En afslutning, der samler tidligere lærte strategier. |

Giv hver region egne landskaber, fjendefamilier, eliter, boss, sjælden zonefjende, klasseegnede fund, kapitelmål, musik og synlig betydning for landsbyen. Kontroller progression, rejseregler, Farm, offline, Bestiary, målsporing, loot-tabeller, leaderboards og gamle saves. Bevar manuel indgang og målet om solospil for alle fire klasser.

### 21.2 · Tre aktiviteter til forskellige spillemønstre

- **The Endless Tower.** En selvstændig opstigning med varierende regler, minibosser, boss hver tiende etage, registreret højeste etage, genoptagelse og tydelige belønningsgrænser. Test dybe etager for talgrænser, gentaget loot og uendelige kampe.
- **Corrupted Dungeons.** Udbyg Briar Vault med valgfri sværhedsgrad og ugentlige, synlige regler. Skab derefter nye dungeons. Afprøv regenererende fjender, eksplosive kritiske træffere, tilkaldte hjælpere, reduceret healing og smittende gift. Vis ugens regler før holdvalg. Test kombinationer for uløselige kampe. Lad spilleren se en afgørende hændelse efter kampen.
- **Expeditions.** Spilleren vælger destination, risiko, forventet tid og belønning. Brug eksplicitte afsendelses- og afslutningsregler. Forklar samspillet med almindelig Farm. Afprøv offlineafvikling, tidsloft, afbrydelse, fuldt inventory, gentagne krav og genåbning på en anden enhed.

**Færdig når** en spiller kan følge hele historien gennem Worldtree, vælge en kort daglig udfordring, planlægge et længere mål og vende tilbage til et korrekt afregnet resultat.

## 0.22 · United Realms

Byg oven på de nuværende konti, servervaliderede resultater, lånte builds, Briar Vault, klanmissioner, fælles ressourcer og Cinder Breach. Bevar solo- og offlineoplevelsen.

### 22.1 · Dungeons, venner og klanliv

- Undersøg først, om tre belønnede sejre som udlånt hjælper kan bruge hele dagens loft før spillerens eget dungeonforsøg. Reproducér det i en servertest. Vis den reelle belønningsstatus inden start, og vurder særskilt at reservere lederens udstyrschance.
- Vis hvem ens helt har hjulpet, hvilken kamp det var, og hvad holdet opnåede. Respektér samtykke til deling, medlemskab og privatliv.
- Giv Guild Hall fælles byggeprojekter, ugentlige klanekspeditioner, synlige trofæer, bannere og mål, som små klaner også kan gennemføre. Lad fælles fremskridt åbne aktiviteter og udsmykning.
- Tilføj klanbeskeder og chat med adgangskontrol, begrænset frekvens, mute, blokering, rapportering og moderation. Kontrollér rettigheder ved udmeldelse, udelukkelse, genindmeldelse og lederskifte. Brug kun testkonti til validering.

### 22.2 · Raids og fælles bosser

- Giv raids en kalender med lokal tidsvisning, tilmelding, påmindelser efter spillerens valg og en tydelig ready-status. Udvid med bossfaser, der kræver forskellige styrker. Gør samtidig deltagelse tydelig ved tilmelding.
- Byg asynkrone klanbosser og dernæst en World Boss, hvor hele serveren bidrager over flere dage. Vis personligt bidrag, fælles fremskridt og resultat ved næste besøg. Alle tidszoner skal have mulighed for at bidrage.
- Test flere samtidige drabsslag, forsinkede svar, mistet forbindelse, genforsøg og lukning af eventet. Serveren skal kunne verificere hvert bidrag og sikre én korrekt afregning pr. berettiget spiller.

### 22.3 · Asynchronous Arena

Gennemfør automatisk kamp mod et versionsbundet snapshot af en anden spillers frivilligt delte build. Indfør særskilte PvP-regler, passende matchmaking, tydelig visning af resultat og rangændring, beskyttelse mod gentagen udbetaling, replay og primært kosmetiske belønninger. Test alle 16 specialiseringer mod hinanden, lange forsvarskampe, timeouts, forældede snapshots og fair placering ved lige resultater. Hold personlig PvE-fremgang og eksisterende topplaceringer intakte.

## Grafik, lyd og mobiloplevelse gennem alle fem opdateringer

Integrér kvaliteten i den funktion, der udvikles. Brug `.agents/skills/wyrdholt-pixel-art-director/SKILL.md`, de tilhørende reviewtrin og `docs/art/`. Find det aktivt anvendte asset og dets forbruger før redigering. Følg repoets praksis for art-grene, ejerens gennemgang af en repræsentativ scene før masseudskiftning og godkendelse af betalte jobs.

- Fra 0.18 skal første fund, sjældent loot, kritiske træffere og level-up kunne mærkes gennem kort animation og originale lyde. Fra 0.19 får hver specialisering og boss egne bevægelser, optakt, kontakt, reaktion og afslutning.
- Fra 0.20 skal våbenfortryllelser og Mythic-udstyr kunne genkendes på helten. Variér rustningernes silhuetter og materialer. Animér ledsagerne. Indfør dag og nat, tåge, regn og sne med respekt for regionens karakter. Hold skift i lys og vejr visuelle, medmindre en særskilt kampregel er besluttet.
- Giv eksisterende og nye regioner hvert sit originale musiktema og miljølyd. Følg projektets lydindstillinger, respekter mute, og begræns gentagelser. Gem kilde, ophav og brugsret til nye assets.
- Layout i portrætformat skal fungere ved 320, 360, 390 og 412 CSS-pixels bredde, med systeminsets, Android Back, store tal, lange navne og reduceret bevægelse. Start hver skærmrevision med den mest teksttunge berørte visning. Hold rutinehandling og belønning samlet. Brug korte labels, ikoner med tilgængelige navne og detaljer ét tryk væk. Bevar læsbarhed uden farvekoder alene.
- Sammenlign før/efter ved faktisk telefonstørrelse, i silhuet og gråtoner. Inspicér normale og hurtige angreb, udstyr i bevægelse, skærmkanter og ydelse. Respektér budgettet på 32 MiB afkodet kampgrafik, frigiv ressourcer ved sceneskift og kontrollér Chrome/WebView 97-kompatibilitet.

## Verifikation og udgivelse

Brug Node 24, låsefilen og de aktuelle kommandoer fra README. Kør `npm ci` på en frisk checkout. Kør målrettede tests undervejs. Brug følgende fælles kontroller ved relevante leverancer fra repoets rod.

```sh
npm run typecheck
npm run check:purity
npm test
npm run check:art
npm run build:web
```

Ved ændringer i simulation, regler eller indhold skal replay, gamle versioner, offlineparitet og relevante motorer kontrolleres med repoets parity-værktøjer. Undersøg afvigelser, før forventede resultater opdateres. Test tidligere saves både før og efter genstart, fejlet skrivning, dobbelttryk, samtidige enheder og cloud-gendannelse efter relevans.

Kør gameplay og UI på et dedikeret browserteststed med disponible saves. Brug produktionsbuild til `npm run check:devtools` og QA-build til browserdiagnostik. For 18.1–18.2 skal du installere Chromium eller vælge en eksisterende kompatibel browser og køre følgende kontroller.

```sh
npm run build:web:qa
npm run test:save:web
node --import tsx tools/visual/first-steps-check.mjs
node --import tsx tools/sim/first-session.mjs 32
```

Supplér efter funktion med `tools/visual/builds-review.mjs`, `sets-loadouts-check.mjs`, `mobile-review.mjs`, `tools/smoke/cloud-save-check.mjs`, `online-check.mjs` og `raid-party-check.mjs`. Følg deres aktuelle argumenter. Brug en disponibel lokal server til social test. Gem rå testoutput, spillerdata, credentials, arkiver og APK'er uden for commits.

Følg `docs/technical/BUILD_AND_DEPLOY.md` ved hver spillerrettet leverance. Byg en signeret Android-opdatering med eksisterende identitet og korrekt stigende version. Kontrollér updateren med et disponibelt save, opdatering fra den tidligere version og bevaret figur. Brug aldrig en emulator på min pc. Rapportér separat, hvad der er testet i simulation, browser, på fjernkørt Android, på fysisk telefon og af mennesker. Følg projektets krav til enhedstest og frigivelse. Bekræft først tilgængelighed i spillet, når det stabile feed leverer den rigtige APK, og den downloadede fils SHA-256 matcher.

Afslut hver leverance med en kort status på dansk. Fortæl, hvad jeg kan prøve i spillet, hvilke tests der bestod, hvad der mangler validering, den faktiske udgivelsesstatus og næste opgave-id. Markér delvist arbejde præcist. Hvis en ny session bliver nødvendig, skal næste udvikler kunne fortsætte ud fra repoet og den gemte opgavestatus.

**Gå i gang nu.** Kontrollér udgangspunktet, genskab fejlen med “Same build” og gennemfør 18.1 fra kode til verificeret spilleroplevelse. Fortsæt derfra i rækkefølge.
