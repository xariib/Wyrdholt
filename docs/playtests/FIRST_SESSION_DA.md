# Første spilgang i Wyrdholt

## 28. december 2026 · Revanche på indhold 0.26

Kør `node --import tsx tools/sim/first-rematch.mjs 32`. Testen kloner hver figur efter første nederlag og starten på sikker Farm. Ingen tid går i Farm, og intet udstyr tages på. Begge forsøg bruger samme nye run-indeks. Den eneste forskel er ét point i Attack.

| Klasse | Længere straks | Længere med Attack |
|---|---:|---:|
| Monk | 0/32 | 32/32 |
| Mage | 5/32 | 32/32 |
| Warrior | 4/32 | 32/32 |
| Ranger | 0/32 | 32/32 |

Uden træning nåede 103 samme trin og 16 et tidligere trin. Tallene gælder disse 128 par på denne version. Forskellen mellem to almindelige forsøg kan også skyldes andre valg og variation i kampen.

Med Monk og startværdi 2 viste den gamle browserudgave “Same build”, selv om spilleren havde brugt sit første point. Begge nederlag var på level 1 og Mastery 1. Den nye visning viser “Stage 3 → 4” og “Attack 0 → 1”. Ved ens trin sammenlignes fjendens resterende liv kun for samme kampopsætning. En ældre historik uden registrerede valg markeres som ufuldstændig.

## Tidligere måling

16. december 2026 · Greenfields · Spilindhold `emberbound-content/0.25.0-sets-and-challenges`

**Første nederlag kommer hurtigt.** En ny spiller har i disse forløb mellem 36 og 61 sekunder til at forstå kampen, før figuren taber på trin 3 eller 4. Det vigtigste spørgsmål er, om spilleren opdager, at belønningerne er beholdt, og at et point kan bruges med det samme. Vi har derfor gjort træning til en direkte handling på nederlagsskærmen og fremhævet eliten på trin 5 som første mål. Kampbalancen er uændret.

## Resultater

Samme 32 startværdier pr. klasse i fire scenarier gav 512 forløb. Alle nåede niveau 6, åbnede Rifts og nåede bossen på trin 20 inden for 30 minutter. Ingen besejrede bossen i det tidsrum. Medianen var seks nederlag ved seks planlagte forsøg. Tabellen viser det første nederlag og antallet, der gennemførte Greenfields ved det næste besøg.

| Klasse | Første nederlag, median | Uændret | Kun udstyr | Kun point | Begge |
|---|---:|---:|---:|---:|---:|
| Ranger | 37,3 s | 0/32 | 32/32 | 32/32 | 32/32 |
| Mage | 42,5 s | 0/32 | 32/32 | 32/32 | 32/32 |
| Monk | 47,5 s | 0/32 | 28/32 | 32/32 | 32/32 |
| Warrior | 52,6 s | 0/32 | 32/32 | 32/32 | 32/32 |
| I alt | | 0/128 | 124/128 | 128/128 | 128/128 |

Kør `node --import tsx tools/sim/first-session.mjs 32` fra projektets rod. Hvert forløb starter med et forsøg, fortsætter med automatisk træning efter nederlag og prøver igen hvert femte minut, når det er muligt. Efter 30 minutter går der 12½ time offline. Ved næste besøg får ét forsøg op til ti minutter.

I udstyrsscenariet fylder figuren tomme pladser med de første fund. I pointscenariet går point til Attack og første tilgængelige gren i færdighedstræet. Valgene foretages efter nederlag, før nye forsøg og ved tilbagekomst. Ingen ekstra udfordringer, smedning eller aktive kampbonusser. Resultaterne gælder denne rutine. De måler hverken den tidligst mulige sejr eller sandsynligheden for, at en spiller selv finder disse valg.

## Kontrol i browseren

Kør `npm run build:web:qa` og `node --import tsx tools/visual/first-steps-check.mjs`. Fire midlertidige figurer gennemfører oprettelse, første nederlag, træning, nyt forsøg og genindlæsning i Chromium på fire skærmstørrelser fra 320 × 568 til 412 × 915. Uret er styret af testen. Den kontrollerer blandt andet, at figuren beholder XP, guld og det valgte point.

På en Mage på niveau 16 med Mastery 10 faldt mængden af tekst på Character fra 124 til 51 mellemrumsskilte ord, tal og symboler ved 390 × 844. Hele hovedpanelets tekst tælles med, også en eventuel del under skærmkanten. Teknikkerne viser navn, rang og status. Et tryk åbner den præcise effekt.

## Næste test med nye spillere

Lad en ny spiller begynde uden instruktioner. Læg mærke til, om spilleren efter første nederlag kan forklare, hvad der blev beholdt, bruge et point, finde næste mål og selv starte næste forsøg. Følg op ved næste besøg. Hvis spillere finder træningen og stadig oplever de gentagne nederlag som en stopklods, bør tempoet før den første boss vurderes særskilt. Der er endnu ingen observationer fra mennesker i denne test.
