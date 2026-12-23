import { CalendarClock, Check, X } from "lucide-react";
import { fmt, iso, type Item, type List } from "../model";

/** Čakajoči predlogi na vrhu Pregleda, da jih administrator ne spregleda. */
export function Proposals({
  rows,
  categoryName,
  busy,
  decide,
  open,
}: {
  rows: List<Item>;
  categoryName: (item: Item) => string;
  busy: boolean;
  decide: (id: string, item: Item, accept: boolean) => void;
  open: (id: string) => void;
}) {
  const waiting = Object.entries(rows).sort(([, a], [, b]) =>
    (a.date + a.time).localeCompare(b.date + b.time),
  );
  if (!waiting.length) return null;
  return (
    <article className="proposals">
      <div className="proposals-head">
        <CalendarClock />
        <h2>Predlogi terminov</h2>
        <span>{waiting.length} čaka na tvojo odločitev</span>
      </div>
      {waiting.map(([id, x]) => (
        <div className="proposal-row" key={id}>
          <button type="button" className="what" onClick={() => open(id)}>
            <b>{x.title}</b>
            <small>
              {x.author} · {categoryName(x)}
            </small>
          </button>
          <span className="time">
            <b>
              {x.date == iso() ? "Danes" : fmt(x.date)} {x.time}
            </b>
            {x.minutes > 0 && <small>{x.minutes} min</small>}
          </span>
          <span className="choice">
            <button
              className="primary"
              disabled={busy}
              onClick={() => decide(id, x, true)}
            >
              <Check />
              Potrdi
            </button>
            <button disabled={busy} onClick={() => decide(id, x, false)}>
              <X />
              Zavrni
            </button>
          </span>
        </div>
      ))}
    </article>
  );
}
