# Mali koraki

Slovenski spletni dnevnik za družine in strokovne sodelavce. Vključuje profile otrok, koledar, zapise s fotografijami, komentarje, cilje, poročila in šifrirane kopije ZIP.

**[Ustvari svoj repozitorij](https://github.com/zigajamnik/mali-koraki-template/generate)** · [Prenesi izvorno kodo ZIP](https://github.com/zigajamnik/mali-koraki-template/archive/refs/heads/main.zip) · [Navodila po korakih](SETUP.md)

## Kako začnem?

1. Na GitHubu klikni **Use this template → Create a new repository**. Izberi svoj račun in ime repozitorija. Za brezplačni GitHub Pages izberi Public. Za zasebno lokalno uporabo lahko izbereš Private.
2. V svojem novem repozitoriju klikni **Code → HTTPS**, kopiraj naslov in uporabi spodnje ukaze. Zamenjaj IME in REPO. Če si prenesel ZIP, ga razširi in odpri terminal v mapi s package.json. Prva dva ukaza takrat izpusti.

```sh
git clone https://github.com/IME/REPO.git
cd REPO
npm ci
npm run dev
```

3. Odpri naslov, ki ga izpiše Vite. Brez nastavitev Firebase se lokalno odpre demonstracija z izmišljenimi podatki. Spremembe v njej izginejo ob osvežitvi.
4. Za lastno prijavo, trajno shranjevanje in objavo sledi [SETUP.md](SETUP.md). Pred uporabo preberi [varnostne omejitve](SECURITY.md).

Predloga vsebuje izvorno kodo, ikone, pravila in indekse Firestore, teste ter postopek objave. Vsaka namestitev potrebuje svoj Firebase projekt. Podatki, uporabniki, gesla, prijavne seje in varnostne kopije se ne prenesejo.

## Kaj lahko prilagodim?

| Kaj | Datoteke |
| --- | --- |
| Barve, pisave in postavitev | [src/style.css](src/style.css) |
| Prijava | [src/main.tsx](src/main.tsx) |
| Navigacija, pregled in koledar zapisov | [src/Diary.tsx](src/Diary.tsx) |
| Statistika in nastavitve | [src/pages/](src/pages/) |
| Kartice, obrazci, odzivi in vabila | [src/components/](src/components/) |
| Privzete kategorije in izmišljeni primeri | [src/model.ts](src/model.ts) |
| Povezava z bazo, prijava in kopije | [src/service.ts](src/service.ts) |
| Pravice in indeksiranje | [firebase/](firebase/) |
| Ikone in ime strani | [public/](public/), [index.html](index.html), [generate-icons.mjs](generate-icons.mjs) |

Po spremembah zaženi `npm test`, `npm run rules` in `npm run build`. Vabila uporabijo naslov odprte strani. Prava vabila pripravi na objavljeni strani, saj povezava localhost deluje samo na tvojem računalniku.
