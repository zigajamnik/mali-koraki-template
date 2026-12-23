# Varnost in omejitve

Pred uporabo resničnih podatkov opravite pregled pravil in preizkus v ločenem Firebase projektu. Emulator preverja simulirane identitete. Dejanski Google OAuth, Pages, kvote in naprave iOS ter Android niso preverjeni.

- Pravice izhajajo iz preverjenega Googlovega naslova in allowedUsers. Administrator lahko upravlja druge administratorje. Bralec lahko kopira podatke, ki jih sme videti. Prijava se v zavihku ohrani prek sessionStorage. Odjava izbriše sejo in ponovno naloži stran. Lokalno ostane datum zadnje izdelave kopije.
- Slike se ponovno izrišejo v canvas in shranijo kot WebP. Pravila preverijo bajte in povezavo z metapodatki, ne dekodirajo slike. Določnih omejitev skupne porabe zlonamernega urednika ni. Zgodovina ni nespremenljiv revizijski dnevnik.
- Obnova je namenjena lastnim zaupanja vrednim arhivom do 100 MB razširjenega JSON. Velik izvoz lahko preseže pomnilnik ali omejitev uvoza. Preverjanje strukture je delno. Obnova po skupinah lahko ob prekinitvi ostane delna. Najprej jo preizkusite v testnem projektu. CSV in JSON nista šifrirana.
- Urednik ne more izbrisati zapisa s tujim komentarjem prek vmesnika. Pri neposrednem izbrisu dokumenta Firestore ne izbriše podzbirk. Preverite morebitne osirotele podatke.
- Odprto ostaja celovita zgodovina sprememb, naprednejši grafikoni, integracija Drive in popoln pregled dostopnosti. Nastavitve prikaza se shranijo pod uporabnikov UID. Dnevnik spremlja spremembe izbranega obdobja in ciljev.
