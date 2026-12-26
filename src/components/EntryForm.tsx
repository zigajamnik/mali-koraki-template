import { useEffect, useState } from "react";
import {
  CalendarDays,
  MessageCircle,
  NotebookPen,
  Target,
  X,
} from "lucide-react";
import * as api from "../service";
import {
  categoriesOf,
  clampProgress,
  defaultMoods,
  fmt,
  gainFor,
  iso,
  kindNames,
  NO_MOOD,
  shift,
  withCategories,
  type Audience,
  type Item,
  type Options,
  type Template,
} from "../model";
import { GoalProgress } from "./GoalProgress";
import { MilestoneFields } from "./MilestoneFields";
import { Modal } from "./Modal";
import { PhotoPicker } from "./PhotoPicker";
import { Select } from "./Select";
import { TitleInput } from "./TitleInput";
import { audienceChoices } from "./Visibility";

export function EntryForm({
  initial,
  previous,
  options,
  goals,
  advanced,
  busy,
  message,
  admin,
  viewers,
  locked,
  titles,
  guests,
  resumed,
  templates,
  setTemplates,
  autosave,
  close,
  submit,
}: {
  initial: Item;
  /** Shranjena različica, kadar urejamo obstoječ zapis. */
  previous?: Item;
  options: Options;
  goals: [string, Item][];
  advanced: boolean;
  busy: boolean;
  message: string;
  /** Vidnost posameznega zapisa lahko spremeni samo administrator. */
  admin: boolean;
  viewers: (item: Item) => string[];
  /** Izvajalec pri popravljanju ne spreminja datuma, kategorij in cilja. */
  locked: boolean;
  /** Pretekli naslovi za hitrejši vnos. */
  titles: string[];
  /** Izvajalci, ki jim administrator lahko odpre vpogled v posamezen zapis. */
  guests: { value: string; label: string }[];
  /** Obnovljen osnutek še ni shranjen, tudi če ga nismo spremenili. */
  resumed?: boolean;
  templates: Template[];
  setTemplates: (templates: Template[]) => void;
  /** Sproti shrani besedilo kot osnutek. Fotografij osnutek ne vsebuje. */
  autosave: (draft: Item) => void;
  close: () => void;
  submit: (draft: Item, files: File[]) => void;
}) {
  const [draft, setDraft] = useState(initial),
    [files, setFiles] = useState<File[]>([]);
  const goal = goals.find(([id]) => id == draft.parent);
  const dirty =
    resumed ||
    files.length > 0 ||
    JSON.stringify(draft) != JSON.stringify(initial);
  const change = (values: Partial<Item>) => setDraft({ ...draft, ...values });
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      if (!api.isLeaving()) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    if (!dirty || busy) return;
    const timer = setTimeout(() => autosave(draft), 3000);
    return () => clearTimeout(timer);
  }, [draft, dirty, busy]);
  const isGoal = draft.kind == "Cilj",
    isEntry = draft.kind == "Zapis";
  const selected = categoriesOf(draft);
  // Izbrane kategorije vedno naštejemo v vrstnem redu iz nastavitev.
  const toggle = (id: string) => {
    const next = selected.includes(id)
      ? selected.filter((c) => c != id)
      : [...selected, id];
    const order = options.categories.map((c) => c.id);
    change(
      withCategories(next.sort((a, b) => order.indexOf(a) - order.indexOf(b))),
    );
  };
  // Kdor ni administrator, vpisuje od včeraj naprej; starega datuma ni treba menjati.
  const earliest =
    admin || draft.date == previous?.date ? undefined : shift(iso(), -1);
  const moods = [
    { name: NO_MOOD, face: "–" },
    ...(options.moods ?? defaultMoods),
  ];
  if (draft.mood && !moods.some((m) => m.name == draft.mood))
    moods.push({ name: draft.mood, face: "•" });
  function saveTemplate() {
    const name = prompt("Ime predloge", draft.title)?.trim();
    if (!name) return;
    const { title, category, categories, minutes, details, notes, parent } =
      draft;
    setTemplates([
      ...templates.filter((t) => t.name != name).slice(-19),
      {
        id: crypto.randomUUID(),
        name,
        title,
        category,
        categories,
        minutes,
        details,
        notes,
        parent,
      },
    ]);
  }
  function applyTemplate({ id: _, name: __, ...values }: Template) {
    const known = categoriesOf(values).filter((id) =>
      options.categories.some((c) => c.id == id),
    );
    change({
      ...values,
      ...withCategories(known.length ? known : selected),
      parent: goals.some(([id]) => id == values.parent) ? values.parent : "",
      gain: undefined,
    });
  }
  const look = {
    Zapis: { tone: "green", Icon: NotebookPen, fresh: "Nov zapis" },
    Načrt: { tone: "blue", Icon: CalendarDays, fresh: "Nov termin" },
    Cilj: { tone: "amber", Icon: Target, fresh: "Nov cilj" },
    Komentar: { tone: "violet", Icon: MessageCircle, fresh: "Nov komentar" },
  } as const;
  const { tone, Icon, fresh } = look[draft.kind];
  const heading = previous
    ? "Uredi " + kindNames[draft.kind].toLowerCase()
    : fresh;
  const requestClose = () => {
    if (!dirty || confirm("Zavržem neshranjene spremembe?")) close();
  };
  function field(key: keyof Item, label: string, type = "text") {
    return (
      <label key={key}>
        {label}
        <input
          required={["title", "date"].includes(key)}
          type={type}
          min={type == "number" ? 0 : undefined}
          value={String(draft[key])}
          onChange={(e) => {
            // Datum je obvezen, zato praznega ne sprejmemo.
            if (key == "date" && !e.target.value) return;
            change({
              [key]: type == "number" ? Number(e.target.value) : e.target.value,
            });
          }}
        />
      </label>
    );
  }
  function area(key: keyof Item, label: string, rows = 3) {
    return (
      <label key={key}>
        {label}
        <textarea
          required={key == "title"}
          maxLength={key == "title" ? 1999 : 20000}
          rows={rows}
          value={String(draft[key])}
          onChange={(e) => change({ [key]: e.target.value })}
        />
      </label>
    );
  }
  return (
    <Modal
      label={kindNames[draft.kind]}
      title={heading}
      subtitle={locked ? fmt(draft.date) : undefined}
      icon={<Icon />}
      tone={tone}
      close={requestClose}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(draft, files);
        }}
      >
        {isEntry && !locked && !previous && templates.length > 0 && (
          <div className="chips" aria-label="Predloge">
            <small>Predloge</small>
            {templates.map((t) => (
              <span className="template" key={t.id}>
                <button type="button" onClick={() => applyTemplate(t)}>
                  {t.name}
                </button>
                <button
                  type="button"
                  aria-label={"Odstrani predlogo " + t.name}
                  onClick={() =>
                    setTemplates(templates.filter((v) => v.id != t.id))
                  }
                >
                  <X />
                </button>
              </span>
            ))}
          </div>
        )}
        {draft.kind == "Komentar" ? (
          area("title", "Komentar")
        ) : isEntry ? (
          <TitleInput
            label="Naslov"
            value={draft.title}
            suggestions={titles}
            onChange={(title) => change({ title })}
          />
        ) : (
          field("title", "Kaj želimo doseči")
        )}
        {isEntry && (
          <div className="pair">
            {!locked && (
              <label>
                Datum
                <input
                  required
                  type="date"
                  min={earliest}
                  value={draft.date}
                  onChange={(e) =>
                    e.target.value && change({ date: e.target.value })
                  }
                />
              </label>
            )}
            {field("minutes", "Trajanje (min)", "number")}
          </div>
        )}
        {draft.kind != "Komentar" && (
          <>
            {locked ? (
              <p className="hint">
                {selected
                  .map(
                    (id) =>
                      options.categories.find((c) => c.id == id)?.name ?? id,
                  )
                  .join(" + ")}
              </p>
            ) : (
              <fieldset>
                <legend>Kategorije (vsaj ena)</legend>
                <div className="picks">
                  {options.categories
                    .filter((c) => c.active || selected.includes(c.id))
                    .map((c) => (
                      <label key={c.id} className="pick">
                        <input
                          type="checkbox"
                          checked={selected.includes(c.id)}
                          onChange={() => toggle(c.id)}
                        />
                        <i style={{ color: c.color }}>{c.icon}</i>
                        {c.name}
                      </label>
                    ))}
                </div>
              </fieldset>
            )}
            {area("details", "Opis", isGoal ? 2 : 4)}
          </>
        )}
        {isGoal && (
          <>
            <small>
              Napredek ({draft.progress} %) se spreminja samo z zapisi, ki jih
              povežeš s ciljem.
            </small>
            <MilestoneFields
              milestones={draft.milestones ?? {}}
              onChange={(milestones) => change({ milestones })}
            />
            <details open={advanced}>
              <summary>Rok in stanje · {draft.status}</summary>
              {field("end", "Rok", "date")}
              <Select
                label="Stanje"
                value={draft.status}
                onChange={(status) => change({ status })}
                options={[
                  "Načrtovan",
                  "V izvajanju",
                  "Začasno ustavljen",
                  "Dosežen",
                  "Arhiviran",
                ]}
              />
            </details>
          </>
        )}
        {isEntry && (
          <>
            {!locked && (
              <label>
                Cilj
                <Select
                  label="Cilj"
                  empty="Brez cilja"
                  value={draft.parent}
                  onChange={(parent) => change({ parent, gain: undefined })}
                  options={goals.map(([value, x]) => ({
                    value,
                    label: x.title,
                  }))}
                />
              </label>
            )}
            {goal && draft.kind == "Zapis" && (
              <GoalProgress
                goal={goal[1]}
                base={clampProgress(
                  goal[1].progress - gainFor(goal[0], previous),
                )}
                gain={draft.gain ?? 0}
                onChange={(gain) => change({ gain })}
              />
            )}
            {draft.kind == "Zapis" && (
              <>
                {draft.photos.length > 0 && (
                  <div className="chips">
                    {draft.photos.map((p, i) => (
                      <button
                        type="button"
                        className="photo-chip"
                        key={p.id}
                        aria-label={"Odstrani sliko " + (i + 1)}
                        onClick={() =>
                          change({
                            photos: draft.photos.filter((v) => v.id != p.id),
                          })
                        }
                      >
                        Fotografija {i + 1} · {Math.ceil(p.size / 1000)} kB
                        <X />
                      </button>
                    ))}
                  </div>
                )}
                {options.max > 0 && (
                  <PhotoPicker files={files} onChange={setFiles} />
                )}
              </>
            )}
            <details open={advanced}>
              <summary>Več podatkov</summary>
              {draft.kind == "Zapis" && !locked && field("time", "Čas", "time")}
              <fieldset>
                <legend>Počutje</legend>
                <div className="picks">
                  {moods.map(({ name: mood, face }) => (
                    <label key={mood} className="pick">
                      <input
                        type="radio"
                        name="mood"
                        checked={draft.mood == mood}
                        onChange={() => change({ mood })}
                      />
                      <i>{face}</i>
                      {mood}
                    </label>
                  ))}
                </div>
              </fieldset>
              {area("notes", "Opažanja")}
              {area("response", "Odziv otroka")}
              {area("good", "Kaj je šlo dobro")}
              {area("hard", "Izzivi")}
              {area("next", "Predlog za naslednjič")}
            </details>
          </>
        )}
        {admin && (
          <section className="who">
            {draft.kind != "Komentar" && guests.length > 0 && (
              <fieldset>
                <legend>Dodaten vpogled v ta zapis</legend>
                <div className="chips">
                  {guests.map((g) => (
                    <label className="chip" key={g.value}>
                      <input
                        type="checkbox"
                        checked={!!draft.viewers?.includes(g.value)}
                        onChange={(e) => {
                          const rest = (draft.viewers ?? []).filter(
                            (v) => v != g.value,
                          );
                          change({
                            viewers: e.target.checked
                              ? [...rest, g.value]
                              : rest,
                          });
                        }}
                      />
                      {g.label}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            {draft.kind != "Komentar" && (
              <label>
                Vidnost
                <Select
                  value={draft.audience ?? "Družina"}
                  onChange={(audience) =>
                    change({ audience: audience as Audience })
                  }
                  options={audienceChoices}
                />
              </label>
            )}
            <small>Vidijo: {viewers(draft).join(", ")}</small>
            {initial.history.length > 0 &&
              initial.audience != "Vsi" &&
              draft.audience == "Vsi" && (
                <small>Vidna bo tudi zgodovina tega zapisa.</small>
              )}
          </section>
        )}
        <div className="sheet-foot">
          <p role="alert">{message}</p>
          {isEntry && !locked && !previous && draft.title.trim() && (
            <button type="button" onClick={saveTemplate}>
              Shrani kot predlogo
            </button>
          )}
          <button
            className="primary"
            disabled={busy || (!selected.length && draft.kind != "Komentar")}
          >
            Shrani
          </button>
        </div>
      </form>
    </Modal>
  );
}
