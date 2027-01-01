# Ældre klient mod ny lokal authority

## Resultat 1. januar 2027

Webklienten fra Android 0.17.108 (147) bestod i Chrome 159.0.8154.112 og Chromium 141.0.7390.37 ved 360 × 720 CSS-pixels. APK'en er fra før Bellwarden. Testen bruger de oprindelige webfiler uden at bygge eller installere spillet.

1. En ny Warrior knyttede et login til sin figur og oprettede en åben klan i den gamle brugerflade.
2. Et andet medlem tilsluttede sig gennem den aktuelle lokale API og bidrog i første fase. Den gamle klient modtog både `events.expeditionVersion` og `social.expedition` med det nye bidrag. Den kunne stadig acceptere en almindelig klanopgave.
3. Testen stoppede authority-serveren. Figuren kunne skifte til Ranger og fik en fejl ved forsøg på cloud-synkronisering. Efter 60 simulerede sekunder genåbnede spillet med Ranger, mens serveren stadig var stoppet.
4. Efter genstart af serveren gennemførte klienten den afbrudte skrivning og synkroniserede offlineforløbet. Serveren viste samme figur, øget XP og aktiv Ranger. Klanopgaven var accepteret og ekspeditionens fremskridt uændret.

Det er en browserprøve af social- og save-kompatibilitet. Den dækker hverken Android-installation, fysisk telefon, Play Protect eller hosted Realms.

## Gentag lokalt

Brug Node 24, projektets installerede afhængigheder og en lokal kopi af den oprindelige APK. Sæt eventuelt `CHROMIUM_EXECUTABLE_PATH` til den lokale browser. Fra projektets rod kan den arkiverede fil bruges sådan.

```powershell
node --import tsx tools/smoke/legacy-social-check.mjs artifacts/android-official/android-v0.17.108-147/baseline/Wyrdholt-Idle.apk
```

Skriptet kontrollerer APK'ens SHA-256 mod den kendte udgivelse før indlæsning. Webserver og authority lytter kun på `127.0.0.1` med tilfældige porte. Browseren bruger en tom profil, og testen afviser eksterne forespørgsler. Begge konti og testverdenen findes kun i den midlertidige session med SQLite i hukommelsen. Der kræves ingen personlige logins eller saves.
