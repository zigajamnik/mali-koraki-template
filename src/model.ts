import { UserError } from "./errors.ts";
export type Person = {
  name: string;
  /** Izvajalec vidi samo svoje zapise in dodaten vpogled, ki mu ga odpreš. */
  role: "Administrator" | "Urednik" | "Bralec" | "Izvajalec";
  children: string[];
  active: boolean;
  relation: string;
  /** Kategorije, ki jih oseba vidi in vanje piše. Brez polja velja za vse. */
  categories?: string[];
  /** Vidi tudi zapise, ki jih administrator skrije. Brez polja velja da. */
  family?: boolean;
  /** Vidi tuje fotografije zapisov. Brez polja velja da. */
  photos?: boolean;
  /** Izvajalec lahko sam dodaja nove zapise, vezane nanj. */
  record?: boolean;
  /** Dodatna polja v obrazcu. Če ni nastavljeno, odloči oseba sama. */
  advanced?: boolean;
};
export type Audience = "Vsi" | "Družina";
export const audienceNames: Record<Audience, string> = {
  Vsi: "Po nastavitvah oseb",
  Družina: "Skrito (samo z dovoljenjem)",
};
/** Enaka pogoja za vpogled preverijo pravila Firestore. */
export const canSee = (
  email: string,
  person: Person,
  item: Pick<
    Item,
    "audience" | "category" | "categories" | "assignee" | "viewers"
  >,
) =>
  person.role == "Administrator" ||
  item.assignee == email ||
  !!item.viewers?.includes(email) ||
  ((person.role != "Izvajalec" || !!person.categories) &&
    (person.family !== false || item.audience == "Vsi") &&
    (!person.categories ||
      categoriesOf(item).some((c) => person.categories!.includes(c))));
/** Vse kategorije zapisa. Starejši zapisi imajo samo polje `category`. */
export const categoriesOf = (x: Pick<Item, "category" | "categories">) =>
  x.categories?.length ? x.categories : x.category ? [x.category] : [];
/** Izbrane kategorije; prva ostane v `category` zaradi barve in starih poizvedb. */
export const withCategories = (ids: string[]) => ({
  category: ids[0] ?? "",
  categories: ids,
});
/** Minute in število zapisov po kategorijah. Minute se med kategorije razdelijo. */
export function byCategory(items: Item[]) {
  const groups = new Map<string, { count: number; minutes: number }>();
  for (const x of items) {
    const ids = categoriesOf(x);
    for (const id of ids) {
      const group = groups.get(id) ?? { count: 0, minutes: 0 };
      group.count++;
      group.minutes += x.minutes / ids.length;
      groups.set(id, group);
    }
  }
  return [...groups].map(([id, g]) => ({
    id,
    count: g.count,
    minutes: Math.round(g.minutes * 10) / 10,
  }));
}
export type Profile = {
  deleting?: boolean;
  avatar?: import("firebase/firestore").Bytes;
  name: string;
  year: string;
  description: string;
};
export type Category = {
  /** Stalen ID. Zapisi se sklicujejo nanj, zato je ime mogoče spremeniti. */
  id: string;
  name: string;
  color: string;
  icon: string;
  active: boolean;
};
export type Options = {
  categories: Category[];
  max: number;
  /** Ocene počutja, ki jih ponudi obrazec. Brez polja veljajo privzete. */
  moods?: Mood[];
};
export type Mood = { name: string; face: string };
export const NO_MOOD = "Ni ocenjeno";
export const defaultMoods: Mood[] = [
  { name: "Odlično", face: "😄" },
  { name: "Dobro", face: "🙂" },
  { name: "Nevtralno", face: "😐" },
  { name: "Zahtevno", face: "😕" },
  { name: "Zelo zahtevno", face: "😣" },
];
export type Photo = {
  id: string;
  size: number;
  width: number;
  height: number;
  mime: string;
  author: string;
  created: string;
};
export const reactionSet = ["❤️", "👏", "🎉", "😊", "💪"];
export type Reaction = { emoji: string; name: string; at?: string };
export type Milestone = {
  title: string;
  order: number;
  /** Datum, ko je bil mejnik dosežen. Prazno pomeni, da še ni. */
  done: string;
  by: string;
};
export type Trashed = {
  entry: Item;
  uid: string;
  by: string;
  updated?: import("firebase/firestore").Timestamp;
};
/** Predloga vnaprej izpolni obrazec za nov zapis. */
export type Template = { id: string; name: string } & Pick<
  Item,
  | "title"
  | "category"
  | "categories"
  | "minutes"
  | "details"
  | "notes"
  | "parent"
