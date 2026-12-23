import { test } from "node:test";
import assert from "node:assert/strict";
import { shift, monday, total, seed, goalSeries } from "../src/model.ts";
import { fetchEvents } from "../src/calendar-import.ts";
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
test("calendar events are read from every calendar and page", async () => {
  const calls = [];
  const reply = (body) => ({ ok: true, json: async () => body });
  const events = await fetchEvents(
    "t",
    "2026-01-01",
    "2026-12-31",
    async (url) => {
      calls.push(url);
      if (url.includes("calendarList"))
        return reply({ items: [{ id: "a@x", summary: "A" }] });
      return url.includes("pageToken")
        ? reply({ items: [{ id: "2", start: { date: "2026-02-01" } }] })
        : reply({
            nextPageToken: "n",
            items: [
              {
                id: "1_R/x",
                summary: "Logoped",
                location: "Celje",
                organizer: { email: "a@group.calendar.google.com" },
                attendees: [
                  { email: "Nina@x.si", displayName: "Nina" },
                  { email: "me@x.si", self: true },
                ],
                description: "<p>Vaje &amp; igra</p>",
                start: { dateTime: "2026-03-01T15:00:00" },
                end: { dateTime: "2026-03-01T15:45:00" },
              },
              { id: "3", status: "cancelled" },
            ],
          });
    },
  );
  assert.equal(calls.length, 3);
  assert.deepEqual(
    events.map((e) => [e.id, e.date, e.time, e.minutes]),
    [
      ["gcal-2", "2026-02-01", "", 0],
      ["gcal-1_R-x", "2026-03-01", "15:00", 45],
    ],
  );
  assert.deepEqual(events[1].guests, [{ email: "nina@x.si", name: "Nina" }]);
  assert.equal(events[1].details, "Kraj: Celje\nVaje & igra");
});
