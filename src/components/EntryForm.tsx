import { useEffect, useState } from "react";
import { X } from "lucide-react";
import * as api from "../service";
import {
  clampProgress,
  gainFor,
  moods,
  type Audience,
  type Item,
  type Options,
} from "../model";
import { GoalProgress } from "./GoalProgress";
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
  close: () => void;
  submit: (draft: Item, files: File[]) => void;
}) {
  const [draft, setDraft] = useState(initial),
    [files, setFiles] = useState<File[]>([]);
  const goal = goals.find(([id]) => id == draft.parent);
  const dirty =
    files.length > 0 || JSON.stringify(draft) != JSON.stringify(initial);
  const change = (values: Partial<Item>) => setDraft({ ...draft, ...values });
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      if (!api.isLeaving()) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function field(key: keyof Item, label: string, type = "text") {
    return (
      <label key={key}>
        {label}
        <input
          required={["title", "date"].includes(key)}
          type={type}
          min={type == "number" ? 0 : undefined}
          max={key == "progress" ? 100 : undefined}
          value={String(draft[key])}
          onChange={(e) =>
            change({
              [key]: type == "number" ? Number(e.target.value) : e.target.value,
            })
          }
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
      <article role="dialog" aria-modal="true" aria-label={draft.kind}>
        <h2>
          {draft.kind}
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
          {draft.kind == "Komentar"
            ? area("title", "Komentar")
            : field("title", "Naslov")}
          {draft.kind != "Komentar" && (
            <>
              {field("date", "Datum", "date")}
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
              {area("details", "Opis", 5)}
              {draft.kind == "Cilj" ? (
                <>
                  {field("progress", "Napredek (%)", "number")}
                  {field("end", "Do", "date")}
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
                </>
              ) : (
                <>
                  {field("time", "Čas", "time")}
                  {field("minutes", "Minute", "number")}
                  <label>
                    Počutje
                    <Select
                      value={draft.mood}
                      onChange={(mood) => change({ mood })}
                      options={moods}
                    />
                  </label>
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
                </>
              )}
              <details open={advanced}>
                <summary>Več podatkov</summary>
                {area("notes", "Opažanja")}
                {area("response", "Odziv otroka")}
                {area("good", "Kaj je šlo dobro")}
                {area("hard", "Izzivi")}
                {area("next", "Predlog za naslednjič")}
              </details>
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
            </>
          )}
          {admin && (
            <>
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