>;
export type SavedDraft = {
  child: string;
  id: string;
  item: Partial<Item>;
  /** Čas shranjene različice, ki se je urejala; prazno pri novem zapisu. */
  base: number | null;
};
/** Podatki, ki jih vidi samo oseba sama. */
export type Personal = {
  /** Čas zadnjega pregleda novosti za vsakega otroka. */
  seen?: Record<string, string>;
  draft?: SavedDraft | null;
  templates?: Template[];
};
export type Revision = { when: string; uid: string; by: string; text: string };
export type Item = {
  kind: "Zapis" | "Načrt" | "Cilj" | "Komentar";
  /** E-naslov osebe, na katero je zapis vezan. */
  assignee?: string;
  /** Osebe, ki jim je administrator odprl vpogled v ta zapis. */
  viewers?: string[];
  date: string;
  title: string;
  category: string;
  /** Vse izbrane kategorije. Prva je enaka `category`. */
  categories?: string[];
  time: string;
  minutes: number;
  mood: string;
  details: string;
  notes: string;
  response: string;
  good: string;
  hard: string;
  next: string;
  parent: string;
  end: string;
  progress: number;
  /** Odstotne točke, ki jih je zapis dodal povezanemu cilju. */
  gain?: number;
  /** Pri cilju: ID zapisa, ki je nazadnje spremenil napredek. */
  source?: string;
  /** Mejniki cilja in zadnji spremenjeni mejnik. */
  milestones?: Record<string, Milestone>;
  marked?: string;
  /** Čas zadnjega odziva, po katerem najdemo novosti. */
  reactedAt?: string;
  status: string;
  author: string;
  uid: string;
  created: string;
  /** Starejši vnosi so besedilo, novejši vsebujejo tudi avtorja spremembe. */
  history: (string | Revision)[];
  photos: Photo[];
  /** Ključ je UID osebe, zato ima vsaka oseba največ en odziv. */
  reactions?: Record<string, Reaction>;
  /** Zapis brez oznake (starejše različice) vidi samo družina. */
  audience?: Audience;
  updated?: import("firebase/firestore").Timestamp;
};
export type List<T> = Record<string, T>;
export const iso = (d = new Date()) =>
  d.toLocaleDateString("sv-SE", { timeZone: "Europe/Ljubljana" });
export const shift = (date: string, n: number, m = 0) => {
  let d = new Date(date + "T12:00Z");
  d.setUTCMonth(d.getUTCMonth() + m);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};
export const monday = (s: string) =>
  shift(s, -((new Date(s).getUTCDay() + 6) % 7));
export const fmt = (s: string) =>
  new Date(s).toLocaleDateString("sl-SI", { timeZone: "Europe/Ljubljana" });
export const total = (a: Item[]) => a.reduce((n, x) => n + x.minutes, 0);
export const defaults: Options = {
  max: 250000,
  categories:
    "Učenje|Govor in jezik|Branje|Pisanje|Gibanje in motorika|Socialne veščine|Ustvarjanje|Igra|Samostojnost|Vedenje|Počutje|Terapija|Drugo"
      .split("|")
      .map((name, i) => ({
        id: name,
        name,
        icon: ["✦", "◉", "▤", "✎", "◆", "♡"][i % 6],
        color: ["#e2af55", "#8d92ca", "#52967b", "#bd8490", "#739acf"][i % 5],
        active: true,
      })),
};
/** Kategorije iz starejših različic nimajo ID, zapisi pa hranijo njihovo ime. */
export const withCategoryIds = (options: Options): Options => ({
  ...options,
  categories: options.categories.map((c) => ({ ...c, id: c.id ?? c.name })),
});
const HISTORY_LIMIT = 50;
/** Doda prejšnjo vsebino zapisa v zgodovino. Enako omejitev preverijo pravila. */
export function revise(old: Item, uid: string, by: string): Item["history"] {
  const text = [
    ["Naslov", old.title],
    ["Vidnost", old.audience ? audienceNames[old.audience] : ""],
    ["Datum", (old.date + " " + old.time).trim()],
    ["Napredek", old.kind == "Cilj" ? old.progress + " % · " + old.status : ""],
    ["Dodani napredek cilja", old.gain ? old.gain + " %" : ""],
    ["Minute", old.minutes || ""],
    ["Počutje", old.mood == NO_MOOD ? "" : old.mood],
    ["Kategorije", old.categories?.join(", ") ?? ""],
    ["Opis", old.details],
    ["Opažanja", old.notes],
    ["Odziv", old.response],
    ["Uspehi", old.good],
    ["Izzivi", old.hard],
    ["Naslednjič", old.next],
  ]
    .filter(([, v]) => v)
    .map(([label, v]) => label + ": " + v)
    .join("\n");
  return [
    ...old.history.slice(-(HISTORY_LIMIT - 1)),
    {
      when: new Date().toISOString(),
      uid,
      by,
      text: text.length > 4900 ? text.slice(0, 4900) + " …" : text,
    },
  ];
}
/** Koliko zapis prispeva posameznemu cilju. */
export const gainFor = (goal: string, item?: Item) =>
  item && item.parent == goal ? (item.gain ?? 0) : 0;
export const clampProgress = (value: number) =>
  Math.min(100, Math.max(0, value));
export const milestonesOf = (goal: Item) =>
  Object.entries(goal.milestones ?? {}).sort(
    ([, a], [, b]) => a.order - b.order,
  );
