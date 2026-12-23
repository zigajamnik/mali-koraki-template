import type { ReactNode } from "react";
import * as api from "../service";
import { fmt, iso, total, type Item } from "../model";
import { MinutesChart } from "../components/MinutesChart";
import { ReportPhoto } from "../components/Photos";

type Row = [string, Item];
export function StatisticsPage({
  admin,
  from,
  to,
  rows,
  omit,
  setOmit,
  pictures,
  setPictures,
  compared,
  setCompared,
  path,
  goals,
  categoryName,
  act,
  setMessage,
}: {
  admin: boolean;
  from: string;
  to: string;
  rows: Row[];
  /** Zapisi, izločeni iz statistike in poročila. */
  omit: string[];
  setOmit: (ids: string[]) => void;
  pictures: boolean;
  setPictures: (value: boolean) => void;
  compared?: Item[];
  setCompared: (items: Item[]) => void;
  path: string;
  goals: ReactNode;
  categoryName: (item: Item) => string;
  act: (task: () => Promise<unknown>) => Promise<void>;
  setMessage: (message: string) => void;
}) {
  const today = iso();
  const reportRows = rows.filter(
    ([k, x]) => x.kind == "Zapis" && !omit.includes(k),
  );
  const done = reportRows.map(([, x]) => x);
  function group(key: "category" | "author" | "mood" | "date") {
    return Array.from(new Set(done.map((x) => x[key])))
      .sort()
      .map((value) => {
        const items = done.filter((x) => x[key] == value);
        return {
          label:
            key == "date"
              ? fmt(value)
              : key == "category"
                ? categoryName(items[0])
                : value,
          minutes: total(items),
          count: items.length,
        };
      });
  }
  return (
    <>
      <p>
        {fmt(from)} – {fmt(to)} · Izdelano {fmt(today)} · Povprečno{" "}
        {(
          total(done) / (done.filter((x) => x.minutes).length || 1)
        ).toLocaleString("sl-SI", { maximumFractionDigits: 1 })}{" "}
        min
      </p>
      <button onClick={() => setCompared(done)}>
        Zapomni si obdobje za primerjavo
      </button>
      {compared && (
        <p>
          Prejšnji izbor · {compared.length} aktivnosti ({total(compared)} min)
          · Razlika {done.length - compared.length} aktivnosti (
          {total(done) - total(compared)} min)
        </p>
      )}
      <MinutesChart title="Trajanje po kategorijah" data={group("category")} />
      <div className="cols">
        {(["category", "author", "mood", "date"] as const).map((k, i) => (
          <article key={k}>
            <h2>{["Kategorije", "Sodelujoči", "Počutje", "Po dnevih"][i]}</h2>
            {group(k).map((v) => (
              <p key={v.label}>
                {v.label} · {v.count} × · {v.minutes} min
              </p>
            ))}
          </article>
        ))}
      </div>
      <article>
        <h2>Cilji</h2>
        {goals}
      </article>
      {admin && (
        <article>
          <div className="report-controls">
            <label>
              <input
                type="checkbox"
                checked={pictures}
                onChange={(e) => setPictures(e.target.checked)}
              />
              Vključi fotografije
            </label>
            <details>
              <summary>Izbor zapisov za poročilo ({done.length})</summary>
              <button onClick={() => setOmit([])}>Izberi vse</button>
              <button onClick={() => setOmit(rows.map(([k]) => k))}>
                Počisti izbor
              </button>
              {rows
                .filter(([, v]) => v.kind == "Zapis")
                .map(([k, x]) => (
                  <label key={k}>
                    <input
                      type="checkbox"
                      checked={!omit.includes(k)}
                      onChange={(e) =>
                        setOmit(
                          e.target.checked
                            ? omit.filter((v) => v != k)
                            : [...omit, k],
                        )
                      }
                    />
                    {fmt(x.date)} · {x.title}
                  </label>
                ))}
            </details>
          </div>
          <button
            onClick={async () => {
              try {
                if (document.querySelector(".report span")) throw Error();
                await Promise.all(
                  Array.from(
                    document.querySelectorAll<HTMLImageElement>(".report img"),
                  ).map((i) => i.decode()),
                );
                window.print();
              } catch {
                setMessage(
                  "Fotografije še niso pripravljene. Preverite povezavo.",
                );
              }
            }}
          >
            Tisk / PDF
          </button>
          <button
            onClick={() =>
              api.download(
                "\ufeff" +
                  [
                    [
                      "Datum",
                      "Naslov",
                      "Kategorija",
                      "Minute",
                      "Avtor",
                      "Počutje",
                    ],
                    ...done.map((x) => [
                      x.date,
                      x.title,
                      categoryName(x),
                      x.minutes,
                      x.author,
                      x.mood,
                    ]),
                  ]
                    .map((r) =>
                      r
                        .map(
                          (v) =>
                            '"' +
                            String(v)
                              .replace(/^[\s]*[=+@-]/, "'$&")
                              .replaceAll('"', '""') +
                            '"',
                        )
                        .join(";"),
                    )
                    .join("\r\n"),
                "dnevnik.csv",
              )
            }
          >
            CSV
          </button>
          <button
            onClick={() =>
              act(async () =>
                api.download(
                  JSON.stringify(await api.list(path)),
                  "dnevnik.json",
                ),
              )
            }
          >
            Celoten dnevnik JSON
          </button>
          <div className="report">
            {reportRows.map(([k, x]) => (
              <section key={k}>
                <h2>{x.title}</h2>
                <small>
                  {fmt(x.date)} {x.time} · {x.author} · {categoryName(x)} ·{" "}
                  {x.minutes} min · {x.mood}
                </small>
                <p className="whitespace-pre-line">{x.details}</p>
                {[
                  ["Opažanja", x.notes],
                  ["Odziv", x.response],
                  ["Uspehi", x.good],
                  ["Izzivi", x.hard],
                  ["Naslednjič", x.next],
                ].map(
                  ([l, v]) =>
                    v && (
                      <p key={l} className="whitespace-pre-line">
                        {l} · {v}
                      </p>
                    ),
                )}
                {pictures &&
                  x.photos.map((p) => (
                    <ReportPhoto
                      key={p.id}
                      path={path + "/" + k + "/images/" + p.id}
                    />
                  ))}
              </section>
            ))}
          </div>
        </article>
      )}
    </>
  );
}
