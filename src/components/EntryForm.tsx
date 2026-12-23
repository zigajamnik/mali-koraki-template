import { useEffect, useState } from "react";
import { X } from "lucide-react";
import * as api from "../service";
import {
  clampProgress,
  fmt,
  gainFor,
  iso,
  kindNames,
  moods,
  type Audience,
  type Item,
  type Options,
  type Template,
} from "../model";
import { GoalProgress } from "./GoalProgress";
import { MilestoneFields } from "./MilestoneFields";
import { Select } from "./Select";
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
  filling,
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
    <div className="overlay">
      <article
        role="dialog"
        aria-modal="true"
        aria-label={kindNames[draft.kind]}
      >
        <h2>
          {kindNames[draft.kind]}
          <button
            aria-label="Zapri"
            onClick={() => {
              if (!dirty || confirm("Zavržem neshranjene spremembe?")) close();
            }}
          >
            <X />
          </button>
        </h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(draft, files);
          }}
        >
          {isEntry && !filling && !previous && templates.length > 0 && (
            <div className="chips" aria-label="Predloge">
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
          {draft.kind == "Načrt" && !filling && (
            <>
              {field("date", "Datum", "date")}
              {field("time", "Ura", "time")}
            </>
          )}
          {isEntry && admin && assignees.length > 0 && (
            <label>
              Dodeli osebi
              <Select
                label="Dodeli osebi"
                empty="Nikomur"
                value={draft.assignee ?? ""}
                onChange={(assignee) => change({ assignee })}
                options={assignees}
              />
              {draft.assignee && draft.kind == "Načrt" && (
                <small>
                  Oseba bo termin videla na Pregledu in ga izpolnila.
                </small>
              )}
            </label>
          )}
          {draft.kind != "Komentar" && (
            <>
              {filling ? (
                <p>
                  Termin · {fmt(draft.date)} {draft.time} ·{" "}
                  {options.categories.find((c) => c.id == draft.category)
                    ?.name ?? draft.category}
                </p>
              ) : (
                <Select
                  empty="Kategorija"
                  value={draft.category}
                  onChange={(category) => change({ category })}
                  options={options.categories
                    .filter((c) => c.active || c.id == draft.category)
                    .map((c) => ({ value: c.id, label: c.name }))
                    .concat(
                      draft.category &&
                        !options.categories.some((c) => c.id == draft.category)
                        ? [{ value: draft.category, label: draft.category }]
                        : [],
                    )}
                />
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
              {!filling && (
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
                  {draft.photos.map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() =>
                        change({
                          photos: draft.photos.filter((v) => v.id != p.id),
                        })
                      }
                    >
                      Odstrani sliko ({p.size} B)
                    </button>
                  ))}
                  {options.max > 0 && (
                    <label>
                      Fotografije (skupaj do 5)
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        onChange={(e) =>
                          setFiles(Array.from(e.target.files || []))
                        }
                      />
                    </label>
                  )}
                </>
              )}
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
                {draft.kind == "Zapis" && field("time", "Čas", "time")}
                {field("minutes", "Minute", "number")}
                <label>
                  Počutje
                  <Select
                    value={draft.mood}
                    onChange={(mood) => change({ mood })}
                    options={moods}
                  />
                </label>
                {area("notes", "Opažanja")}
                {area("response", "Odziv otroka")}
                {area("good", "Kaj je šlo dobro")}
                {area("hard", "Izzivi")}
                {area("next", "Predlog za naslednjič")}
              </details>
              {!filling && !previous && draft.title.trim() && (
                <button type="button" onClick={saveTemplate}>
                  Shrani kot predlogo
                </button>
              )}
            </>
          )}
          {admin && (
            <>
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
            </>
          )}
          <p role="alert">{message}</p>
          <button
            className="primary"
            disabled={busy || (!draft.category && draft.kind != "Komentar")}
          >
            Shrani
          </button>
        </form>
      </article>
    </div>
  );
}