/**
 * Potek napredka cilja po zapisih. Začne se s stanjem pred prvim zapisom in
 * konča s trenutnim, zato ročne spremembe cilja premaknejo začetek krivulje.
 */
export function goalSeries(goal: Item, id: string, entries: Item[]) {
  const steps = entries
    .filter((x) => x.kind == "Zapis" && gainFor(id, x) > 0)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  let value = clampProgress(
    goal.progress - steps.reduce((sum, x) => sum + gainFor(id, x), 0),
  );
  const start = value;
  const points = steps.map((x) => {
    value = clampProgress(value + gainFor(id, x));
    return { date: x.date, title: x.title, gain: x.gain!, value };
  });
  return { start, points };
}
/** Načrt so termini iz starejših različic. Aplikacija jih ne prikazuje več. */
export const kindNames: Record<Item["kind"], string> = {
  Zapis: "Zapis",
  Načrt: "Termin",
  Cilj: "Cilj",
  Komentar: "Komentar",
};
export function blank(kind: Item["kind"], date = iso()): Item {
  return {
    kind,
    audience: "Vsi",
    date,
    title: "",
    category: "",
    time: "",
    minutes: kind == "Zapis" ? 60 : 0,
    mood: NO_MOOD,
    details: "",
    notes: "",
    response: "",
    good: "",
    hard: "",
    next: "",
    parent: "",
    end: "",
    progress: 0,
    status: "Načrtovan",
    author: "",
    uid: "",
    created: "",
    history: [],
    photos: [],
  };
}
export const demoPerson: Person = {
  name: "Ana Novak",
  role: "Administrator",
  active: true,
  children: [],
  relation: "Mama",
};
export function seed() {
  const items: List<Item> = {};
  for (let i = 0; i < 38; i++) {
    const j = i % 5;
    items["a" + i] = {
      ...blank("Zapis", shift(iso(), -Math.floor(i * 0.78))),
      category: defaults.categories[[2, 4, 6, 0, 1][j]].name,
      title: [
        "Pravljica o medvedku",
        "Sprehod ob reki",
        "Slikanje z vodenkami",
        "Razvrščanje barv",
        "Igra z besedami",
      ][j],
      minutes: [20, 35, 25, 10, 15][j],
      time: i % 2 ? "09:30" : "16:00",
      author: i % 3 ? "Ana Novak" : "Luka Kralj",
      uid: "demo",
      mood: defaultMoods[i % 3].name,
      parent: j ? "" : "goal",
      details: j
        ? ""
        : "Skupaj sva prebrala zgodbo in poiskala živali na slikah.",
    };
  }
  items.goal = {
    ...blank("Cilj"),
    title: "Samostojno branje",
    category: "Branje",
    progress: 65,
    status: "V izvajanju",
    uid: "demo",
  };
  items.comment = {
    ...blank("Komentar"),
    title: "Naslednjič poskusimo še z lutkami.",
    parent: "a0",
    uid: "demo",
    author: "Ana Novak",
  };
  items.goal.milestones = {
    a: { title: "Prepozna vse črke", order: 0, done: iso(), by: "Ana Novak" },
    b: { title: "Prebere kratko poved", order: 1, done: "", by: "" },
  };
  for (const [id, gain] of [
    ["a20", 10],
    ["a10", 15],
    ["a5", 5],
  ] as const)
    items[id].gain = gain;
  items.fresh = {
    ...blank("Komentar"),
    title: "Danes je poslušal do konca.",
    parent: "a5",
    uid: "luka",
    author: "Luka Kralj",
    created: new Date().toISOString(),
  };
  return items;
}
export async function compress(file: File, max: number, author: string) {
  if (
    !/^image\/(png|jpeg|webp)$/.test(file.type) ||
    file.size > 25000000 ||
    !max
  )
    throw new UserError(
      "Fotografija mora biti JPEG, PNG ali WebP in manjša od 25 MB.",
    );
  const img = await createImageBitmap(file),
    canvas = document.createElement("canvas");
  try {
    for (
      let k = Math.min(1, 1600 / Math.max(img.width, img.height));
      k * Math.max(img.width, img.height) >= 1;
      k *= 0.8
    ) {
      canvas.width = Math.max(1, Math.floor(img.width * k));
      canvas.height = Math.max(1, Math.floor(img.height * k));
      canvas
        .getContext("2d")!
        .drawImage(img, 0, 0, canvas.width, canvas.height);
      for (const q of [0.87, 0.75, 0.6]) {
        const blob = await new Promise<Blob | null>((r) =>
          canvas.toBlob(r, "image/webp", q),
        );
        if (
          blob &&
          blob.size <= Math.min(max, 200000) &&
          blob.type === "image/webp"
        )
          return {
            meta: {
              id: crypto.randomUUID(),
              width: canvas.width,
              height: canvas.height,
              size: blob.size,
              mime: blob.type,
              author,
              created: new Date().toISOString(),
            },
            data: new Uint8Array(await blob.arrayBuffer()),
          };
      }
    }
    throw new UserError("Fotografije ni bilo mogoče dovolj zmanjšati.");
  } finally {
    img.close();
  }
}
