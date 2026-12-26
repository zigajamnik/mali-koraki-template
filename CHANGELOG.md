# Spremembe

## 1.0.0

Pred aplikacijo posodobite pravila in indekse Firestore.

- Termini, predlogi terminov, dodeljevanje in uvoz iz Google koledarja so odstranjeni. Stare termine lahko administrator trajno izbriše v Nastavitve → Podatki.
- Zapis ima lahko več kategorij. Minute se v statistiki razdelijo med njimi.
- Kdor ni administrator, vpisuje od včeraj naprej.
- Pod naslovom sta datum in trajanje, privzeto danes in 60 minut. Naslov ponudi pretekle naslove.
- Ocene počutja ureja administrator v Nastavitve → Možnosti.

## 0.11.1

- Izvajalec z dovoljenjem za predlaganje termina pri »Nov zapis« spet dobi obrazec za zapis.
- »Več podatkov« je na voljo tudi pri predlogu termina.

## 0.11.0

- Obnova iz ZIP poteka v enem oknu s primerjavo prej in potem.

## 0.10.0

Pravila Firestore posodobite pred aplikacijo.

- Administrator lahko za vsako osebo določi, ali je »Več podatkov« odprt ali zložen. Brez te izbire odloči oseba sama v »Moj račun«.

## 0.9.1

- »Več podatkov« je v obrazcu vedno zložen. Nastavitev za samodejno odpiranje je odstranjena.

## 0.9.0

- Obnova iz ZIP najprej pokaže razlike. Izbrane dokumente doda ali prepiše.

## 0.8.0

Pravila Firestore posodobite pred aplikacijo.

- Izvajalcu je mogoče dovoliti dodajanje novih zapisov.

## 0.7.2

Pravila Firestore posodobite pred aplikacijo.

- Izvajalec vidi komentarje pod svojimi termini in zapisi.
- Pri »Dodeli osebi« je iskanje po imenu, odnosu in e-naslovu.
- Vidnost »Skrito (samo družina)« se zdaj imenuje »Skrito (samo z dovoljenjem)«.

## 0.7.1

- Dnevnik je razdeljen po dnevih; nepregledani zapisi so poudarjeni, na voljo je filter »Samo novo«.
- Preglednejši gumbi na zapisu, posebej označeni predlogi terminov in prenovljen seznam novosti.
- Čakajoči predlogi so na vrhu Pregleda z gumboma Potrdi in Zavrni.

## 0.7.0

Pravila Firestore posodobite pred aplikacijo.

- Izvajalec s pravico lahko predlaga termin, administrator ga potrdi ali zavrne in pripravi obvestilo po e-pošti.
- Trajanje je pri terminu vidno polje; pri izpolnjevanju sta ura in trajanje na vrhu.

## 0.6.1

- Različica aplikacije je izpisana v stranskem meniju in na prijavni strani.

## 0.6.0

- Prenovljena okna: barvna glava, vedno viden gumb Shrani, na telefonu od spodaj.
- Kategorija in počutje sta gumba, fotografije imajo predogled.
- Osebo je mogoče dodeliti le terminu. Novo osebo lahko dodate kar iz obrazca termina.

## 0.5.1

- Popravek: po shranjevanju osebe ali profila je obrazec lahko pokazal stare podatke.
- Sporočilo o shranjevanju in napakah je vedno vidno na vrhu zaslona.
- Gumb Termin je ob gumbu Nov zapis, v modri barvi.

## 0.5.0

Pravila in indekse Firestore posodobite pred aplikacijo.

- Pregled pokaže, kaj je novega od zadnjega obiska: zapise, komentarje in odzive na lastne vnose.
- Krajši obrazec za zapis in predloge za ponavljajoče se vnose.
- Neshranjen vnos se sproti shrani kot osnutek.
- Izbrisani zapisi gredo v koš za 30 dni in jih je mogoče obnoviti.
- Cilji imajo mejnike in graf poteka. Napredek se spreminja samo z zapisi.
- Prenovljena galerija po mesecih s celozaslonskim ogledom.
- Poročilo za tisk in PDF z izbiro kategorij, uvodom, povzetkom in cilji.
- V Nastavitvah ima administrator zavihek Navodila z dogovorjenimi pravili.
- Uvoz izbranih dogodkov iz Google koledarja kot terminov (administrator, bralni dostop).
- Povabljene iz dogodka je ob uvozu mogoče dodati kot izvajalce in jim dodeliti termin.
- Koledar pokaže uro in naslov kar na dnevu. Načrti se zdaj imenujejo termini in so ločeni od zapisov.
- Administrator lahko termin dodeli osebi. Nova vloga Izvajalec ne dodaja zapisov, ampak izpolni samo svoje termine. Vpogled v druge zapise dobi le po kategorijah ali pri posameznem zapisu.

