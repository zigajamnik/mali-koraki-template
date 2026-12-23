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
} from "firebase/firestore";
import {
  seed,
  demoPerson,
  defaults,
  type List,
  type Person,
  compress,
} from "./model";
import { runTransaction } from "firebase/firestore";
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
export async function restoreSession() {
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
export async function logout() {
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
export async function save(changes: Changes) {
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
  if (password.length < 12) throw Error();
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
export async function restore(file: File, password: string) {
  const { ZipReader, BlobReader, TextWriter } = await import("@zip.js/zip.js");
  const reader = new ZipReader(new BlobReader(file));
  const entries = await reader.getEntries(),
    entry = entries[0];
  if (
    entries.length !== 1 ||
    entry.directory ||
    entry.filename != "data.json" ||
    entry.uncompressedSize > 100000000
  )
    throw Error();
  const { rows, version } = JSON.parse(
    await entry.getData(new TextWriter(), { password, checkSignature: true }),
  );
  await reader.close();
  if (version !== 1 || !rows) throw Error();
  const missing: Changes = {};
  for (const [k, v] of Object.entries(rows as List<DocumentData>)) {
    if (
      !/^(settings\/main|children\/[\w-]+(\/items\/[\w-]+(\/images\/[\w-]+)?)?)$/.test(
        k,
      ) ||
      !v
    )
      throw Error();
    if (k.includes("/images/")) {
      v.data = Bytes.fromBase64String(v.data);
      if (
        !rows[k.split("/images/")[0]]?.photos.some(
          (p: { id: string; size: number }) =>
            p.id == k.split("/").pop() &&
            p.size == v.data.toUint8Array().length,
        ) ||
        v.data.toUint8Array().length > 250000
      )
        throw Error();
    } else if (k.includes("/items/")) {
      if (
        !rows[k.split("/items/")[0]] ||
        !Array.isArray(v.photos) ||
        v.photos.some((p: { id: string }) => !rows[k + "/images/" + p.id])
      )
        throw Error();
    }
    if (/^children\/[\w-]+$/.test(k) && v.avatar) {
      v.avatar = Bytes.fromBase64String(v.avatar);
      if (v.avatar.toUint8Array().length > 32000) throw Error();
    }
    if (!(await read(k))) missing[k] = v;
  }
  if (!Object.keys(missing).length) {
    alert("Vsi dokumenti že obstajajo.");
    return;
  }
  if (
    confirm(
      "Dodaj manjkajoče dokumente (" +
        Object.keys(missing).length +
        ")? Obstoječi bodo ostali nespremenjeni.",
    )
  ) {
    if (!db) return save(missing);
    const store = db;
    const pairs = Object.entries(missing);
    for (let i = 0; i < pairs.length; i += 20) {
      const group = pairs.slice(i, i + 20);
      await runTransaction(store, async (tx) => {
        const docs = await Promise.all(
          group.map(([k]) => tx.get(doc(store, k))),
        );
        docs.forEach((d, j) => {
          if (!d.exists())
            tx.set(d.ref, { ...group[j][1], updated: serverTimestamp() });
        });
      });
    }
  }
}

export type Preferences = {
  theme: string;
  mode: string;
  advanced: boolean;
  idle: string;
  preferred: string;
};
export function watchItems(
  path: string,
  lo: string,
  hi: string,
  receive: (rows: List<import("./model").Item>) => void,
  fail: () => void,
) {
  const ref = collection(db!, path);
  const ranges = [
    query(ref, where("date", ">=", lo), where("date", "<=", hi)),
    query(ref, where("kind", "==", "Cilj")),
  ];
  const sets: List<import("./model").Item>[] = [];
  let failed = false;
  const stops = ranges.map((q, i) =>
    onSnapshot(
      q,
      (s) => {
        if (failed) return;
        sets[i] = Object.fromEntries(
          s.docs.map((d) => [d.id, d.data() as import("./model").Item]),
        );
        if (sets[0] && sets[1]) receive({ ...sets[0], ...sets[1] });
      },
      () => {
        failed = true;
        fail();
      },
    ),
  );
  return () => stops.forEach((stop) => stop());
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
    if (current.data()?.name !== name) throw Error();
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
  const last = writeBatch(store);
  last.delete(profile);
  await last.commit();
}
