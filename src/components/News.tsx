import type { Item, List } from "../model";

export type Novelty = { key: string; id: string; at: string; text: string };
const verbs: Record<Item["kind"], string> = {
  Zapis: "nov zapis",
  Načrt: "nov termin",
  Cilj: "nov cilj",
  Komentar: "komentar",
};
export function findNews(
  created: List<Item>,
  reacted: List<Item>,
  uid: string,
  since: string,
): Novelty[] {
  const entries = Object.entries(created)
    .filter(([, x]) => x.uid != uid)
    .map(([id, x]) => ({
      key: id,
      id: x.kind == "Komentar" ? x.parent : id,
      at: x.created,
      text: `${x.author} · ${verbs[x.kind]}: ${x.title}`,
    }));
  // Odzivi zanimajo predvsem avtorja, zato so med novostmi le na lastnih vnosih.
  const reactions = Object.entries(reacted)
    .filter(([, x]) => x.uid == uid)
    .flatMap(([id, x]) =>
      Object.entries(x.reactions ?? {})
        .filter(([who, r]) => who != uid && r.at && r.at > since)
        .map(([who, r]) => ({
          key: id + who,
          id: x.kind == "Komentar" ? x.parent : id,
          at: r.at!,
          text: `${r.name} ${r.emoji} ${x.title}`,
        })),
    );
  return [...entries, ...reactions].sort((a, b) => b.at.localeCompare(a.at));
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
      <h2>
        Novo od zadnjega obiska
        <button onClick={clear}>Označi kot pregledano</button>
      </h2>
      {news.slice(0, 8).map((n) => (
        <button key={n.key} onClick={() => open(n.id)}>
          <span>{n.text}</span>
          <small>
            {new Date(n.at).toLocaleString("sl-SI", {
              day: "numeric",
              month: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              timeZone: "Europe/Ljubljana",
            })}
          </small>
        </button>
      ))}
      {news.length > 8 && <small>in še {news.length - 8}</small>}
    </article>
  );
}
