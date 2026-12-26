/**
 * Razdeli dokumente v svežnje za obnovo.
 *
 * Pravila Firestore pri zapisu preverijo že shranjen profil otroka, pri sliki
 * pa nastavitve in zapis. Zato morajo iti nastavitve in profili pred zapisi,
 * zapisi pred slike. Slike so v manjših svežnjih, ker vsaka bere svoj zapis,
 * Firestore pa omejuje število takih branj na transakcijo.
 */
export function restoreGroups<T>(rows: Record<string, T>): [string, T][][] {
  const phases: { size: number; rows: [string, T][] }[] = [
    { size: 10, rows: [] },
    { size: 10, rows: [] },
    { size: 8, rows: [] },
  ];
  for (const row of Object.entries(rows))
    phases[
      row[0].includes("/images/") ? 2 : row[0].includes("/items/") ? 1 : 0
    ].rows.push(row);
  return phases.flatMap(({ size, rows }) =>
    Array.from({ length: Math.ceil(rows.length / size) }, (_, i) =>
      rows.slice(i * size, (i + 1) * size),
    ),
  );
}

type Row = Record<string, any>;
export type Rows = Record<string, Row>;
export type Difference = { label: string; now: string; next: string };
export type Change = {
  key: string;
  /** add: dokumenta ni v bazi; update: je, vendar se razlikuje. */
  action: "add" | "update";
  type: string;
  title: string;
  fields: Difference[];
  /** Slike iz kopije, ki jih v bazi ni. */
  images: string[];
  /** Slike, ki po prepisu zapisa ne bodo več uporabljene. */
  orphans: string[];
};
export type Comparison = {
  changes: Change[];
  /** Dokumenti, ki so samo v bazi. Obnova jih ne spreminja. */
  extra: { key: string; type: string; title: string }[];
};

const labels: Record<string, string> = {
  kind: "Vrsta",
  title: "Naslov",
  date: "Datum",
  time: "Ura",
  end: "Konec",
  category: "Kategorija",
  minutes: "Minute",
  mood: "Počutje",
  details: "Opis",
  notes: "Opažanja",
  response: "Odziv",
  good: "Uspehi",
  hard: "Izzivi",
  next: "Naslednjič",
  status: "Stanje",
  progress: "Napredek",
  gain: "Dodani napredek cilja",
  parent: "Povezava na cilj ali zapis",
  audience: "Vidnost",
  assignee: "Dodeljeno",
  viewers: "Vpogled",
  milestones: "Mejniki",
  photos: "Fotografije",
  author: "Avtor",
  name: "Ime",
  year: "Leto rojstva",
  description: "Opis",
  avatar: "Slika profila",
  max: "Največja velikost slike",
  categories: "Kategorije",
  moods: "Vrste počutja",
};
/** Te vrednosti nastajajo same in niso vsebina, ki bi jo primerjali. */
const ignored = ["updated", "history", "reactions", "reactedAt", "deleting"];

/** Pri novem dokumentu teh polj ne kažemo, ker uporabniku nič ne povedo. */
const internal = ["uid", "created", "kind", "source", "marked"];

const empty = (v: unknown) =>
  v === undefined ||
  v === "" ||
  (typeof v == "object" && v !== null && !Object.keys(v).length);

/** Zapis vrednosti, neodvisen od vrstnega reda ključev. */
function stable(v: unknown): string {
  if (empty(v)) return "";
  if (Array.isArray(v)) return "[" + v.map(stable).join() + "]";
  if (typeof v == "object" && v !== null)
    return (
      "{" +
      Object.keys(v)
        .sort()
        .map((k) => k + ":" + stable((v as Row)[k]))
        .join() +
      "}"
    );
  return JSON.stringify(v);
}

function show(field: string, v: any, names: Record<string, string>): string {
  if (empty(v)) return "—";
  if (field == "avatar") return "slika";
  if (field == "photos") return v.length + " fotografij";
  if (field == "milestones") return Object.keys(v).length + " mejnikov";
  if (field == "categories" || field == "moods")
    return v
      .map((c: Row | string) =>
        typeof c == "string" ? (names[c] ?? c) : c.name,
      )
      .join(", ");
  if (field == "category") return names[v] ?? v;
  if (field == "parent") return names[v] ?? v;
  const text = Array.isArray(v) ? v.join(", ") : String(v);
  const day = /^(\d{4})-(\d\d)-(\d\d)$/.exec(text);
  if (day) return +day[3] + ". " + +day[2] + ". " + day[1];
  return text.length > 600 ? text.slice(0, 600) + " …" : text;
}

