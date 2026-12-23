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
import { blank, revise } from "../src/model.ts";
import { restoreGroups } from "../src/restore.ts";

let env, admin, editor, other, reader, stranger, teacher, physio;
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
  [admin, editor, other, reader, stranger, teacher, physio] = [
    "admin",
    "editor",
    "other",
    "reader",
    "stranger",
    "teacher",
    "physio",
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

test("owner removes foreign comments only together with the entry", async () => {
  await seedItem();
  const comment = root + "/items/c";
  await bypass((db) =>
    setDoc(
      doc(db, comment),
      stamped(item("other", { kind: "Komentar", parent: "x" })),
    ),
  );
  await assertFails(deleteDoc(doc(editor, comment)));
  const removeBoth = (db) => {
    const batch = writeBatch(db);
    batch.delete(doc(db, path));
    batch.delete(doc(db, comment));
    return batch.commit();
  };
  await assertFails(removeBoth(other));
  await assertSucceeds(removeBoth(editor));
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
