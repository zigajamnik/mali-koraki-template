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
  clampProgress,
  fmt,
  gainFor,
  iso,
  kindNames,
  moods,
  NEW_PERSON,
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
import { audienceChoices } from "./Visibility";

export type NewPerson = { name: string; email: string };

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
  filling,
  proposing,
  assignees,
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
  /** Oseba izpolnjuje dodeljen termin, zato so datum, kategorija in cilj že določeni. */
  filling: boolean;
  /** Izvajalec predlaga termin, ki ga potrdi administrator. */
  proposing?: boolean;
  assignees: { value: string; label: string }[];
  /** Izvajalci, ki jim administrator lahko odpre vpogled v posamezen zapis. */
  guests: { value: string; label: string }[];
  /** Obnovljen osnutek še ni shranjen, tudi če ga nismo spremenili. */
  resumed?: boolean;
  templates: Template[];
  setTemplates: (templates: Template[]) => void;
  /** Sproti shrani besedilo kot osnutek. Fotografij osnutek ne vsebuje. */
  autosave: (draft: Item) => void;
  close: () => void;
  submit: (draft: Item, files: File[], person?: NewPerson) => void;
}) {
  const [draft, setDraft] = useState(initial),
    [files, setFiles] = useState<File[]>([]),
    [person, setPerson] = useState<NewPerson>({ name: "", email: "" });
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
    isEntry = draft.kind == "Zapis" || draft.kind == "Načrt";
  function saveTemplate() {
    const name = prompt("Ime predloge", draft.title)?.trim();
    if (!name) return;
    const { title, category, minutes, details, notes, parent } = draft;
    setTemplates([
      ...templates.filter((t) => t.name != name).slice(-19),
      {
        id: crypto.randomUUID(),
        name,
        title,
        category,
        minutes,
        details,
        notes,
        parent,
      },
    ]);
  }
  function applyTemplate({ id: _, name: __, ...values }: Template) {
    change({
      ...values,
      category: options.categories.some((c) => c.id == values.category)
        ? values.category
        : draft.category,
      parent: goals.some(([id]) => id == values.parent) ? values.parent : "",
      gain: undefined,
    });
  }
  const faces = ["–", "😄", "🙂", "😐", "😕", "😣"];
  const look = {
    Zapis: { tone: "green", Icon: NotebookPen, fresh: "Nov zapis" },
    Načrt: { tone: "blue", Icon: CalendarDays, fresh: "Nov termin" },
    Cilj: { tone: "amber", Icon: Target, fresh: "Nov cilj" },
    Komentar: { tone: "violet", Icon: MessageCircle, fresh: "Nov komentar" },
  } as const;
  const { tone, Icon, fresh } = look[draft.kind];
  const heading = proposing
    ? "Predlagaj termin"
    : filling && previous?.kind == "Načrt"
      ? "Izpolni termin"
      : previous
        ? "Uredi " +
          (draft.kind == "Načrt"
            ? "termin"
            : kindNames[draft.kind]
          ).toLowerCase()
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
      subtitle={filling ? fmt(draft.date) + " " + draft.time : undefined}
      icon={<Icon />}
      tone={tone}
      close={requestClose}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(draft, files, person);
        }}
      >
        {isEntry &&
          !filling &&
          !proposing &&
          !previous &&
          templates.length > 0 && (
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
        {draft.kind == "Komentar"
          ? area("title", "Komentar")
          : field("title", isGoal ? "Kaj želimo doseči" : "Naslov")}
        {(draft.kind == "Načrt" || filling) && (
          <div className="pair">
            {!filling && field("date", "Datum", "date")}
            {field("time", "Ura", "time")}
            {field("minutes", "Trajanje (min)", "number")}
          </div>
        )}
        {isEntry && admin && (draft.kind == "Načrt" || draft.assignee) && (
          <label>
            Dodeli osebi
            <Select
              label="Dodeli osebi"
              empty="Nikomur"
              value={draft.assignee ?? ""}
              onChange={(assignee) => change({ assignee })}
              options={[
                ...assignees,
                { value: NEW_PERSON, label: "+ Nova oseba …" },
              ]}
            />
            {draft.assignee && draft.kind == "Načrt" && (
              <small>Oseba bo termin videla na Pregledu in ga izpolnila.</small>
            )}
          </label>
        )}
        {isEntry && admin && draft.assignee == NEW_PERSON && (
          <section className="who">
            <label>
              Ime nove osebe
              <input
                required
                value={person.name}
                onChange={(e) => setPerson({ ...person, name: e.target.value })}
              />
            </label>
            <label>
              Googlov e-naslov
              <input
                required
                type="email"
                value={person.email}
                onChange={(e) =>
                  setPerson({ ...person, email: e.target.value })
                }
              />
            </label>
            <small>
              Ob shranjevanju dobi vlogo Izvajalec in vidi samo svoje termine.
              Nato pripraviš vabilo.
            </small>
          </section>
        )}
        {draft.kind != "Komentar" && (
          <>
            {filling ? (
              <p className="hint">
                Termin ·{" "}
                {options.categories.find((c) => c.id == draft.category)?.name ??
                  draft.category}
              </p>
            ) : (
              <fieldset>
                <legend>Kategorija</legend>
                <div className="picks">
                  {options.categories
                    .filter((c) => c.active || c.id == draft.category)
                    .map((c) => (
                      <label key={c.id} className="pick">
                        <input
                          type="radio"
                          name="category"
                          checked={draft.category == c.id}
                          onChange={() => change({ category: c.id })}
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
            {!filling && !proposing && (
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
            {!proposing && (
              <details open={advanced}>
                <summary>
                  Več podatkov
                  {draft.kind == "Zapis" &&
                    " · " + (draft.date == iso() ? "danes" : fmt(draft.date))}
                  {draft.minutes > 0 && " · " + draft.minutes + " min"}
                </summary>
                {draft.kind == "Zapis" &&
                  !filling &&
                  field("date", "Datum", "date")}
                {draft.kind == "Zapis" &&
                  !filling &&
                  field("time", "Čas", "time")}
                {draft.kind == "Zapis" &&
                  !filling &&
                  field("minutes", "Minute", "number")}
                <fieldset>
                  <legend>Počutje</legend>
                  <div className="picks">
                    {moods.map((mood, i) => (
                      <label key={mood} className="pick">
                        <input
                          type="radio"
                          name="mood"
                          checked={draft.mood == mood}
                          onChange={() => change({ mood })}
                        />
                        <i>{faces[i]}</i>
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
            )}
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
          {isEntry &&
            !filling &&
            !proposing &&
            !previous &&
            draft.title.trim() && (
              <button type="button" onClick={saveTemplate}>
                Shrani kot predlogo
              </button>
            )}
          <button
            className="primary"
            disabled={busy || (!draft.category && draft.kind != "Komentar")}
          >
            {proposing ? "Pošlji predlog" : "Shrani"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
