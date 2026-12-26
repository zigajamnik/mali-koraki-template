import { Plus, Trash2 } from "lucide-react";
import { defaultMoods, type Mood, type Options } from "../../model";

/** Ocene počutja. Shranijo se skupaj s kategorijami. */
export function MoodSettings({
  options,
  setOptions,
}: {
  options: Options;
  setOptions: (options: Options) => void;
}) {
  const moods = options.moods ?? defaultMoods;
  const change = (next: Mood[]) => setOptions({ ...options, moods: next });
  const edit = (i: number, values: Partial<Mood>) =>
    change(moods.map((m, j) => (j == i ? { ...m, ...values } : m)));
  return (
    <article>
      <h2>Počutje</h2>
      <p>
        Ocene, ki jih ponudi obrazec. Odstranjena ali preimenovana ocena na
        starih zapisih ostane, kot je bila. »Ni ocenjeno« je vedno na voljo.
      </p>
      <div className="moods">
        {moods.map((mood, i) => (
          <div key={i}>
            <input
              aria-label="Znak"
              maxLength={4}
              value={mood.face}
              onChange={(e) => edit(i, { face: e.target.value })}
            />
            <input
              aria-label="Ime počutja"
              maxLength={40}
              value={mood.name}
              onChange={(e) => edit(i, { name: e.target.value })}
            />
            <button
              type="button"
              aria-label={"Odstrani počutje " + mood.name}
              onClick={() => change(moods.filter((_, j) => j != i))}
            >
              <Trash2 />
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        disabled={moods.length >= 20}
        onClick={() => change([...moods, { name: "", face: "🙂" }])}
      >
        <Plus />
        Dodaj počutje
      </button>
    </article>
  );
}
