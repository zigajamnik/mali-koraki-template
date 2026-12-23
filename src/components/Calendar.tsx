import {
  isProposal,
  isRejected,
  iso,
  kindNames,
  shift,
  type Category,
  type Item,
} from "../model";

const weekdays = ["Pon", "Tor", "Sre", "Čet", "Pet", "Sob", "Ned"];
/** Koliko vnosov pokaže mesečni pogled v enem dnevu, preostale prešteje. */
const LIMIT = 3;
export function Calendar({
  start,
  week,
  month,
  selected,
  rows,
  category,
  select,
  open,
}: {
  start: string;
  week: boolean;
  /** Prikazani mesec v obliki LLLL-MM. */
  month: string;
  selected: string;
  rows: [string, Item][];
  category: (item: Item) => Category | undefined;
  select: (day: string) => void;
  open: (day: string, id: string) => void;
}) {
  const today = iso();
  return (
    <>
      <div className={week ? "calendar week" : "calendar"}>
        {weekdays.map((day) => (
          <small className="weekday" key={day}>
            {day}
          </small>
        ))}
        {Array.from({ length: week ? 7 : 42 }, (_, i) => {
          const day = shift(start, i);
          const found = rows
            .filter(([, x]) => x.date == day)
            // Vnosi brez ure so na koncu dneva.
            .sort(([, a], [, b]) =>
              (a.time || "99").localeCompare(b.time || "99"),
            );
          const shown = week ? found : found.slice(0, LIMIT);
          return (
            <div
              key={day}
              className={[
                "day",
                day == selected && "selected",
                day == today && "today",
                !week && !day.startsWith(month) && "other",
                !found.length && "free",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => select(day)}
            >
              <button
                type="button"
                className="number"
                aria-label={"Izberi " + day}
                aria-pressed={day == selected}
              >
                <span>{weekdays[i % 7]} </span>
                {Number(day.slice(-2))}
                {week && <span>. {Number(day.slice(5, 7))}.</span>}
              </button>
              {shown.map(([id, x]) => {
                const color = category(x)?.color ?? "#52967b";
                return (
                  <button
                    type="button"
                    key={id}
                    className={[
                      "event",
                      x.kind == "Načrt" && "planned",
                      isProposal(x) && "proposal",
                      isRejected(x) && "rejected",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    style={{
                      borderColor: color,
                      ...(x.kind != "Načrt" && { background: color + "30" }),
                    }}
                    title={`${isProposal(x) ? "Predlog" : isRejected(x) ? "Zavrnjen predlog" : kindNames[x.kind]}: ${x.time} ${x.title}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      open(day, id);
                    }}
                  >
                    {x.time && <b>{x.time}</b>}
                    <span>{x.title}</span>
                  </button>
                );
              })}
              {found.length > shown.length && (
                <small>+{found.length - shown.length}</small>
              )}
            </div>
          );
        })}
      </div>
      <p className="legend">
        <i className="event" /> Zapis
        <i className="event planned" /> Termin
      </p>
    </>
  );
}
