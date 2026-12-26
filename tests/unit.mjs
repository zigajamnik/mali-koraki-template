import { byCategory } from "../src/model.ts";
import { compare } from "../src/restore.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { shift, monday, total, seed, goalSeries } from "../src/model.ts";
test("DST and year boundary", () => {
  assert.equal(shift("2026-03-29", 1), "2026-03-30");
  assert.equal(monday("2026-01-01"), "2025-12-29");
});
test("minutes", () => assert.equal(total([seed().a0, seed().a1]), 55));
test("goal history ends at the current progress", () => {
  const items = seed();
  const { start, points } = goalSeries(
    items.goal,
    "goal",
    Object.values(items),
  );
  assert.equal(start, 35);
  assert.deepEqual(
    points.map((p) => p.value),
    [45, 60, 65],
  );
});
test("backup comparison lists additions, overwrites and untouched documents", () => {
  const child = "children/k",
    a = child + "/items/a";
  const backup = {
    [child]: { name: "K" },
    [a]: { kind: "Zapis", title: "Staro", date: "2026-01-01", photos: [] },
    [child + "/items/b"]: { kind: "Zapis", title: "B", date: "2026-01-02" },
  };
  const current = {
    [child]: { name: "K", description: "" },
    [a]: {
      kind: "Zapis",
      title: "Novo",
      date: "2026-01-01",
      photos: [],
      history: ["x"],
      reactions: { u: {} },
    },
    [child + "/items/c"]: { kind: "Zapis", title: "C", date: "2026-01-03" },
  };
  const { changes, extra } = compare(backup, current, new Set());
  assert.deepEqual(
    changes.map((c) => [c.key, c.action]),
    [
      [a, "update"],
      [child + "/items/b", "add"],
    ],
  );
  assert.deepEqual(changes[0].fields, [
    { label: "Naslov", now: "Novo", next: "Staro" },
  ]);
  assert.deepEqual(
    extra.map((x) => x.key),
    [child + "/items/c"],
  );
});

test("minutes are split between categories", () => {
  const rows = byCategory([
    { category: "a", categories: ["a", "b"], minutes: 60 },
    { category: "a", minutes: 10 },
  ]);
  assert.deepEqual(rows, [
    { id: "a", count: 2, minutes: 40 },
    { id: "b", count: 1, minutes: 30 },
  ]);
});
