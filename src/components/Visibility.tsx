import { useState } from "react";
import * as api from "../service";
import { audienceNames, type Audience } from "../model";

export const audienceChoices = (
  Object.entries(audienceNames) as [Audience, string][]
).map(([value, label]) => ({ value, label }));

/** Pojasnilo in oznake zapisov iz starejših različic. */
export function Visibility({
  act,
}: {
  act: (task: () => Promise<unknown>) => Promise<void>;
}) {
  const [found, setFound] = useState<string[]>();
  const label = (audience: Audience) => {
    if (
      audience == "Vsi" &&
      !confirm(
        "Starejše zapise bodo videle vse osebe, ki imajo dostop do otroka in kategorije zapisa. Nadaljujem?",
      )
    )
      return;
    act(async () => {
      await api.label(
        Object.fromEntries(found!.map((path) => [path, { audience }])),
      );
      await api.alignComments();
      setFound(undefined);
    });
  };
  return (
    <>
      <p>
        Kdor piše v dnevnik, ne odloča o vidnosti. Pri vsaki osebi izbereš
        kategorije, ki jih vidi in vanje piše. Komentarji sledijo zapisu.
        Posamezen zapis lahko pri urejanju skriješ samo administrator.
      </p>
      <p>
        Zapisi iz starejših različic so skriti osebam brez vpogleda v skrite
        zapise, dokler jih ne označiš.
      </p>
      {!found ? (
        <button
          onClick={() => act(async () => setFound(await api.unlabelled()))}
        >
          Preveri starejše zapise
        </button>
      ) : !found.length ? (
        <p>Vsi zapisi imajo oznako.</p>
      ) : (
        <>
          <p>
            <b>Brez oznake: {found.length}</b> (zapisi, cilji in komentarji)
          </p>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => label("Družina")}>Pusti skrite</button>
            <button onClick={() => label("Vsi")}>
              Pokaži po nastavitvah oseb
            </button>
          </div>
        </>
      )}
    </>
  );
}
