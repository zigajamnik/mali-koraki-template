import { initializeApp } from "firebase/app";
import {
  initializeAuth,
  browserSessionPersistence,
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import {
  getFirestore,
  deleteDoc,
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  writeBatch,
  arrayRemove,
  Bytes,
  serverTimestamp,
  onSnapshot,
  type QueryConstraint,
  type DocumentData,
  updateDoc,
  setDoc,
  deleteField,
  FieldPath,
  runTransaction,
} from "firebase/firestore";
import {
  seed,
  demoPerson,
  defaults,
  type List,
  type Person,
  type Item,
  type Audience,
  type Milestone,
  type Personal,
  type Trashed,
  type Reaction,
  compress,
  clampProgress,
  gainFor,
  revise,
} from "./model";
import { UserError } from "./errors";
import {
  compare,
  overwrite,
  restoreGroups,
  type Change,
  type Rows,
} from "./restore";
const config = import.meta.env.VITE_FIREBASE_CONFIG;
const app = config ? initializeApp(JSON.parse(config)) : null;
const auth =
  app &&
  initializeAuth(app, {
    persistence: browserSessionPersistence,
    popupRedirectResolver: browserPopupRedirectResolver,
  });
const db = app && getFirestore(app);
export const demo =
  !db && (import.meta.env.DEV || import.meta.env.VITE_DEMO === "true");
export const ready = !!db || demo;
const memory: List<DocumentData> = {};
const clockKey = "mali-koraki:activity";
export function activity() {
  return Number(sessionStorage.getItem(clockKey));
}
export function touch() {
  sessionStorage.setItem(clockKey, String(Date.now()));
}
export function initialIdle() {
  const value = sessionStorage.getItem(clockKey + ":minutes");
  return value && ["5", "15", "30", "60"].includes(value) ? value : "30";
}
export function rememberIdle(value: string) {
  if (auth) sessionStorage.setItem(clockKey + ":minutes", value);
}
const demoKey = "mali-koraki:demo";
export async function restoreSession() {
  // Demonstracijo po osvežitvi odpremo znova, vendar z začetnimi podatki.
  if (demo && sessionStorage.getItem(demoKey)) return login();
  if (!auth) return;
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) return;
  if (
    !user.email ||
    !(Date.now() - activity() < Number(initialIdle()) * 60000)
  ) {
    await logout();
    return;
  }
  return { uid: user.uid, email: user.email.toLowerCase() };
}
export async function login() {
  if (demo) {
    sessionStorage.setItem(demoKey, "1");
    const items = seed();
    const c = document.createElement("canvas");
    c.width = 480;
    c.height = 320;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#ffe4b2";
    ctx.fillRect(0, 0, 480, 320);
    ctx.font = "120px serif";
    ctx.fillText("📚", 150, 200);
    const p = await compress(
      new File(
        [await new Promise<Blob>((r) => c.toBlob((b) => r(b!)))],
        "demo.png",
        { type: "image/png" },
      ),
      250000,
      demoPerson.name,
    );
    items.a0.photos = [p.meta];
    Object.assign(memory, {
      "allowedUsers/ana@example.test": demoPerson,
      "allowedUsers/luka@example.test": {
        ...demoPerson,
        name: "Luka Kralj",
        role: "Urednik",
        children: ["mia"],
      },
      "children/mia": {
        name: "Mia",
        year: "2019",
        description: "Rada bere zgodbe.",
      },
      "children/lan": { name: "Lan", year: "2021", description: "" },
      "settings/main": defaults,
    });
    for (const [k, v] of Object.entries(items))
      memory["children/mia/items/" + k] = v;
    memory["children/mia/items/a0/images/" + p.meta.id] = {
      data: Bytes.fromUint8Array(p.data),
    };
    return { uid: "demo", email: "ana@example.test" };
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const { user } = await signInWithPopup(auth!, provider);
  touch();
  rememberIdle("30");
  return { uid: user.uid, email: user.email!.toLowerCase() };
}
export function observe(email: string, cb: (p?: Person) => void) {
  const path = "allowedUsers/" + email;
  if (!db) {
    cb(memory[path] as Person);
    return () => {};
  }
  return onSnapshot(
    doc(db, path),
    (s) => cb(s.data() as Person),
    () => cb(),
  );
}
let leaving = false;
/** Ob odjavi brskalnik ne sme zadržati strani z vprašanjem o neshranjenem vnosu. */
export const isLeaving = () => leaving;
export async function logout() {
  leaving = true;
  sessionStorage.removeItem(demoKey);
  try {
    if (auth) {
      sessionStorage.removeItem(clockKey);
      sessionStorage.removeItem(clockKey + ":minutes");
      await signOut(auth);
    }
  } finally {
    location.reload();
  }
}
export async function read<T>(path: string): Promise<T> {
  return (
    db ? (await getDocFromServer(doc(db, path))).data() : memory[path]
  ) as T;
}
export async function list<T>(
  path: string,
  range?: string[],
  kind?: string,
): Promise<List<T>> {
  const rows: List<T> = {};
  if (!db) {
    for (const [key, v] of Object.entries(memory))
      if (
        key.startsWith(path + "/") &&
        !key.slice(path.length + 1).includes("/") &&
        (!kind || v.kind == kind) &&
        (!range || (v.date >= range[0] && v.date <= range[1]))
      )
        rows[key.split("/").pop()!] = v as T;
    return rows;
  }
  const filters: QueryConstraint[] = range
    ? [
        where("date", ">=", range[0]),
        where("date", "<=", range[1]),
        orderBy("date", "desc"),
      ]
    : kind
      ? [where("kind", "==", kind)]
      : [];
  let cursor: QueryConstraint[] = [];
  while (true) {
    const page = await getDocsFromServer(
      query(collection(db, path), ...filters, ...cursor, limit(100)),
    );
    for (const d of page.docs) rows[d.id] = d.data() as T;
    if (page.size < 100) return rows;
    cursor = [startAfter(page.docs[99])];
  }
}
export type Changes = List<DocumentData | null>;
function requireConnection() {
  // Firestore brez povezave na potrditev zapisa čaka brez časovne omejitve.
  if (db && !navigator.onLine)
    throw new UserError("Ni internetne povezave. Vnos še ni shranjen.");
}
type GoalUpdate = { path: string; progress: number };
/** Izračuna nov napredek ciljev, ki jih spremeni nova vsebina ali izbris. */
async function goalUpdates(
  path: string,
  previous: Item | undefined,
  next: Item | undefined,
  goals: string[],
  load: (path: string) => Promise<Item | undefined>,
) {
  const updates: GoalUpdate[] = [];
  for (const id of goals) {
    const change = gainFor(id, next) - gainFor(id, previous);
    if (!change) continue;
    const goal = path.replace(/[^/]+$/, "") + id;
    const current = await load(goal);
    if (current)
      updates.push({
        path: goal,
        progress: clampProgress(current.progress + change),
      });
  }
  return updates;
}
/** Firestore zavrne polja brez vrednosti, zato jih izpustimo. */
const clean = <T extends object>(value: T) =>
  Object.fromEntries(
    Object.entries(value).filter(([, v]) => v !== undefined),
  ) as T;
const trashPath = (path: string) => path.replace("/items/", "/trash/");
/**
 * Premakne zapis v koš in odšteje napredek cilju. Komentarji in slike ostanejo
 * v bazi, vendar brez zapisa niso prikazani; odstrani jih šele purge.
 */
export async function trashItem(
  path: string,
  uid: string,
  by: string,
  goals: string[],
) {
  requireConnection();
  const source = path.split("/").pop()!;
  if (!db) {
    const load = async (key: string) => memory[key] as Item;
    const entry = memory[path] as Item;
    for (const g of await goalUpdates(path, entry, undefined, goals, load))
      Object.assign(memory[g.path], { progress: g.progress, source });
    memory[trashPath(path)] = { entry, uid, by };
    delete memory[path];
    return;
  }
  const store = db;
  await runTransaction(store, async (tx) => {
    const load = async (key: string) =>
      (await tx.get(doc(store, key))).data() as Item | undefined;
    const entry = await load(path);
    if (!entry) throw new UserError("Zapis je že izbrisan.");
    const updates = await goalUpdates(path, entry, undefined, goals, load);
    for (const g of updates)
      tx.update(doc(store, g.path), {
        progress: g.progress,
        source,
        updated: serverTimestamp(),
      });
    tx.set(doc(store, trashPath(path)), {
      entry,
      uid,
      by,
      updated: serverTimestamp(),
    });
    tx.delete(doc(store, path));
  });
}
const exists = "Zapis je že v dnevniku, zato ga ni treba obnoviti.";
export async function restoreItem(path: string, goals: string[]) {
  requireConnection();
  const source = path.split("/").pop()!;
  if (!db) {
    const load = async (key: string) => memory[key] as Item;
    const entry = memory[trashPath(path)].entry as Item;
    if (memory[path]) throw new UserError(exists);
    for (const g of await goalUpdates(path, undefined, entry, goals, load))
      Object.assign(memory[g.path], { progress: g.progress, source });
    memory[path] = entry;
    delete memory[trashPath(path)];
    return;
  }
  const store = db;
  await runTransaction(store, async (tx) => {
    const trash = doc(store, trashPath(path));
    const entry = (await tx.get(trash)).data()?.entry as Item | undefined;
    if (!entry) throw new UserError("Zapisa ni več v košu.");
    if ((await tx.get(doc(store, path))).exists()) throw new UserError(exists);
    const updates = await goalUpdates(
      path,
      undefined,
      entry,
      goals,
      async (key) => (await tx.get(doc(store, key))).data() as Item | undefined,
    );
    tx.set(doc(store, path), { ...entry, updated: serverTimestamp() });
    tx.delete(trash);
    for (const g of updates)
      tx.update(doc(store, g.path), {
        progress: g.progress,
        source,
        updated: serverTimestamp(),
      });
  });
}
/** Administrator vidi ves koš, drugi samo zapise, ki so jih izbrisali sami. */
export async function listTrash(child: string, uid: string, admin: boolean) {
  const path = "children/" + child + "/trash";
  if (!db || admin) return list<Trashed>(path);
  const found = await getDocsFromServer(
    query(collection(db, path), where("uid", "==", uid)),
  );
  return Object.fromEntries(found.docs.map((d) => [d.id, d.data() as Trashed]));
}
/** Dokončno izbriše zapis iz koša skupaj s slikami in komentarji. */
export async function purge(child: string, id: string) {
  requireConnection();
  const root = "children/" + child,
    path = root + "/items/" + id;
  if (!db) {
    for (const [key, v] of Object.entries(memory))
      if (
        key.startsWith(path + "/") ||
        (key.startsWith(root + "/items/") && v.parent == id)
      )
        delete memory[key];
    delete memory[trashPath(path)];
    return;
  }
  const [images, comments] = await Promise.all([
    getDocsFromServer(collection(db, path + "/images")),
    getDocsFromServer(
      query(
        collection(db, root + "/items"),
        where("parent", "==", id),
        where("kind", "==", "Komentar"),
      ),
    ),
  ]);
  const batch = writeBatch(db);
  for (const d of [...images.docs, ...comments.docs]) batch.delete(d.ref);
  batch.delete(doc(db, trashPath(path)));
  await batch.commit();
}
export const TRASH_DAYS = 30;
/** Strežnika ni, zato star koš enkrat na dan počisti administratorjev brskalnik. */
export async function purgeExpired(children: string[]) {
  const key = "mali-koraki:purged",
    today = new Date().toDateString();
  if (!db || localStorage.getItem(key) == today) return;
  const limit = Date.now() - TRASH_DAYS * 864e5;
  for (const child of children)
    for (const [id, row] of Object.entries(await listTrash(child, "", true)))
      if (row.updated && row.updated.toMillis() < limit) await purge(child, id);
  localStorage.setItem(key, today);
}
export async function tick(path: string, id: string, milestone: Milestone) {
  requireConnection();
  if (!db) {
    const goal = memory[path];
    goal.milestones = { ...goal.milestones, [id]: milestone };
    return;
  }
  await updateDoc(
    doc(db, path),
    new FieldPath("milestones", id),
    milestone,
    "marked",
    id,
    "updated",
    serverTimestamp(),
  );
}
export async function loadPersonal(uid: string) {
  return (await read<Personal | undefined>("personal/" + uid)) ?? {};
}
export async function savePersonal(uid: string, values: Personal) {
  const path = "personal/" + uid;
  if (!db) {
    memory[path] = { ...memory[path], ...values };
    return;
  }
  // mergeFields zamenja celo polje, merge pa bi mešal stari in novi osnutek.
  await setDoc(
    doc(db, path),
    { ...values, updated: serverTimestamp() },
    { mergeFields: [...Object.keys(values), "updated"] },
  );
}
export type Labels = List<{
  audience: Audience;
  category?: string;
  categories?: string[];
  /** Komentar vidi tudi oseba, ki ji je zapis dodeljen. */
  assignee?: string;
}>;
/**
 * Shrani zapis in slike. Pri urejanju zavrne shranjevanje, če je zapis od
 * odprtja obrazca (previous) spremenil ali izbrisal nekdo drug.
 */
export async function saveItem(
  path: string,
  item: Item,
  previous: Item | undefined,
  images: Changes,
  /** Komentarji, ki sledijo spremenjeni kategoriji ali vidnosti zapisa. */
  labels: Labels,
  /** Cilji, ki jih oseba vidi. */
  goals: string[],
) {
  requireConnection();
  const source = path.split("/").pop()!;
  if (!db) {
    const load = async (key: string) => memory[key] as Item;
    for (const g of await goalUpdates(path, previous, item, goals, load))
      Object.assign(memory[g.path], { progress: g.progress, source });
    for (const [key, value] of Object.entries(labels))
      Object.assign(memory[key], value);
    return save({
      ...images,
      [path]: previous?.reactions
        ? { ...item, reactions: memory[path]?.reactions }
        : item,
    });
  }
  const store = db;
  await runTransaction(store, async (tx) => {
    const ref = doc(store, path);
    const { reactions: _, ...data } = item;
    const next: DocumentData = {
      ...clean(data),
      updated: serverTimestamp(),
    };
    if (previous) {
      const current = (await tx.get(ref)).data() as Item | undefined;
      if (!current)
        throw new UserError(
          "Zapis je medtem nekdo izbrisal. Besedilo kopirajte, če ga želite ohraniti.",
        );
      if (
        !current.updated ||
        !previous.updated ||
        !current.updated.isEqual(previous.updated)
      )
        throw new UserError(
          "Zapis je medtem spremenil nekdo drug. Kopirajte svoje besedilo, zaprite obrazec in zapis odprite znova.",
        );
      if (current.reactions) next.reactions = current.reactions;
      if (current.reactedAt) next.reactedAt = current.reactedAt;
    }
    const updates = await goalUpdates(
      path,
      previous,
      item,
      goals,
      async (key) => (await tx.get(doc(store, key))).data() as Item | undefined,
    );
    tx.set(ref, next);
    for (const { path, progress } of updates)
      tx.update(doc(store, path), {
        progress,
        source,
        updated: serverTimestamp(),
      });
    for (const [key, value] of Object.entries(labels))
      tx.update(doc(store, key), {
        ...value,
        updated: serverTimestamp(),
      });
    for (const [key, value] of Object.entries(images))
      if (value)
        tx.set(doc(store, key), { ...value, updated: serverTimestamp() });
      else tx.delete(doc(store, key));
  });
}
/** Nastavi ali odstrani lasten odziv, ne da bi se dotaknil preostalega zapisa. */
export async function react(path: string, uid: string, reaction?: Reaction) {
  if (!db) {
    const reactions = { ...memory[path].reactions };
    if (reaction) reactions[uid] = reaction;
    else delete reactions[uid];
    memory[path] = {
      ...memory[path],
      reactions,
      ...(reaction && { reactedAt: reaction.at }),
    };
    return;
  }
  await updateDoc(
    doc(db, path),
    new FieldPath("reactions", uid),
    reaction ?? deleteField(),
    ...(reaction?.at ? ["reactedAt", reaction.at] : []),
  );
}
export async function save(changes: Changes) {
  requireConnection();
  if (!db) {
    for (const [k, v] of Object.entries(changes))
      if (v) memory[k] = v;
      else delete memory[k];
    return;
  }
  const batch = writeBatch(db);
  for (const [k, v] of Object.entries(changes))
    if (v) batch.set(doc(db, k), { ...v, updated: serverTimestamp() });
    else batch.delete(doc(db, k));
  await batch.commit();
}
export function download(data: BlobPart, name: string) {
  const url = URL.createObjectURL(new Blob([data]));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export async function snapshot(images: boolean) {
  const rows: List<DocumentData> = {};
  async function add(path: string) {
    const data = await list<DocumentData>(path);
    for (const [k, v] of Object.entries(data)) {
      const { updated, ...rest } = v;
      rows[path + "/" + k] = rest;
    }
    return Object.keys(data);
  }
  const settings = await read<DocumentData>("settings/main");
  if (settings)
    rows["settings/main"] = {
      max: settings.max,
      categories: settings.categories,
      ...(settings.moods && { moods: settings.moods }),
    };
  for (const child of await add("children")) {
    const profile = rows["children/" + child];
    if (profile.avatar) profile.avatar = profile.avatar.toBase64();
    const path = "children/" + child + "/items";
    for (const id of await add(path))
      if (images)
        for (const p of rows[path + "/" + id].photos) {
          const key = path + "/" + id + "/images/" + p.id;
          rows[key] = {
            data: (await read<{ data: Bytes }>(key)).data.toBase64(),
          };
        }
  }
  return rows;
}
export async function backup(password: string) {
  if (password.length < 12)
    throw new UserError("Geslo mora imeti vsaj 12 znakov.");
  const { ZipWriter, BlobWriter, TextReader } = await import("@zip.js/zip.js");
  const writer = new ZipWriter(new BlobWriter());
  await writer.add(
    "data.json",
    new TextReader(JSON.stringify({ version: 1, rows: await snapshot(true) })),
    { password, encryptionStrength: 3 },
  );
  download(await writer.close(), "mali-koraki.zip");
  localStorage.setItem("backup-date", String(Date.now()));
}
/** Prebere kopijo in jo primerja s trenutnim stanjem. Ničesar ne zapiše. */
export async function compareBackup(file: File, password: string) {
  const invalid = () => new UserError("Datoteka ni veljavna kopija dnevnika.");
  const { ZipReader, BlobReader, TextWriter } = await import("@zip.js/zip.js");
  const reader = new ZipReader(new BlobReader(file));
  const entries = await reader.getEntries().catch(() => {
      throw invalid();
    }),
    entry = entries[0];
  if (
    entries.length !== 1 ||
    entry.directory ||
    entry.filename != "data.json" ||
    entry.uncompressedSize > 100000000
  )
    throw invalid();
  const text = await entry
    .getData(new TextWriter(), { password, checkSignature: true })
    .catch(() => {
      throw new UserError("Geslo ni pravilno ali pa je arhiv poškodovan.");
    });
  const { rows, version } = JSON.parse(text);
  await reader.close();
  if (version !== 1 || !rows) throw invalid();
  for (const [k, v] of Object.entries(rows as List<DocumentData>)) {
    if (
      !/^(settings\/main|children\/[\w-]+(\/items\/[\w-]+(\/images\/[\w-]+)?)?)$/.test(
        k,
      ) ||
      !v
    )
      throw invalid();
    if (k.includes("/images/")) {
      const data = Bytes.fromBase64String(v.data).toUint8Array();
      if (
        !rows[k.split("/images/")[0]]?.photos.some(
          (p: { id: string; size: number }) =>
            p.id == k.split("/").pop() && p.size == data.length,
        ) ||
        data.length > 250000
      )
        throw invalid();
    } else if (k.includes("/items/")) {
      if (
        !rows[k.split("/items/")[0]] ||
        !Array.isArray(v.photos) ||
        v.photos.some((p: { id: string }) => !rows[k + "/images/" + p.id])
      )
        throw invalid();
      // Kopije starejših različic nimajo oznake, zato jih obnovimo kot skrite.
      v.audience ??= "Družina";
      const parent =
        v.kind == "Komentar" && rows[k.replace(/[^/]+$/, "") + v.parent];
      if (parent) {
        v.category = parent.category;
        if (parent.categories) v.categories = parent.categories;
        else delete v.categories;
      }
    }
    if (/^children\/[\w-]+$/.test(k)) {
      if (
        v.avatar &&
        Bytes.fromBase64String(v.avatar).toUint8Array().length > 32000
      )
        throw invalid();
      delete v.deleting;
    }
  }
  const current = await snapshot(false);
  for (const [k, v] of Object.entries(current))
    if (k.includes("/items/")) v.audience ??= "Družina";
  // Slike izbrisanih zapisov ostanejo v bazi, zato preverimo vsako posebej.
  const stored = new Set<string>();
  for (const k of Object.keys(rows))
    if (k.includes("/images/") && (await read(k))) stored.add(k);
  return { rows: rows as Rows, ...compare(rows, current, stored) };
}
/** Zapiše potrjene razlike iz kopije. */
export async function applyBackup(
  rows: Rows,
  changes: Change[],
  uid: string,
  by: string,
) {
  requireConnection();
  const writes: Rows = {};
  const update = new Set<string>();
  const remove: string[] = [];
  for (const c of changes) {
    if (c.action == "add" || c.fields.length) writes[c.key] = revive(c.key);
    if (c.action == "update") update.add(c.key);
    for (const k of c.images) writes[k] = revive(k);
    remove.push(...c.orphans);
    // Ponovno dodan zapis ne sme hkrati ostati v košu.
    if (c.action == "add" && c.key.includes("/items/"))
      remove.push(trashPath(c.key));
  }
  function revive(k: string) {
    const v = { ...rows[k] };
    if (k.includes("/images/")) v.data = Bytes.fromBase64String(v.data);
    else if (v.avatar) v.avatar = Bytes.fromBase64String(v.avatar);
    return v;
  }
  const merge = (k: string, now: DocumentData) =>
    overwrite(k, writes[k], now, (old: Item) => revise(old, uid, by));
  if (!db) {
    for (const k of Object.keys(writes))
      if (!memory[k]) memory[k] = writes[k];
      else if (update.has(k)) memory[k] = merge(k, memory[k]);
    for (const k of remove) delete memory[k];
    return;
  }
  const store = db;
  for (const group of restoreGroups(writes)) {
    await runTransaction(store, async (tx) => {
      const docs = await Promise.all(group.map(([k]) => tx.get(doc(store, k))));
      docs.forEach((d, j) => {
        const [k, v] = group[j];
        const next = !d.exists()
          ? v
          : update.has(k)
            ? merge(k, d.data())
            : undefined;
        if (next) tx.set(d.ref, { ...next, updated: serverTimestamp() });
      });
    });
  }
  for (const k of remove) await deleteDoc(doc(store, k));
}

export type Preferences = {
  theme: string;
  mode: string;
  advanced: boolean;
  idle: string;
  preferred: string;
};
type Receive = (rows: List<Item>) => void;
type Fail = (reason: unknown) => void;
/** Oseba skupaj z e-naslovom, po katerem ji pripadajo njeni zapisi. */
export type Viewer = Person & { email: string };
function categoryScopes(person: Viewer): QueryConstraint[][] {
  const visible =
    person.family === false ? [where("audience", "==", "Vsi")] : [];
  if (!person.categories) return [visible];
  const ids = person.categories;
  return [
    ...ids.map((id) => [where("category", "==", id), ...visible]),
    // Zapisi, ki imajo dovoljeno kategorijo med dodatnimi.
    ...Array.from({ length: Math.ceil(ids.length / 30) }, (_, i) => [
      where("categories", "array-contains-any", ids.slice(i * 30, i * 30 + 30)),
      ...visible,
    ]),
  ];
}
/**
 * Pravila zavrnejo poizvedbo, ki bi lahko vrnila nedovoljen zapis. Zato ima
 * oseba z izbranimi kategorijami po eno poizvedbo za vsako od njih, dodeljeni
 * termini in posamično odprti zapisi pa vsak svojo.
 */
function scopes(person: Viewer): QueryConstraint[][] {
  if (person.role == "Administrator") return [[]];
  // Izvajalec brez izbranih kategorij ne vidi ničesar drugega.
  const categories =
    person.role == "Izvajalec" && !person.categories
      ? []
      : categoryScopes(person);
  return [
    ...categories,
    [where("assignee", "==", person.email)],
    [where("viewers", "array-contains", person.email)],
  ];
}
function watch(
  path: string,
  groups: QueryConstraint[][],
  receive: Receive,
  fail: Fail,
) {
  const results: List<Item>[] = [];
  if (!groups.length) receive({});
  const stops = groups.map((group, i) =>
    onSnapshot(
      query(collection(db!, path), ...group),
      (s) => {
        results[i] = Object.fromEntries(
          s.docs.map((d) => [d.id, d.data() as Item]),
        );
        if (groups.every((_, j) => results[j]))
          receive(Object.assign({}, ...results));
      },
      fail,
    ),
  );
  return () => stops.forEach((stop) => stop());
}
const narrowed = (person: Viewer, ...filters: QueryConstraint[]) =>
  scopes(person).map((scope) => [...scope, ...filters]);
export const watchRange = (
  path: string,
  person: Viewer,
  lo: string,
  hi: string,
  receive: Receive,
  fail: Fail,
) =>
  watch(
    path,
    narrowed(person, where("date", ">=", lo), where("date", "<=", hi)),
    receive,
    fail,
  );
/**
 * Cilji in komentarji se spremljajo ne glede na izbrano obdobje. Komentar ima
 * lahko drug datum kot zapis, zato se ne sme izgubiti ob filtriranju po datumu.
 */
export const watchShared = (
  path: string,
  person: Viewer,
  receive: Receive,
  fail: Fail,
) =>
  watch(
    path,
    narrowed(person, where("kind", "in", ["Cilj", "Komentar"])),
    receive,
    fail,
  );
/** Novi zapisi in zapisi z novimi odzivi. */
export function watchNews(
  path: string,
  person: Viewer,
  since: string,
  receive: (created: List<Item>, reacted: List<Item>) => void,
  fail: Fail,
) {
  if (!db) {
    const pick = (field: "created" | "reactedAt") =>
      Object.fromEntries(
        Object.entries(memory)
          .filter(
            ([key, v]) =>
              key.startsWith(path + "/") &&
              !key.includes("/images/") &&
              v[field] > since,
          )
          .map(([key, v]) => [key.split("/").pop()!, v as Item]),
      );
    receive(pick("created"), pick("reactedAt"));
    return () => {};
  }
  let created: List<Item> = {},
    reacted: List<Item> = {};
  const stops = [
    watch(
      path,
      narrowed(person, where("created", ">", since)),
      (rows) => receive((created = rows), reacted),
      fail,
    ),
    watch(
      path,
      narrowed(person, where("reactedAt", ">", since)),
      (rows) => receive(created, (reacted = rows)),
      fail,
    ),
  ];
  return () => stops.forEach((stop) => stop());
}
/** Vsi vidni zapisi, povezani s ciljem, ne glede na izbrano obdobje. */
export async function linkedTo(path: string, person: Viewer, goal: string) {
  if (!db)
    return Object.values(await list<Item>(path)).filter(
      (x) => x.parent == goal,
    );
  const store = db;
  const pages = await Promise.all(
    scopes(person).map((scope) =>
      getDocsFromServer(
        query(collection(store, path), where("parent", "==", goal), ...scope),
      ),
    ),
  );
  return pages.flatMap((page) => page.docs.map((d) => d.data() as Item));
}
/** Naslovi preteklih zapisov, najnovejši najprej. */
export async function titles(path: string, person: Viewer) {
  const store = db;
  const rows = !store
    ? Object.values(await list<Item>(path, undefined, "Zapis"))
    : (
        await Promise.all(
          scopes(person).map((scope) =>
            getDocsFromServer(
              query(
                collection(store, path),
                where("kind", "==", "Zapis"),
                ...scope,
              ),
            ),
          ),
        )
      ).flatMap((page) => page.docs.map((d) => d.data() as Item));
  return [
    ...new Set(
      rows.sort((a, b) => b.date.localeCompare(a.date)).map((x) => x.title),
    ),
  ];
}
/**
 * Termini iz starejših različic s svojimi komentarji, tudi tisti v košu.
 * Vrne poti dokumentov, ki jih je mogoče trajno izbrisati.
 */
export async function oldTerms() {
  const found: string[] = [];
  let terms = 0;
  for (const child of Object.keys(await list("children"))) {
    const root = "children/" + child;
    const items = await list<Item>(root + "/items");
    const trash = await list<Trashed>(root + "/trash");
    const old = new Set(
      Object.keys(items).filter((id) => items[id].kind == "Načrt"),
    );
    for (const [id, t] of Object.entries(trash))
      if (t.entry.kind == "Načrt") {
        old.add(id);
        found.push(root + "/trash/" + id);
        terms++;
      }
    for (const [id, item] of Object.entries(items))
      if (item.kind == "Načrt") {
        found.push(root + "/items/" + id);
        terms++;
      } else if (item.kind == "Komentar" && old.has(item.parent))
        found.push(root + "/items/" + id);
  }
  return { terms, paths: found };
}
export async function deletePaths(paths: string[]) {
  requireConnection();
  if (!db) {
    for (const path of paths) delete memory[path];
    return;
  }
  const store = db;
  for (let i = 0; i < paths.length; i += 10) {
    const batch = writeBatch(store);
    for (const path of paths.slice(i, i + 10)) batch.delete(doc(store, path));
    await batch.commit();
  }
}
/** Poti zapisov iz starejših različic, ki še nimajo oznake vidnosti. */
export async function unlabelled() {
  const found: string[] = [];
  for (const child of Object.keys(await list("children"))) {
    const path = "children/" + child + "/items";
    for (const [id, item] of Object.entries(await list<Item>(path)))
      if (!item.audience) found.push(path + "/" + id);
  }
  return found;
}
export async function label(labels: Labels) {
  requireConnection();
  const rows = Object.entries(labels);
  if (!db) {
    for (const [path, value] of rows) Object.assign(memory[path], value);
    return;
  }
  for (let i = 0; i < rows.length; i += 10) {
    const batch = writeBatch(db);
    for (const [path, value] of rows.slice(i, i + 10))
      batch.update(doc(db, path), { ...value, updated: serverTimestamp() });
    await batch.commit();
  }
}
/**
 * Starejši komentarji nimajo kategorije svojega zapisa. Preden komu omejimo
 * kategorije, jih poravnamo, da ne bi videl komentarjev skritih zapisov.
 */
export async function alignComments() {
  const labels: Labels = {};
  for (const child of Object.keys(await list("children"))) {
    const path = "children/" + child + "/items";
    const items = await list<Item>(path);
    const trash = await list<Trashed>("children/" + child + "/trash");
    for (const [id, item] of Object.entries(items)) {
      if (item.kind != "Komentar") continue;
      const parent = items[item.parent] ?? trash[item.parent]?.entry;
      // Komentar brez zapisa skrijemo, ker ni znano, komu je bil namenjen.
      const audience =
        parent?.audience == "Vsi" && item.audience == "Vsi" ? "Vsi" : "Družina";
      const category = parent?.category ?? item.category;
      const categories = parent?.categories;
      const assignee = parent?.assignee ?? "";
      if (
        category != item.category ||
        String(categories ?? "") != String(item.categories ?? "") ||
        assignee != (item.assignee ?? "") ||
        (item.audience ?? "Družina") != audience
      )
        labels[path + "/" + id] = {
          audience,
          category,
          ...(categories && { categories }),
          assignee,
        };
    }
  }
  await label(labels);
}

export async function deleteProfile(id: string, name: string, email: string) {
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) throw Error();
  const root = "children/" + id;
  if (!db) {
    for (const path of Object.keys(memory)) {
      if (path === root || path.startsWith(root + "/")) delete memory[path];
      else if (path.startsWith("allowedUsers/"))
        memory[path].children = memory[path].children.filter(
          (k: string) => k !== id,
        );
    }
    return;
  }
  const store = db,
    profile = doc(store, root);
  await runTransaction(store, async (tx) => {
    const current = await tx.get(profile);
    if (current.data()?.name !== name)
      throw new UserError("Profil se je medtem spremenil. Osvežite stran.");
    if (!current.data()?.deleting) tx.update(profile, { deleting: true });
  });
  const users = await list<Person>("allowedUsers");
  for (const [address, user] of Object.entries(users)) {
    if (address !== email && user.children.includes(id)) {
      const batch = writeBatch(store);
      batch.update(doc(store, "allowedUsers/" + address), {
        children: arrayRemove(id),
        updated: serverTimestamp(),
      });
      await batch.commit();
    }
  }
  const records = collection(store, root + "/items");
  while (true) {
    const page = await getDocsFromServer(query(records, limit(40)));
    if (page.empty) break;
    const batch = writeBatch(store);
    for (const item of page.docs) {
      const images = await getDocsFromServer(collection(item.ref, "images"));
      images.forEach((photo) => batch.delete(photo.ref));
      batch.delete(item.ref);
    }
    await batch.commit();
  }
  for (const trashed of Object.keys(await list(root + "/trash")))
    await purge(id, trashed);
  const last = writeBatch(store);
  last.delete(profile);
  await last.commit();
}
