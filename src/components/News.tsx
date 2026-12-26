import {
  Bell,
  CalendarDays,
  Heart,
  MessageCircle,
  NotebookPen,
  Target,
} from "lucide-react";
import { fmt, iso, shift, type Item, type List } from "../model";

export type Novelty = {
  key: string;
  /** Zapis, ki se odpre in ki ga novost zadeva. */
  id: string;
  at: string;
  type: Item["kind"] | "Odziv";
  who: string;
  title: string;
};
const looks = {
  Zapis: { verb: "nov zapis", Icon: NotebookPen },
  Načrt: { verb: "nov termin", Icon: CalendarDays },
  Cilj: { verb: "nov cilj", Icon: Target },
  Komentar: { verb: "komentar", Icon: MessageCircle },
  Odziv: { verb: "odziv", Icon: Heart },
};
export function findNews(
  created: List<Item>,
  reacted: List<Item>,
  uid: string,
  since: string,
): Novelty[] {
  const entries: Novelty[] = Object.entries(created)
    .filter(([, x]) => x.uid != uid && x.kind != "Načrt")
    .map(([id, x]) => ({
      key: id,
      id: x.kind == "Komentar" ? x.parent : id,
      at: x.created,
      type: x.kind,
      who: x.author,
      title: x.title,
    }));
  // Odzivi zanimajo predvsem avtorja, zato so med novostmi le na lastnih vnosih.
  const reactions: Novelty[] = Object.entries(reacted)
    .filter(([, x]) => x.uid == uid)
    .flatMap(([id, x]) =>
      Object.entries(x.reactions ?? {})
        .filter(([who, r]) => who != uid && r.at && r.at > since)
        .map(([who, r]) => ({
          key: id + who,
          id: x.kind == "Komentar" ? x.parent : id,
          at: r.at!,
          type: "Odziv" as const,
          who: r.name + " " + r.emoji,
          title: x.title,
        })),
    );
  return [...entries, ...reactions].sort((a, b) => b.at.localeCompare(a.at));
}
function when(at: string) {
  const date = new Date(at),
    day = iso(date),
    time = date.toLocaleTimeString("sl-SI", {
      hour: "2-digit",
      minute: "2-digit",
    });
  if (day == iso()) return "danes " + time;
  if (day == shift(iso(), -1)) return "včeraj " + time;
  return fmt(day);
}
export function News({
  news,
  open,
  clear,
}: {
  news: Novelty[];
  open: (id: string) => void;
  clear: () => void;
}) {
  if (!news.length) return null;
  return (
    <article className="news">
      <div className="news-head">
        <span className="bell">
          <Bell />
        </span>
        <h2>Novo od zadnjega obiska</h2>
        <span className="count">{news.length}</span>
        <button onClick={clear}>Označi kot pregledano</button>
      </div>
      {news.slice(0, 6).map((n) => {
        const { verb, Icon } = looks[n.type];
        return (
          <button
            key={n.key}
            className={"news-item type-" + n.type}
            onClick={() => open(n.id)}
          >
            <i>
              <Icon />
            </i>
            <span>
              <b>{n.title}</b>
              <small>
                {n.who} · {verb}
              </small>
            </span>
            <small>{when(n.at)}</small>
          </button>
        );
      })}
      {news.length > 6 && (
        <small>Še {news.length - 6} v dnevniku pod »Samo novo«.</small>
      )}
    </article>
  );
}
