import { useState } from "react";
import * as api from "../../service";
import type { SettingsProps } from "../SettingsPage";

/** Trajen izbris terminov iz starejših različic. */
export function OldTerms({ busy, act }: Pick<SettingsProps, "busy" | "act">) {
  const [found, setFound] =
    useState<Awaited<ReturnType<typeof api.oldTerms>>>();
  return (
    <article>
      <h2>Stari termini</h2>
      <p>
        Aplikacija terminov ne uporablja in jih ne prikazuje več. Tukaj jih
        trajno izbrišete. Pred tem prenesite varnostno kopijo.
      </p>
      {!found ? (
        <button
          disabled={busy}
          onClick={() => act(async () => setFound(await api.oldTerms()))}
        >
          Preveri stare termine
        </button>
      ) : !found.paths.length ? (
        <p>V bazi ni starih terminov.</p>
      ) : (
        <button
          className="danger"
          disabled={busy}
          onClick={() => {
            if (
              confirm(
                "Trajno izbrišem " +
                  found.terms +
                  " terminov in njihove komentarje? Tega ni mogoče razveljaviti.",
              )
            )
              act(async () => {
                await api.deletePaths(found.paths);
                setFound({ terms: 0, paths: [] });
              });
          }}
        >
          Trajno izbriši termine ({found.terms})
        </button>
      )}
    </article>
  );
}
