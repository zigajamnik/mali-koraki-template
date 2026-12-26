# Varnost in omejitve

Pred uporabo resničnih podatkov opravite pregled pravil in preizkus v ločenem Firebase projektu. Emulator preverja simulirane identitete. Dejanski Google OAuth, Pages, kvote in naprave iOS ter Android niso preverjeni.

- Pravice izhajajo iz preverjenega Googlovega naslova in allowedUsers. Administrator lahko upravlja druge administratorje. Bralec lahko kopira podatke, ki jih sme videti. Prijava se v zavihku ohrani prek sessionStorage. Odjava izbriše sejo in ponovno naloži stran. Lokalno ostane datum zadnje izdelave kopije.
- Vpogled določa administrator po osebah in kategorijah, posamezen zapis pa lahko tudi skrije. Pravila to preverijo za cel zapis, cilj ali komentar. Kdor vidi zapis, vidi tudi njegove prejšnje različice, tudi če je bil prej v drugi kategoriji. Oseba brez dovoljenja za fotografije še vidi njihovo število v podatkih zapisa. Že videnih ali izvoženih podatkov ni mogoče preklicati. Če avtor brez vpogleda izbriše svoj zapis, njegovi družinski komentarji ostanejo osiroteli v bazi.
- Izbrisan zapis se s komentarji in fotografijami obdrži v bazi, dokler ga ne odstrani koš. Komentarje in slike v tem času lahko oseba z dostopom še prebere neposredno iz baze. Koš po 30 dneh počisti administratorjev brskalnik ob obisku. Koš ni del varnostne kopije.
- Osnutek in predloge vidi samo njihov lastnik v aplikaciji. Lastnik projekta Firebase jih lahko vidi v konzoli. Osnutek ne vsebuje fotografij.
- Izvajalec vidi svoje zapise ter zapise in kategorije, ki mu jih odpre administrator. Na svojem zapisu pozneje ne more spremeniti datuma, kategorij, cilja ali vidnosti. Vpogled v posamezen zapis ne zajema njegovih komentarjev.
- Zapis z več kategorijami v celoti vidi vsak, ki ima dostop do vsaj ene od njih.
- Kdor ni administrator, lahko vpisuje od včeraj naprej. Datum preverijo pravila Firestore po srednjeevropskem času; poleti je meja ob polnoči zamaknjena za eno uro.
- Slike se ponovno izrišejo v canvas in shranijo kot WebP. Pravila preverijo bajte in povezavo z metapodatki, ne dekodirajo slike. Določnih omejitev skupne porabe zlonamernega urednika ni. Pravila dovolijo le dodajanje v zgodovino in preverijo avtorja vnosa, ne pa njegove vsebine. Ohrani se zadnjih 50 vnosov, zato zgodovina ni popoln revizijski dnevnik.
- Obnova je namenjena lastnim zaupanja vrednim arhivom do 100 MB razširjenega JSON. Velik izvoz lahko preseže pomnilnik ali omejitev uvoza. Preverjanje strukture je delno. Obnova po skupinah lahko ob prekinitvi ostane delna. Najprej jo preizkusite v testnem projektu. CSV in JSON nista šifrirana.
- Urednik lahko tuje komentarje izbriše samo skupaj s svojim zapisom. Odzivi z imenom osebe so vidni vsem z dostopom do otroka in ostanejo po odstranitvi uporabnika. Pri neposrednem izbrisu dokumenta Firestore ne izbriše podzbirk. Preverite morebitne osirotele podatke.
- Odprti ostajajo naprednejši grafikoni, integracija Drive in popoln pregled dostopnosti. Nastavitve prikaza se shranijo pod uporabnikov UID. Dnevnik spremlja spremembe izbranega obdobja in ciljev.

