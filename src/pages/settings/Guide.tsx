/**
 * Navodila za administratorja. Opisujejo dogovorjena pravila aplikacije, zato
 * jih posodobi ob vsaki spremembi vlog, vidnosti, zapisov, ciljev ali koša.
 */
const sections: { title: string; points: string[] }[] = [
  {
    title: "Zapisi in cilji",
    points: [
      "Zapis pove, kaj se je zgodilo ali kaj je predvideno: naslov, datum, trajanje, kategorije, opis, fotografije in napredek.",
      "Obvezni so naslov, datum in vsaj ena kategorija. Datum je privzeto današnji, trajanje 60 minut.",
      "Med pisanjem naslova aplikacija ponudi pretekle naslove. Izbereš enega ali vpišeš svojega.",
      "Zapis ima lahko več kategorij. V statistiki se njegove minute med njimi razdelijo, skupni seštevek ga šteje enkrat.",
      "Cilj ustvari administrator. Ima mejnike, rok in stanje.",
      "Napredek cilja se spreminja samo z zapisi, ki so z njim povezani. Ročno ga ni mogoče vpisati.",
      "Komentar pripada zapisu. Odzivi (❤️ 👏 🎉 😊 💪) so mogoči na vse, kar oseba vidi.",
    ],
  },
  {
    title: "Za kateri datum se lahko vpisuje",
    points: [
      "Administrator nima omejitve.",
      "Vsi drugi vpisujejo za včeraj, danes in prihodnje dni. To preverijo tudi pravila baze.",
      "Starejšemu zapisu lahko tisti, ki ga sme urejati, popravi vsebino, datuma pa ne more prestaviti v preteklost.",
    ],
  },
  {
    title: "Osebe in njihove vloge",
    points: [
      "Administrator (starš, skrbnik) vidi in ureja vse. Dodaja otroke, osebe, kategorije, počutja in cilje ter skriva zapise.",
      "Urednik (npr. učitelj, ki redno piše) dodaja zapise v svojih kategorijah, ureja in briše svoje ter odkljuka mejnike.",
      "Izvajalec (npr. fizioterapevt) vidi svoje zapise. Nove dodaja samo, če mu vklopiš »Lahko dodaja nove zapise«. Svoje zapise lahko popravi, datuma in kategorij pa pozneje ne more spremeniti, niti zapisa izbrisati. Ne komentira.",
      "Bralec (npr. babica) bere, komentira in se odziva. Ureja in briše lahko svoje komentarje.",
      "Za vsako osebo lahko določiš, ali je »Več podatkov« v obrazcu odprt, zložen ali po njeni izbiri.",
    ],
  },
  {
    title: "Kdo kaj vidi",
    points: [
      "O vidnosti odloča samo administrator. Kdor piše, je ne nastavlja.",
      "Pri vsaki osebi izbereš otroke in kategorije, ki jih vidi. Urednik v te kategorije tudi piše.",
      "Zapis z več kategorijami vidi oseba, ki ima dostop do vsaj ene od njih. Vidi ga v celoti.",
      "Izvajalec privzeto vidi samo svoje zapise. Vpogled mu odpreš za celo kategorijo (Osebe) ali za posamezen zapis (pri urejanju zapisa, »Dodaten vpogled«). Komentarje vidi pod svojimi zapisi, pod posamično odprtim zapisom pa ne.",
      "Zapis lahko označiš kot skrit. Vidijo ga administratorji in osebe z dovoljenjem »Vidi tudi skrite zapise«.",
      "Fotografije drugih oseb lahko posamezni osebi izklopiš.",
      "Komentarji sledijo kategorijam in vidnosti zapisa. Kdor vidi zapis, vidi tudi njegovo zgodovino.",
    ],
  },
  {
    title: "Kategorije in počutje",
    points: [
      "Uredite jih v Nastavitve → Možnosti in shranite.",
      "Kategorijo lahko preimenuješ ali izklopiš. Stari zapisi ostanejo.",
      "Počutje lahko dodaš, preimenuješ ali odstraniš. Stari zapisi ohranijo oceno, kot je bila. »Ni ocenjeno« ostane vedno.",
    ],
  },
  {
    title: "Novosti, osnutki in koš",
    points: [
      "Pregled pokaže, kaj je novega od zadnjega obiska: zapise, komentarje in odzive na tvoje vnose.",
      "Nepregledan zapis ima rdeč rob in značko. Ko ga odpreš, velja za videnega. V Dnevniku lahko pokažeš samo novo ali označiš vse kot videno.",
      "Neshranjen vnos se sproti shrani kot osnutek, brez fotografij. Vidi ga samo njegov avtor.",
      "Izbrisani vnosi gredo v koš za 30 dni. Administrator vidi ves koš, drugi samo svojega. Starejše odstrani administratorjev brskalnik ob obisku.",
    ],
  },
  {
    title: "Varnost in kopije",
    points: [
      "Dostop ima samo oseba, ki jo dodaš, in se prijavi s tem Googlovim računom.",
      "Redno prenesi ZIP (Podatki) in shrani geslo. Kopija ne vsebuje seznama oseb in koša.",
      "Obnova: »Naloži varnostno kopijo«, vpiši geslo, preglej primerjavo prej in potem ter potrdi izbrano. Obnova nič ne briše.",
      "Termine iz starejših različic aplikacija ne prikazuje. Trajno jih izbrišeš v Podatki → Stari termini.",
      "Ko osebi ugasneš dostop, njeni zapisi ostanejo. Že videnih podatkov ni mogoče preklicati.",
    ],
  },
];
export function Guide() {
  return (
    <article className="guide">
      <h2>Navodila in pravila</h2>
      {sections.map(({ title, points }, i) => (
        <details className="row" key={title} open={!i}>
          <summary>
            <b>{title}</b>
          </summary>
          <ul>
            {points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </details>
      ))}
    </article>
  );
}
