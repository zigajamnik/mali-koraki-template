import { useState, type ReactNode } from "react";
import * as api from "../service";
import {
  byCategory,
  categoriesOf,
  fmt,
  iso,
  total,
  type Category,
  type Item,
} from "../model";
import { MinutesChart } from "../components/MinutesChart";
import { Report } from "../components/Report";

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
  child,
  goals,
  goalRows,
  categories,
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
  child: string;
  goals: ReactNode;
  goalRows: Row[];
  categories: Category[];
  categoryName: (id: string) => string;
  act: (task: () => Promise<unknown>) => Promise<void>;
  setMessage: (message: string) => void;
}) {
  const today = iso();
  const reportRows = rows.filter(
    ([k, x]) => x.kind == "Zapis" && !omit.includes(k),
  );
  const [intro, setIntro] = useState(""),
    [excluded, setExcluded] = useState<string[]>([]);
  const wanted = (x: Item) =>
    categoriesOf(x).some((id) => !excluded.includes(id));
  const names = (x: Item) => categoriesOf(x).map(categoryName).join(", ");
  const included = reportRows.filter(([, x]) => wanted(x));
  const offered = categories.filter((c) =>
    [...reportRows, ...goalRows].some(([, x]) =>
      categoriesOf(x).includes(c.id),
    ),
  );
  const done = reportRows.map(([, x]) => x);
  function group(key: "category" | "author" | "mood" | "date") {
    if (key == "category")
      return byCategory(done).map(({ id, ...v }) => ({
        label: categoryName(id),
        ...v,
      }));
    return Array.from(new Set(done.map((x) => x[key])))
      .sort()
      .map((value) => {
        const items = done.filter((x) => x[key] == value);
        return {
          label: key == "date" ? fmt(value) : value,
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
        <article className="report-card">
          <h2>Poročilo</h2>
          <p>
            Za zdravnika, šolo ali terapevta. Obdobje izbereš zgoraj. V PDF je
            samo vsebina pod gumbi.
          </p>
          <fieldset className="report-controls">
            <legend>Kategorije v poročilu</legend>
            <div className="chips">
              {offered.map((c) => (
                <label className="chip" key={c.id}>
                  <input
                    type="checkbox"
                    checked={!excluded.includes(c.id)}
                    onChange={(e) =>
                      setExcluded(
                        e.target.checked
                          ? excluded.filter((id) => id != c.id)
                          : [...excluded, c.id],
                      )
                    }
                  />
                  {c.name}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="report-controls">
            <label>
              Uvodno besedilo
              <textarea
                rows={3}
                value={intro}
                placeholder="Neobvezno, npr. namen poročila"
                onChange={(e) => setIntro(e.target.value)}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={pictures}
                onChange={(e) => setPictures(e.target.checked)}
              />
              Vključi fotografije
            </label>
            <details>
              <summary>Izbor zapisov za poročilo ({included.length})</summary>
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
          <div className="actions">
            <button
              className="primary"
              onClick={async () => {
                try {
                  if (document.querySelector(".report [role=status]"))
                    throw Error();
                  await Promise.all(
                    Array.from(
                      document.querySelectorAll<HTMLImageElement>(
                        ".report img",
                      ),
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
                        names(x),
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
          </div>
          <Report
            {...{ child, from, to, intro, categories, categoryName }}
            {...{ pictures, path }}
            rows={included}
            goals={goalRows.filter(([, x]) => wanted(x))}
          />
        </article>
      )}
    </>
  );
}
