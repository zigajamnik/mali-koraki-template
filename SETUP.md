# Lastna namestitev Mali koraki

Koda iz GitHuba sama ne deluje kot tvoj dnevnik. Vsaka družina potrebuje **svoj Firebase projekt**, v katerem so prijava, podatki in fotografije. Kratek pregled, vse je opisano spodaj:

| Kaj | Kje | Razdelek |
| --- | --- | --- |
| Lasten projekt z dobro izbranim Project ID | Firebase Console | 2 |
| Prijava z Googlom in dovoljene domene | Authentication | 2 |
| Baza Firestore | Firestore Database | 2 |
| Konfiguracija spletne aplikacije v kodi | `.env.local` in GitHub Variables | 3 in 7 |
| Varnostna pravila in indeksi | `firebase deploy` | 4 |
| Prvi administrator | ročno v Firestore | 5 |
| Objava strani | GitHub Pages | 7 |
| Ime aplikacije v Googlovih oknih in e-pošti | Google Auth Platform | neobvezno, 8 |

**Pomembno:** brez koraka 4 aplikacija nima pravil in ne deluje. Enako po vsaki posodobitvi, ki spremeni pravila (razdelek 9).

## 1. Pripravi računalnik

Namesti [Node.js 24 LTS](https://nodejs.org/), [Git](https://git-scm.com/) in za emulator Firestore [JDK 25](https://adoptium.net/). Preveri z `node -v`, `npm -v`, `git --version` in `java -version`. Če PowerShell zavrača skripte, uporabi `npm.cmd` in `npx.cmd` namesto npm in npx.

Za kopiranje projekta sledi [README](README.md). Vse ukaze zaženi v mapi, kjer je package.json. Po prenosu ZIP za objavo lahko ustvariš prazen repozitorij in vanj preneseš datoteke skupaj s skrito mapo .github. Najpreprostejša pot za Pages je [ustvarjanje iz predloge](https://github.com/zigajamnik/mali-koraki-template/generate), ki prenese tudi postopek objave.

## 2. Ustvari svoj Firebase

1. V [Firebase Console](https://console.firebase.google.com/) ustvari nov namenski projekt. **Pred potrditvijo uredi Project ID** pod imenom projekta, na primer `mali-koraki-novak`. Pozneje ga ni mogoče spremeniti, uporabniki pa ga vidijo v prijavnem oknu in v Googlovih e-poštnih obvestilih kot `ID.firebaseapp.com`. Samodejno dodana številka (npr. `mali-koraki-1a2b3`) tam ostane za vedno. Ostani na brezplačnem paketu Spark. Analytics lahko izključiš. Kartice ne potrebuješ.
2. Odpri Project settings → General. Zapiši **Project ID**. V ukazih spodaj nadomesti ID_PROJEKTA s tem nizom. Ime projekta in številka projekta sta druga podatka.
3. Pod Your apps izberi Add app → Web (ikona </>), poimenuj aplikacijo in potrdi Register app. Firebase Hosting pusti izključen. Knjižnica Firebase je že v projektu.
4. Authentication → Get started → Sign-in method → Google → Enable. Izberi Project support email in shrani. V Authentication → Settings → Authorized domains dodaj localhost, 127.0.0.1 in IME.github.io. IME nadomesti s svojim GitHub imenom. Pred preklopom na lastno domeno dodaj tudi njen točen naslov med Authorized domains in v GitHub Pages ob veljavnem certifikatu omogoči Enforce HTTPS. Vpiši samo gostitelja brez https in poti.
5. Firestore Database → Create database → Standard → (default). Izberi evropsko regijo, na primer europe-west3, in Production mode. Pred potrditvijo preveri lokacijo. Aplikacija uporablja Firestore tudi za fotografije.

## 3. Poveži lokalno kodo

Po `npm ci` zaženi naslednje ukaze. Lokalni Firebase CLI je že vključen v projekt. V brskalniku potrdi prijavo z računom, ki ima pravice za novi projekt.

```sh
npx firebase login --interactive
npx firebase projects:list
npm run configure -- ID_PROJEKTA
```

Ukaz configure prebere javno konfiguracijo registrirane spletne aplikacije in ustvari lokalno datoteko .env.local. Če imaš več spletnih aplikacij, uporabi `npm run configure -- ID_PROJEKTA ID_APLIKACIJE`. App ID najdeš pod Project settings → General → Your apps. Ukaz obstoječe datoteke ne prepiše.

Ročna možnost je kopiranje .env.example v .env.local. V prvo vrstico vstavi podatke iz svojega spletnega firebaseConfig kot enovrstični JSON, na primer

```dotenv
VITE_FIREBASE_CONFIG={"apiKey":"TVOJ_WEB_API_KEY","authDomain":"ID_PROJEKTA.firebaseapp.com","projectId":"ID_PROJEKTA","appId":"TVOJ_APP_ID"}
VITE_DEMO=false
```

Vse vrednosti VITE_ so vidne v brskalniku. Nikoli ne uporabi ključa service account, zasebnega ključa ali OAuth skrivnosti. Preveri `git status`. Datoteke .env.local, .env.production.local, .firebaserc, ZIP in dnevnikov ne dodajaj v Git.

## 4. Namesti pravila in indekse

Preveri Project ID, saj objava zamenja pravila v izbrani bazi. Ukaz uporabi samo za lasten namenski projekt.

```sh
npm test
npm run rules
npx firebase deploy --only "firestore:rules,firestore:indexes" --project ID_PROJEKTA
```

Počakaj na Deploy complete. V Firestore → Indexes → Single field preveri, da sestavljeni indeksi za items niso več v gradnji, in izjeme images.data, items.history, items.reactions in children.avatar. Google prijava deluje skupaj s pravili in seznamom povabljenih. Pravila ostanejo potrebna tudi pri zasebnem GitHub repozitoriju.

## 5. Dodaj prvega administratorja

V Firebase Console → Firestore Database → Data izberi Start collection in vnesi `allowedUsers`. Kot Document ID uporabi točen preverjeni Googlov e-poštni naslov z malimi črkami. Ne izberi samodejnega ID. Ustvari spodnja polja in shrani.

| Polje | Tip v Firestore | Vrednost |
| --- | --- | --- |
| name | string | Tvoje ime |
| relation | string | Npr. skrbnik |
| role | string | Administrator |
| active | boolean | true |
| children | array | Prazno polje brez elementov |

Ponovno zaženi `npm run dev`. Prijavi se z istim naslovom in v Nastavitvah preveri vlogo Administrator. Če si prijavljen z napačnim računom, se odjavi in izberi drugega. Ob napaki preveri tudi tip boolean in velike črke v imenu zbirke ter vlogi.

## 6. Prvi preizkus in varnostne kopije

1. V Nastavitvah najprej shranite kategorije in največjo velikost fotografije. S tem nastane settings/main, ki ga zahtevajo pravila za slike. Dodajte izmišljena otroka. Pri uporabnikih vnesite ime, naslov, odnos, vlogo in označite en profil. Povabilo pomeni vpis med dovoljene naslove. Po shranjevanju izberite Odpri v e-pošti in potrdite pošiljanje. Za ponovno vabilo kliknite Pripravi vabilo.
2. V ločenih brskalnikih preverite prijavo administratorja, bralca, urednika in nepovabljenega. Preverite drugi profil, tuje zapise, odvzem pravic in odjavo. Za samodejni preizkus demonstracije brez .env.local zaženite npx playwright install chromium in ob aktivnem razvojnem strežniku na vratih 5173 še node tests/browser.mjs.
3. V Firestore → Usage spremljajte dnevne operacije, velikost in prenos. [Omejitve](https://firebase.google.com/docs/firestore/quotas) so 1 GiB, dnevno 50.000 branj, 20.000 zapisov in 20.000 izbrisov ter 10 GiB izhodnega prenosa mesečno. Ocena v aplikaciji izpušča indekse. Pregled prostora in kopija bereta vse profile, kopija tudi slike.
4. Nastavitve → Podatki → izberite dolgo enkratno geslo in prenesite ZIP. Geslo hranite ločeno. Preverite prenos. Ob obnovi vnesite isto geslo in izberite datoteko ter Primerjaj s trenutnim stanjem. Preglejte razlike in potrdite izbrane. Obnova nič ne briše. Dostopov kopija ne prenaša.

### Uvoz iz Google koledarja (neobvezno)

1. V [Google Cloud Console](https://console.cloud.google.com/apis/library/calendar-json.googleapis.com) izberi svoj Firebase projekt in vklopi **Google Calendar API**.
2. V Google Auth Platform → Data access dodaj obseg `https://www.googleapis.com/auth/calendar.readonly`. V Audience preveri stanje: v načinu Testing dodaj svoj naslov med Test users.
3. Ker Google obsega ni preveril, se ob prvem uvozu pokaže opozorilo o nepreverjeni aplikaciji. Za lastno družinsko namestitev ga lahko potrdiš pod Advanced.

## 7. Objavi svojo stran na GitHub Pages

1. Odpri **svoj** GitHub repozitorij. V Settings → Pages → Build and deployment izberi Source → GitHub Actions. Preveri, da so Actions omogočeni.
2. V Settings → Secrets and variables → Actions → Variables → New repository variable dodaj `VITE_FIREBASE_CONFIG`. Prilepi samo celoten JSON iz prve vrstice .env.local od { do }, brez imena spremenljivke, enačaja ali dodatnih narekovajev.
3. Za običajno namestitev v enem repozitoriju pusti PAGES_REPOSITORY in PAGES_PUSH_TOKEN nenastavljena. Postopek uporabi GitHubova dovoljenja za Pages.
4. V Actions → Mali koraki → Run workflow izberi main in potrdi. Postopek preveri teste, pravila v emulatorju in TypeScript. Objavi samo vsebino dist. Pravila v dejanski bazi objaviš posebej v 4. razdelku.
5. Odpri naslov iz Settings → Pages, običajno `https://IME.github.io/REPO/`. Preveri prijavo v zasebnem oknu in poskusi z nepovabljenim računom. Z izmišljenim profilom preveri shranjevanje po F5. Pred pošiljanjem vabila preveri njegovo povezavo.
6. Spremembe kode shrani v lasten repozitorij in ponovno zaženi Run workflow. Spremembe nastavitev Variables zahtevajo novo gradnjo. Za lokalno preverjanje produkcijske gradnje uporabi `npm run build` in `npx vite preview`.

Za ločeno zasebno izvorno kodo in javni repozitorij za statične datoteke pripravi drugi repozitorij z vejo main, datoteko .nojekyll in Pages iz korena main. Samo pri tej postavitvi nastavi PAGES_REPOSITORY na IME/JAVNI_REPO in skrivnost PAGES_PUSH_TOKEN z dovoljenjem Contents Read and write samo za ciljni repozitorij. Za ročno objavo na Windows lahko uporabiš tudi `./publish.ps1 -Repository IME/JAVNI_REPO` z nastavljeno .env.production.local.

## 8. Ime aplikacije v Googlovih oknih in e-pošti (neobvezno)

Po prijavi ali uvozu iz koledarja Google uporabniku pošlje sporočilo, na primer »Aplikaciji ID.firebaseapp.com je bil odobren dostop do povezanega Google Računa«. To je običajno obvestilo in ne pomeni napake.

Preimenovanje Firebase projekta (Project name) tega **ne** spremeni. Na voljo so tri stopnje:

1. **Ime aplikacije.** V [Google Auth Platform → Branding](https://console.cloud.google.com/auth/branding) izberi svoj projekt in vpiši App name (npr. Mali koraki), User support email in logotip. Preveri tudi Firebase Console → Project settings → General → Public-facing name. Po Googlovih pravilih se ime in logotip uporabnikom pokažeta šele po **preverjanju znamke** (brand verification). Dokler ni opravljeno, Google običajno pokaže domeno.
2. **Preverjanje znamke.** Potrebuješ lastno domeno, potrjeno v Google Search Console, javno domačo stran aplikacije in stran s pravilnikom o zasebnosti na tej domeni. Oboje vpišeš v Branding in oddaš v preverjanje. Aplikacija teh dveh strani ne vsebuje, pripraviti ju moraš sam.
3. **Lastna domena za prijavo.** Namesto `ID.firebaseapp.com` se lahko uporabi na primer `prijava.tvojadomena.si`. Domeno povežeš v Firebase Hosting istega projekta, jo dodaš v Authentication → Authorized domains, v OAuth odjemalcu (Google Cloud → Clients) dodaš `https://prijava.tvojadomena.si/__/auth/handler` med Authorized redirect URIs in v `VITE_FIREBASE_CONFIG` spremeniš `authDomain`. Nato znova zgradi in objavi aplikacijo. Glej [navodila Firebase](https://firebase.google.com/docs/auth/web/redirect-best-practices). Prijavo po spremembi preizkusi v zasebnem oknu.

Za družinsko rabo z nekaj znanimi osebami je najpreprosteje, da izbereš lep Project ID (razdelek 2) in uporabnike opozoriš, da je sporočilo pričakovano.

## 9. Posodobitev na novo različico

Repozitorij, ustvarjen iz predloge, se ne posodablja sam.

1. Prenesi novo kodo iz predloge (Code → Download ZIP) in z njo prepiši datoteke v svojem repozitoriju. Svojih datotek `.env.local`, `.env.production.local` in `.firebaserc` ne briši.
2. Preberi [CHANGELOG](CHANGELOG.md). Če piše, da je treba posodobiti pravila, **najprej** namesti pravila in indekse (razdelek 4).
3. Shrani spremembe v svoj repozitorij in zaženi Run workflow (razdelek 7).
4. Trenutna različica je v aplikaciji izpisana pod »Odjava«.

## Odpravljanje težav

- **Vidim demonstracijo.** Preveri ime .env.local, nato znova zaženi Vite. Na GitHubu preveri Variables in zadnji zagon Actions.
- **Prijava se zavrne.** Preveri Google provider, Authorized domains, dokument allowedUsers in dovoljenja pojavnih oken.
- **Slike se ne shranijo.** Kot administrator shrani Nastavitve → Kategorije in fotografije. Preveri, da je omejitev večja od nič.
- **Pages vrne 404.** Preveri ime repozitorija v naslovu, izbrani vir objave in zavihek Actions.
- **Želim prenesti še podatke.** Podatki niso del kode. Lastnik z dovoljenjem za prenos lahko v stari namestitvi izvozi šifriran ZIP in ga obnovi v novi. Pred tem preberi [omejitve obnovitve](SECURITY.md). Dostop uporabnikom dodeli na novo. Novi Firebase UID lahko spremeni lastništvo starih zapisov, zato najprej preveri uredniške pravice na testnih podatkih.

Več informacij je v [navodilih GitHub za predloge](https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-repository-from-a-template), [navodilih za Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) in [priročniku Firebase CLI](https://firebase.google.com/docs/cli).
