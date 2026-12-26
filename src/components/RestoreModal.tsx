import { useState } from "react";
import { createPortal } from "react-dom";
import { ArchiveRestore, CircleCheck } from "lucide-react";
import * as api from "../service";
import { describeError } from "../errors";
import { withRequired, type Change } from "../restore";
import { Modal } from "./Modal";

type Loaded = Awaited<ReturnType<typeof api.compareBackup>>;
type Filter = "all" | Change["action"];
const filters: [Filter, string][] = [
  ["all", "Vse"],
  ["update", "Spremenjeni"],
  ["add", "Novi"],
];

/** Obnova v enem oknu: geslo, primerjava prej in potem, potrditev, rezultat. */
export function RestoreModal({
  file,
  uid,
  by,
  busy,
  act,
  close,
}: {
  file: File;
  uid: string;
  by: string;
  busy: boolean;
  act: (task: () => Promise<unknown>, done?: string) => Promise<void>;
  close: () => void;
}) {
  const [password, setPassword] = useState("");
  const [loaded, setLoaded] = useState<Loaded>();
  const [selected, setSelected] = useState(new Set<string>());
  const [filter, setFilter] = useState<Filter>("all");
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState<number>();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setWorking(true);
    setError("");
    try {
      const result = await api.compareBackup(file, password);
      setLoaded(result);
      setSelected(new Set(result.changes.map((c) => c.key)));
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      setWorking(false);
    }
  }
  const changes = loaded?.changes ?? [];
  const chosen = withRequired(changes, selected);
  const count = (rows: Change[], action: Change["action"]) =>
    rows.filter((c) => c.action == action).length;
  const visible = changes.filter((c) => filter == "all" || c.action == filter);
  const every = visible.every((c) => selected.has(c.key));
  function select(keys: string[], on: boolean) {
    setConfirming(false);
    setSelected((old) => {
      const next = new Set(old);
      for (const key of keys)
        if (on) next.add(key);
        else next.delete(key);
      return next;
    });
  }
  const apply = () =>
    act(async () => {
      setWorking(true);
      setError("");
      try {
        await api.applyBackup(loaded!.rows, chosen, uid, by);
        setDone(chosen.length);
      } catch (reason) {
        setError(describeError(reason));
        throw reason;
      } finally {
        setWorking(false);
      }
    });

  return createPortal(
    <Modal
      label="Obnova iz varnostne kopije"
      title="Obnova iz varnostne kopije"
      subtitle={file.name}
      icon={<ArchiveRestore />}
      tone="blue"
      wide
      locked={working}
      close={close}
    >
      {done !== undefined ? (
        <>
          <div className="compare-done">
            <CircleCheck />
            <h3>Obnova je končana</h3>
            <p>Zapisanih dokumentov: {done}</p>
          </div>
          <div className="sheet-foot">
            {!api.demo && (
              <button onClick={() => location.reload()}>
                Osveži aplikacijo
              </button>
            )}
            <button className="primary" onClick={close}>
              Zapri
            </button>
          </div>
        </>
      ) : !loaded ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
        >
          <p className="hint">
            Najprej se pokaže primerjava. Brez potrditve se nič ne spremeni.
          </p>
          <label>
            Geslo kopije
            <input
              type="password"
              autoComplete="off"
              autoFocus
              required
              minLength={12}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <div className="sheet-foot">
            <p role="alert">{error}</p>
            <button type="button" disabled={working} onClick={close}>
              Prekliči
            </button>
            <button className="primary" disabled={working}>
              {working ? "Primerjam …" : "Primerjaj"}
            </button>
          </div>
        </form>
      ) : (
        <div className="compare">
          <div className="compare-summary">
            <span>
              <b>{count(changes, "update")}</b>spremenjenih
            </span>
            <span>
              <b>{count(changes, "add")}</b>novih
            </span>
            <span>
              <b>{loaded.extra.length}</b>samo v aplikaciji
            </span>
          </div>
          {changes.length ? (
            <>
              <div className="compare-tools">
                <label>
                  <input
                    type="checkbox"
                    checked={every}
                    onChange={() =>
                      select(
                        visible.map((c) => c.key),
                        !every,
                      )
                    }
                  />
                  Izberi vse prikazane
                </label>
                <span>
                  {filters.map(([value, label]) => (
                    <button
                      key={value}
                      aria-pressed={filter == value}
                      onClick={() => setFilter(value)}
                    >
                      {label}
                    </button>
                  ))}
                </span>
              </div>
              <ul>
                {visible.map((c) => (
                  <li key={c.key} className={c.action}>
                    <label>
                      <input
                        type="checkbox"
                        checked={selected.has(c.key)}
                        onChange={(e) => select([c.key], e.target.checked)}
                      />
                      <span>
                        <b>{c.title}</b>
                        <small>{c.type}</small>
                      </span>
                      <em>{c.action == "add" ? "Novo" : "Spremenjeno"}</em>
                    </label>
                    <Diff change={c} />
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="hint">Vse iz kopije je že enako v aplikaciji.</p>
          )}
          {loaded.extra.length > 0 && (
            <details>
              <summary>
                Samo v aplikaciji ({loaded.extra.length}), ostane nespremenjeno
              </summary>
              <div>
                {loaded.extra.map((x) => (
                  <p key={x.key}>
                    {x.type} · {x.title}
                  </p>
                ))}
              </div>
            </details>
          )}
          <div className="sheet-foot">
            <p role="alert">
              {error ||
                (confirming
                  ? "Dodanih bo " +
                    count(chosen, "add") +
                    ", prepisanih " +
                    count(chosen, "update") +
                    ". Prepisa ni mogoče razveljaviti."
                  : "")}
            </p>
            <button
              disabled={working}
              onClick={confirming ? () => setConfirming(false) : close}
            >
              {confirming ? "Nazaj" : changes.length ? "Prekliči" : "Zapri"}
            </button>
            {changes.length > 0 && (
              <button
                className="primary"
                disabled={busy || working || !chosen.length}
                onClick={confirming ? apply : () => setConfirming(true)}
              >
                {working
                  ? "Obnavljam …"
                  : confirming
                    ? "Potrdi obnovo"
                    : "Obnovi izbrano (" + chosen.length + ")"}
              </button>
            )}
          </div>
        </div>
      )}
    </Modal>,
    document.body,
  );
}

/** Spremenjeni zapisi so razprti, novi pa zloženi. */
function Diff({ change }: { change: Change }) {
  const added = change.action == "add";
  if (!change.fields.length && !change.images.length) return null;
  return (
    <details open={!added}>
      <summary>{added ? "Vsebina" : "Spremembe"}</summary>
      {change.fields.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Polje</th>
              <th>Prej (v aplikaciji)</th>
              <th>Potem (iz kopije)</th>
            </tr>
          </thead>
          <tbody>
            {change.fields.map((f) => (
              <tr key={f.label}>
                <th scope="row">{f.label}</th>
                <td data-label="Prej">{f.now}</td>
                <td data-label="Potem">{f.next}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {change.images.length > 0 && (
        <p>Fotografije za obnovo: {change.images.length}</p>
      )}
    </details>
  );
}
