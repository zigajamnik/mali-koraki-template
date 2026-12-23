import { test } from "node:test";
import assert from "node:assert/strict";
import { shift, monday, total, seed } from "../src/model.ts";
test("DST and year boundary", () => {
  assert.equal(shift("2026-03-29", 1), "2026-03-30");
  assert.equal(monday("2026-01-01"), "2025-12-29");
});
test("minutes", () => assert.equal(total([seed().a0, seed().a1]), 55));
