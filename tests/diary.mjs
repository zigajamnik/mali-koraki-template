import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import {
  Bytes,
  FieldPath,
  collection,
  getDocs,
  query,
  where,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { blank, iso, revise, shift } from "../src/model.ts";
import { overwrite, restoreGroups } from "../src/restore.ts";

let env, admin, editor, other, reader, stranger, teacher, physio, guest;
const root = "children/k";
const path = root + "/items/x";
const item = (owner, extra = {}) => ({
  ...blank("Zapis"),
  title: "Zapis",
  category: "Igra",
  uid: owner,
  author: owner,
  ...extra,
});
const stamped = (data) => ({ ...data, updated: serverTimestamp() });
const bypass = (fn) =>
  env.withSecurityRulesDisabled((ctx) => fn(ctx.firestore()));
const user = (id) =>
  env
    .authenticatedContext(id, {
      email: id + "@example.test",
      email_verified: true,
      firebase: { sign_in_provider: "google.com" },
    })
    .firestore();

before(async () => {
  env = await initializeTestEnvironment({ projectId: "demo-koraki-diary" });
  [admin, editor, other, reader, stranger, teacher, physio, guest] = [
    "admin",
    "editor",
    "other",
    "reader",
    "stranger",
    "teacher",
    "physio",
    "guest",
  ].map(user);
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await bypass(async (db) => {
    for (const [id, role, children, extra] of [
      ["admin", "Administrator", []],
      ["editor", "Urednik", ["k"]],
      ["other", "Urednik", ["k"]],
      ["reader", "Bralec", ["k"]],
      ["stranger", "Urednik", ["z"]],
      ["guest", "Izvajalec", ["k"], { family: false, categories: [] }],
      ["teacher", "Urednik", ["k"], { family: false, photos: false }],
      [
        "physio",
        "Urednik",
        ["k"],
        { family: false, categories: ["Terapija", "Gibanje"] },
      ],
    ])
      await setDoc(doc(db, "allowedUsers/" + id + "@example.test"), {
        role,
        children,
        name: id,
        active: true,
        ...extra,
      });
  });
});
const seedItem = async (data = item("editor")) => {
  await bypass(async (db) => {
    await setDoc(doc(db, root), { name: "K", year: "", description: "" });
    await setDoc(doc(db, path), stamped(data));
  });
};
const react = (db, uid, value) =>
  updateDoc(doc(db, path), new FieldPath("reactions", uid), value);

test("reactions: every member can manage only their own", async () => {
  await seedItem();
  const heart = (name) => ({ emoji: "❤️", name });
  await assertSucceeds(react(reader, "reader", heart("reader")));
  await assertSucceeds(react(editor, "editor", heart("editor")));
  await assertSucceeds(
    react(reader, "reader", { emoji: "👏", name: "reader" }),
  );
  await assertFails(react(reader, "editor", heart("reader")));
  await assertFails(react(reader, "editor", deleteField()));
  await assertFails(react(reader, "reader", heart("editor")));
  await assertFails(react(reader, "reader", { emoji: "x", name: "reader" }));
  await assertFails(react(stranger, "stranger", heart("stranger")));
  await assertFails(
    updateDoc(doc(reader, path), {
      title: "Drugo",
      "reactions.reader": heart("reader"),
    }),
  );
  await assertSucceeds(react(reader, "reader", deleteField()));
  const { reactions } = (await getDoc(doc(editor, path))).data();
  assert.deepEqual(reactions, { editor: heart("editor") });
});

test("editing keeps history and reactions intact", async () => {
  await seedItem(
    item("editor", {
      history: ["stari vnos"],
      reactions: { reader: { emoji: "❤️", name: "reader" } },
    }),
  );
  const old = (await getDoc(doc(editor, path))).data();
  const next = {
    ...old,
    title: "Novo",
    history: revise(old, "editor", "editor"),
  };
  const write = (db, data) => setDoc(doc(db, path), stamped(data));
  await assertFails(write(editor, { ...next, history: old.history }));
  await assertFails(write(editor, { ...next, history: next.history.slice(1) }));
  await assertFails(
    write(editor, { ...next, history: revise(old, "other", "other") }),
  );
  await assertFails(write(editor, { ...next, reactions: {} }));
  await assertFails(
    write(other, { ...next, history: revise(old, "other", "other") }),
  );
  await assertSucceeds(write(editor, next));
  await assertSucceeds(
    write(admin, { ...next, history: revise(next, "admin", "admin") }),
  );
});

test("editor creates an entry with five photos", async () => {
  await seedItem();
  const photos = Array.from({ length: 5 }, () => ({
    id: crypto.randomUUID(),
    size: 200000,
    mime: "image/webp",
  }));
  const create = (extra) =>
    setDoc(
      doc(editor, root + "/items/new"),
      stamped(item("editor", { photos, ...extra })),
    );
  await assertFails(create({ history: ["ponarejeno"] }));
  await assertFails(
    create({ reactions: { reader: { emoji: "❤️", name: "reader" } } }),
  );
  await assertSucceeds(create({}));
});

test("history is capped, also for an entry with five photos", async () => {
  const photos = Array.from({ length: 5 }, (_, i) => ({
    id: crypto.randomUUID() + i,
    size: 200000,
    mime: "image/webp",
  }));
  const reactions = { reader: { emoji: "❤️", name: "reader" } };
  await seedItem(item("editor", { photos, reactions }));
  for (let i = 0; i < 53; i++) {
    const old = (await getDoc(doc(editor, path))).data();
    await setDoc(
      doc(editor, path),
      stamped({
        ...old,
        title: "V" + i,
        history: revise(old, "editor", "editor"),
      }),
    );
  }
  const { history } = (await getDoc(doc(editor, path))).data();
  assert.equal(history.length, 50);
  await assertSucceeds(react(reader, "reader", deleteField()));
  assert(history.at(-1).text.includes("Naslov: V51"));
});

test("trash keeps an exact copy that only its owner can restore", async () => {
  await seedItem();
  const bin = root + "/trash/x",
    comment = root + "/items/c";
  await bypass((db) =>
    setDoc(
      doc(db, comment),
      stamped(item("other", { kind: "Komentar", parent: "x" })),
    ),
  );
  const move = async (db, uid, change = {}) => {
    const entry = (await getDoc(doc(admin, path))).data();
    const batch = writeBatch(db);
    batch.set(
      doc(db, bin),
      stamped({ entry: { ...entry, ...change }, uid, by: uid }),
    );
    batch.delete(doc(db, path));
    return batch.commit();
  };
  await assertFails(move(other, "other"));
  await assertFails(move(editor, "editor", { title: "Ponarejeno" }));
  await assertFails(deleteDoc(doc(editor, comment)));
  await assertSucceeds(move(editor, "editor"));
  await assertFails(getDoc(doc(other, bin)));
  await assertFails(getDocs(collection(editor, root + "/trash")));
  await assertSucceeds(
    getDocs(
      query(collection(editor, root + "/trash"), where("uid", "==", "editor")),
    ),
  );
  const restore = (db, entry) => {
    const batch = writeBatch(db);
    batch.set(doc(db, path), stamped(entry));
    batch.delete(doc(db, bin));
    return batch.commit();
  };
  const { entry } = (await getDoc(doc(editor, bin))).data();
  await assertFails(deleteDoc(doc(editor, bin)));
  await assertFails(restore(other, entry));
  await assertFails(restore(editor, { ...entry, author: "other" }));
  await assertSucceeds(restore(editor, entry));
  await assertSucceeds(move(editor, "editor"));
  // Zapis, vrnjen iz varnostne kopije, je mogoče znova premakniti v koš.
  await bypass((db) => setDoc(doc(db, path), stamped(entry)));
  await assertSucceeds(move(editor, "editor"));
  await assertSucceeds(deleteDoc(doc(admin, bin)));
});

test("personal data is private and milestones can only be ticked", async () => {
  const personal = {
    seen: { k: "2026" },
    templates: [],
    draft: { child: "k" },
  };
  await assertSucceeds(setDoc(doc(editor, "personal/editor"), personal));
  await assertFails(getDoc(doc(admin, "personal/editor")));
  await assertFails(setDoc(doc(admin, "personal/editor"), personal));
  const step = (title) => ({ title, order: 0, done: "", by: "" });
  await seedItem(
    item("admin", {
      kind: "Cilj",
      milestones: { a: step("Prvi"), b: step("Drugi") },
    }),
  );
  const tick = (db, id, value) =>
    updateDoc(
      doc(db, path),
      new FieldPath("milestones", id),
      value,
      "marked",
      id,
      "updated",
      serverTimestamp(),
    );
  const done = { ...step("Prvi"), done: "2026-12-23", by: "editor" };
  await assertSucceeds(tick(editor, "a", done));
  await assertSucceeds(tick(editor, "a", step("Prvi")));
  await assertFails(tick(editor, "a", { ...done, title: "Drugo" }));
  await assertFails(tick(editor, "a", { ...done, by: "other" }));
  await assertFails(tick(editor, "c", done));
  await assertFails(tick(reader, "a", { ...done, by: "reader" }));
  await assertFails(
    updateDoc(doc(editor, path), stamped({ progress: 50, marked: "a" })),
  );
});

test("backup restores into an empty database", async () => {
  const rows = {},
    images = {};
  for (let i = 0; i < 30; i++) {
    const id = "p" + i;
    // Slike in zapisi so namenoma pred profilom, da vrstni red v ZIP ni pomemben.
    images[`${root}/items/i${i}/images/${id}`] = {
      data: Bytes.fromUint8Array(new Uint8Array(1000)),
    };
    rows[`${root}/items/i${i}`] = item("editor", {
      photos: [{ id, size: 1000, mime: "image/webp" }],
      history: ["stari vnos"],
      reactions: { reader: { emoji: "❤️", name: "reader" } },
    });
  }
  const all = {
    ...images,
    ...rows,
    [root]: {
      name: "K",
      year: "",
      description: "",
      avatar: Bytes.fromUint8Array(new Uint8Array(100)),
    },
    "settings/main": { max: 250000, categories: [] },
  };
  for (const group of restoreGroups(all))
    await assertSucceeds(
      runTransaction(admin, async (tx) => {
        const refs = group.map(([key]) => doc(admin, key));
        await Promise.all(refs.map((ref) => tx.get(ref)));
        refs.forEach((ref, i) => tx.set(ref, stamped(group[i][1])));
      }),
    );
  for (const key of Object.keys(all))
    assert((await getDoc(doc(admin, key))).exists(), key);
});

test("administrator can overwrite an entry from a backup", async () => {
  const current = item("editor", {
    title: "Novo",
    history: ["stari vnos"],
    reactions: { reader: { emoji: "❤️", name: "reader" } },
  });
  await seedItem(current);
  const next = overwrite(
    path,
    item("editor", { title: "Iz kopije" }),
    current,
    (old) => revise(old, "admin", "admin"),
  );
  await assertSucceeds(setDoc(doc(admin, path), stamped(next)));
});

test("only the administrator sets the form default for a person", async () => {
  const data = {
    name: "reader",
    role: "Bralec",
    children: ["k"],
    active: true,
    advanced: true,
  };
  const target = "allowedUsers/reader@example.test";
  await assertSucceeds(setDoc(doc(admin, target), stamped(data)));
  await assertFails(setDoc(doc(reader, target), stamped(data)));
  await assertFails(
    setDoc(doc(admin, target), stamped({ ...data, advanced: "da" })),
  );
});

test("limited members see only shared entries and no foreign photos", async () => {
  const photos = [{ id: "p", size: 100, mime: "image/webp" }];
  await seedItem(item("editor", { photos }));
  const hidden = root + "/items/hidden",
    old = root + "/items/old";
  await bypass(async (db) => {
    await setDoc(
      doc(db, hidden),
      stamped(item("editor", { audience: "Družina", photos })),
    );
    const { audience: _, ...legacy } = item("editor");
    await setDoc(doc(db, old), stamped(legacy));
    for (const key of [path, hidden])
      await setDoc(doc(db, key + "/images/p"), {
        data: Bytes.fromUint8Array(new Uint8Array(100)),
      });
  });
  const items = (db) => collection(db, root + "/items");
  const shared = where("audience", "==", "Vsi");
  await assertSucceeds(getDoc(doc(teacher, path)));
  await assertFails(getDoc(doc(teacher, hidden)));
  await assertFails(getDoc(doc(teacher, old)));
  await assertFails(getDocs(items(teacher)));
  for (const filters of [
    [where("date", ">=", "2000-01-01"), where("date", "<=", "2100-01-01")],
    [where("kind", "in", ["Cilj", "Komentar"])],
  ]) {
    await assertFails(getDocs(query(items(teacher), ...filters)));
    await assertSucceeds(getDocs(query(items(teacher), ...filters, shared)));
    await assertSucceeds(getDocs(query(items(reader), ...filters)));
  }
  await assertFails(
    updateDoc(doc(teacher, hidden), new FieldPath("reactions", "teacher"), {
      emoji: "❤️",
      name: "teacher",
    }),
  );
  await assertFails(getDoc(doc(teacher, path + "/images/p")));
  await assertFails(getDoc(doc(teacher, hidden + "/images/p")));
  await assertSucceeds(getDoc(doc(reader, hidden + "/images/p")));
  const create = (audience) =>
    setDoc(
      doc(teacher, root + "/items/t"),
      stamped(item("teacher", { audience })),
    );
  await assertFails(create("Družina"));
  await assertSucceeds(create("Vsi"));
  // Zapisa, ki ga je administrator skril, avtor brez vpogleda ne more odkriti.
  await updateDoc(
    doc(admin, root + "/items/t"),
    stamped({ audience: "Družina" }),
  );
  await assertFails(getDoc(doc(teacher, root + "/items/t")));
  await assertFails(
    setDoc(
      doc(teacher, root + "/items/t"),
      stamped(
        item("teacher", {
          history: revise(item("teacher"), "teacher", "teacher"),
        }),
      ),
    ),
  );
  await assertFails(
    updateDoc(doc(editor, path), stamped({ audience: "Družina" })),
  );
});

test("readers can comment, and comments never reveal a hidden entry", async () => {
  await seedItem(item("editor", { audience: "Družina" }));
  const comment = (db, uid, audience, id = "c-" + uid) =>
    setDoc(
      doc(db, root + "/items/" + id),
      stamped(item(uid, { kind: "Komentar", parent: "x", audience })),
    );
  await assertFails(comment(reader, "reader", "Vsi"));
  await assertFails(comment(teacher, "teacher", "Vsi"));
  await assertSucceeds(comment(reader, "reader", "Družina"));
  await assertFails(
    setDoc(doc(reader, root + "/items/r"), stamped(item("reader"))),
  );
  const own = doc(reader, root + "/items/c-reader");
  const old = (await getDoc(own)).data();
  await assertSucceeds(
    setDoc(
      own,
      stamped({
        ...old,
        title: "Popravek",
        history: revise(old, "reader", "reader"),
      }),
    ),
  );
  await assertFails(deleteDoc(doc(other, root + "/items/c-reader")));
  await assertSucceeds(deleteDoc(own));

  // O skrivanju odloča samo administrator, ne avtor zapisa.
  await bypass((db) => updateDoc(doc(db, path), { audience: "Vsi" }));
  await assertSucceeds(comment(teacher, "teacher", "Vsi"));
  const entry = (await getDoc(doc(editor, path))).data();
  await assertFails(
    setDoc(
      doc(editor, path),
      stamped({
        ...entry,
        audience: "Družina",
        history: revise(entry, "editor", "editor"),
      }),
    ),
  );
  const batch = writeBatch(admin);
  batch.set(
    doc(admin, path),
    stamped({
      ...entry,
      audience: "Družina",
      history: revise(entry, "admin", "admin"),
    }),
  );
  batch.update(
    doc(admin, root + "/items/c-teacher"),
    stamped({ audience: "Družina" }),
  );
  await assertSucceeds(batch.commit());
  await assertFails(getDoc(doc(teacher, root + "/items/c-teacher")));
});

test("categories decide what a person sees and where they write", async () => {
  await seedItem(item("editor", { category: "Terapija" }));
  await bypass(async (db) => {
    await setDoc(
      doc(db, root + "/items/school"),
      stamped(item("editor", { category: "Učenje" })),
    );
    await setDoc(
      doc(db, root + "/items/hidden"),
      stamped(item("editor", { category: "Terapija", audience: "Družina" })),
    );
  });
  const items = collection(physio, root + "/items");
  const visible = where("audience", "==", "Vsi");
  const range = [
    where("date", ">=", "2000-01-01"),
    where("date", "<=", "2100-01-01"),
  ];
  await assertSucceeds(getDoc(doc(physio, path)));
  await assertFails(getDoc(doc(physio, root + "/items/school")));
  await assertFails(getDoc(doc(physio, root + "/items/hidden")));
  await assertFails(getDocs(query(items, visible, ...range)));
  for (const filters of [range, [where("kind", "in", ["Cilj", "Komentar"])]]) {
    await assertFails(
      getDocs(
        query(items, where("category", "==", "Učenje"), visible, ...filters),
      ),
    );
    await assertSucceeds(
      getDocs(
        query(items, where("category", "==", "Terapija"), visible, ...filters),
      ),
    );
  }
  const own = doc(physio, root + "/items/own");
  const entry = item("physio", { category: "Terapija" });
  await assertFails(setDoc(own, stamped({ ...entry, category: "Učenje" })));
  await assertFails(setDoc(own, stamped({ ...entry, audience: "Družina" })));
  await assertSucceeds(setDoc(own, stamped(entry)));
  const edited = (extra) =>
    stamped({ ...entry, ...extra, history: revise(entry, "physio", "physio") });
  await assertFails(setDoc(own, edited({ category: "Učenje" })));
  await assertFails(setDoc(own, edited({ audience: "Družina" })));

  // Komentar prevzame kategorijo zapisa in ji sledi ob spremembi.
  const note = root + "/items/note";
  const comment = (category) =>
    setDoc(
      doc(reader, note),
      stamped(item("reader", { kind: "Komentar", parent: "own", category })),
    );
  await assertFails(comment("Učenje"));
  await assertSucceeds(comment("Terapija"));
  await assertFails(
    updateDoc(doc(physio, note), stamped({ category: "Gibanje" })),
  );
  const batch = writeBatch(physio);
  batch.set(own, edited({ category: "Gibanje" }));
  batch.update(
    doc(physio, note),
    stamped({ category: "Gibanje", audience: "Vsi" }),
  );
  await assertSucceeds(batch.commit());
});

test("only the administrator writes entries older than yesterday", async () => {
  await seedItem();
  const own = (db) => doc(db, root + "/items/d");
  const entry = (days, extra = {}) =>
    item("editor", { date: shift(iso(), days), ...extra });
  await assertFails(setDoc(own(editor), stamped(entry(-2))));
  await assertSucceeds(setDoc(own(editor), stamped(entry(30))));
  await assertSucceeds(
    setDoc(doc(editor, root + "/items/d1"), stamped(entry(-1))),
  );
  await bypass((db) => setDoc(own(db), stamped(entry(-40))));
  const edit = (db, days, extra) =>
    setDoc(
      own(db),
      stamped(
        entry(days, {
          ...extra,
          history: revise(entry(-40), "editor", "editor"),
        }),
      ),
    );
  await assertFails(edit(editor, -5));
  await assertSucceeds(edit(editor, -40, { details: "popravek" }));
  await assertSucceeds(
    setDoc(
      doc(admin, root + "/items/e"),
      stamped(item("admin", { date: "2001-01-05" })),
    ),
  );
});

test("any of several categories opens an entry, all are needed to write", async () => {
  await seedItem();
  const two = (ids) => ({ category: ids[0], categories: ids });
  await bypass((db) =>
    setDoc(
      doc(db, root + "/items/m"),
      stamped(item("editor", two(["Učenje", "Terapija"]))),
    ),
  );
  const items = collection(physio, root + "/items");
  await assertSucceeds(getDoc(doc(physio, root + "/items/m")));
  const mine = where("categories", "array-contains-any", [
    "Terapija",
    "Gibanje",
  ]);
  const visible = where("audience", "==", "Vsi");
  for (const filters of [
    [where("date", ">=", "2000-01-01"), where("date", "<=", "2100-01-01")],
    [where("kind", "==", "Zapis")],
    [where("created", ">", "2000")],
  ])
    await assertSucceeds(getDocs(query(items, mine, visible, ...filters)));
  await assertFails(
    getDocs(
      query(
        items,
        where("categories", "array-contains-any", ["Učenje"]),
        visible,
      ),
    ),
  );
  const send = (ids, extra = {}) =>
    setDoc(
      doc(physio, root + "/items/n"),
      stamped(item("physio", { ...two(ids), ...extra })),
    );
  await assertFails(send(["Terapija", "Učenje"]));
  await assertFails(send(["Terapija"], { category: "Gibanje" }));
  await assertFails(send([], { category: "Terapija" }));
  await assertSucceeds(send(["Terapija", "Gibanje"]));
});

test("an entry advances its goal by exactly the recorded amount", async () => {
  await seedItem();
  const goals = { a: 40, b: 95 };
  await bypass(async (db) => {
    for (const [id, progress] of Object.entries(goals))
      await setDoc(
        doc(db, root + "/items/" + id),
        stamped(
          item("admin", { kind: "Cilj", category: "Terapija", progress }),
        ),
      );
  });
  const entry = item("physio", { category: "Terapija", parent: "a", gain: 5 });
  const own = root + "/items/own";
  const write = (db, data, progress, source = "own") => {
    const batch = writeBatch(db);
    if (data) batch.set(doc(db, own), stamped(data));
    else batch.delete(doc(db, own));
    for (const [id, value] of Object.entries(progress))
      batch.update(
        doc(db, root + "/items/" + id),
        stamped({ progress: value, source }),
      );
    return batch.commit();
  };
  const goal = (db, values) =>
    updateDoc(doc(db, root + "/items/a"), stamped(values));
  await assertFails(goal(physio, { progress: 90, source: "x" }));
  await assertFails(write(physio, entry, { a: 50 }));
  await assertFails(write(reader, { ...entry, uid: "reader" }, { a: 45 }));
  await assertSucceeds(write(physio, entry, { a: 45 }));
  // Istega zapisa ni mogoče šteti dvakrat.
  await assertFails(goal(physio, { progress: 50, source: "own" }));
  await assertFails(goal(editor, { progress: 40, source: "own" }));
  const moved = {
    ...entry,
    parent: "b",
    gain: 10,
    history: revise(entry, "physio", "physio"),
  };
  await assertFails(write(physio, moved, { a: 45, b: 100 }));
  await assertSucceeds(write(physio, moved, { a: 40, b: 100 }));
  await assertSucceeds(write(physio, null, { b: 90 }));
});

test("an assignee edits only their entry and sees only what is opened", async () => {
  const mail = "guest@example.test";
  await seedItem();
  const goal = root + "/items/g";
  await bypass((db) =>
    setDoc(
      doc(db, goal),
      stamped(
        item("admin", {
          kind: "Cilj",
          category: "Terapija",
          progress: 10,
          viewers: [mail],
        }),
      ),
    ),
  );
  const plan = item("admin", {
    category: "Učenje",
    audience: "Družina",
    parent: "g",
    assignee: mail,
  });
  const own = root + "/items/t";
  await assertSucceeds(setDoc(doc(admin, own), stamped(plan)));
  const items = collection(guest, root + "/items");
  await assertSucceeds(getDoc(doc(guest, own)));
  await assertSucceeds(getDoc(doc(guest, goal)));
  await assertFails(getDoc(doc(guest, path)));
  await assertFails(getDocs(items));
  await assertSucceeds(getDocs(query(items, where("assignee", "==", mail))));
  await assertSucceeds(
    getDocs(query(items, where("viewers", "array-contains", mail))),
  );
  await assertFails(getDoc(doc(physio, own)));
  for (const kind of ["Zapis", "Komentar"])
    await assertFails(
      setDoc(
        doc(guest, root + "/items/new"),
        stamped(
          item("guest", {
            kind,
            category: "Učenje",
            audience: "Družina",
            parent: "t",
          }),
        ),
      ),
    );
  const fill = (extra, progress = 15) => {
    const batch = writeBatch(guest);
    batch.set(
      doc(guest, own),
      stamped({
        ...plan,
        uid: "guest",
        author: "guest",
        details: "Opravljeno",
        gain: 5,
        history: revise(plan, "guest", "guest"),
        ...extra,
      }),
    );
    batch.update(doc(guest, goal), stamped({ progress, source: "t" }));
    return batch.commit();
  };
  await assertFails(fill({ category: "Terapija" }));
  await assertFails(fill({ date: "2030-01-01" }));
  await assertFails(fill({ assignee: "" }));
  await assertFails(fill({ viewers: [mail] }));
  await assertFails(fill({}, 90));
  await assertSucceeds(fill({}));
  await assertFails(deleteDoc(doc(guest, own)));
  // Vpogled v kategorijo odpre samo to kategorijo in samo za branje.
  await bypass((db) =>
    updateDoc(doc(db, "allowedUsers/" + mail), { categories: ["Igra"] }),
  );
  await bypass((db) => updateDoc(doc(db, path), { audience: "Družina" }));
  await assertFails(getDoc(doc(guest, path)));
  await bypass((db) => updateDoc(doc(db, path), { audience: "Vsi" }));
  await assertSucceeds(getDoc(doc(guest, path)));
  await assertSucceeds(
    getDocs(
      query(
        items,
        where("category", "==", "Igra"),
        where("audience", "==", "Vsi"),
      ),
    ),
  );
  await assertFails(deleteDoc(doc(guest, path)));
});

test("comments under an assigned entry follow the assignee", async () => {
  const mail = "guest@example.test";
  await seedItem();
  await bypass((db) =>
    setDoc(
      doc(db, root + "/items/p"),
      stamped(item("admin", { category: "Terapija", assignee: mail })),
    ),
  );
  const comment = item("admin", {
    kind: "Komentar",
    category: "Terapija",
    audience: "Vsi",
    parent: "p",
  });
  const note = doc(admin, root + "/items/c");
  await assertSucceeds(setDoc(note, stamped(comment)));
  await assertFails(getDoc(doc(guest, root + "/items/c")));
  await assertSucceeds(
    updateDoc(note, { assignee: mail, updated: serverTimestamp() }),
  );
  await assertSucceeds(getDoc(doc(guest, root + "/items/c")));
  await assertSucceeds(
    getDocs(
      query(
        collection(guest, root + "/items"),
        where("assignee", "==", mail),
        where("kind", "==", "Komentar"),
      ),
    ),
  );
  const reply = (assignee) =>
    setDoc(
      doc(reader, root + "/items/r"),
      stamped(
        item("reader", {
          kind: "Komentar",
          category: "Terapija",
          audience: "Vsi",
          parent: "p",
          assignee,
        }),
      ),
    );
  await assertFails(reply("other@example.test"));
  await assertSucceeds(reply(mail));
});

test("a permitted assignee records new entries with photos and goal progress", async () => {
  const mail = "guest@example.test";
  await seedItem();
  const goal = root + "/items/g",
    own = root + "/items/n";
  await bypass(async (db) => {
    await setDoc(doc(db, "settings/main"), { max: 250000, categories: [] });
    await setDoc(
      doc(db, goal),
      stamped(item("admin", { kind: "Cilj", progress: 10, viewers: [mail] })),
    );
  });
  const photos = ["a", "b", "c", "d", "e"].map((id) => ({
    id,
    size: 3,
    mime: "image/webp",
    width: 1,
    height: 1,
    author: "guest",
    created: "",
  }));
  const entry = item("guest", {
    category: "Terapija",
    assignee: mail,
    parent: "g",
    gain: 5,
    photos,
  });
  const send = (extra, progress = 15) => {
    const batch = writeBatch(guest);
    batch.set(doc(guest, own), stamped({ ...entry, ...extra }));
    batch.update(doc(guest, goal), stamped({ progress, source: "n" }));
    for (const { id } of photos)
      batch.set(
        doc(guest, own + "/images/" + id),
        stamped({ data: Bytes.fromUint8Array(new Uint8Array(3)) }),
      );
    return batch.commit();
  };
  await assertFails(send({}));
  await bypass((db) =>
    updateDoc(doc(db, "allowedUsers/" + mail), { record: true }),
  );
  await assertFails(send({ assignee: "" }));
  await assertFails(send({ date: shift(iso(), -3) }));
  await assertFails(send({ kind: "Načrt" }));
  await assertFails(send({ audience: "Družina" }));
  await assertFails(send({}, 90));
  await assertSucceeds(send({}));
  await assertSucceeds(getDoc(doc(guest, own)));
  await assertFails(deleteDoc(doc(guest, own)));
});
