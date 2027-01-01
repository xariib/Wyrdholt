# Realms · lokal prøve af tilbagerulning

1. januar 2027 bestod skiftet **Worker 21 → kandidat → 21 → kandidat** på den samme midlertidige SQLite-database. Skriptet kalder de to JavaScript-filers `fetch` direkte med en lokal D1-testadapter, projektets SQL-migrationer og syntetiske profiler. Netværkskald er blokeret. Prøven dækker lagringsformat og adfærd ved versionsskift. Den kan ikke bekræfte drift på hosted Realms eller måle ydelsen på D1.

- Worker 21 oprettede to testfigurer og en fælles klan. Kandidaten læste det samme save og lod begge optjene en belønning i fase 1.
- Ved skiftet tilbage til 21 var én belønning afventende i cloud og én endnu ikke afhentet. Den gamle version kunne modtage klanopgaver, ændre udlån og levere de 10 Gold via den eksisterende cloud-protokol. Ekspeditionsregistrene i den todelte sociale tilstand havde uændret kontrolsum.
- Efter genindførelse af kandidaten var begge sociale ændringer og den uafhentede belønning bevaret. Gentagne bidrag, belønningskrav og cloud-kvitteringer gav samme resultat uden dobbeltbetaling. Den gamle version skjuler ekspeditioner, mens den er aktiv.

## Gentag fra projektets rod

Brug Node 24, projektets installerede pakker og en lokal kopi af Worker 21. Skriptet bekræfter kopiens SHA-256 og bygger kandidaten i hukommelsen med indstillingerne fra `tools/deploy/build-realms.mjs`.

```powershell
node --import tsx tools/smoke/realms-rollback-check.mjs artifacts/legacy-social/realms21.mjs
```

| Worker | SHA-256 ved prøven |
|---|---|
| 21 | `edc9d9310147a8fe0723dff16e3028e9076275550220c37c035e7fa4d9819f68` |
| Kandidat | `865ba0f28c6ac0982a2b9852b2e2dda5e1f24c04356ebe609b4a0dd40154bdc3` |

## Udgivelse og beredskab

Realms 22 blev udgivet 1. januar 2027 fra Sites-kilde `4a243a35bb41d29f66c074d59ea22339280536c9`. Den pakkede Workers SHA-256 var `865ba0f28c6ac0982a2b9852b2e2dda5e1f24c04356ebe609b4a0dd40154bdc3`, identisk med den testede. Kun `worker/index.js` ændrede sig. D1-binding, tidligere migrationer, publikum og URL er uændrede. GET af events og guilds med Android-origin gav HTTP 200 før og efter, og kun den nye version annoncerede expeditionVersion 1. Der blev ikke anvendt spillerkonti i drift.

Ved behov for tilbagerulning kan ejeren genudgive den arkiverede Sites-version 21 fra `63534a3f59a4bdf60b7bf9703cf7ed83da18f89d` på samme projekt og med uændret D1. Kontrollér events, guilds og CORS igen. Version 21 skjuler ekspeditioner. Genudgiv den testede version 22 eller en rettet version for at vise dem igen. Den lokale Git-bundle af version 21 er kontrolleret med git bundle verify. Det er en backup af serverprogrammet. Der er ikke eksporteret en kopi af D1 med spillerdata.
