import { Button } from "./components/ui/button";
import React, { useState as state, useEffect as effect } from "react";
import { createRoot } from "react-dom/client";
import {
  Sprout,
  House,
  BookOpen,
  CalendarDays,
  Images,
  Target,
  ChartColumn,
  Settings,
  LogOut,
  Plus,
  Clock,
  Users,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  ArrowRight,
  Heart,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from "recharts";
import { Bytes } from "firebase/firestore";
import * as api from "./service";
import {
  blank,
  iso,
  fmt,
  shift,
  monday,
  total,
  moods,
  defaults,
  compress,
  type Person,
  type Item,
  type Profile,
  type List,
  type Options,
} from "./model";
import "./style.css";
const pages = [
  "Pregled",
  "Dnevnik",
  "Koledar",
  "Galerija",
  "Cilji",
  "Statistika",
  "Nastavitve",
];
const icons = [
  House,
  BookOpen,
  CalendarDays,
  Images,
  Target,
  ChartColumn,
  Settings,
];
const logo = (
  <strong>
    <Sprout />
    Mali koraki
  </strong>
);
const id = () => crypto.randomUUID();
const error = "Operacija ni uspela. Preverite vnos, dovoljenja in povezavo.";
function App() {
  const [checking, setChecking] = state(!api.demo && api.ready),
    [session, S] = state<{ email: string; uid: string }>(),
    [person, P] = state<Person>(),
    [msg, M] = state("");
  effect(() => {
    if (!api.demo && api.ready)
      api
        .restoreSession()
        .then(S)
        .catch(() => M(error))
        .finally(() => setChecking(false));
  }, []);
  effect(() => {
    if (session)
      return api.observe(session.email, (p) => {
        P(p?.active ? p : undefined);
        M(
          p?.active
            ? ""
            : "Dostop do aplikacije je omogočen samo povabljenim uporabnikom. Obrnite se na administratorja.",
        );
      });
  }, [session]);
  return session && person ? (
    <Home key={JSON.stringify(person)} me={person} {...session} />
  ) : (
    <center>
      <article>
        {logo}
        <div className="land" />
        <h1>Vsak korak šteje.</h1>
        <p>
          Skupaj spremljajmo napredek, od prvih poskusov do velikih dosežkov.
        </p>
        {api.demo && (
          <p>
            <b>Demonstracija</b> · Uporabljajte samo izmišljene podatke.
            Spremembe se ob osvežitvi izbrišejo.
          </p>
        )}
        {checking || (session && !msg) ? (
          <p>Preverjam prijavo …</p>
        ) : api.ready ? (
          <button
            className="primary"
            onClick={() =>
              api
                .login()
                .then((s) => {
                  M("");
                  P(undefined);
                  S(s);
                })
                .catch(() => M(error))
            }
          >
            {api.demo ? "Odpri demonstracijo" : "Prijava z Googlom"}{" "}
            <ArrowRight />
          </button>
        ) : (
          <p>Manjka nastavitev Firebase.</p>
        )}
        <p role="alert">{msg}</p>
        {session && <button onClick={api.logout}>Odjava</button>}
      </article>
    </center>
  );
}
function ImageView({ path, open }: { path: string; open: () => void }) {
  const [src, S] = state(""),
    ref = React.useRef<HTMLButtonElement>(null);
  effect(() => {
    let alive = true,
      url = "";
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        io.disconnect();
        api
          .read<{ data: Bytes }>(path)
          .then((v) => {
            if (alive) {
              url = URL.createObjectURL(
                new Blob([v.data.toUint8Array().slice().buffer], {
                  type: "image/webp",
                }),
              );
              S(url);
            }
          })
          .catch(() => S("!"));
      }
    });
    io.observe(ref.current!);
    return () => {
      alive = false;
      io.disconnect();
      URL.revokeObjectURL(url);
    };
  }, [path]);
  return (
    <button ref={ref} onClick={open}>
      {src && src != "!" ? (
        <img src={src} alt="Fotografija aktivnosti" />
      ) : src ? (
        "Slika ni na voljo"
      ) : (
        "Nalaganje …"
      )}
    </button>
  );
}
function ReportPhoto({ path }: { path: string }) {
  const [src, set] = state("");
  effect(() => {
    let active = true;
    api
      .read<{ data: Bytes }>(path)
      .then((v) => {
        if (active) set("data:image/webp;base64," + v.data.toBase64());
      })
      .catch(() => set("error"));
    return () => {
      active = false;
    };
  }, [path]);
  return src && src != "error" ? (
    <img src={src} alt="Priloga zapisa" />
  ) : (
    <span role="status">{src ? "Napaka slike" : "Nalaganje slike …"}</span>
  );
}
function Invitation({
  address,
  close,
}: {
  address: string;
  close: () => void;
}) {
  const subject = "Vabilo v Mali koraki";
  const body = [
    "Pozdravljeni,",
    "",
    "vabim vas v skupni dnevnik Mali koraki.",
    "",
    new URL("./", window.location.href).href,
    "",
    "Kliknite »Prijava z Googlom« in izberite račun, na katerega ste prejeli to vabilo.",
    "Če vabila niste pričakovali, ga lahko prezrete.",
    "",
    "Lep pozdrav",
  ].join("\r\n");
  const link =
    "mailto:" +
    encodeURIComponent(address).replace("%40", "@") +
    "?subject=" +
    encodeURIComponent(subject) +
    "&body=" +
    encodeURIComponent(body);
  return (
    <div className="overlay">
      <article role="dialog" aria-modal="true" aria-label="Vabilo">
        <h2>
          Vabilo
          <button aria-label="Zapri" onClick={close}>
            <X />
          </button>
        </h2>
        <p>Za · {address}</p>
        <p>
          <b>{subject}</b>
        </p>
        <p className="whitespace-pre-line">{body}</p>
        <a
          className="inline-block rounded-xl bg-[#245742] px-4 py-3 text-white"
          href={link}
        >
          Odpri v e-pošti
        </a>
        <p>
          Pošiljanje potrdi v e-poštnem programu. Če se ne odpre, lahko besedilo
          zgoraj kopiraš.
        </p>
      </article>
    </div>
  );
}
function Home({ me, email, uid }: { me: Person; email: string; uid: string }) {
  const today = iso(),
    admin = me.role == "Administrator",
    write = me.role != "Bralec";
  const [omit, setOmit] = state<string[]>([]),
    [pictures, setPictures] = state(false);
  const [invite, setInvite] = state("");
  const [password, Pass] = state(""),
    [page, G] = state(0),
    [menu, U] = state(false),
    [kids, K] = state<List<Profile>>({}),
    [kid, C] = state(""),
    [people, H] = state<List<Person>>({}),
    [opts, O] = state<Options>(defaults),
    [items, I] = state<List<Item>>({}),
    [msg, M] = state(""),
    [rev, R] = state(0),
    [busy, B] = state(false);
  const [compare, Compare] = state<Item[]>(),
    [date, D] = state(today),
    [mode, V] = state("Mesec"),
    [from, F] = state(shift(today, -29)),
    [to, T] = state(today),
    [q, Q] = state(""),
    [cat, A] = state(""),
    [author, L] = state(""),
    [kind, Y] = state(""),
    [reverse, Z] = state(false);
  const [draft, E] = state<Item>(),
    [key, J] = state(""),
    [files, W] = state<File[]>([]),
    [zoom, P] = state(""),
    [theme, N] = state("Sistem"),
    [advanced, Adv] = state(false),
    [idle, setIdle] = state(api.demo ? "30" : api.initialIdle()),
    [preferred, setPreferred] = state(""),
    [usage, Size] = state<List<Record<string, any>>>(),
    [limit, Show] = state(20);
  const child = kids[kid],
    base = "children/" + kid + "/items",
    month = date.slice(0, 7) + "-01",
    start =
      mode == "Mesec" ? monday(month) : mode == "Teden" ? monday(date) : date;
  const [lo, hi] =
    page == 0
      ? [shift(today, -30), shift(today, 31)]
      : page == 2 && mode != "Seznam"
        ? [start, shift(start, mode == "Mesec" ? 41 : mode == "Teden" ? 6 : 0)]
        : [from, to];
  effect(() => {
    document.documentElement.dataset.theme =
      theme == "Sistem"
        ? matchMedia("(prefers-color-scheme:dark)").matches
          ? "Temna"
          : "Svetla"
        : theme;
  }, [theme]);
  effect(() => {
    let timer: number;
    api.rememberIdle(idle);
    const duration = Number(idle) * 60000;
    function schedule() {
      clearTimeout(timer);
      const left = api.demo
        ? duration
        : duration - (Date.now() - api.activity());
      if (!(left > 0)) {
        void api.logout();
        return;
      }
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
      document.removeEventListener("visibilitychange", schedule);
      window.removeEventListener("pointerdown", reset);
      window.removeEventListener("keydown", reset);
    };
  }, [idle]);
  effect(() => {
    let live = true;
    Promise.all([
      admin
        ? api.list<Profile>("children")
        : Promise.all(
            me.children.map(async (k) => [
              k,
              await api.read<Profile>("children/" + k),
            ]),
          ).then(Object.fromEntries),
      api.read<Options>("settings/main"),
      admin ? api.list<Person>("allowedUsers") : {},
      rev === 0 ? api.read<api.Preferences>("preferences/" + uid) : undefined,
    ])
      .then(([a, b, c, prefs]) => {
        if (live) {
          if (prefs) {
            N(prefs.theme);
            V(prefs.mode);
            Adv(prefs.advanced);
            setIdle(prefs.idle);
            setPreferred(prefs.preferred);
            if (a[prefs.preferred]) C(prefs.preferred);
          }
          K(a);
          C((old) => (a[old] ? old : Object.keys(a)[0] || ""));
          O(b || defaults);
          H(c);
          if (!Object.keys(a).length) G(6);
        }
      })
      .catch(() => M(error));
    return () => {
      live = false;
    };
  }, [rev]);
  effect(() => {
    let live = true;
    I({});
    if (kid && !api.demo && lo && hi && lo <= hi)
      return api.watchItems(base, lo, hi, I, () => {
        I({});
        M(error);
      });
    if (kid && lo && hi && lo <= hi)
      Promise.all([
        api.list<Item>(base, [lo, hi]),
        api.list<Item>(base, undefined, "Cilj"),
      ])
        .then(([a, b]) => {
          if (live)
            I({
              ...a,
              ...Object.fromEntries(
                Object.entries(b).filter(([, v]) => v.kind == "Cilj"),
              ),
            });
        })
        .catch(() => M(error));
    return () => {
      live = false;
    };
  }, [kid, lo, hi, api.demo ? rev : 0]);
  async function act(fn: () => Promise<unknown>) {
    if (busy) return;
    B(true);
    M("Obdelujem …");
    try {
      await fn();
      Pass("");
      M("Končano");
      R((n) => n + 1);
      E(undefined);
      Size(undefined);
    } catch {
      M(error);
    } finally {
      B(false);
    }
  }
  function save(k: string, v: object) {
    return act(() => api.save({ [k]: v }));
  }
  function go(n: number) {
    G(n);
    U(false);
    Q("");
    L("");
    A("");
    Y("");
    Show(20);
    M("");
  }
  function edit(x: Item, k = "") {
    J(k);
    E({
      ...x,
      category: x.category || opts.categories.find((c) => c.active)?.name || "",
    });
    W([]);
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
      (!cat || x.category == cat) &&
      (!author || x.author == author) &&
      [x.title, x.details, x.notes]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  const reportRows = rows.filter(
    ([k, x]) => x.kind == "Zapis" && !omit.includes(k),
  );
  const done = (page === 5 ? reportRows : rows)
      .map(([, x]) => x)
      .filter((x) => x.kind == "Zapis"),
    week = done.filter((x) => x.date >= monday(today) && x.date <= today);
  const photos = rows.flatMap(([k, x]) =>
    x.photos.map((p) => ({ k, x, path: base + "/" + k + "/images/" + p.id })),
  );
  const own = (x: Item) => admin || (write && x.uid == uid && x.kind != "Cilj");
  async function submit(x: Item) {
    const k = key || id(),
      path = base + "/" + k,
      old = items[k],
      changes: api.Changes = {};
    const updated = {
      ...x,
      title: x.title.trim(),
      uid: old?.uid || uid,
      author: old?.author || me.name,
      created: old?.created || new Date().toISOString(),
      history: old
        ? [
            ...old.history,
            new Date().toLocaleString("sl-SI", {
              timeZone: "Europe/Ljubljana",
            }) +
              " · " +
              old.title +
              " · " +
              old.progress +
              " % · " +
              old.details,
          ]
        : [],
      photos: [...x.photos],
    };
    if (!updated.title || files.length + updated.photos.length > 5)
      throw Error();
    for (const file of files) {
      const { meta, data } = await compress(file, opts.max, me.name);
      updated.photos.push(meta);
      changes[path + "/images/" + meta.id] = {
        data: Bytes.fromUint8Array(data),
      };
    }
    for (const p of old?.photos || [])
      if (!updated.photos.some((a) => a.id == p.id))
        changes[path + "/images/" + p.id] = null;
    changes[path] = updated;
    await api.save(changes);
  }
  function remove(k: string, x: Item) {
    if (confirm("Izbrišem »" + x.title + "«?"))
      act(async () => {
        const changes: api.Changes = { [base + "/" + k]: null };
        for (const p of x.photos)
          changes[base + "/" + k + "/images/" + p.id] = null;
        for (const [i, v] of entries)
          if (v.kind == "Komentar" && v.parent == k) {
            if (!own(v)) throw Error();
            changes[base + "/" + i] = null;
          }
        await api.save(changes);
      });
  }
  function select(
    label: string,
    value: string,
    set: (s: string) => void,
    values: string[],
  ) {
    return (
      <select
        aria-label={label}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        {label && <option value="">{label}</option>}
        {values.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    );
  }
  function field(k: keyof Item, label: string, type = "text") {
    return (
      <label key={k}>
        {label}
        <input
          required={["title", "date"].includes(k)}
          type={type}
          min={type == "number" ? 0 : undefined}
          max={k == "progress" ? 100 : undefined}
          value={String(draft![k])}
          onChange={(e) =>
            E({
              ...draft!,
              [k]: type == "number" ? Number(e.target.value) : e.target.value,
            })
          }
        />
      </label>
    );
  }
  function card([k, x]: [string, Item]) {
    const c = opts.categories.find((c) => c.name == x.category);
    return (
      <details key={k}>
        <summary>
          <i
            style={{
              background: (c?.color || "#52967b") + "28",
              color: c?.color,
            }}
          >
            {c?.icon || "✦"}
          </i>
          <span>
            <b>{x.title}</b>
            <small>
              {x.category} · {x.author} {x.kind == "Načrt" ? " · Načrt" : ""}
            </small>
          </span>
          {x.kind == "Cilj" ? (
            <span>
              <progress value={x.progress} max={100} />
              {x.progress} %
            </span>
          ) : (
            <small>
              {x.date == today ? "Danes" : fmt(x.date)} {x.time}
              <br />
              {x.minutes || "–"} min
            </small>
          )}
        </summary>
        <p>{x.details}</p>
        <p>
          {x.kind == "Cilj" ? x.status + " " + x.end : x.mood}{" "}
          {items[x.parent]?.title}
        </p>
        {[
          ["Opažanja", x.notes],
          ["Odziv", x.response],
          ["Uspehi", x.good],
          ["Izzivi", x.hard],
          ["Naslednjič", x.next],
        ].map(
          ([l, v]) =>
            v && (
              <p key={l}>
                {l} · {v}
              </p>
            ),
        )}
        {photos
          .filter((p) => p.k == k)
          .map((p) => (
            <ImageView key={p.path} path={p.path} open={() => P(p.path)} />
          ))}
        <div className="flex flex-wrap gap-2">
          {own(x) && (
            <>
              <button onClick={() => edit(x, k)}>Uredi</button>
              <button onClick={() => remove(k, x)}>Izbriši</button>
              {x.kind == "Načrt" && (
                <button onClick={() => edit({ ...x, kind: "Zapis" }, k)}>
                  Opravljeno
                </button>
              )}
            </>
          )}
          {write && x.kind != "Cilj" && (
            <>
              <button onClick={() => edit({ ...x, date: today, photos: [] })}>
                Podvoji
              </button>
              <button
                onClick={() =>
                  edit({ ...blank("Komentar", x.date), parent: k })
                }
              >
                Komentiraj
              </button>
            </>
          )}
        </div>
        {entries
          .filter(([, v]) => v.parent == k)
          .map(([i, v]) =>
            v.kind == "Komentar" ? (
              <p key={i}>
                {v.author} · {v.title}{" "}
                {own(v) && (
                  <>
                    <button onClick={() => edit(v, i)}>Uredi</button>
                    <button onClick={() => remove(i, v)}>Izbriši</button>
                  </>
                )}
              </p>
            ) : (
              <p key={i}>
                {fmt(v.date)} · {v.title} {v.notes} {v.next}
              </p>
            ),
          )}
        {x.history.length > 0 && (
          <details>
            <summary>Zgodovina</summary>
            {x.history.map((s, i) => (
              <p key={i}>{s}</p>
            ))}
          </details>
        )}
      </details>
    );
  }
  const list = (a: [string, Item][]) =>
    a.length ? a.map(card) : <p>V tem izboru še ni aktivnosti.</p>;
  const data = Array.from({ length: 7 }, (_, i) => {
    const d = shift(monday(today), i);
    return {
      dan: ["Pon", "Tor", "Sre", "Čet", "Pet", "Sob", "Ned"][i],
      minute: total(week.filter((x) => x.date == d)),
      d,
    };
  });
  const group = (key: "category" | "author" | "mood" | "date") =>
    Array.from(new Set(done.map((x) => x[key])))
      .sort()
      .map((v) => {
        const a = done.filter((x) => x[key] == v);
        return {
          d: v,
          dan: key == "date" ? fmt(v) : v,
          minute: total(a),
          število: a.length,
        };
      });
  const chart = (stats = false) => (
    <article>
      <h2>
        {stats ? "Trajanje po kategorijah" : "Ta teden"} <small>min</small>
      </h2>
      <ResponsiveContainer width="100%" height={210}>
        <BarChart data={stats ? group("category") : data}>
          <CartesianGrid vertical={false} strokeDasharray="4 5" />
          <XAxis
            dataKey="dan"
            tickLine={false}
            axisLine={false}
            fontSize={12}
          />
          <Tooltip />
          <Bar dataKey="minute" radius={[7, 7, 0, 0]} maxBarSize={38}>
            {(stats ? group("category") : data).map((v, i) => (
              <Cell
                key={i}
                fill={!stats && data[i].d == today ? "#245742" : "#a8bfa5"}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </article>
  );
  const periods = [
    "Danes",
    "Ta teden",
    "Prejšnji teden",
    "Ta mesec",
    "Prejšnji mesec",
    "Zadnjih 30 dni",
    "Zadnjih 90 dni",
    "Letos",
  ];
  function period(s: string) {
    const m = today.slice(0, 7) + "-01",
      w = monday(today),
      i = periods.indexOf(s);
    if (i < 0) return;
    F(
      [
        today,
        w,
        shift(w, -7),
        m,
        shift(m, 0, -1),
        shift(today, -29),
        shift(today, -89),
        today.slice(0, 4) + "-01-01",
      ][i],
    );
    T(i == 2 ? shift(w, -1) : i == 4 ? shift(m, -1) : today);
  }
  const stats = page == 5;
  effect(() => Compare(undefined), [kid, author, cat, q, kind]);

  const metrics = (
    <div className="metrics">
      {[
        stats ? done.length : done.filter((x) => x.date == today).length,
        total(stats ? done : week) + " min",
        new Set(done.map((x) => x.author)).size,
        stats ? new Set(done.map((x) => x.date)).size : done[0]?.mood || "–",
      ].map((v, i) => {
        const Icon = [BookOpen, Clock, Users, Heart][i];
        return (
          <article key={i}>
            <Icon />
            <small>
              {
                [
                  stats ? "Aktivnosti" : "Danes",
                  stats ? "Trajanje" : "Ta teden",
                  "Sodelujoči",
                  stats ? "Aktivni dnevi" : "Počutje",
                ][i]
              }
            </small>
            <h2>{v}</h2>
          </article>
        );
      })}
    </div>
  );

  const photo = photos.find((v) => v.path == zoom);
  function move(n: number) {
    D(
      mode == "Mesec"
        ? shift(month, 0, n)
        : shift(date, n * (mode == "Teden" ? 7 : 1)),
    );
  }
  return (
    <>
      <aside className={menu ? "open" : ""}>
        {logo}
        <nav>
          {pages.map((v, i) => {
            const Icon = icons[i];
            return (
              <button
                key={i}
                className={page == i ? "primary" : ""}
                onClick={() => go(i)}
              >
                <Icon />
                {v}
              </button>
            );
          })}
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
          <button className="mobile" onClick={() => U(!menu)}>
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
            value={kid}
            onChange={(e) => {
              I({});
              C(e.target.value);
              setOmit([]);
              setPictures(false);
              go(0);
            }}
          >
            {!child && <option value="">Brez profila</option>}
            {Object.entries(kids).map(([k, v]) => (
              <option key={k} value={k}>
                {v.name}
              </option>
            ))}
          </select>
          {api.demo && <small>DEMO</small>}
          {write && child && (
            <Button
              onClick={() => edit(blank("Zapis", page == 2 ? date : today))}
            >
              <Plus />
              Nov zapis
            </Button>
          )}
        </header>
        <p role="status">{msg}</p>
        {page == 0 ? (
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
            {pages[page]}
            {child ? " · " + child.name : ""}
          </h1>
        )}
        {[1, 2, 3, 5].includes(page) && (
          <div className="filters">
            {(page != 2 || mode == "Seznam") && (
              <>
                {select("Obdobje", "", period, periods)}
                <input
                  aria-label="Od"
                  type="date"
                  value={from}
                  onChange={(e) => F(e.target.value)}
                />
                <input
                  aria-label="Do"
                  type="date"
                  value={to}
                  onChange={(e) => T(e.target.value)}
                />
              </>
            )}
            <input
              placeholder="Poišči aktivnost"
              value={q}
              onChange={(e) => Q(e.target.value)}
            />
            {select(
              "Kategorija",
              cat,
              A,
              opts.categories.map((c) => c.name),
            )}
            {select("Oseba", author, L, [
              ...new Set(entries.map(([, v]) => v.author).filter(Boolean)),
            ])}
            {select("Vrsta", kind, Y, ["Zapis", "Načrt"])}
            <button onClick={() => Z(!reverse)}>
              {reverse ? "Najstarejši" : "Najnovejši"}
            </button>
            {write && page == 2 && (
              <button onClick={() => edit(blank("Načrt", date))}>
                Načrtuj
              </button>
            )}
          </div>
        )}
        {(page == 0 || stats) && metrics}
        {!page && (
          <div className="cols">
            <article>
              <h2>
                Zadnji zapisi{" "}
                <button onClick={() => go(1)}>
                  Vsi <ArrowRight />
                </button>
              </h2>
              {list(rows.filter(([, x]) => x.kind == "Zapis").slice(0, 4))}
            </article>
            <div>
              {chart()}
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
        {page == 2 && (
          <article>
            <div className="filters">
              {select("", mode, V, ["Mesec", "Teden", "Dan", "Seznam"])}
              {mode != "Seznam" && (
                <>
                  <button aria-label="Nazaj" onClick={() => move(-1)}>
                    <ChevronLeft />
                  </button>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => e.target.value && D(e.target.value)}
                  />
                  <button aria-label="Naprej" onClick={() => move(1)}>
                    <ChevronRight />
                  </button>
                  <button onClick={() => D(today)}>Danes</button>
                </>
              )}
            </div>
            {["Mesec", "Teden"].includes(mode) && (
              <div className="calendar">
                {data.map((v) => (
                  <small key={v.d}>{v.dan}</small>
                ))}
                {Array.from({ length: mode == "Teden" ? 7 : 42 }, (_, i) => {
                  const d = shift(start, i),
                    a = rows.filter(([, x]) => x.date == d);
                  return (
                    <button
                      key={d}
                      className={date == d ? "primary" : ""}
                      onClick={() => D(d)}
                    >
                      {Number(d.slice(-2))}
                      <small>
                        {a.length || ""}{" "}
                        {a.some(([, x]) => x.kind == "Načrt") ? "◆" : ""}
                      </small>
                    </button>
                  );
                })}
              </div>
            )}
          </article>
        )}
        {[1, 2].includes(page) && (
          <article>
            {page == 2 && mode != "Seznam" ? (
              <>
                <h2>{fmt(date)}</h2>
                {list(rows.filter(([, x]) => x.date == date))}
              </>
            ) : (
              <>
                {list(rows.slice(0, limit))}
                {limit < rows.length && (
                  <button onClick={() => Show(limit + 20)}>Prikaži več</button>
                )}
              </>
            )}
          </article>
        )}
        {page == 3 && (
          <div className="gallery">
            {photos.length
              ? photos.map((p) => (
                  <article key={p.path}>
                    <ImageView path={p.path} open={() => P(p.path)} />
                    <b>{p.x.title}</b>
                    <small>
                      {fmt(p.x.date)} · {p.x.author}
                    </small>
                    <button
                      onClick={() => {
                        go(1);
                        Q(p.x.title);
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
            <article>
              <ImageView path={zoom} open={() => P("")} />
              <p>{photo.x.title}</p>
              {[-1, 1].map((n) => (
                <button
                  key={n}
                  onClick={() =>
                    P(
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
              <button onClick={() => P("")}>Zapri</button>
            </article>
          </div>
        )}
        {page == 4 && (
          <article>
            {admin && (
              <button onClick={() => edit(blank("Cilj"))}>
                <Plus />
                Dodaj cilj
              </button>
            )}
            {list(goals)}
          </article>
        )}
        {stats && (
          <>
            <p>
              {fmt(from)} – {fmt(to)} · Izdelano {fmt(today)} · Povprečno{" "}
              {(
                total(done) / (done.filter((x) => x.minutes).length || 1)
              ).toLocaleString("sl-SI", { maximumFractionDigits: 1 })}{" "}
              min
            </p>
            <button onClick={() => Compare(done)}>
              Zapomni si obdobje za primerjavo
            </button>
            {compare && (
              <p>
                Prejšnji izbor · {compare.length} aktivnosti ({total(compare)}{" "}
                min) · Razlika {done.length - compare.length} aktivnosti (
                {total(done) - total(compare)} min)
              </p>
            )}
            {chart(true)}
            <div className="cols">
              {(["category", "author", "mood", "date"] as const).map((k, i) => (
                <article key={k}>
                  <h2>
                    {["Kategorije", "Sodelujoči", "Počutje", "Po dnevih"][i]}
                  </h2>
                  {group(k).map((v) => (
                    <p key={v.dan}>
                      {v.dan} · {v.število} × · {v.minute} min
                    </p>
                  ))}
                </article>
              ))}
            </div>
            <article>
              <h2>Cilji</h2>
              {list(goals)}
            </article>
            {admin && (
              <article>
                <div className="report-controls">
                  <label>
                    <input
                      type="checkbox"
                      checked={pictures}
                      onChange={(e) => setPictures(e.target.checked)}
                    />
                    Vključi fotografije
                  </label>
                  <details>
                    <summary>Izbor zapisov za poročilo ({done.length})</summary>
                    <button onClick={() => setOmit([])}>Izberi vse</button>
                    <button onClick={() => setOmit(rows.map(([k]) => k))}>
                      Počisti izbor
                    </button>
                    {rows
                      .filter(([, v]) => v.kind == "Zapis")
                      .map(([k, x]) => (
                        <label key={k}>
                          <input
                            type="checkbox"
                            checked={!omit.includes(k)}
                            onChange={(e) =>
                              setOmit(
                                e.target.checked
                                  ? omit.filter((v) => v != k)
                                  : [...omit, k],
                              )
                            }
                          />
                          {fmt(x.date)} · {x.title}
                        </label>
                      ))}
                  </details>
                </div>
                <button
                  onClick={async () => {
                    try {
                      if (document.querySelector(".report span")) throw Error();
                      await Promise.all(
                        Array.from(
                          document.querySelectorAll<HTMLImageElement>(
                            ".report img",
                          ),
                        ).map((i) => i.decode()),
                      );
                      window.print();
                    } catch {
                      M(
                        "Fotografije še niso pripravljene. Preverite povezavo.",
                      );
                    }
                  }}
                >
                  Tisk / PDF
                </button>
                <button
                  onClick={() =>
                    api.download(
                      "\ufeff" +
                        [
                          [
                            "Datum",
                            "Naslov",
                            "Kategorija",
                            "Minute",
                            "Avtor",
                            "Počutje",
                          ],
                          ...done.map((x) => [
                            x.date,
                            x.title,
                            x.category,
                            x.minutes,
                            x.author,
                            x.mood,
                          ]),
                        ]
                          .map((r) =>
                            r
                              .map(
                                (v) =>
                                  '"' +
                                  String(v)
                                    .replace(/^[\s]*[=+@-]/, "'$&")
                                    .replaceAll('"', '""') +
                                  '"',
                              )
                              .join(";"),
                          )
                          .join("\r\n"),
                      "dnevnik.csv",
                    )
                  }
                >
                  CSV
                </button>
                <button
                  onClick={() =>
                    act(async () =>
                      api.download(
                        JSON.stringify(await api.list(base)),
                        "dnevnik.json",
                      ),
                    )
                  }
                >
                  Celoten dnevnik JSON
                </button>
                <div className="report">
                  {reportRows.map(([k, x]) => (
                    <section key={k}>
                      <h2>{x.title}</h2>
                      <small>
                        {fmt(x.date)} {x.time} · {x.author} · {x.category} ·{" "}
                        {x.minutes} min · {x.mood}
                      </small>
                      <p>{x.details}</p>
                      {[
                        ["Opažanja", x.notes],
                        ["Odziv", x.response],
                        ["Uspehi", x.good],
                        ["Izzivi", x.hard],
                        ["Naslednjič", x.next],
                      ].map(
                        ([l, v]) =>
                          v && (
                            <p key={l}>
                              {l} · {v}
                            </p>
                          ),
                      )}
                      {pictures &&
                        x.photos.map((p) => (
                          <ReportPhoto
                            key={p.id}
                            path={base + "/" + k + "/images/" + p.id}
                          />
                        ))}
                    </section>
                  ))}
                </div>
              </article>
            )}
          </>
        )}
        {page == 6 && (
          <>
            <article>
              <h2>Prijavljeni račun</h2>
              <p>
                {email} · {me.role}
              </p>
              {!admin && (
                <p>
                  Profile otrok in uporabnike lahko dodaja samo administrator.
                </p>
              )}
              {!admin && !child && (
                <p>
                  Temu računu še ni dodeljen noben profil. Administrator lahko v
                  razdelku Uporabniki označi otroka in shrani spremembo.
                </p>
              )}
              {admin && !child && (
                <p>
                  Za začetek spodaj v razdelku Profili otrok vpišite vzdevek in
                  izberite »Dodaj otroka«.
                </p>
              )}
              {!api.demo && (
                <>
                  <p>
                    Za zamenjavo računa se odjavite in ob naslednji prijavi
                    izberite drug Googlov račun.
                  </p>
                  <button onClick={api.logout}>Odjava</button>
                </>
              )}
            </article>
            <article>
              <h2>Prikaz</h2>
              {select("", theme, N, ["Sistem", "Svetla", "Temna"])}
              {select("", mode, V, ["Mesec", "Teden", "Dan", "Seznam"])}
              <label>
                <input
                  type="checkbox"
                  checked={advanced}
                  onChange={(e) => Adv(e.target.checked)}
                />{" "}
                Napredna polja
              </label>
              <label>
                Samodejna odjava po minutah neaktivnosti
                {select("", idle, setIdle, ["5", "15", "30", "60"])}
              </label>
              <label>
                Privzeti profil
                <select
                  value={preferred}
                  onChange={(e) => setPreferred(e.target.value)}
                >
                  <option value="">Prvi dostopni profil</option>
                  {Object.entries(kids).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                onClick={() =>
                  save("preferences/" + uid, {
                    theme,
                    mode,
                    advanced,
                    idle,
                    preferred,
                  })
                }
              >
                Shrani prikaz
              </button>
            </article>
            {admin && (
              <>
                <article>
                  <h2>Profili otrok</h2>
                  {[...Object.keys(kids), ""].map((k) => (
                    <form
                      key={k + rev}
                      onSubmit={(e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        act(async () => {
                          const file = f.get("avatar");
                          const profile: Profile = {
                            name: String(f.get("name")).trim(),
                            year: String(f.get("year")),
                            description: String(f.get("description")),
                          };
                          if (!profile.name) throw Error();
                          if (file instanceof File && file.size) {
                            const photo = await compress(
                              file,
                              Math.min(opts.max, 32000),
                              me.name,
                            );
                            profile.avatar = Bytes.fromUint8Array(photo.data);
                          } else if (kids[k]?.avatar && !f.has("removeAvatar"))
                            profile.avatar = kids[k].avatar;
                          await api.save({
                            ["children/" + (k || id())]: profile,
                          });
                        });
                      }}
                    >
                      <input
                        name="name"
                        required
                        defaultValue={kids[k]?.name}
                        placeholder="Vzdevek"
                      />
                      <input
                        name="year"
                        type="number"
                        defaultValue={kids[k]?.year}
                        placeholder="Leto rojstva"
                      />
                      <input
                        name="description"
                        defaultValue={kids[k]?.description}
                        placeholder="Opis"
                      />
                      {opts.max > 0 && (
                        <label>
                          Profilna slika
                          <input
                            name="avatar"
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                          />
                        </label>
                      )}
                      {kids[k]?.avatar && (
                        <label>
                          <input type="checkbox" name="removeAvatar" />
                          Odstrani sliko
                        </label>
                      )}
                      {kids[k]?.deleting ? (
                        <p>
                          Izbris je bil prekinjen. Ponovno potrdi izbris za
                          nadaljevanje.
                        </p>
                      ) : (
                        <button>{k ? "Shrani" : "Dodaj otroka"}</button>
                      )}
                      {k && (
                        <button
                          type="button"
                          className="text-red-700"
                          disabled={busy}
                          onClick={() => {
                            const name = kids[k].name;
                            const confirmation = window.prompt(
                              "Trajno izbrišem profil »" +
                                name +
                                "« in vse njegove zapise, fotografije, komentarje, načrte in cilje? Tega ni mogoče razveljaviti. Za potrditev vpiši vzdevek »" +
                                name +
                                "«.",
                            );
                            if (confirmation === null) return;
                            if (confirmation !== name) {
                              M(
                                "Vzdevek se ne ujema. Profil je ostal nespremenjen.",
                              );
                              return;
                            }
                            act(async () => {
                              await api.deleteProfile(k, name, email);
                              if (k === kid) {
                                I({});
                                C("");
                                setPreferred("");
                                Compare(undefined);
                              }
                            });
                          }}
                        >
                          Izbriši profil
                        </button>
                      )}
                    </form>
                  ))}
                </article>
                <article>
                  <h2>Uporabniki</h2>
                  <p>
                    Ko dodaš aktivno osebo, lahko odpreš vabilo in ga pošlješ iz
                    svojega e-poštnega programa.
                  </p>
                  {invite && (
                    <Invitation
                      key={invite}
                      address={invite}
                      close={() => setInvite("")}
                    />
                  )}
                  {[...Object.keys(people).filter((k) => k != email), ""].map(
                    (k) => (
                      <form
                        key={k + rev}
                        onSubmit={(e) => {
                          e.preventDefault();
                          const f = new FormData(e.currentTarget);
                          const address = String(f.get("email"))
                            .trim()
                            .toLowerCase();
                          if (!k && people[address]) {
                            M(
                              "Ta naslov že obstaja. Uredite obstoječega uporabnika.",
                            );
                            return;
                          }
                          setInvite("");
                          act(async () => {
                            await api.save({
                              ["allowedUsers/" + address]: {
                                name: f.get("name"),
                                relation: f.get("relation"),
                                active: f.has("active"),
                                children: f.getAll("kid"),
                                role: f.get("role"),
                              },
                            });
                            if (!k && f.has("active")) setInvite(address);
                          });
                        }}
                      >
                        <input
                          type="email"
                          name="email"
                          readOnly={!!k}
                          required
                          defaultValue={k}
                          placeholder="E-pošta"
                        />
                        <input
                          name="name"
                          required
                          defaultValue={people[k]?.name}
                          placeholder="Ime"
                        />
                        <input
                          name="relation"
                          defaultValue={people[k]?.relation}
                          placeholder="Odnos"
                        />
                        <select name="role" defaultValue={people[k]?.role}>
                          {["Bralec", "Urednik", "Administrator"].map((v) => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                        {Object.entries(kids).map(([i, v]) => (
                          <label key={i}>
                            <input
                              type="checkbox"
                              name="kid"
                              value={i}
                              defaultChecked={people[k]?.children.includes(i)}
                            />
                            {v.name}
                          </label>
                        ))}
                        <label>
                          <input
                            type="checkbox"
                            name="active"
                            defaultChecked={people[k]?.active ?? true}
                          />
                          Aktiven
                        </label>
                        <button disabled={busy}>
                          {k ? "Shrani" : "Dodaj osebo"}
                        </button>
                        {k && k !== email && (
                          <button
                            type="button"
                            disabled={busy}
                            style={{ color: "#bc4646" }}
                            onClick={() => {
                              if (
                                !confirm(
                                  "Odstranim uporabnika " +
                                    people[k].name +
                                    " (" +
                                    k +
                                    ") iz aplikacije Mali koraki? Oseba bo izgubila dostop. Njeni zapisi in komentarji bodo ostali.",
                                )
                              )
                                return;
                              act(async () => {
                                await api.save({ ["allowedUsers/" + k]: null });
                                H((current) => {
                                  const next = { ...current };
                                  delete next[k];
                                  return next;
                                });
                              });
                            }}
                          >
                            Odstrani uporabnika
                          </button>
                        )}
                        {k && people[k].active && (
                          <button type="button" onClick={() => setInvite(k)}>
                            Pripravi vabilo
                          </button>
                        )}
                      </form>
                    ),
                  )}
                </article>
                <article>
                  <h2>Kategorije in fotografije</h2>
                  {opts.categories.map((c, i) => (
                    <div className="filters" key={i}>
                      {(["icon", "name", "color"] as const).map((k) => (
                        <input
                          key={k}
                          aria-label={
                            k == "icon"
                              ? "Ikona"
                              : k == "name"
                                ? "Ime"
                                : "Barva"
                          }
                          type={k == "color" ? "color" : "text"}
                          value={c[k]}
                          onChange={(e) =>
                            O({
                              ...opts,
                              categories: opts.categories.map((v, j) =>
                                i == j ? { ...v, [k]: e.target.value } : v,
                              ),
                            })
                          }
                        />
                      ))}
                      <label>
                        <input
                          type="checkbox"
                          checked={c.active}
                          onChange={() =>
                            O({
                              ...opts,
                              categories: opts.categories.map((v, j) =>
                                i == j ? { ...v, active: !v.active } : v,
                              ),
                            })
                          }
                        />
                        Aktivna
                      </label>
                    </div>
                  ))}
                  <button
                    onClick={() =>
                      O({
                        ...opts,
                        categories: [
                          ...opts.categories,
                          {
                            name: "Nova",
                            icon: "★",
                            color: "#245742",
                            active: true,
                          },
                        ],
                      })
                    }
                  >
                    Dodaj kategorijo
                  </button>
                  <label>
                    Največ bajtov na sliko (0 izklopi nalaganje)
                    <input
                      type="number"
                      min="0"
                      max="250000"
                      value={opts.max}
                      onChange={(e) => O({ ...opts, max: +e.target.value })}
                    />
                  </label>
                  <button
                    className="primary"
                    onClick={() => save("settings/main", opts)}
                  >
                    Shrani nastavitve
                  </button>
                </article>
                <article>
                  <h2>Prostor in varnostne kopije</h2>
                  {Date.now() - Number(localStorage.getItem("backup-date")) >
                    2592000000 && (
                    <p>
                      Čas je za varnostno kopijo. Shranite jo na varno mesto.
                    </p>
                  )}
                  <label>
                    Geslo za ZIP (vsaj 12 znakov)
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => Pass(e.target.value)}
                    />
                  </label>
                  <button
                    onClick={() =>
                      api
                        .snapshot(false)
                        .then(Size)
                        .catch(() => M(error))
                    }
                  >
                    Oceni porabo
                  </button>
                  {usage && <Usage rows={usage} />}
                  <button
                    disabled={password.length < 12}
                    onClick={() => act(() => api.backup(password))}
                  >
                    Prenesi ZIP
                  </button>
                  <label>
                    Obnovi iz ZIP
                    <input
                      type="file"
                      accept=".zip"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) act(() => api.restore(f, password));
                      }}
                    />
                  </label>
                </article>
              </>
            )}
          </>
        )}
        {draft && (
          <div className="overlay">
            <article>
              <h2>
                {draft.kind}
                <button aria-label="Zapri" onClick={() => E(undefined)}>
                  <X />
                </button>
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  act(() => submit(draft));
                }}
              >
                {field(
                  "title",
                  draft.kind == "Komentar" ? "Komentar" : "Naslov",
                )}
                {draft.kind != "Komentar" && (
                  <>
                    {field("date", "Datum", "date")}
                    {select(
                      "Kategorija",
                      draft.category,
                      (s) => E({ ...draft, category: s }),
                      opts.categories
                        .filter((c) => c.active || c.name == draft.category)
                        .map((c) => c.name),
                    )}
                    {field("details", "Opis")}
                    {draft.kind == "Cilj" ? (
                      <>
                        {field("progress", "Napredek (%)", "number")}
                        {field("end", "Do", "date")}
                        {select(
                          "",
                          draft.status,
                          (s) => E({ ...draft, status: s }),
                          [
                            "Načrtovan",
                            "V izvajanju",
                            "Začasno ustavljen",
                            "Dosežen",
                            "Arhiviran",
                          ],
                        )}
                      </>
                    ) : (
                      <>
                        {field("time", "Čas", "time")}
                        {field("minutes", "Minute", "number")}
                        <label>
                          Počutje
                          {select(
                            "",
                            draft.mood,
                            (s) => E({ ...draft, mood: s }),
                            moods,
                          )}
                        </label>
                        <select
                          value={draft.parent}
                          onChange={(e) =>
                            E({ ...draft, parent: e.target.value })
                          }
                        >
                          <option value="">Brez cilja</option>
                          {goals.map(([k, x]) => (
                            <option key={k} value={k}>
                              {x.title}
                            </option>
                          ))}
                        </select>
                      </>
                    )}
                    <details open={advanced}>
                      <summary>Več podatkov</summary>
                      {field("notes", "Opažanja")}
                      {field("response", "Odziv otroka")}
                      {field("good", "Kaj je šlo dobro")}
                      {field("hard", "Izzivi")}
                      {field("next", "Predlog za naslednjič")}
                    </details>
                    {draft.kind == "Zapis" && (
                      <>
                        {draft.photos.map((p) => (
                          <button
                            type="button"
                            key={p.id}
                            onClick={() =>
                              E({
                                ...draft,
                                photos: draft.photos.filter(
                                  (v) => v.id != p.id,
                                ),
                              })
                            }
                          >
                            Odstrani sliko ({p.size} B)
                          </button>
                        ))}
                        {opts.max > 0 && (
                          <label>
                            Fotografije (skupaj do 5)
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              multiple
                              onChange={(e) =>
                                W(Array.from(e.target.files || []))
                              }
                            />
                          </label>
                        )}
                      </>
                    )}
                  </>
                )}
                <p>{msg}</p>
                <button
                  className="primary"
                  disabled={
                    busy || (!draft.category && draft.kind != "Komentar")
                  }
                >
                  Shrani
                </button>
              </form>
            </article>
          </div>
        )}
      </main>
    </>
  );
}
function Usage({ rows }: { rows: List<Record<string, any>> }) {
  const values = Object.values(rows),
    pics = values
      .flatMap((x) => x.photos || [])
      .sort((a, b) => b.size - a.size),
    bytes = pics.reduce((n, p) => n + p.size, 0),
    size = bytes + new Blob([JSON.stringify(rows)]).size,
    pct = size / 10737418.24;
  return (
    <p>
      {values.filter((v) => v.year != null).length} otrok ·{" "}
      {values.filter((v) => v.kind == "Zapis").length} zapisov · {pics.length}{" "}
      fotografij ({bytes} B) · Ocena brez indeksov {size} B · še{" "}
      {1073741824 - size} B · {pct.toLocaleString("sl-SI")} %{" "}
      {[95, 85, 70].find((n) => pct >= n) && "⚠ Visoka poraba"} · Največje slike
      (B){" "}
      {pics
        .slice(0, 5)
        .map((x) => x.size)
        .join(", ")}
    </p>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
