import { Plus } from "lucide-react";
import * as api from "../../service";
import { defaultMoods, NO_MOOD, type Category } from "../../model";
import { MoodSettings } from "./MoodSettings";
import type { SettingsProps } from "../SettingsPage";

export function CategorySettings({
  busy,
  options,
  setOptions,
  act,
  setMessage,
}: SettingsProps) {
  const change = (id: string, values: Partial<Category>) =>
    setOptions({
      ...options,
      categories: options.categories.map((c) =>
        c.id == id ? { ...c, ...values } : c,
      ),
    });
  function save() {
    const categories = options.categories.map((c) => ({
      ...c,
      name: c.name.trim(),
    }));
    const names = categories.map((c) => c.name.toLowerCase());
    if (names.includes("") || new Set(names).size < names.length) {
      setMessage("Vsaka kategorija potrebuje svoje ime.");
      return;
    }
    const moods = (options.moods ?? defaultMoods).map((m) => ({
      name: m.name.trim(),
      face: m.face.trim(),
    }));
    const feelings = [NO_MOOD, ...moods.map((m) => m.name)].map((n) =>
      n.toLowerCase(),
    );
    if (
      moods.some((m) => !m.name) ||
      new Set(feelings).size < feelings.length
    ) {
      setMessage("Vsako počutje potrebuje svoje ime.");
      return;
    }
    act(
      () =>
        api.save({
          "settings/main": { categories, moods, max: options.max },
        }),
      "Nastavitve so shranjene",
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="plain"
    >
      <article>
        <h2>Kategorije</h2>
        <p>
          Preimenovanje ohrani stare zapise. Novo kategorijo nato dodaj osebam,
          ki imajo izbrane samo nekatere.
        </p>
        <div className="categories">
          {options.categories.map((c) => (
            <div key={c.id} className={c.active ? "" : "off"}>
              <input
                aria-label="Ikona"
                value={c.icon}
                style={{ color: c.color, background: c.color + "28" }}
                onChange={(e) => change(c.id, { icon: e.target.value })}
              />
              <input
                aria-label="Ime"
                value={c.name}
                onChange={(e) => change(c.id, { name: e.target.value })}
              />
              <input
                aria-label="Barva"
                type="color"
                value={c.color}
                onChange={(e) => change(c.id, { color: e.target.value })}
              />
              <label>
                <input
                  type="checkbox"
                  checked={c.active}
                  onChange={() => change(c.id, { active: !c.active })}
                />
                Aktivna
              </label>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() =>
            setOptions({
              ...options,
              categories: [
                ...options.categories,
                {
                  id: crypto.randomUUID(),
                  name: "Nova",
                  icon: "★",
                  color: "#245742",
                  active: true,
                },
              ],
            })
          }
        >
          <Plus />
          Dodaj kategorijo
        </button>
      </article>
      <MoodSettings {...{ options, setOptions }} />
      <article>
        <h2>Fotografije</h2>
        <div className="fields">
          <label>
            Največja velikost shranjene slike (v bajtih)
            <input
              type="number"
              min="0"
              max="250000"
              value={options.max}
              onChange={(e) =>
                setOptions({ ...options, max: Number(e.target.value) })
              }
            />
            <small>Večje slike se samodejno zmanjšajo. 0 izklopi slike.</small>
          </label>
        </div>
      </article>
      <button className="primary" disabled={busy}>
        Shrani nastavitve
      </button>
    </form>
  );
}
