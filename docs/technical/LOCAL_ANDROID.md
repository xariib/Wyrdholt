# Lokale opdateringer i Android-appen

## Status for 0.17.108
Den installerede udgave kender kun projektets offentlige opdateringskilde. En lokal webside kan ikke tilføje en ny kilde til den. Når release-nøglen kun findes i GitHub Actions, kan pc'en bygge og teste uden signering. Der er ingen installerbar lokal opdatering i den situation. Lad den eksisterende installation og dens data blive på telefonen. Brug [den isolerede browsertest](PHONE_WORLD.md) til afprøvning uden nøgle.

## Afprøvning uden udgivelse

Brug Node 24, projektets installerede pakker, OpenSSL 3, JDK 21, Android SDK 36 med Build Tools 36.0.0 og en lokal cache med projektets Gradle-distribution og afhængigheder. Værktøjet bruger Gradle offline. Angiv pc'ens aktuelle private IPv4-adresse og behold den på samme netværk.

```powershell
node tools/dev/local-android.mjs init 192.168.50.10
node tools/dev/build-local-android.mjs --verify-only
node tools/smoke/local-android-check.mjs
node tools/visual/app-updates-check.mjs
```

`init` opretter et pc-certifikat til den valgte adresse og en tilfældig adgangsnøgle. Det starter ingen server. Gentagelse med samme adresse bevarer parringen. Et nyt certifikat, en ny adresse eller en mistet adgangsnøgle kræver et nyt manuelt installeret, signeret build. Certifikatet gælder i 730 dage. Ingen Android- eller Windows-tillidsindstillinger skal ændres. Hold hele `artifacts/local-android/` privat, inklusive nøgle, parring, APK'er og arbejdskopier. Den parrede APK indeholder adgangsnøglen. Læg den aldrig på et offentligt feed.

`--verify-only` bygger i en separat arbejdsmappe og tester pakken uden signering. Den må ikke installeres. Transporttesten bruger tilfældige testdata og accepterer kun pc'en selv på port 9444. Menutesten bruger en midlertidig browserfigur og en simuleret Capacitor-grænseflade. Den almindelige Android-opdatering beholder sin offentlige kilde og sine signaturkrav.

## Første parring på en fysisk testenhed

Kun muligt med samme private release-nøgle som den installerede app. Se [Android signing](ANDROID_SIGNING.md). Den lokale bygger bruger `WYRDHOLT_KEYSTORE_FILE`, `WYRDHOLT_KEYSTORE_PASSWORD`, `WYRDHOLT_KEY_ALIAS` og `WYRDHOLT_KEY_PASSWORD` i miljøet. Gem aldrig adgangskoder i repository eller chat. Brug ingen debugnøgle.

1. Kontrollér den installerede pakkes versionskode. Ud fra lokal versionshistorik svarer 0.17.108 til kode 147. Det er en beregning, indtil koden er aflæst på en fysisk enhed. Den lokale bygger starter ved 148 og tæller videre fra de lokale release-mapper. En erstatning skal have højere kode, samme pakkenavn og identisk certifikat. En senere offentlig opdatering skal også have højere kode end den installerede lokale udgave.
2. Kør `node tools/dev/build-local-android.mjs` med korrekt signering. Kun verificerede udgaver placeres under `artifacts/local-android/releases/<kode>/`. Overfør kun den verificerede APK via USB til en fysisk testenhed med disponibel figur. Åbn filen på telefonen. Fortsæt kun hvis Android tilbyder at **opdatere** den eksisterende app. Undgå afinstallation, nulstilling og rydning af data. Kontrollér figur og version efter installationen.
3. I den parrede udgave er forbindelse til hosted Realms og cloud-synkronisering sat på pause. Spillet gemmer lokalt og fortsætter journalen for en allerede tilknyttet figur. Der uploades ingen spillerdata til opdateringsserveren. Undgå at fortsætte samme figur på en anden enhed. Gendannelse og tilbagevenden til et forbundet build med et rigtigt save kræver særskilt fysisk kontrol.

## Efterfølgende lokale opdateringer

Hver APK kræver den oprindelige signatur. Byg endnu en version. Start derefter den private server med det faktiske nye versionsnummer, eksempelvis `node tools/dev/local-android.mjs serve 149`. Serveren bruger udelukkende den valgte private adresse og port 9444. Den accepterer højst det tilhørende /24 inden for det aktuelle subnet og kræver appens parring. Browserens testverden på 9443 er separat. Ingen portvideresendelse er nødvendig.

Åbn **Menu → App updates → Check for updates → Download update** på samme betroede Wi-Fi. Spillet gemmer før hentning og igen inden overdragelsen til Android. Appen kontrollerer størrelse, SHA-256, pakke, version, minimumskrav og release-certifikat. Android beder om bekræftelse. Ved annullering kan **Install update** bruge den verificerede fil igen. Lukning af menuen under download udskyder installationen. Spillet kan fortsætte, selv om pc'en er slukket. Stop serveren med Ctrl+C efter prøven.
