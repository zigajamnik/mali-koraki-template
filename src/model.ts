export type Person = {
  name: string;
  role: "Administrator" | "Urednik" | "Bralec";
  children: string[];
  active: boolean;
  relation: string;
};
export type Profile = {
  deleting?: boolean;
  avatar?: import("firebase/firestore").Bytes;
  name: string;
  year: string;
  description: string;
};
export type Category = {
  name: string;
  color: string;
  icon: string;
  active: boolean;
};
export type Options = { categories: Category[]; max: number };
export type Photo = {
  id: string;
  size: number;
  width: number;
  height: number;
  mime: string;
  author: string;
  created: string;
};
export type Item = {
  kind: "Zapis" | "Načrt" | "Cilj" | "Komentar";
  date: string;
  title: string;
  category: string;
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
  status: string;
  author: string;
  uid: string;
  created: string;
  history: string[];
  photos: Photo[];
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
export const moods = [
  "Ni ocenjeno",
  "Odlično",
  "Dobro",
  "Nevtralno",
  "Zahtevno",
  "Zelo zahtevno",
];
export const defaults: Options = {
  max: 250000,
  categories:
    "Učenje|Govor in jezik|Branje|Pisanje|Gibanje in motorika|Socialne veščine|Ustvarjanje|Igra|Samostojnost|Vedenje|Počutje|Terapija|Drugo"
      .split("|")
      .map((name, i) => ({
        name,
        icon: ["✦", "◉", "▤", "✎", "◆", "♡"][i % 6],
        color: ["#e2af55", "#8d92ca", "#52967b", "#bd8490", "#739acf"][i % 5],
        active: true,
      })),
};
export function blank(kind: Item["kind"], date = iso()): Item {
  return {
    kind,
    date,
    title: "",
    category: "",
    time: "",
    minutes: 0,
    mood: moods[0],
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
      mood: moods[1 + (i % 3)],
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
  items.plan = {
    ...items.a2,
    kind: "Načrt",
    date: shift(iso(), 1),
    title: "Izdelava voščilnic",
  };
  items.comment = {
    ...blank("Komentar"),
    title: "Naslednjič poskusimo še z lutkami.",
    parent: "a0",
    uid: "demo",
    author: "Ana Novak",
  };
  return items;
}
export async function compress(file: File, max: number, author: string) {
  if (
    !/^image\/(png|jpeg|webp)$/.test(file.type) ||
    file.size > 25000000 ||
    !max
  )
    throw Error();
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
    throw Error();
  } finally {
    img.close();
  }
}
