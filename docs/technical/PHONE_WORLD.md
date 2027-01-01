# Isoleret telefontest via Wi-Fi

Brug Node 24, projektets lokale afhængigheder og OpenSSL 3 fra Git for Windows. Angiv eventuelt stien til programmet i `OPENSSL`. Start i roden med pc'ens aktuelle private Wi-Fi-adresse. Kør kun én instans.

```powershell
node --import tsx tools/dev/phone-world.mjs 192.168.50.10
```

1. Forbind telefonen til samme betroede Wi-Fi. Overfør **kun** den offentlige `artifacts/phone-world/192.168.50.10/Wyrdholt.crt` til telefonen via USB. Del aldrig `server.key` eller mappen med databasen.
2. Installér filen midlertidigt som CA-certifikat i telefonens sikkerhedsindstillinger på en testenhed, du selv administrerer. Kontrollér navnet og SHA-256 mod terminalen. CA-tillid gælder bredt på telefonen. Fjern testcertifikatet efter brug. Værktøjet udsteder ét IP-certifikat, sletter CA-nøglen efter udstedelsen og ændrer ingen certifikater på pc'en. Det lokale servercertifikat gælder i syv døgn. Ved udløb eller ændret IP skal du genstarte og overføre det nye certifikat.
3. Åbn `https://192.168.50.10:9443/` i Chrome. Stop ved en certifikatadvarsel. Kontrollér dato, adresse og tillid. Kontrollér også at Wi-Fi tillader lokal trafik mellem klienter. Hold pc'en vågen. Der er ikke brug for port forwarding.
4. Opret en ny browserfigur. Tryk **Clan → Link save or log in**, brug et engangsnavn og en ny testadgangskode på mindst 12 tegn. Gå tilbage til **Clan → Start a clan → Create clan → Fight solo**. En anden telefon kan deltage med sin egen testkonto. Den installerede Android-app er adskilt. Brug aldrig live-login eller rigtige saves.
5. Stop med Ctrl+C i terminalen. Ved skjult start viser `artifacts/phone-world/launch.log` proces-id. Kontrollér proces og kommandolinje før du stopper den. Samme IP genbruger den isolerede testdatabase. Et nyt privat browservindue giver en tom klient efter lukning af alle private faner.

## Sammenlign to versioner

Tilføj `--compare` for at bruge HTTPS på port 9444 med en separat browser-origin, webmappe og `compare.sqlite`. Brug samme flag sammen med `--refresh` for at opdatere netop den version. Ved samme IP bruges samme gyldige testcertifikat. Start én proces ad gangen per port. Begge verdener er kun til engangskonti. En figur på 9443 flyttes ikke til 9444.

## Opdatér den åbne test i spillet

Lad serveren køre. Byg en ny browserudgave fra en anden terminal i projektets rod med den samme IP-adresse.

```powershell
node --import tsx tools/dev/phone-world.mjs 192.168.50.10 --refresh
```

Åbn **Menu → App updates** på telefonen. Hvis panelet allerede er åbent, vælg **Check for updates**. Tryk **Save and reload** for at gemme figuren på enheden og åbne den nye udgave. Du kan lukke panelet og fortsætte med den gamle udgave. En fane fra før denne funktion skal først genåbnes efter en almindelig lagring.

Ved netværksfejl kan du forbinde til samme Wi-Fi og vælge **Retry**. Spillet genindlæser kun efter en bekræftet lokal lagring. Ved blokeret lager skal du følge spillets vejledning til gendannelse. Funktionen kræver ingen cloudkonto. Undgå at rydde browserdata eller lukke en privat session, hvis du vil bevare en testfigur.

Hvert build får et nyt id. Værktøjet beholder tidligere JavaScript-filer med indholdshash og udskifter først startsiden og derefter `/phone-build.json`, når filerne ligger klar. Serveren sender `Cache-Control: no-store`. Browseren kontrollerer manifestet, startsiden og det nye programs id på samme origin før opdatering. Mens serveren kører, skal du kun bygge én udgave ad gangen. `--refresh` opdaterer webfilerne. Ændringer i authority eller fælles simulation kræver genstart af testserveren, så klient og server bruger samme regler. Android-opdateringer, APK-signatur, eksterne feeds, certifikater og SQLite berøres ikke af `--refresh`.

## Afgrænsning

Værktøjet bygger statiske Vite-filer uden udviklerværktøjer i en ignoreret mappe. Det sætter `VITE_WYRDHOLT_AUTHORITY_URL` til HTTPS-adressen og lukker verdensvælgeren. En CSP begrænser forbindelser til samme origin og lokale data. Kun webmappen og API'et er tilgængelige. HTTP-authority lytter på en tilfældig port på 127.0.0.1 med samme enkelte tilladte origin som `WYRDHOLT_AUTHORITY_ORIGINS`. HTTPS videresender /v1/ og afviser forkert vært og fremmede origins. SQLite-filen hedder `test.sqlite` under IP-mappen. Der er åbent for testregistrering for klienter på det valgte subnet, højst det tilhørende /24. Der er ingen ændringer i Windows Firewall, Android, Realms eller eksterne feeds.

## Genkørsel

Kør `node --import tsx tools/smoke/phone-update-check.mjs` for at teste opdateringen med to lokale builds på en tilfældig loopback-port. Angiv eventuelt Chrome via `CHROMIUM_EXECUTABLE_PATH`. Testen bruger isolerede browserprofiler og kontrollerer blandt andet netværksfejl, ugyldigt manifest, en konkurrerende skrivelås, genindlæsning og figurens identitet. Den anvender ikke telefonens testserver.

Brug `node --import tsx tools/smoke/expedition-check.mjs` efter QA-build for et separat loopback-forløb med SQLite i hukommelsen og kontrolleret servertid. Det ændrer ikke telefonens verden. HTTPS-kontrollen på pc'en verificerer certifikatkæde og IP med den lokale CA. Browserkontrollen bruger en kortlivet browserprofil med testserverens offentlige nøgle godkendt eksplicit. Fysisk netværksadgang og telefonens egen certifikattillid kræver test på telefonen.
