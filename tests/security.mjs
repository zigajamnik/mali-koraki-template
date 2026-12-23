import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import {
  doc,
  getDoc,
  deleteDoc,
  updateDoc,
  setDoc,
  serverTimestamp,
  Bytes,
} from "firebase/firestore";
import { test } from "node:test";
import { blank } from "../src/model.ts";
test("Google, roles, isolation, ownership, bytes and revocation", async () => {
  const env = await initializeTestEnvironment({ projectId: "demo-koraki" });
  try {
    const user = (id, verified = true) =>
      env
        .authenticatedContext(id, {
          email: id + "@example.test",
          email_verified: verified,
          firebase: { sign_in_provider: "google.com" },
        })
        .firestore();
    const path = "children/a/items/x";
    const entry = {
      ...blank("Zapis"),
      photos: [{ id: "y", mime: "image/webp", size: 100 }],
      category: "Igra",
      title: "Test",
      author: "e",
      uid: "e",
      updated: serverTimestamp(),
    };
    const grant = async (id, role, active = true) =>
      env.withSecurityRulesDisabled((ctx) =>
        setDoc(doc(ctx.firestore(), "allowedUsers/" + id + "@example.test"), {
          role,
          children: ["a"],
          name: id,
          active,
        }),
      );
    await grant("e", "Urednik");
    await grant("r", "Bralec");
    await grant("a", "Administrator");
    const e = user("e"),
      r = user("r"),
      a = user("a");
    const prefs = {
      theme: "Sistem",
      mode: "Dan",
      idle: "15",
      advanced: true,
      preferred: "a",
    };
    await assertSucceeds(setDoc(doc(r, "preferences/r"), prefs));
    await assertFails(getDoc(doc(a, "preferences/r")));
    await assertFails(setDoc(doc(e, "preferences/r"), prefs));
    await assertFails(setDoc(doc(r, "preferences/r"), { ...prefs, idle: "0" }));
    await assertSucceeds(
      setDoc(doc(a, "settings/main"), { categories: [], max: 250000 }),
    );
    const profile = {
      name: "Test",
      year: "",
      description: "",
      avatar: Bytes.fromUint8Array(new Uint8Array(100)),
    };
    await assertSucceeds(setDoc(doc(a, "children/a"), profile));
    await assertFails(setDoc(doc(e, "children/a"), profile));
    await assertFails(
      setDoc(doc(a, "children/a"), {
        ...profile,
        avatar: Bytes.fromUint8Array(new Uint8Array(32001)),
      }),
    );
    await assertSucceeds(setDoc(doc(e, path), entry));
    await assertSucceeds(getDoc(doc(r, path)));
    for (const u of [
      user("z"),
      user("r", false),
      env.unauthenticatedContext().firestore(),
    ])
      await assertFails(getDoc(doc(u, path)));
    await assertFails(getDoc(doc(e, "children/b")));
    await assertFails(setDoc(doc(r, path), entry));
    await assertFails(setDoc(doc(e, path), { ...entry, uid: "r" }));
    await assertFails(
      setDoc(doc(e, "allowedUsers/e@example.test"), { role: "Administrator" }),
    );
    for (const data of ["bad", Bytes.fromUint8Array(new Uint8Array(250001))])
      await assertFails(setDoc(doc(e, path + "/images/y"), { data }));
    await assertSucceeds(
      setDoc(doc(e, path + "/images/y"), {
        data: Bytes.fromUint8Array(new Uint8Array(100)),
      }),
    );
    const readerPath = "allowedUsers/r@example.test";
    await assertFails(deleteDoc(doc(a, "allowedUsers/a@example.test")));
    await assertFails(deleteDoc(doc(e, readerPath)));
    await assertFails(deleteDoc(doc(r, readerPath)));
    await assertSucceeds(deleteDoc(doc(a, readerPath)));
    await assertFails(getDoc(doc(r, path)));
    await assertFails(getDoc(doc(r, path + "/images/y")));
    await assertSucceeds(getDoc(doc(a, path)));
    await assertFails(deleteDoc(doc(a, "children/a")));
    await assertFails(updateDoc(doc(e, "children/a"), { deleting: true }));
    await assertSucceeds(updateDoc(doc(a, "children/a"), { deleting: true }));
    await assertFails(setDoc(doc(e, path + "2"), entry));
    await assertFails(deleteDoc(doc(e, "children/a")));
    await assertSucceeds(deleteDoc(doc(a, path + "/images/y")));
    await assertSucceeds(deleteDoc(doc(a, path)));
    await assertSucceeds(deleteDoc(doc(a, "children/a")));
    await assertFails(setDoc(doc(e, path), entry));
    await grant("e", "Urednik", false);
    await assertFails(getDoc(doc(e, path + "/images/y")));
  } finally {
    await env.cleanup();
  }
});
