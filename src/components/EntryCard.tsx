import { blank, fmt, iso, type Category, type Item, type List } from "../model";
import { ImageView } from "./Photos";
import { Reactions, SocialSummary } from "./Reactions";

export type EntryActions = {
  uid: string;
  write: boolean;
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
  actions,
}: {
  id: string;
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
  return (
    <details>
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
            {item.kind == "Načrt" ? " · Načrt" : ""}
            {item.audience == "Družina" ? " · 🔒 Skrito" : ""}
          </small>
          <SocialSummary item={item} comments={comments.length} />
        </span>
        {item.kind == "Cilj" ? (
          <span>
            <progress value={item.progress} max={100} />
            {item.progress} %
          </span>
        ) : (
          <small>
            {item.date == iso() ? "Danes" : fmt(item.date)} {item.time}
            <br />
            {item.minutes || "–"} min
          </small>
        )}
      </summary>
      <p className="whitespace-pre-line">{item.details}</p>
      <p>
        {item.kind == "Cilj" ? item.status + " " + item.end : item.mood}{" "}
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
        {item.kind != "Cilj" && (
          <button
            onClick={() =>
              edit({ ...blank("Komentar", item.date), parent: id })
            }
          >
            Komentiraj
          </button>
        )}
        {owns(item) && (
          <>
            <button onClick={() => edit(item, id)}>Uredi</button>
            <button onClick={() => remove(id, item)}>Izbriši</button>
            {item.kind == "Načrt" && (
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