const kindOf = (key: string, row: Row) =>
  key == "settings/main"
    ? "Nastavitve"
    : key.includes("/items/")
      ? String(row.kind)
      : "Profil otroka";

const listed = (row: Row) =>
  row.categories?.length ? row.categories : [row.category];
const parentKey = (key: string, row: Row) =>
  row.kind == "Komentar" ? key.replace(/[^/]+$/, "") + row.parent : "";

export function compare(
  backup: Rows,
  current: Rows,
  stored: Set<string>,
): Comparison {
  const names: Record<string, string> = {};
  for (const rows of [current, backup])
    for (const c of rows["settings/main"]?.categories ?? [])
      names[c.id ?? c.name] = c.name;
  for (const rows of [current, backup])
    for (const [key, row] of Object.entries(rows))
      if (key.includes("/items/")) names[key.split("/").pop()!] = row.title;
  const title = (key: string, row: Row) => {
    if (key == "settings/main") return "Kategorije in velikost slik";
    if (!key.includes("/items/")) return String(row.name);
    const child = key.split("/items/")[0];
    return [
      (backup[child] ?? current[child])?.name,
      show("date", row.date, names),
      row.title,
    ]
      .filter(Boolean)
      .join(" · ");
  };
  const changes: Change[] = [];
  for (const [key, next] of Object.entries(backup)) {
    if (key.includes("/images/")) continue;
    // Terminov aplikacija ne uporablja več, zato jih ne obnavljamo.
    if (next.kind == "Načrt" || backup[parentKey(key, next)]?.kind == "Načrt")
      continue;
    const now = current[key];
    const image = (id: string) => key + "/images/" + id;
    const photos: string[] = (next.photos ?? []).map((p: Row) => p.id);
    const images = photos.map(image).filter((k) => !stored.has(k));
    const fields = now
      ? [...new Set([...Object.keys(now), ...Object.keys(next)])]
          .filter((f) => !ignored.includes(f))
          // Nastavitve v kopiji nimajo vseh polj, zato primerjamo samo njena.
          .filter((f) => key != "settings/main" || f in next)
          .filter((f) => stable(now[f]) != stable(next[f]))
          // Ena sama kategorija v seznamu je enaka starejšemu zapisu brez njega.
          .filter(
            (f) =>
              f != "categories" || stable(listed(now)) != stable(listed(next)),
          )
          .map((f) => ({
            label: labels[f] ?? f,
            now: show(f, now[f], names),
            next: show(f, next[f], names),
          }))
      : Object.keys(next)
          .filter((f) => !ignored.includes(f) && !internal.includes(f))
          .filter((f) => !empty(next[f]) && next[f] !== 0)
          .map((f) => ({
            label: labels[f] ?? f,
            now: "—",
            next: show(f, next[f], names),
          }));
    if (now && !fields.length && !images.length) continue;
    changes.push({
      key,
      action: now ? "update" : "add",
      type: kindOf(key, next),
      title: title(key, next),
      fields,
      images,
      orphans: (now?.photos ?? [])
        .filter((p: Row) => !photos.includes(p.id))
        .map((p: Row) => image(p.id)),
    });
  }
  const extra = Object.entries(current)
    .filter(([key, row]) => !backup[key] && row.kind != "Načrt")
    .map(([key, row]) => ({
      key,
      type: kindOf(key, row),
      title: title(key, row),
    }));
  return { changes, extra };
}

/**
 * Vsebina za prepis obstoječega dokumenta. Odzivi ostanejo trenutni, zgodovina
 * pa dobi nov vnos, ker pravila Firestore drugačnega prepisa ne dovolijo.
 */
export function overwrite(
  key: string,
  next: Row,
  now: Row,
  history: (now: any) => unknown,
): Row {
  if (key == "settings/main")
    return now.audience ? { ...next, audience: now.audience } : next;
  if (!key.includes("/items/")) return next;
  const { reactions, reactedAt, ...rest } = next;
  return {
    ...rest,
    history: history(now),
    ...(now.reactions && { reactions: now.reactions }),
    ...(now.reactedAt && { reactedAt: now.reactedAt }),
  };
}

/** Doda profile in nastavitve, brez katerih izbranih dokumentov ni mogoče dodati. */
export function withRequired(all: Change[], selected: Set<string>): Change[] {
  const needed = new Set(selected);
  for (const key of selected) {
    needed.add("settings/main");
    needed.add(key.split("/items/")[0]);
  }
  return all.filter(
    (c) => selected.has(c.key) || (c.action == "add" && needed.has(c.key)),
  );
}
