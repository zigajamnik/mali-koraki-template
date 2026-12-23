import { useState } from "react";
import { X } from "lucide-react";
import * as api from "../service";
import {
  CalendarError,
  fetchEvents,
  type CalendarEvent,
} from "../calendar-import";
import { describeError, UserError } from "../errors";
import {
  blank,
  fmt,
  iso,
  shift,
  type Category,
  type List,
  type Person,
} from "../model";
import { Invitation } from "./Invitation";
import { Select } from "./Select";

export function CalendarImport({
  base,
  categories,
  uid,
  name,
  email,
  child,
  people,
  done,
}: {
  base: string;
  categories: Category[];
  uid: string;
  name: string;
  email: string;
  child: { id: string; name: string };
  people: List<Person>;
  /** Po uvozu: število novih terminov. */
  done: (count: number) => void;
}) {
  const active = categories.filter((c) => c.active);
  const [open, setOpen] = useState(false),
    [from, setFrom] = useState(shift(iso(), -30)),
    [to, setTo] = useState(shift(iso(), 90)),
    [events, setEvents] = useState<CalendarEvent[]>(),
    [known, setKnown] = useState(new Set<string>()),
    [picked, setPicked] = useState(new Set<string>()),
    [calendar, setCalendar] = useState(""),
    [search, setSearch] = useState(""),
    [category, setCategory] = useState(""),
    [hidden, setHidden] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [assign, setAssign] = useState<Record<string, boolean>>({}),
    [names, setNames] = useState<Record<string, string>>({}),
    [invites, setInvites] = useState<string[]>([]);
  function close() {
    setOpen(false);
    setEvents(undefined);
    setPicked(new Set());
    setAssign({});
    setNames({});
    setError("");
  }
  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await task();
    } catch (reason) {
      setError(
        reason instanceof CalendarError
          ? reason.status == 403
            ? "Google je zavrnil dostop. Preverite, da je v projektu vklopljen Google Calendar API in da ste potrdili dostop do koledarja."
            : "Google koledarja ni bilo mogoče prebrati. Poskusite znova."
          : describeError(reason),
      );
    } finally {
      setBusy(false);
    }
  }
  const load = () =>
    run(async () => {
      if (from > to) throw new UserError("Začetni datum je za končnim.");
      const found = api.demo
        ? sample()
        : await fetchEvents(await api.calendarToken(), from, to);
      const existing = await Promise.all(
        found.map((e) => api.read(base + "/" + e.id)),
      );
      setKnown(new Set(found.filter((_, i) => existing[i]).map((e) => e.id)));
      setEvents(found);
      setPicked(new Set());
      setCalendar("");
    });
  const shown = (events ?? []).filter(
    (e) =>
      (!calendar || e.calendar == calendar) &&
      e.title.toLowerCase().includes(search.toLowerCase()),
  );
  const toggle = (ids: string[], on: boolean) => {
    const next = new Set(picked);
    for (const id of ids) on ? next.add(id) : next.delete(id);
    setPicked(next);
  };
  // Povabljeni v izbranih dogodkih, ki jim lahko dodelimo termine.
  const guests = [
    ...new Map(
      (events ?? [])
        .filter((e) => picked.has(e.id))
        .flatMap((e) => e.guests)
        .filter((g) => g.email != email)
        .map((g) => [g.email, g]),
    ).values(),
  ].map((g) => {
    const person = people[g.email];
    const fits =
      !person ||
      (person.active && ["Izvajalec", "Urednik"].includes(person.role));
    const member = !!person?.children.includes(child.id);
    return {
      ...g,
      person,
      fits,
      member,
      // Novega dostopa nikoli ne odpremo, ne da bi ga kdo odkljukal.
      on: fits && (assign[g.email] ?? member),
      label:
        person?.name ?? names[g.email] ?? (g.name || g.email.split("@")[0]),
    };
  });
  const submit = () =>
    run(async () => {
      const chosen = events!.filter((e) => picked.has(e.id));
      const target = category || active[0]?.id;
      if (!target) throw new UserError("Najprej dodajte kategorijo.");
      const created = new Date().toISOString();
      const assigned = guests.filter((g) => g.on);
      const access: api.Changes = {};
      for (const g of assigned) {
        if (!g.label.trim()) throw new UserError("Vpišite ime osebe.");
        if (!g.person)
          access["allowedUsers/" + g.email] = {
            name: g.label.trim(),
            relation: "",
            active: true,
            children: [child.id],
            role: "Izvajalec",
            categories: [],
            family: false,
            photos: false,
          };
        else if (!g.member)
          access["allowedUsers/" + g.email] = {
            ...g.person,
            children: [...g.person.children, child.id],
          };
      }
      if (Object.keys(access).length) await api.save(access);
      const assignee = (e: CalendarEvent) =>
        e.guests.find((g) => assigned.some((a) => a.email == g.email))?.email;
      // Firestore dovoli omejeno število zapisov v enem paketu.
      for (let i = 0; i < chosen.length; i += 100)
        await api.save(
          Object.fromEntries(
            chosen.slice(i, i + 100).map((e) => [
              base + "/" + e.id,
              {
                ...blank("Načrt", e.date),
                title: e.title,
                time: e.time,
                minutes: e.minutes,
                details: e.details,
                category: target,
                audience: hidden ? "Družina" : "Vsi",
                uid,
                ...(assignee(e) && { assignee: assignee(e) }),
                author: name,
                created,
              },
            ]),
          ),
        );
      setInvites(assigned.filter((g) => !g.person).map((g) => g.email));
      close();
      done(chosen.length);
    });
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Uvozi iz Google koledarja
      </button>
      {open && (
        <div className="overlay">
          <article
            className="import"
            role="dialog"
            aria-modal="true"
            aria-label="Uvoz iz Google koledarja"
          >
            <header className="import-head">
              <h2>Uvoz iz Google koledarja</h2>
              <button aria-label="Zapri" disabled={busy} onClick={close}>
                <X />
              </button>
            </header>
            <div className="filters">
              <input
                type="date"
                aria-label="Uvozi od"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
              <input
                type="date"
                aria-label="Uvozi do"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
              <button disabled={busy || !from || !to} onClick={load}>
                {events ? "Naloži znova" : "Naloži dogodke"}
              </button>
            </div>
            {error && <p role="alert">{error}</p>}
            {!events ? (
              <p>
                Google vas vpraša za bralni dostop do koledarja. V dnevnik se
                prenesejo samo dogodki, ki jih izberete.
              </p>
            ) : (
              <>
                <div className="filters">
                  <Select
                    empty="Vsi koledarji"
                    value={calendar}
                    onChange={setCalendar}
                    options={[...new Set(events.map((e) => e.calendar))]}
                  />
                  <input
                    aria-label="Poišči dogodek"
                    placeholder="Poišči dogodek"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  <button
                    onClick={() =>
                      toggle(
                        shown.filter((e) => !known.has(e.id)).map((e) => e.id),
                        true,
                      )
                    }
                  >
                    Izberi prikazane
                  </button>
                  <button onClick={() => setPicked(new Set())}>Počisti</button>
                </div>
                <ul className="events">
                  {shown.map((e) => (
                    <li key={e.id}>
                      <label>
                        <input
                          type="checkbox"
                          disabled={known.has(e.id)}
                          checked={picked.has(e.id)}
                          onChange={(x) => toggle([e.id], x.target.checked)}
                        />
                        <span>
                          <b>{e.title}</b>
                          <small>
                            {fmt(e.date)} {e.time} · {e.calendar}
                            {known.has(e.id) && " · že v dnevniku"}
                          </small>
                        </span>
                      </label>
                    </li>
                  ))}
                  {!shown.length && <li>Ni dogodkov.</li>}
                </ul>
                {!!guests.length && (
                  <fieldset className="guests">
                    <legend>Povabljeni v izbranih dogodkih</legend>
                    {guests.map((g) => (
                      <div key={g.email}>
                        {g.fits ? (
                          <label>
                            <input
                              type="checkbox"
                              checked={g.on}
                              onChange={(x) =>
                                setAssign({
                                  ...assign,
                                  [g.email]: x.target.checked,
                                })
                              }
                            />
                            <span>
                              <b>{g.email}</b>
                              <small>
                                {!g.person
                                  ? "Dodaj kot izvajalca in mu dodeli termine"
                                  : g.member
                                    ? `Dodeli termine (${g.person.name})`
                                    : `Dodeli termine in odpri dostop do otroka ${child.name} (${g.person.name})`}
                              </small>
                            </span>
                          </label>
                        ) : (
                          <small>
                            {g.email}:{" "}
                            {g.person!.active
                              ? g.person!.role + ", termina ne dobi"
                              : "dostop je ugasnjen"}
                          </small>
                        )}
                        {g.on && !g.person && (
                          <input
                            aria-label={"Ime za " + g.email}
                            value={g.label}
                            onChange={(x) =>
                              setNames({
                                ...names,
                                [g.email]: x.target.value,
                              })
                            }
                          />
                        )}
                      </div>
                    ))}
                    <small>
                      Nova oseba vidi samo svoje termine. Prijavi se z Googlovim
                      računom na tem naslovu.
                    </small>
                  </fieldset>
                )}
                <div className="filters">
                  <Select
                    label="Kategorija uvoženih terminov"
                    value={category || active[0]?.id || ""}
                    onChange={setCategory}
                    options={active.map((c) => ({
                      value: c.id,
                      label: c.name,
                    }))}
                  />
                  <label>
                    <input
                      type="checkbox"
                      checked={hidden}
                      onChange={(e) => setHidden(e.target.checked)}
                    />{" "}
                    Uvozi kot skrite
                  </label>
                </div>
                <button
                  className="primary"
                  disabled={busy || !picked.size}
                  onClick={submit}
                >
                  Uvozi ({picked.size})
                </button>
              </>
            )}
          </article>
        </div>
      )}
      {invites[0] && (
        <Invitation
          address={invites[0]}
          close={() => setInvites(invites.slice(1))}
        />
      )}
    </>
  );
}
/** Demonstracija nima Google računa. */
function sample(): CalendarEvent[] {
  return [
    ["logo", "Logoped", 2, "15:00"],
    ["plavanje", "Plavanje", 4, "17:30"],
    ["zobar", "Zobozdravnik", 9, "08:15"],
  ].map(([id, title, days, time]) => ({
    id: "gcal-demo-" + id,
    calendar: "Družina",
    title: title as string,
    date: shift(iso(), days as number),
    time: time as string,
    minutes: 45,
    details: "",
    guests:
      id == "logo"
        ? [{ email: "logoped@example.test", name: "Nina Logoped" }]
        : [],
  }));
}
