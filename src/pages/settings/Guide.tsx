/**
 * Navodila za administratorja. Opisujejo dogovorjena pravila aplikacije, zato
 * jih posodobi ob vsaki spremembi vlog, vidnosti, terminov, ciljev ali koša.
 */
const sections: { title: string; points: string[] }[] = [
  {
    title: "Zapisi, termini in cilji",
    points: [
      "Zapis pove, kaj se je zgodilo: aktivnost, opažanja, fotografije in napredek.",
      "Termin je dogovor za naprej, z datumom in uro. Ko je opravljen in izpolnjen, postane zapis.",
      "Cilj ustvari administrator. Ima mejnike, rok in stanje.",
      "Napredek cilja se spreminja samo z zapisi, ki so z njim povezani. Ročno ga ni mogoče vpisati.",
      "Komentar pripada zapisu. Odzivi (❤️ 👏 🎉 😊 💪) so mogoči na vse, kar oseba vidi.",
    ],
  },
  {
    title: "Osebe in njihove vloge",
    points: [
      "Administrator (starš, skrbnik) vidi in ureja vse. Dodaja otroke, osebe, kategorije in cilje, dodeljuje termine in skriva zapise.",
      "Urednik (npr. učitelj, ki redno piše) dodaja zapise in termine v svojih kategorijah, ureja in briše svoje ter odkljuka mejnike.",
      "Izvajalec (npr. fizioterapevt) izpolni termine, ki so mu dodeljeni, in jih lahko pozneje popravi. Nove zapise dodaja samo, če mu vklopiš »Lahko dodaja nove zapise«: zapis je vezan nanj, vidnost sledi nastavitvam oseb, datuma in kategorije pa pozneje ne more spremeniti, niti zapisa izbrisati. Ne komentira.",
      "Bralec (npr. babica) bere, komentira in se odziva. Ureja in briše lahko svoje komentarje.",
    ],
  },
  {
    title: "Kdo kaj vidi",
    points: [
      "O vidnosti odloča samo administrator. Kdor piše, je ne nastavlja.",
      "Pri vsaki osebi izbereš otroke in kategorije, ki jih vidi. Urednik v te kategorije tudi piše.",
      "Izvajalec privzeto vidi samo svoje termine. Vpogled mu odpreš za celo kategorijo (Osebe) ali za posamezen zapis (pri urejanju zapisa, »Dodaten vpogled«). Komentarje vidi pod svojimi termini in zapisi, pod posamično odprtim zapisom pa ne.",
      "Dodeljena oseba svoj termin vidi, tudi če je zunaj njenih kategorij ali je skrit.",
      "Zapis lahko označiš kot skrit. Vidijo ga administratorji in osebe z dovoljenjem »Vidi tudi skrite zapise«.",
      "Fotografije drugih oseb lahko posamezni osebi izklopiš.",
      "Komentarji sledijo kategoriji in vidnosti zapisa. Kdor vidi zapis, vidi tudi njegovo zgodovino.",
    ],
  },
  {
    title: "Kako dodeliš termin",
    points: [
      "Klikni »Termin«, vpiši naslov, datum, uro in kategorijo ter poišči osebo pod »Dodeli osebi« (po imenu, odnosu ali e-naslovu). Če je še ni, izberi »+ Nova oseba«, vpiši ime in Googlov naslov ter ji pošlji vabilo.",
      "Če naj izvajalec vpiše napredek, termin poveži s ciljem. Cilj mora biti izvajalcu viden (kategorija ali posamezen vpogled).",
      "Oseba termin najde na Pregledu pod »Moji termini« in klikne »Izpolni«. Datuma, kategorije in cilja ne more spremeniti.",
    ],
  },
  {
    title: "Predlogi terminov",
    points: [
      "Izvajalcu lahko v Osebah vklopiš »Lahko predlaga termine«. Na vrhu dobi gumb »Predlagaj termin«.",
      "Predlog vidita predlagatelj in družina z vpogledom v skrite zapise. Administrator ga na Pregledu potrdi ali zavrne.",
      "Potrjen predlog postane običajen termin. Zavrnjenega predlagatelj vidi kot zavrnjenega, administrator ga lahko izbriše.",
      "E-pošta se ne pošlje samodejno. Po odločitvi klikni »Obvesti po e-pošti«, da pripraviš sporočilo.",
    ],
  },
  {
    title: "Uvoz iz Google koledarja",
    points: [
      "Na Koledarju klikni »Uvozi iz Google koledarja«. Uvaža lahko samo administrator, iz svojega Google računa.",
      "Aplikacija dobi bralni dostop. V dnevnik se prenesejo samo dogodki, ki jih odkljukaš.",
      "Dogodki postanejo termini v izbrani kategoriji, privzeto skriti. Osebo, cilj in vidnost lahko določiš pozneje z urejanjem.",
      "Če so v dogodku povabljeni drugi, jih lahko ob uvozu dodaš kot izvajalce in jim dodeliš termin. Vsak termin ima eno dodeljeno osebo. Nova oseba vidi samo svoje termine in se prijavi z Googlovim računom na tem naslovu.",
      "Uvoz je enkraten prenos: poznejše spremembe v Google koledarju se ne prenesejo. Že uvoženega dogodka ni mogoče uvoziti dvakrat.",
    ],
  },
  {
    title: "Novosti, osnutki in koš",
    points: [
      "Pregled pokaže, kaj je novega od zadnjega obiska: zapise, komentarje, termine in odzive na tvoje vnose.",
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
