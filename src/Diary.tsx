import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChartColumn,
  ChevronLeft,
  ChevronRight,
  Clock,
  Heart,
  House,
  Images,
  LogOut,
  Menu,
  Plus,
  Settings,
  Sprout,
  Target,
  Users,
} from "lucide-react";
import { Bytes } from "firebase/firestore";
import * as api from "./service";
import { describeError, UserError } from "./errors";
import {
  blank,
  canSee,
  compress,
  defaults,
  fmt,
  iso,
  monday,
  revise,
  shift,
  total,
  withCategoryIds,
  type Item,
  type List,
  type Options,
  type Person,
  type Profile,
} from "./model";
import { Button } from "./components/ui/button";
import { EntryCard, type EntryActions } from "./components/EntryCard";
import { EntryForm } from "./components/EntryForm";
import { MinutesChart } from "./components/MinutesChart";
import { ImageView } from "./components/Photos";
import { Select } from "./components/Select";
import { SettingsPage } from "./pages/SettingsPage";
import { StatisticsPage } from "./pages/StatisticsPage";

const pages = [
  { id: "pregled", title: "Pregled", Icon: House },
  { id: "dnevnik", title: "Dnevnik", Icon: BookOpen },
  { id: "koledar", title: "Koledar", Icon: CalendarDays },
  { id: "galerija", title: "Galerija", Icon: Images },
  { id: "cilji", title: "Cilji", Icon: Target },
  { id: "statistika", title: "Statistika", Icon: ChartColumn },
  { id: "nastavitve", title: "Nastavitve", Icon: Settings },
];
const pageFromUrl = () =>
  pages.find((p) => p.id == location.hash.replace(/^#\/?/, ""))?.id ??
  "pregled";
const weekdays = ["Pon", "Tor", "Sre", "Čet", "Pet", "Sob", "Ned"];
const everything = "Celoten dnevnik";
const periods = [
  "Danes",
  "Ta teden",
  "Prejšnji teden",
  "Ta mesec",
  "Prejšnji mesec",
  "Zadnjih 30 dni",
  "Zadnjih 90 dni",
  "Letos",
  everything,
];
export const logo = (
  <strong>
    <Sprout />
    Mali koraki
  </strong>
);
type Draft = { id: string; item: Item; previous?: Item };

export function Diary({
  me,
  email,
  uid,
}: {
  me: Person;
  email: string;
  uid: string;
}) {
  const today = iso(),
    admin = me.role == "Administrator",
    write = me.role != "Bralec",
    allPhotos = admin || me.photos !== false;
  const [page, setPage] = useState(pageFromUrl),
    [menu, setMenu] = useState(false),
    [message, setMessage] = useState(""),
    [revision, setRevision] = useState(0),
    [busy, setBusy] = useState(false),
    [idleWarning, setIdleWarning] = useState(false);
  const [profiles, setProfiles] = useState<List<Profile>>({}),
    [selected, setSelected] = useState(""),
    [people, setPeople] = useState<List<Person>>({}),
    [options, setOptions] = useState<Options>(defaults),
    [preferences, setPreferences] = useState<api.Preferences>({
      theme: "Sistem",
      mode: "Mesec",
      advanced: false,
      idle: api.demo ? "30" : api.initialIdle(),
      preferred: "",
    });
  const [ranged, setRanged] = useState<List<Item>>({}),
    [shared, setShared] = useState<List<Item>>({});
  const [date, setDate] = useState(today),
    [from, setFrom] = useState(shift(today, -29)),
    [to, setTo] = useState(today),
    [search, setSearch] = useState(""),
    [category, setCategory] = useState(""),
    [author, setAuthor] = useState(""),
    [kind, setKind] = useState(""),
    [reverse, setReverse] = useState(false),
    [limit, setLimit] = useState(20);
  const [omit, setOmit] = useState<string[]>([]),
    [pictures, setPictures] = useState(false),
    [compared, setCompared] = useState<Item[]>();
  const [draft, setDraft] = useState<Draft>(),
    [zoom, setZoom] = useState("");

  const { mode, theme, idle } = preferences;
  const setMode = (mode: string) => setPreferences({ ...preferences, mode });
  const child = profiles[selected],
    base = "children/" + selected + "/items",
    month = date.slice(0, 7) + "-01",
    start =
      mode == "Mesec" ? monday(month) : mode == "Teden" ? monday(date) : date;
  const calendar = page == "koledar" && mode != "Seznam";
  const [lo, hi] =
    page == "pregled"
      ? [shift(today, -30), shift(today, 31)]
      : calendar
        ? [start, shift(start, mode == "Mesec" ? 41 : mode == "Teden" ? 6 : 0)]
        : [from, to];
  const items = useMemo(() => ({ ...ranged, ...shared }), [ranged, shared]);

  function showPage(id: string) {
    setPage(id);
    setMenu(false);
    setSearch("");
    setAuthor("");
    setCategory("");
    setKind("");
    setLimit(20);
    setZoom("");
    setMessage("");
  }
  function go(id: string) {
    if (id != pageFromUrl()) history.pushState(null, "", "#/" + id);
    showPage(id);
  }
  useEffect(() => {
    const navigate = () => showPage(pageFromUrl());
    window.addEventListener("popstate", navigate);
    return () => window.removeEventListener("popstate", navigate);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme =
      theme == "Sistem"
        ? matchMedia("(prefers-color-scheme:dark)").matches
          ? "Temna"
          : "Svetla"
        : theme;
  }, [theme]);
  useEffect(() => {
    let timer: number, warning: number;
    api.rememberIdle(idle);
    const duration = Number(idle) * 60000;
    function schedule() {
      clearTimeout(timer);
      clearTimeout(warning);
      const left = api.demo
        ? duration
        : duration - (Date.now() - api.activity());
      if (!(left > 0)) {
        void api.logout();
        return;
      }
      setIdleWarning(left <= 60000);
      warning = window.setTimeout(() => setIdleWarning(true), left - 60000);
      timer = window.setTimeout(api.logout, left);
    }
    function reset() {
      if (!api.demo) {
        if (Date.now() - api.activity() >= duration) {
          void api.logout();
          return;
        }
        api.touch();
      }
      schedule();
    }
    schedule();
    document.addEventListener("visibilitychange", schedule);
    window.addEventListener("pointerdown", reset);
    window.addEventListener("keydown", reset);
    return () => {
      clearTimeout(timer);
      clearTimeout(warning);
      document.removeEventListener("visibilitychange", schedule);
      window.removeEventListener("pointerdown", reset);
      window.removeEventListener("keydown", reset);
    };
  }, [idle]);
  useEffect(() => {
    let live = true;
    Promise.all([
      admin
        ? api.list<Profile>("children")
        : Promise.all(
            me.children.map(async (k) => [
              k,
              await api.read<Profile>("children/" + k),
            ]),
          ).then(
            (rows) =>
              Object.fromEntries(rows.filter(([, v]) => v)) as List<Profile>,
          ),
      api.read<Options | undefined>("settings/main"),
      admin ? api.list<Person>("allowedUsers") : {},
      revision === 0
        ? api.read<api.Preferences | undefined>("preferences/" + uid)
        : undefined,
    ])
      .then(([children, settings, users, saved]) => {
        if (!live) return;
        if (saved) {
          const { theme, mode, advanced, idle, preferred } = saved;
          setPreferences({ theme, mode, advanced, idle, preferred });
          if (children[preferred]) setSelected(preferred);
        }
        setProfiles(children);
        setSelected((old) =>
          children[old] ? old : Object.keys(children)[0] || "",
        );
        setOptions(withCategoryIds(settings || defaults));
        setPeople(users);
        if (!Object.keys(children).length) go("nastavitve");
      })
      .catch((reason) => setMessage(describeError(reason)));
    return () => {
      live = false;
    };
  }, [revision]);
  useEffect(() => {
    let live = true;
    setRanged({});
    if (!selected || !lo || !hi || lo > hi) return;
    const fail = (reason: unknown) => {
      if (!live) return;
      setRanged({});
      setMessage(describeError(reason));
    };
    if (!api.demo) {
      const stop = api.watchRange(base, me, lo, hi, setRanged, fail);
      return () => {
        live = false;
        stop();
      };
    }
    api
      .list<Item>(base, [lo, hi])
      .then((rows) => live && setRanged(rows))
      .catch(fail);
    return () => {
      live = false;
    };
  }, [selected, lo, hi, api.demo ? revision : 0]);
  useEffect(() => {
    let live = true;
    setShared({});
    if (!selected) return;
    const fail = (reason: unknown) => {
      if (!live) return;
      setShared({});
      setMessage(describeError(reason));
    };
    if (!api.demo) {
      const stop = api.watchShared(base, me, setShared, fail);
      return () => {
        live = false;
        stop();
      };
    }
    Promise.all([
      api.list<Item>(base, undefined, "Cilj"),
      api.list<Item>(base, undefined, "Komentar"),
    ])
      .then(([a, b]) => live && setShared({ ...a, ...b }))
      .catch(fail);
    return () => {
      live = false;
    };
  }, [selected, api.demo ? revision : 0]);
  useEffect(
    () => setCompared(undefined),
    [selected, author, category, search, kind],
  );

  async function act(task: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setMessage("Obdelujem …");
    try {
      await task();
      setMessage("Končano");
      setRevision((n) => n + 1);
      setDraft(undefined);
    } catch (reason) {
      setMessage(describeError(reason));
    } finally {
      setBusy(false);
    }
  }
  const allowed: Options = {
    ...options,
    categories: options.categories.filter(
      (c) => admin || !me.categories || me.categories.includes(c.id),
    ),
  };
  const findCategory = (x: Item) =>
    options.categories.find((c) => c.id == x.category);
  const categoryName = (x: Item) => findCategory(x)?.name ?? x.category;
  const owns = (x: Item) =>
    admin ||
    (x.uid == uid && (write ? x.kind != "Cilj" : x.kind == "Komentar"));
  const seesPhotos = (x: Item) => allPhotos || x.uid == uid;
  function edit(item: Item, id = "") {
    setMessage("");
    const parent = item.kind == "Komentar" ? items[item.parent] : undefined;
    // O vidnosti odloča administrator. Drugi zapisi sledijo nastavitvam oseb.
    const audience =
      parent || id ? ((parent ?? item).audience ?? "Družina") : "Vsi";
    setDraft({
      id: id || crypto.randomUUID(),
      previous: id ? items[id] : undefined,
      item: {
        ...item,
        audience,
        category:
          (parent ?? item).category ||
          allowed.categories.find((c) => c.active)?.id ||
          "",
      },
    });
  }
  async function submit({ id, previous }: Draft, item: Item, files: File[]) {
    const path = base + "/" + id,
      images: api.Changes = {};
    const { updated: _, ...data } = item;
    const next: Item = {
      ...data,
      title: item.title.trim(),
      uid: previous?.uid || uid,
      author: previous?.author || me.name,
      created: previous?.created || new Date().toISOString(),
      history: previous ? revise(previous, uid, me.name) : [],
      photos: [...item.photos],
    };
    // Napredek prispeva samo opravljen zapis, povezan s ciljem.
    if (next.kind != "Zapis" || !next.parent) delete next.gain;
    if (!next.title) throw new UserError("Vpišite besedilo.");
    if (files.length + next.photos.length > 5)
      throw new UserError("Zapis ima lahko največ 5 fotografij.");
    for (const file of files) {
      const { meta, data } = await compress(file, options.max, me.name);
      next.photos.push(meta);
      images[path + "/images/" + meta.id] = {
        data: Bytes.fromUint8Array(data),
      };
    }
    for (const photo of previous?.photos || [])
      if (!next.photos.some((p) => p.id == photo.id))
        images[path + "/images/" + photo.id] = null;
    // Komentarji morajo ostati vidni istim osebam kot zapis.
    const labels: api.Labels = {};
    const audienceChanged = previous?.audience != next.audience;
    if (previous && (audienceChanged || previous.category != next.category))
      for (const [key, v] of Object.entries(items))
        if (v.kind == "Komentar" && v.parent == id)
          labels[base + "/" + key] = {
            category: next.category,
            audience:
              (admin && audienceChanged ? next.audience : v.audience) ??
              "Družina",
          };
    await api.saveItem(
      path,
      next,
      previous,
      images,
      labels,
      goals.map(([k]) => k),
    );
  }
  function remove(id: string, item: Item) {
    const comments = Object.entries(items).filter(
      ([, v]) => v.kind == "Komentar" && v.parent == id,
    );
    const note = comments.length
      ? " Izbrisani bodo tudi komentarji (" + comments.length + ")."
      : "";
    const lost = goals.some(([k]) => k == item.parent) && item.gain;
    const goalNote = lost ? " Cilju se odšteje " + lost + " %." : "";
    if (!confirm("Izbrišem »" + item.title + "«?" + note + goalNote)) return;
    act(async () => {
      const path = base + "/" + id;
      await api.removeItem(
        path,
        item,
        [
          ...item.photos.map((photo) => path + "/images/" + photo.id),
          ...comments.map(([key]) => base + "/" + key),
        ],
        goals.map(([k]) => k),
      );
    });
  }
  async function react(id: string, emoji?: string) {
    const reaction = emoji ? { emoji, name: me.name } : undefined;
    try {
      await api.react(base + "/" + id, uid, reaction);
      if (api.demo) {
        // Demonstracija nima sprotnega spremljanja, zato osvežimo le ta zapis.
        const next = await api.read<Item>(base + "/" + id);
        for (const set of [setRanged, setShared])
          set((rows) => (rows[id] ? { ...rows, [id]: next } : rows));
      }
    } catch (reason) {
      setMessage(describeError(reason));
    }
  }

  const entries = Object.entries(items).sort(
    ([, a], [, b]) =>
      (b.date + b.time).localeCompare(a.date + a.time) * (reverse ? -1 : 1),
  );
  const goals = entries.filter(([, x]) => x.kind == "Cilj");
  const rows = entries.filter(
    ([, x]) =>
      ["Zapis", "Načrt"].includes(x.kind) &&
      (!kind || x.kind == kind) &&
      (!category || x.category == category) &&
      (!author || x.author == author) &&
      [x.title, x.details, x.notes, x.response, x.good, x.hard, x.next]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const done = rows
    .filter(([k, x]) => {
      return x.kind == "Zapis" && !(page == "statistika" && omit.includes(k));
    })
    .map(([, x]) => x);
  const week = done.filter((x) => x.date >= monday(today) && x.date <= today);
  const photos = rows.flatMap(([k, x]) =>
    (seesPhotos(x) ? x.photos : []).map((p) => ({
      x,
      path: base + "/" + k + "/images/" + p.id,
    })),
  );
  const recentComments = Object.entries(shared)
    .filter(([, x]) => x.kind == "Komentar" && items[x.parent])
    .sort(([, a], [, b]) => b.created.localeCompare(a.created))
    .slice(0, 4);
  const actions: EntryActions = {
    uid,
    write,
    items,
    category: findCategory,
    owns,
    seesPhotos,
    edit,
    remove,
    react,
    photoPath: (id, photo) => base + "/" + id + "/images/" + photo,
    zoom: setZoom,
  };
  const list = (rows: [string, Item][]) =>
    rows.length ? (
      rows.map(([id, item]) => (
        <EntryCard key={id} id={id} item={item} actions={actions} />
      ))
    ) : (
      <p>V tem izboru še ni aktivnosti.</p>
    );
  function choosePeriod(name: string) {
    const month = today.slice(0, 7) + "-01",
      week = monday(today);
    const ranges: Record<string, [string, string]> = {
      Danes: [today, today],
      "Ta teden": [week, today],
      "Prejšnji teden": [shift(week, -7), shift(week, -1)],
      "Ta mesec": [month, today],
      "Prejšnji mesec": [shift(month, 0, -1), shift(month, -1)],
      "Zadnjih 30 dni": [shift(today, -29), today],
      "Zadnjih 90 dni": [shift(today, -89), today],
      Letos: [today.slice(0, 4) + "-01-01", today],
      [everything]: ["2000-01-01", shift(today, 0, 24)],
    };
    if (!ranges[name]) return;
    setFrom(ranges[name][0]);
    setTo(ranges[name][1]);
  }
  function move(n: number) {
    setDate(
      mode == "Mesec"
        ? shift(month, 0, n)
        : shift(date, n * (mode == "Teden" ? 7 : 1)),
    );
  }
  const statistics = page == "statistika";
  const metrics: [typeof Clock, string, string | number][] = [
    [
      BookOpen,
      statistics ? "Aktivnosti" : "Danes",
      statistics ? done.length : done.filter((x) => x.date == today).length,
    ],
    [
      Clock,
      statistics ? "Trajanje" : "Ta teden",
      total(statistics ? done : week) + " min",
    ],
    [Users, "Sodelujoči", new Set(done.map((x) => x.author)).size],
    [
      Heart,
      statistics ? "Aktivni dnevi" : "Počutje",
      statistics ? new Set(done.map((x) => x.date)).size : done[0]?.mood || "–",
    ],
  ];
  const photo = photos.find((v) => v.path == zoom);

  return (
    <>
      {idleWarning && (
        <div className="idle-warning" role="alert">
          Zaradi neaktivnosti boste v manj kot minuti odjavljeni. Neshranjen
          vnos se bo izgubil.
          <button onClick={() => setIdleWarning(false)}>
            Ostani prijavljen
          </button>
        </div>
      )}
      <aside className={menu ? "open" : ""}>
        {logo}
        <nav>
          {pages.map(({ id, title, Icon }) => (
            <button
              key={id}
              className={page == id ? "primary" : ""}
              aria-current={page == id ? "page" : undefined}
              onClick={() => go(id)}
            >
              <Icon />
              {title}
            </button>
          ))}
        </nav>
        <footer>
          {me.name}
          <small>{me.role}</small>
          <button onClick={api.logout}>
            <LogOut />
            Odjava
          </button>
        </footer>
      </aside>
      <main>
        <header>
          <button
            className="mobile"
            aria-label="Meni"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            <Menu />
          </button>
          {child?.avatar && (
            <img
              className="avatar"
              alt=""
              src={"data:image/webp;base64," + child.avatar.toBase64()}
            />
          )}
          <select
            aria-label="Otrok"
            disabled={!child}
            value={selected}
            onChange={(e) => {
              setRanged({});
              setShared({});
              setSelected(e.target.value);
              setOmit([]);
              setPictures(false);
              go("pregled");
            }}
          >
            {!child && <option value="">Brez profila</option>}
            {Object.entries(profiles).map(([k, v]) => (
              <option key={k} value={k}>
                {v.name}
              </option>
            ))}
          </select>
          {api.demo && <small>DEMO</small>}
          {write && child && (
            <Button
              onClick={() =>
                edit(blank("Zapis", page == "koledar" ? date : today))
              }
            >
              <Plus />
              Nov zapis
            </Button>
          )}
        </header>
        <p role="status">{message}</p>
        {page == "pregled" ? (
          <section className="hero">
            <div className="land" />
            <small>
              {new Date().toLocaleDateString("sl-SI", {
                dateStyle: "full",
                timeZone: "Europe/Ljubljana",
              })}
            </small>
            <h1>Živjo, {me.name.split(" ")[0]}!</h1>
            <p>{child?.name} · Pregled napredka</p>
          </section>
        ) : (
          <h1>
            {pages.find((p) => p.id == page)!.title}
            {child ? " · " + child.name : ""}
          </h1>
        )}
        {["dnevnik", "koledar", "galerija", "statistika"].includes(page) && (
          <>
            <div className="filters">
              {!calendar && (
                <>
                  <Select
                    empty="Obdobje"
                    value=""
                    onChange={choosePeriod}
                    options={periods}
                  />
                  <input
                    aria-label="Od"
                    type="date"
                    value={from}
                    onChange={(e) => setFrom(e.target.value)}
                  />
                  <input
                    aria-label="Do"
                    type="date"
                    value={to}
                    onChange={(e) => setTo(e.target.value)}
                  />
                </>
              )}
              <input
                aria-label="Poišči aktivnost"
                placeholder="Poišči aktivnost"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <Select
                empty="Kategorija"
                value={category}
                onChange={setCategory}
                options={allowed.categories.map((c) => ({
                  value: c.id,
                  label: c.name,
                }))}
              />
              <Select
                empty="Oseba"
                value={author}
                onChange={setAuthor}
                options={[
                  ...new Set(entries.map(([, v]) => v.author).filter(Boolean)),
                ]}
              />
              <Select
                empty="Vrsta"
                value={kind}
                onChange={setKind}
                options={["Zapis", "Načrt"]}
              />
              <button onClick={() => setReverse(!reverse)}>
                {reverse ? "Najstarejši" : "Najnovejši"}
              </button>
              {write && page == "koledar" && (
                <button onClick={() => edit(blank("Načrt", date))}>
                  Načrtuj
                </button>
              )}
            </div>
            {search && lo && hi && (
              <p>
                Iskanje zajema {fmt(lo)} – {fmt(hi)}.{" "}
                {!calendar && from > "2000-01-01" && (
                  <button
                    className="inline"
                    onClick={() => choosePeriod(everything)}
                  >
                    Išči v celotnem dnevniku
                  </button>
                )}
              </p>
            )}
          </>
        )}
        {(page == "pregled" || statistics) && (
          <div className="metrics">
            {metrics.map(([Icon, label, value]) => (
              <article key={label}>
                <Icon />
                <small>{label}</small>
                <h2>{value}</h2>
              </article>
            ))}
          </div>
        )}
        {page == "pregled" && (
          <div className="cols">
            <article>
              <h2>
                Zadnji zapisi{" "}
                <button onClick={() => go("dnevnik")}>
                  Vsi <ArrowRight />
                </button>
              </h2>
              {list(rows.filter(([, x]) => x.kind == "Zapis").slice(0, 4))}
            </article>
            <div>
              {recentComments.length > 0 && (
                <article>
                  <h2>Zadnji komentarji</h2>
                  {recentComments.map(([id, x]) => (
                    <div className="comment" key={id}>
                      <small>
                        <b>{x.author}</b> · {items[x.parent].title}
                      </small>
                      <p className="whitespace-pre-line">{x.title}</p>
                    </div>
                  ))}
                </article>
              )}
              <MinutesChart
                title="Ta teden"
                data={weekdays.map((label, i) => {
                  const day = shift(monday(today), i);
                  return {
                    label,
                    minutes: total(week.filter((x) => x.date == day)),
                    highlight: day == today,
                  };
                })}
              />
              <article>
                <h2>Aktivni cilji</h2>
                {list(
                  goals.filter(
                    ([, x]) => !["Arhiviran", "Dosežen"].includes(x.status),
                  ),
                )}
              </article>
            </div>
            <article>
              <h2>Načrtovano</h2>
              {list(
                rows
                  .filter(([, x]) => x.kind == "Načrt" && x.date >= today)
                  .reverse(),
              )}
            </article>
          </div>
        )}
        {page == "koledar" && (
          <article>
            <div className="filters">
              <Select
                label="Pogled"
                value={mode}
                onChange={setMode}
                options={["Mesec", "Teden", "Dan", "Seznam"]}
              />
              {calendar && (
                <>
                  <button aria-label="Nazaj" onClick={() => move(-1)}>
                    <ChevronLeft />
                  </button>
                  <input
                    aria-label="Izbrani dan"
                    type="date"
                    value={date}
                    onChange={(e) => e.target.value && setDate(e.target.value)}
                  />
                  <button aria-label="Naprej" onClick={() => move(1)}>
                    <ChevronRight />
                  </button>
                  <button onClick={() => setDate(today)}>Danes</button>
                </>
              )}
            </div>
            {["Mesec", "Teden"].includes(mode) && (
              <div className="calendar">
                {weekdays.map((day) => (
                  <small key={day}>{day}</small>
                ))}
                {Array.from({ length: mode == "Teden" ? 7 : 42 }, (_, i) => {
                  const day = shift(start, i),
                    found = rows.filter(([, x]) => x.date == day);
                  return (
                    <button
                      key={day}
                      className={date == day ? "primary" : ""}
                      onClick={() => setDate(day)}
                    >
                      {Number(day.slice(-2))}
                      <small>
                        {found.length || ""}{" "}
                        {found.some(([, x]) => x.kind == "Načrt") ? "◆" : ""}
                      </small>
                    </button>
                  );
                })}
              </div>
            )}
          </article>
        )}
        {["dnevnik", "koledar"].includes(page) && (
          <article>
            {calendar ? (
              <>
                <h2>{fmt(date)}</h2>
                {list(rows.filter(([, x]) => x.date == date))}
              </>
            ) : (
              <>
                {list(rows.slice(0, limit))}
                {limit < rows.length && (
                  <button onClick={() => setLimit(limit + 20)}>
                    Prikaži več
                  </button>
                )}
              </>
            )}
          </article>
        )}
        {page == "galerija" && (
          <div className="gallery">
            {photos.length
              ? photos.map((p) => (
                  <article key={p.path}>
                    <ImageView path={p.path} open={() => setZoom(p.path)} />
                    <b>{p.x.title}</b>
                    <small>
                      {fmt(p.x.date)} · {p.x.author}
                    </small>
                    <button
                      onClick={() => {
                        go("dnevnik");
                        setSearch(p.x.title);
                      }}
                    >
                      V dnevnik
                    </button>
                  </article>
                ))
              : "Ni fotografij."}
          </div>
        )}
        {photo && (
          <div className="overlay">
            <article role="dialog" aria-modal="true" aria-label="Fotografija">
              <ImageView path={zoom} open={() => setZoom("")} />
              <p>{photo.x.title}</p>
              {[-1, 1].map((n) => (
                <button
                  key={n}
                  onClick={() =>
                    setZoom(
                      photos[
                        (photos.indexOf(photo) + n + photos.length) %
                          photos.length
                      ].path,
                    )
                  }
                >
                  {n < 0 ? "Nazaj" : "Naprej"}
                </button>
              ))}
              <button onClick={() => setZoom("")}>Zapri</button>
            </article>
          </div>
        )}
        {page == "cilji" && (
          <article>
            {admin && child && (
              <button onClick={() => edit(blank("Cilj"))}>
                <Plus />
                Dodaj cilj
              </button>
            )}
            {list(goals)}
          </article>
        )}
        {statistics && (
          <StatisticsPage
            {...{ admin, from, to, rows, omit, setOmit, pictures, setPictures }}
            {...{ compared, setCompared, categoryName, act, setMessage }}
            path={base}
            goals={list(goals)}
          />
        )}
        {page == "nastavitve" && (
          <SettingsPage
            {...{ me, email, uid, busy, revision, selected, profiles, people }}
            {...{ setPeople, options, setOptions, preferences, setPreferences }}
            {...{ act, setMessage }}
            onProfileDeleted={() => {
              setRanged({});
              setShared({});
              setSelected("");
              setPreferences((old) => ({ ...old, preferred: "" }));
              setCompared(undefined);
            }}
          />
        )}
        {draft && (
          <EntryForm
            key={draft.id}
            initial={draft.item}
            previous={draft.previous}
            goals={goals}
            advanced={preferences.advanced}
            {...{ admin, busy, message }}
            options={allowed}
            viewers={(item) =>
              Object.values(people)
                .filter(
                  (p) =>
                    p.active &&
                    (p.role == "Administrator" ||
                      p.children.includes(selected)) &&
                    canSee(p, item),
                )
                .map((p) => p.name)
            }
            close={() => setDraft(undefined)}
            submit={(item, files) => act(() => submit(draft, item, files))}
          />
        )}
      </main>
    </>
  );
}
