import { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  MessageCircle,
  Pencil,
  PencilLine,
  Trash2,
  X,
} from "lucide-react";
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
  /** Oznaka za zapis z novostjo, ki je oseba še ni videla. */
  fresh: (id: string) => string | undefined;
  seen: (id: string) => void;
  /** Komentarji po tem času so v odprtem novem zapisu označeni. */
  since: string;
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
  const fresh = actions.fresh(id);
  // Po odprtju zapis velja za videnega, oznaka pa ostane, dokler je na zaslonu.
  const [opened, setOpened] = useState<string>();
  const novelty = fresh ?? opened;
  const proposal = isProposal(item),
    rejected = isRejected(item),
    planned = item.kind == "Načrt" && !proposal && !rejected;
  useEffect(() => {
    if (!focused || !card.current) return;
    card.current.open = true;
    card.current.scrollIntoView({ block: "center" });
  }, [focused]);
  return (
    <details
      ref={card}
      className={[
        "entry",
        fresh && "fresh",
        proposal && "proposal",
        rejected && "rejected",
        planned && "planned",
      ]
        .filter(Boolean)
        .join(" ")}
      onToggle={(e) => {
        if (e.currentTarget !== e.target || !e.currentTarget.open || !fresh)
          return;
        setOpened(fresh);
        actions.seen(id);
      }}
    >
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
            {category?.name ?? item.category} · {item.author}
          </small>
          <span className="badges">
            {novelty && <em className="new">{novelty}</em>}
            {proposal && <em className="ask">Predlog · čaka na potrditev</em>}
            {rejected && <em className="no">Zavrnjen predlog</em>}
            {planned && <em className="term">Termin</em>}
            {planned && item.date < iso() && (
              <em className="late">ni izpolnjen</em>
            )}
            {item.audience == "Družina" && !proposal && !rejected && (
              <em>🔒 Skrito</em>
            )}
          </span>
          <SocialSummary item={item} comments={comments.length} />
        </span>
        <small>
          {item.date == iso() ? "Danes" : fmt(item.date)} {item.time}
          {item.minutes > 0 && (
            <>
              <br />
              {item.minutes} min
            </>
          )}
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
      <div className="entry-actions">
        {actions.decide && proposal && (
          <>
            <button
              className="primary"
              onClick={() => actions.decide!(id, item, true)}
            >
              <Check />
              Potrdi
            </button>
            <button onClick={() => actions.decide!(id, item, false)}>
              <X />
              Zavrni
            </button>
          </>
        )}
        {actions.fills(item) && !owns(item) && (
          <button className="primary" onClick={() => actions.fill(id, item)}>
            <PencilLine />
            {item.kind == "Načrt" ? "Izpolni" : "Popravi"}
          </button>
        )}
        {owns(item) && planned && (
          <button
            className="primary"
            onClick={() => edit({ ...item, kind: "Zapis" }, id)}
          >
            <Check />
            Opravljeno
          </button>
        )}
        {actions.comment && item.kind != "Cilj" && (
          <button
            onClick={() =>
              edit({ ...blank("Komentar", item.date), parent: id })
            }
          >
            <MessageCircle />
            Komentiraj
          </button>
        )}
        <span className="more">
          {owns(item) && (
            <button onClick={() => edit(item, id)}>
              <Pencil />
              Uredi
            </button>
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
              <Copy />
              Podvoji
            </button>
          )}
          {owns(item) && (
            <button className="remove" onClick={() => remove(id, item)}>
              <Trash2 />
              Izbriši
            </button>
          )}
        </span>
      </div>
      {comments.map(([key, comment]) => (
        <div
          className={
            novelty && comment.uid != uid && comment.created > actions.since
              ? "comment new"
              : "comment"
          }
          key={key}
        >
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
