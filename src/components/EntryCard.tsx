import { useEffect, useRef } from "react";
import {
  blank,
  fmt,
  isProposal,
  isRejected,
  iso,
  type Category,
  type Item,
  type List,
} from "../model";
import { ImageView } from "./Photos";
import { Reactions, SocialSummary } from "./Reactions";

export type EntryActions = {
  uid: string;
  name: string;
  /** Ali lahko oseba komentira. */
  comment: boolean;
  fill: (id: string, item: Item) => void;
  fills: (item: Item) => boolean;
  write: boolean;
  /** Samo administrator odloča o predlaganih terminih. */
  decide?: (id: string, item: Item, accept: boolean) => void;
  items: List<Item>;
  category: (item: Item) => Category | undefined;
  owns: (item: Item) => boolean;
  seesPhotos: (item: Item) => boolean;
  edit: (item: Item, id?: string) => void;
  remove: (id: string, item: Item) => void;
  react: (id: string, emoji?: string) => void;
  photoPath: (id: string, photo: string) => string;
  zoom: (path: string) => void;
};
export function EntryCard({
  id,
  item,
  focused,
  actions,
}: {
  id: string;
  /** Zapis, odprt iz novosti ali galerije. */
  focused: boolean;
  item: Item;
  actions: EntryActions;
}) {
  const { uid, write, items, owns, edit, remove, react } = actions;
  const category = actions.category(item);
  const linked = Object.entries(items).filter(([, v]) => v.parent == id);
  const comments = linked
    .filter(([, v]) => v.kind == "Komentar")
    .sort(([, a], [, b]) => a.created.localeCompare(b.created));
  const activities = linked
    .filter(([, v]) => v.kind != "Komentar")
    .sort(([, a], [, b]) => b.date.localeCompare(a.date));
  const card = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (!focused || !card.current) return;
    card.current.open = true;
    card.current.scrollIntoView({ block: "center" });
  }, [focused]);
  return (
    <details ref={card}>
      <summary>
        <i
          style={{
            background: (category?.color || "#52967b") + "28",
            color: category?.color,
          }}
        >
          {category?.icon || "✦"}
        </i>
        <span>
          <b>{item.title}</b>
          <small>
            {category?.name ?? item.category} · {item.author}{" "}
            {isProposal(item)
              ? " · Predlog, čaka na potrditev"
              : isRejected(item)
                ? " · Zavrnjen predlog"
                : item.kind == "Načrt"
                  ? " · Termin" + (item.date < iso() ? " · ni izpolnjen" : "")
                  : ""}
            {item.audience == "Družina" &&
            !isProposal(item) &&
            !isRejected(item)
              ? " · 🔒 Skrito"
              : ""}
          </small>
          <SocialSummary item={item} comments={comments.length} />
        </span>
        <small>
          {item.date == iso() ? "Danes" : fmt(item.date)} {item.time}
          <br />
          {item.minutes || "–"} min
        </small>
      </summary>
      <p className="whitespace-pre-line">{item.details}</p>
      <p>
        {item.mood != "Ni ocenjeno" && item.mood}{" "}
        {items[item.parent] && "🎯 " + items[item.parent].title}
        {item.gain ? " · +" + item.gain + " %" : ""}
      </p>
      {[
        ["Opažanja", item.notes],
        ["Odziv", item.response],
        ["Uspehi", item.good],
        ["Izzivi", item.hard],
        ["Naslednjič", item.next],
      ].map(
        ([label, value]) =>
          value && (
            <p key={label} className="whitespace-pre-line">
              {label} · {value}
            </p>
          ),
      )}
      {(actions.seesPhotos(item) ? item.photos : []).map((photo) => {
        const path = actions.photoPath(id, photo.id);
        return (
          <ImageView key={path} path={path} open={() => actions.zoom(path)} />
        );
      })}
      <Reactions item={item} uid={uid} react={(emoji) => react(id, emoji)} />
      <div className="flex flex-wrap gap-2">
        {actions.comment && item.kind != "Cilj" && (
          <button
            onClick={() =>
              edit({ ...blank("Komentar", item.date), parent: id })
            }
          >
            Komentiraj
          </button>
        )}
        {actions.decide && isProposal(item) && (
          <>
            <button
              className="primary"
              onClick={() => actions.decide!(id, item, true)}
            >
              Potrdi
            </button>
            <button onClick={() => actions.decide!(id, item, false)}>
              Zavrni
            </button>
          </>
        )}
        {actions.fills(item) && !owns(item) && (
          <button className="primary" onClick={() => actions.fill(id, item)}>
            {item.kind == "Načrt" ? "Izpolni" : "Popravi"}
          </button>
        )}
        {owns(item) && (
          <>
            <button onClick={() => edit(item, id)}>Uredi</button>
            <button onClick={() => remove(id, item)}>Izbriši</button>
            {item.kind == "Načrt" && !isProposal(item) && !isRejected(item) && (
              <button onClick={() => edit({ ...item, kind: "Zapis" }, id)}>
                Opravljeno
              </button>
            )}
          </>
        )}
        {write && item.kind != "Cilj" && (
          <button
            onClick={() =>
              edit({
                ...item,
                date: iso(),
                photos: [],
                gain: undefined,
                assignee: undefined,
                history: [],
                reactions: undefined,
                updated: undefined,
              })
            }
          >
            Podvoji
          </button>
        )}
      </div>
      {comments.map(([key, comment]) => (
        <div className="comment" key={key}>
          <small>
            <b>{comment.author}</b>
            {comment.created && " · " + fmt(comment.created)}
            {comment.audience == "Družina" && " · 🔒 Skrito"}
          </small>
          <p className="whitespace-pre-line">{comment.title}</p>
          <Reactions
            item={comment}
            uid={uid}
            react={(emoji) => react(key, emoji)}
          />
          {owns(comment) && (
            <div className="flex flex-wrap gap-2">
              <button onClick={() => edit(comment, key)}>Uredi</button>
              <button onClick={() => remove(key, comment)}>Izbriši</button>
            </div>
          )}
        </div>
      ))}
      {activities.map(([key, v]) => (
        <p key={key}>
          {fmt(v.date)} · {v.title} {v.notes} {v.next}
          {v.gain ? <b> +{v.gain} %</b> : ""}
        </p>
      ))}
      {item.history.length > 0 && (
        <details>
          <summary>Zgodovina</summary>
          {item.history.map((entry, i) => (
            <p key={i} className="whitespace-pre-line">
              {typeof entry == "string"
                ? entry
                : new Date(entry.when).toLocaleString("sl-SI", {
                    timeZone: "Europe/Ljubljana",
                  }) +
                  " · ureja: " +
                  entry.by +
                  " · prej:\n" +
                  entry.text}
            </p>
          ))}
        </details>
      )}
    </details>
  );
}
