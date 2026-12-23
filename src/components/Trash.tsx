import { useEffect, useState } from "react";
import * as api from "../service";
import { describeError } from "../errors";
import { kindNames, type List, type Trashed } from "../model";

export function Trash({
  child,
  uid,
  admin,
  revision,
  restore,
  act,
}: {
  child: string;
  uid: string;
  admin: boolean;
  revision: number;
  restore: (id: string) => void;
  act: (task: () => Promise<unknown>) => Promise<void>;
}) {
  const [open, setOpen] = useState(false),
    [rows, setRows] = useState<List<Trashed>>(),
    [error, setError] = useState("");
  useEffect(() => {
    if (!open) return;
    let live = true;
    setError("");
    api
      .listTrash(child, uid, admin)
      .then((found) => live && setRows(found))
      .catch((reason) => live && setError(describeError(reason)));
    return () => {
      live = false;
    };
  }, [open, child, revision]);
  const list = Object.entries(rows ?? {}).sort(
    ([, a], [, b]) =>
      (b.updated?.toMillis() ?? 0) - (a.updated?.toMillis() ?? 0),
  );
  return (
    <details className="trash" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Koš</summary>
      <p>
        Izbrisani zapisi ostanejo tukaj {api.TRASH_DAYS} dni.
        {!admin && " Vidiš samo tiste, ki jih izbrišeš sam."}
      </p>
      {error && <p role="alert">{error}</p>}
      {!rows ? (
        !error && <p>Nalagam …</p>
      ) : !list.length ? (
        <p>Koš je prazen.</p>
      ) : (
        list.map(([id, row]) => (
          <div className="trash-row" key={id}>
            <span>
              <b>{row.entry.title}</b>
              <small>
                {kindNames[row.entry.kind]} · {row.entry.author} · izbris:{" "}
                {row.by}
                {row.updated &&
                  " · " + row.updated.toDate().toLocaleDateString("sl-SI")}
              </small>
            </span>
            <button onClick={() => restore(id)}>Obnovi</button>
            {admin && (
              <button
                className="danger"
                onClick={() => {
                  if (
                    confirm(
                      `Dokončno izbrišem »${row.entry.title}« s fotografijami in komentarji? Tega ni mogoče razveljaviti.`,
                    )
                  )
                    act(() => api.purge(child, id));
                }}
              >
                Izbriši dokončno
              </button>
            )}
          </div>
        ))
      )}
    </details>
  );
}
