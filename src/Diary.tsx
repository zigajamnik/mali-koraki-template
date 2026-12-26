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
  X,
} from "lucide-react";
import { Bytes } from "firebase/firestore";
import * as api from "./service";
import { describeError, UserError } from "./errors";
import {
  blank,
  categoriesOf,
  withCategories,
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
  type Milestone,
  type Personal,
  type List,
  type Options,
  type Person,
  type Profile,
} from "./model";
import { Button } from "./components/ui/button";
import { Calendar } from "./components/Calendar";
import { EntryCard, type EntryActions } from "./components/EntryCard";
import { EntryForm } from "./components/EntryForm";
import { MinutesChart } from "./components/MinutesChart";
import { findNews, News, type Novelty } from "./components/News";
import { Select } from "./components/Select";
import { Trash } from "./components/Trash";
import { GalleryPage, Lightbox } from "./pages/GalleryPage";
import { GoalList, GoalsPage } from "./pages/GoalsPage";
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
type Draft = { id: string; item: Item; previous?: Item; resumed?: boolean };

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
    write = admin || me.role == "Urednik",
    recorder = me.role == "Izvajalec" && !!me.record,
    viewer = { ...me, email },
    allPhotos = admin || me.photos !== false;
  const [page, setPage] = useState(pageFromUrl),
    [menu, setMenu] = useState(false),
    [message, setMessage] = useState(""),
    [revision, setRevision] = useState(0),
    // Različica podatkov, ki so že prebrani. Obrazci v nastavitvah se osvežijo šele z njo.
    [loaded, setLoaded] = useState(0),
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
    [reverse, setReverse] = useState(false),
    [limit, setLimit] = useState(20);
  const [omit, setOmit] = useState<string[]>([]),
    [pictures, setPictures] = useState(false),
    [compared, setCompared] = useState<Item[]>();
  const [draft, setDraft] = useState<Draft>(),
    [titles, setTitles] = useState<string[]>([]),
    [zoom, setZoom] = useState("");

  const [personal, setPersonal] = useState<Personal>(),
    [news, setNews] = useState<Novelty[]>([]),
    [focus, setFocus] = useState(""),
    [onlyNew, setOnlyNew] = useState(false),
    [undo, setUndo] = useState<{ id: string; title: string }>();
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
    setLimit(20);
    setZoom("");
    setMessage("");
    setFocus("");
    setOnlyNew(false);
    setUndo(undefined);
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
  // Potrditev se umakne sama, napake ostanejo, dokler jih ne zapreš.
  useEffect(() => {
    if (!/^(Končano|Shranjen|Prikaz je|Nastavitve so)/.test(message)) return;
    const timer = setTimeout(() => setMessage(""), 6000);
    return () => clearTimeout(timer);
  }, [message]);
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
        setLoaded(revision);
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
      const stop = api.watchRange(base, viewer, lo, hi, setRanged, fail);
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
      const stop = api.watchShared(base, viewer, setShared, fail);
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
  useEffect(() => setCompared(undefined), [selected, author, category, search]);

  useEffect(() => {
    api
      .loadPersonal(uid)
      .then(setPersonal)
      .catch((reason) => setMessage(describeError(reason)));
  }, []);
  // Pretekle naslove preberemo šele ob odprtju obrazca za zapis.
  const writing = draft?.item.kind == "Zapis";
  useEffect(() => {
    if (!writing || !selected) return;
    let live = true;
    api
      .titles(base, viewer)
      .then((found) => live && setTitles(found))
      .catch(() => {});
    return () => {
      live = false;
      setTitles([]);
    };
  }, [writing, selected]);
  const since =
    personal?.seen?.[selected] ??
    new Date(new Date(today).getTime() - 7 * 864e5).toISOString();
  useEffect(() => {
    setNews([]);
    if (!personal || !selected) return;
    return api.watchNews(
      base,
      viewer,
      since,
      (created, reacted) => setNews(findNews(created, reacted, uid, since)),
      (reason) => setMessage(describeError(reason)),
    );
  }, [selected, !personal, since, api.demo ? revision : 0]);
  useEffect(() => {
    // Neuspelo čiščenje se ponovi ob naslednjem obisku, zato ne moti uporabnika.
    if (admin && Object.keys(profiles).length)
      api.purgeExpired(Object.keys(profiles)).catch(() => {});
  }, [Object.keys(profiles).join()]);
  async function keep(values: Personal) {
    setPersonal((old) => ({ ...old, ...values }));
    try {
      await api.savePersonal(uid, values);
    } catch (reason) {
      setMessage(describeError(reason));
    }
  }
  const seen = personal?.seen ?? {};
  // Novost velja za videno, ko osebi zapis že enkrat pokažemo odprt.
  const unread = news.filter((n) => !(seen[selected + "/" + n.id] >= n.at));
  const markSeen = (id: string) => {
    if (unread.some((n) => n.id == id))
      keep({
        seen: { ...seen, [selected + "/" + id]: new Date().toISOString() },
      });
  };
  const markAll = () =>
    keep({
      seen: {
        ...Object.fromEntries(
          Object.entries(seen).filter(
            ([key]) => !key.startsWith(selected + "/"),
          ),
        ),
        [selected]: new Date().toISOString(),
      },
    });
  const freshness = (id: string) => {
    const mine = unread.filter((n) => n.id == id);
    if (!mine.length) return;
    if (mine.some((n) => n.id == n.key)) return "Novo";
    return mine.some((n) => n.type == "Komentar")
      ? "Nov komentar"
      : "Nov odziv";
  };
  /** Odpre zapis na dnevniku, tudi če ni v trenutno izbranem obdobju. */
  async function openEntry(id: string) {
    markSeen(id);
    try {
      const item =
        items[id] ?? (await api.read<Item | undefined>(base + "/" + id));
      if (!item) {
        setMessage("Zapis je bil medtem izbrisan.");
        return;
      }
      if (item.kind == "Cilj") return go("cilji");
      const recent = shift(today, -29);
      setFrom(item.date < recent ? item.date : recent);
      setTo(item.date > today ? item.date : today);
      go("dnevnik");
      setLimit(1000);
      setFocus(id);
    } catch (reason) {
      setMessage(describeError(reason));
    }
  }
  async function resumeDraft() {
    const saved = personal?.draft;
    if (!saved) return;
    if (!profiles[saved.child]) {
      setMessage("Do otroka iz osnutka nimate več dostopa.");
      return;
    }
    try {
      const path = "children/" + saved.child + "/items/" + saved.id;
      const editing = saved.base !== null;
      const current = editing
        ? await api.read<Item | undefined>(path)
        : undefined;
      const same =
        !!current && (current.updated?.toMillis() ?? 0) == saved.base;
      if (!write && !recorder && !same) {
        setMessage("Zapis se je medtem spremenil. Odprite ga znova.");
        keep({ draft: null });
        return;
      }
      setSelected(saved.child);
      setDraft({
        resumed: true,
        id: same ? saved.id : crypto.randomUUID(),
        previous: same ? current : undefined,
        item: {
          ...blank("Zapis"),
          ...(same ? current : {}),
          ...saved.item,
          ...(!same && { photos: [], gain: undefined }),
        },
      });
      setMessage(
        editing && !same
          ? "Zapis se je medtem spremenil, zato bo osnutek shranjen kot nov vnos."
          : "",
      );
    } catch (reason) {
      setMessage(describeError(reason));
    }
  }
  function autosave({ id, previous }: Draft, item: Item) {
    const { history: _, reactions: __, updated: ___, ...rest } = item;
    keep({
      draft: {
        child: selected,
        id,
        base: previous ? (previous.updated?.toMillis() ?? 0) : null,
        item: JSON.parse(JSON.stringify(rest)),
      },
    });
  }
  async function act(task: () => Promise<unknown>, done = "Končano") {
    if (busy) return;
    setBusy(true);
    setMessage("Obdelujem …");
    try {
      await task();
      setMessage(done);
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
  const categoryName = (id: string) =>
    options.categories.find((c) => c.id == id)?.name ?? id;
  const owns = (x: Item) =>
    admin ||
    (x.uid == uid && (write ? x.kind != "Cilj" : x.kind == "Komentar"));
  const seesPhotos = (x: Item) =>
    allPhotos || x.uid == uid || x.assignee == email;
  /** Izvajalčev lasten zapis, ki ga lahko popravi. */
  const fills = (x?: Item) =>
    !admin && !!x && x.assignee == email && x.kind == "Zapis";
  function edit(item: Item, id = "") {
    setMessage("");
    const parent = item.kind == "Komentar" ? items[item.parent] : undefined;
    // O vidnosti odloča administrator. Drugi zapisi sledijo nastavitvam oseb.
    const audience =
      parent || id ? ((parent ?? item).audience ?? "Družina") : "Vsi";
    const chosen = categoriesOf(parent ?? item);
    // Kategorije izbere oseba sama; vnaprej je označena le, če je na voljo ena.
    const choices = (recorder ? options : allowed).categories.filter(
      (c) => c.active,
    );
    setDraft({
      id: id || crypto.randomUUID(),
      previous: id ? items[id] : undefined,
      item: {
        ...item,
        // Komentar pod zapisom vidi tudi oseba, na katero je zapis vezan.
        ...(parent && { assignee: parent.assignee ?? "" }),
        audience,
        ...(parent
          ? {
              category: parent.category,
              ...(parent.categories && { categories: parent.categories }),
            }
          : withCategories(
              chosen.length
                ? chosen
                : choices.length == 1
                  ? [choices[0].id]
                  : [],
            )),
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
      uid: fills(previous) ? uid : previous?.uid || uid,
      author: fills(previous) ? me.name : previous?.author || me.name,
      created: previous?.created || new Date().toISOString(),
      history: previous ? revise(previous, uid, me.name) : [],
      photos: [...item.photos],
    };
    // Napredek cilja spreminjajo samo povezani zapisi, ne obrazec cilja.
    if (next.kind == "Cilj") next.progress = previous?.progress ?? 0;
    // Napredek prispeva samo opravljen zapis, povezan s ciljem.
    if (next.kind != "Zapis" || !next.parent) delete next.gain;
    if (next.milestones)
      next.milestones = Object.fromEntries(
        Object.entries(next.milestones).filter(([, m]) => m.title.trim()),
      );
    if (!next.title) throw new UserError("Vpišite besedilo.");
    if (next.kind != "Komentar" && !categoriesOf(next).length)
      throw new UserError("Izberite vsaj eno kategorijo.");
    if (
      !admin &&
      next.kind == "Zapis" &&
      next.date != previous?.date &&
      next.date < shift(today, -1)
    )
      throw new UserError("Vpisujete lahko za včeraj, danes in naprej.");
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
    // Izvajalčev zapis je vezan nanj, da ga vidi in lahko popravi.
    if (recorder && !previous && next.kind == "Zapis") {
      next.assignee = email;
      next.audience = "Vsi";
    }
    // Komentarji morajo ostati vidni istim osebam kot zapis.
    const labels: api.Labels = {};
    const audienceChanged = previous?.audience != next.audience;
    const assigneeChanged = (previous?.assignee ?? "") != (next.assignee ?? "");
    if (
      previous &&
      (audienceChanged ||
        assigneeChanged ||
        String(categoriesOf(previous)) != String(categoriesOf(next)))
    )
      for (const [key, v] of Object.entries(items))
        if (v.kind == "Komentar" && v.parent == id)
          labels[base + "/" + key] = {
            category: next.category,
            ...(next.categories && { categories: next.categories }),
            assignee: next.assignee ?? "",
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
  const goalIds = () => goals.map(([k]) => k);
  function remove(id: string, item: Item) {
    const lost = goals.some(([k]) => k == item.parent) && item.gain;
    const note = lost ? " Cilju se odšteje " + lost + " %." : "";
    if (!confirm("Premaknem »" + item.title + "« v koš?" + note)) return;
    act(async () => {
      await api.trashItem(base + "/" + id, uid, me.name, goalIds());
      setUndo({ id, title: item.title });
    });
  }
  const restore = (id: string) =>
    act(async () => {
      await api.restoreItem(base + "/" + id, goalIds());
      setUndo(undefined);
    });
  async function tick(goal: string, id: string, milestone: Milestone) {
    try {
      await api.tick(base + "/" + goal, id, milestone);
      if (api.demo) setRevision((n) => n + 1);
    } catch (reason) {
      setMessage(describeError(reason));
    }
  }
  async function react(id: string, emoji?: string) {
    const reaction = emoji
      ? { emoji, name: me.name, at: new Date().toISOString() }
      : undefined;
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
      x.kind == "Zapis" &&
      (!category || categoriesOf(x).includes(category)) &&
      (!author || x.author == author) &&
      [x.title, x.details, x.notes, x.response, x.good, x.hard, x.next]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const done = rows
    .filter(([k]) => !(page == "statistika" && omit.includes(k)))
    .map(([, x]) => x);
  const week = done.filter((x) => x.date >= monday(today) && x.date <= today);
  const photos = rows.flatMap(([k, x]) =>
    (seesPhotos(x) ? x.photos : []).map((p) => ({
      id: k,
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
    name: me.name,
    comment: me.role != "Izvajalec",
    fill: (id, item) => edit(item, id),
    fills,
    write,
    fresh: freshness,
    seen: markSeen,
    since,
    items,
    category: findCategory,
    categoryName,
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
        <EntryCard
          key={id}
          id={id}
          item={item}
          focused={focus == id}
          actions={actions}
        />
      ))
    ) : (
      <p>V tem izboru še ni aktivnosti.</p>
    );
  const shownDiary = onlyNew ? rows.filter(([id]) => freshness(id)) : rows;
  const byDay = (entries: [string, Item][]) => {
    const days: [string, [string, Item][]][] = [];
    for (const entry of entries) {
      const last = days[days.length - 1];
      if (last && last[0] == entry[1].date) last[1].push(entry);
      else days.push([entry[1].date, [entry]]);
    }
    return days;
  };
  const dayName = (day: string) =>
    day == today
      ? "Danes"
      : day == shift(today, -1)
        ? "Včeraj"
        : new Date(day + "T12:00:00").toLocaleDateString("sl-SI", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          });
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
          Zaradi neaktivnosti boste v manj kot minuti odjavljeni. Besedilo je
          shranjeno kot osnutek, izbrane fotografije pa se izgubijo.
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
              {id == "pregled" && unread.length > 0 && (
                <span className="count" aria-label={unread.length + " novosti"}>
                  {unread.length}
                </span>
              )}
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
          <small className="version">Različica {__APP_VERSION__}</small>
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
            {news.length > 0 && <span className="dot" />}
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
          {(write || recorder) && child && (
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
        <p role="status" className="status" onClick={() => setMessage("")}>
          {message}
        </p>
        {personal?.draft && !draft && (
          <article className="banner">
            <span>
              Imaš neshranjen osnutek
              {personal.draft.item.title && (
                <b> »{personal.draft.item.title}«</b>
              )}
            </span>
            <button className="primary" onClick={resumeDraft}>
              Nadaljuj
            </button>
            <button
              onClick={() => {
                if (confirm("Zavržem osnutek?")) keep({ draft: null });
              }}
            >
              Zavrzi
            </button>
          </article>
        )}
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
              <button onClick={() => setReverse(!reverse)}>
                {reverse ? "Najstarejši" : "Najnovejši"}
              </button>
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
          <News news={unread} open={openEntry} clear={markAll} />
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
              {list(rows.slice(0, 4))}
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
                <GoalList
                  goals={goals.filter(
                    ([, x]) => !["Arhiviran", "Dosežen"].includes(x.status),
                  )}
                  open={() => go("cilji")}
                />
              </article>
            </div>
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
              <Calendar
                start={start}
                week={mode == "Teden"}
                month={month.slice(0, 7)}
                selected={date}
                rows={rows}
                category={findCategory}
                select={setDate}
                open={(day, id) => {
                  setDate(day);
                  setFocus(id);
                }}
              />
            )}
          </article>
        )}
        {page == "koledar" && (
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
        {page == "dnevnik" && (
          <section className="diary">
            {(unread.length > 0 || onlyNew) && (
              <div className="unread">
                <b>Nepregledano: {unread.length}</b>
                <button
                  aria-pressed={onlyNew}
                  onClick={() => setOnlyNew(!onlyNew)}
                >
                  Samo novo
                </button>
                <button
                  onClick={() => {
                    setOnlyNew(false);
                    markAll();
                  }}
                >
                  Označi vse kot videno
                </button>
              </div>
            )}
            {!shownDiary.length && <p>V tem izboru še ni aktivnosti.</p>}
            {byDay(shownDiary.slice(0, limit)).map(([day, entries]) => (
              <div key={day}>
                <h3>{dayName(day)}</h3>
                {list(entries)}
              </div>
            ))}
            {limit < shownDiary.length && (
              <button onClick={() => setLimit(limit + 20)}>Prikaži več</button>
            )}
          </section>
        )}
        {page == "dnevnik" && child && me.role != "Izvajalec" && (
          <Trash child={selected} {...{ uid, admin, revision, restore, act }} />
        )}
        {page == "galerija" && <GalleryPage photos={photos} zoom={setZoom} />}
        {photo && (
          <Lightbox
            {...{ photos, photo }}
            zoom={setZoom}
            open={(id) => openEntry(id)}
          />
        )}
        {page == "cilji" && (
          <GoalsPage
            goals={goals}
            actions={{
              ...actions,
              add: admin && child ? () => edit(blank("Cilj")) : undefined,
              tick,
              linked: (goal) => api.linkedTo(base, viewer, goal),
            }}
          />
        )}
        {undo && (
          <div className="toast" role="status">
            »{undo.title}« je v košu.
            <button onClick={() => restore(undo.id)}>Razveljavi</button>
            <button aria-label="Skrij" onClick={() => setUndo(undefined)}>
              <X />
            </button>
          </div>
        )}
        {statistics && (
          <StatisticsPage
            {...{ admin, from, to, rows, omit, setOmit, pictures, setPictures }}
            {...{ compared, setCompared, categoryName, act, setMessage }}
            path={base}
            child={child?.name ?? ""}
            goals={<GoalList goals={goals} open={() => go("cilji")} />}
            goalRows={goals}
            categories={allowed.categories}
          />
        )}
        {page == "nastavitve" && (
          <SettingsPage
            {...{ me, email, uid, busy, selected, profiles, people }}
            revision={loaded}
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
            advanced={me.advanced ?? preferences.advanced}
            {...{ admin, busy, message }}
            locked={fills(draft.previous)}
            titles={titles}
            guests={Object.entries(people)
              .filter(
                ([, p]) =>
                  p.active &&
                  p.role == "Izvajalec" &&
                  p.children.includes(selected),
              )
              .map(([value, p]) => ({ value, label: p.name }))}
            options={recorder ? options : allowed}
            viewers={(item) =>
              Object.entries(people)
                .filter(
                  ([address, p]) =>
                    p.active &&
                    (p.role == "Administrator" ||
                      p.children.includes(selected)) &&
                    canSee(address, p, item),
                )
                .map(([, p]) => p.name)
            }
            resumed={draft.resumed}
            templates={personal?.templates ?? []}
            setTemplates={(templates) => keep({ templates })}
            autosave={(item) => autosave(draft, item)}
            close={() => {
              setDraft(undefined);
              if (personal?.draft?.id == draft.id) keep({ draft: null });
            }}
            submit={(item, files) =>
              act(async () => {
                await submit(draft, item, files);
                if (personal?.draft) await keep({ draft: null });
              })
            }
          />
        )}
      </main>
    </>
  );
}
