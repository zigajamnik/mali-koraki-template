import { useState } from "react";
import { withRequired, type Change, type Comparison } from "../restore";

/** Razlike med kopijo in bazo. Zapišejo se samo označene. */
export function RestorePreview({
  changes,
  extra,
  busy,
  apply,
  cancel,
}: Comparison & {
  busy: boolean;
  apply: (changes: Change[]) => void;
  cancel: () => void;
}) {
  const [selected, setSelected] = useState(
    () => new Set(changes.map((c) => c.key)),
  );
  const toggle = (key: string) =>
    setSelected((old) => {
      const next = new Set(old);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  const chosen = withRequired(changes, selected);
  const count = (action: Change["action"]) =>
    chosen.filter((c) => c.action == action).length;
  return (
    <div className="restore">
      <h3>Razlike med kopijo in trenutnim stanjem</h3>
      {changes.length ? (
        <>
          <p>
            <button
              onClick={() => setSelected(new Set(changes.map((c) => c.key)))}
            >
              Izberi vse
            </button>{" "}
            <button onClick={() => setSelected(new Set())}>
              Počisti izbiro
            </button>
          </p>
          <ul>
            {changes.map((c) => (
              <li key={c.key}>
                <label>
                  <input
                    type="checkbox"
                    checked={selected.has(c.key)}
                    onChange={() => toggle(c.key)}
                  />
                  <b>{c.action == "add" ? "Dodaj" : "Prepiši"}</b> · {c.type} ·{" "}
                  {c.title}
                </label>
                {(c.fields.length > 0 || c.images.length > 0) && (
                  <ul>
                    {c.fields.map((f) => (
                      <li key={f.label}>
                        {f.label}: <del>{f.now}</del> → <ins>{f.next}</ins>
                      </li>
                    ))}
                    {c.action == "update" && c.images.length > 0 && (
                      <li>Manjkajoče fotografije: {c.images.length}</li>
                    )}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>Vse iz kopije je že enako v bazi.</p>
      )}
      {extra.length > 0 && (
        <details>
          <summary>
            Samo v trenutnem stanju: {extra.length} (ostane nespremenjeno)
          </summary>
          <ul>
            {extra.map((x) => (
              <li key={x.key}>
                {x.type} · {x.title}
              </li>
            ))}
          </ul>
        </details>
      )}
      <p>
        <button
          className="primary"
          disabled={busy || !chosen.length}
          onClick={() => {
            if (
              confirm(
                "Dodam " +
                  count("add") +
                  " in prepišem " +
                  count("update") +
                  " dokumentov. Prepisanega ni mogoče razveljaviti. Nadaljujem?",
              )
            )
              apply(chosen);
          }}
        >
          Potrdi izbrano ({chosen.length})
        </button>{" "}
        <button disabled={busy} onClick={cancel}>
          Prekliči
        </button>
      </p>
    </div>
  );
}
