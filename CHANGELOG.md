# Spremembe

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
