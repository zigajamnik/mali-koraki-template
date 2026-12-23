import {
  fmt,
  iso,
  milestonesOf,
  total,
  type Category,
  type Item,
} from "../model";
import { ReportPhoto } from "./Photos";

/** Poročilo za tisk ali PDF. Med tiskanjem je na strani samo ta vsebina. */
export function Report({
  child,
  from,
  to,
  intro,
  rows,
  goals,
  categories,
  categoryName,
  pictures,
  path,
}: {
  child: string;
  from: string;
  to: string;
  intro: string;
  rows: [string, Item][];
  goals: [string, Item][];
  categories: Category[];
  categoryName: (item: Item) => string;
  pictures: boolean;
  path: string;
}) {
  const items = rows.map(([, x]) => x);
  const summary = [...new Set(items.map((x) => x.category))].map((id) => {
    const group = items.filter((x) => x.category == id);
    return {
      name: categories.find((c) => c.id == id)?.name ?? id,
      count: group.length,
      minutes: total(group),
    };
  });
  return (
    <div className="report">
      <h1>Poročilo o napredku · {child}</h1>
      <p>
        Obdobje {fmt(from)} – {fmt(to)} · Izdelano {fmt(iso())}
      </p>
      {intro && <p className="whitespace-pre-line intro">{intro}</p>}
      <section>
        <h2>Povzetek</h2>
        <p>
          {items.length} aktivnosti · {total(items)} min ·{" "}
          {new Set(items.map((x) => x.date)).size} aktivnih dni · sodelujoči:{" "}
          {[...new Set(items.map((x) => x.author))].join(", ") || "–"}
        </p>
        {summary.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>Kategorija</th>
                <th>Aktivnosti</th>
                <th>Minute</th>
              </tr>
            </thead>
            <tbody>
              {summary.map((s) => (
                <tr key={s.name}>
                  <td>{s.name}</td>
                  <td>{s.count}</td>
                  <td>{s.minutes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      {goals.length > 0 && (
        <section>
          <h2>Cilji</h2>
          <table>
            <thead>
              <tr>
                <th>Cilj</th>
                <th>Stanje</th>
                <th>Napredek</th>
                <th>Doseženi mejniki</th>
              </tr>
            </thead>
            <tbody>
              {goals.map(([id, x]) => {
                const steps = milestonesOf(x);
                return (
                  <tr key={id}>
                    <td>{x.title}</td>
                    <td>{x.status}</td>
                    <td>{x.progress} %</td>
                    <td>
                      {steps
                        .filter(([, m]) => m.done)
                        .map(([, m]) => m.title + " (" + fmt(m.done) + ")")
                        .join(", ") || "–"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
      {rows.map(([k, x]) => (
        <section key={k}>
          <h2>{x.title}</h2>
          <small>
            {[
              (fmt(x.date) + " " + x.time).trim(),
              x.author,
              categoryName(x),
              x.minutes && x.minutes + " min",
              x.mood != "Ni ocenjeno" && x.mood,
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
          {[
            ["", x.details],
            ["Opažanja: ", x.notes],
            ["Odziv: ", x.response],
            ["Uspehi: ", x.good],
            ["Izzivi: ", x.hard],
            ["Naslednjič: ", x.next],
          ].map(
            ([label, value]) =>
              value && (
                <p key={label} className="whitespace-pre-line">
                  {label && <b>{label}</b>}
                  {value}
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
  );
}