## 0.4.0

Pravila in indekse Firestore posodobite pred aplikacijo.

- Administrator za vsako osebo izbere kategorije, ki jih vidi in vanje piše. Avtor zapisa o vidnosti ne odloča več.
- Posamezen zapis lahko skrije samo administrator. V obrazcu vidi, kdo ima vpogled.
- Komentarji prevzamejo kategorijo in vidnost zapisa.
- Zapis, povezan s ciljem, lahko cilju doda napredek. Obrazec pokaže napredek pred zapisom in po njem. Izbris zapisa napredek odšteje.
- Nastavitve so razdeljene na zavihke, uporabniki in profili pa so prikazani v preglednem seznamu.

## 0.3.0

Pred objavo aplikacije posodobite pravila in indekse Firestore (SETUP.md, 4. razdelek). Stara pravila odzive in nov zapis zgodovine zavrnejo.

- Vsi z dostopom do otroka, tudi bralci, se lahko odzovejo na zapise, načrte, cilje in komentarje. Pregled pokaže zadnje komentarje.
- Zapisi, cilji in komentarji imajo vidnost »Vsi« ali »Samo družina«. Za vsako osebo je mogoče določiti, ali vidi družinske zapise in fotografije. Obstoječi uporabniki ohranijo dosedanji vpogled.
- Bralci lahko komentirajo ter urejajo in brišejo svoje komentarje.
- Nastavitve pokažejo oceno prostega prostora v bazi.
- Obnova iz varnostne kopije deluje tudi v prazni bazi.
- Komentarji ostanejo vidni po spremembi datuma zapisa. Avtor lahko izbriše svoj zapis skupaj s tujimi komentarji.
- Urejanje ne povozi več sprememb druge osebe. Zgodovina hrani celotno prejšnjo vsebino in avtorja spremembe, največ 50 vnosov.
- Kategorijo je mogoče preimenovati, ne da bi stari zapisi izgubili barvo in ikono.
- Daljša besedila imajo večvrstična polja. Aplikacija opozori pred izgubo vnosa in pred samodejno odjavo.
- Gumb Nazaj in osvežitev ohranita stran. Iskati je mogoče po celotnem dnevniku. Sporočila o napakah so natančnejša.
- Koda je razdeljena po straneh, grafi se naložijo ločeno. Preizkus pravil zahteva Javo 25.

## 0.2.4

- Prijava pojasni nedovoljeno domeno, blokirano pojavno okno in težave s povezavo.

## 0.2.3

- Dodani so prenosljiva namestitev, nastavitve za lastni Firebase in objava v lastnem GitHub Pages. Vabila uporabljajo naslov trenutne namestitve.

## 0.2.2

- Administrator lahko odstrani drugega uporabnika in mu prekliče dostop. Zapisi in komentarji se ohranijo.

## 0.2.1

- Administrator lahko z vnosom vzdevka potrdi trajen izbris profila in povezanih zapisov.

- Administrator lahko po dodajanju osebe ali pozneje odpre osnutek vabila v e-poštnem programu.

- Osvežitev strani ohrani prijavo v zavihku. Ob ponovnem nalaganju se preverita čas neaktivnosti in dostop do dnevnika.

## 0.2.0

- Nastavitve prikažejo prijavljeni račun in pojasnijo manjkajoč dostop do profilov. Google ob prijavi ponudi izbiro računa.

- Profil podpira stisnjeno sliko. Za tisk in PDF je mogoče izbrati zapise in dodati fotografije.

- Nastavitve prikaza, privzetega otroka in čas odjave lahko uporabnik shrani v svoj profil.
- Spremembe dnevnika in ciljev se prenašajo sproti.
- Javna stran je ločena od zasebnega repozitorija.

## 0.1.0

- Dodani so prijava, pravice, demonstracija, profili, dnevnik, komentarji, koledar in cilji.
- Dodane so stisnjene fotografije, galerija, statistika, tisk, CSV in JSON.
- Dodani so šifrirani ZIP, obnova manjkajočih dokumentov, preizkusi emulatorja in ročna objava Pages.
