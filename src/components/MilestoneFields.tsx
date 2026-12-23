import { Plus, X } from "lucide-react";
import type { Milestone } from "../model";

export function MilestoneFields({
  milestones,
  onChange,
}: {
  milestones: Record<string, Milestone>;
  onChange: (milestones: Record<string, Milestone>) => void;
}) {
  const rows = Object.entries(milestones).sort(
    ([, a], [, b]) => a.order - b.order,
  );
  return (
    <fieldset className="milestone-fields">
      <legend>Mejniki</legend>
      {rows.map(([id, m]) => (
        <div key={id}>
          <input
            aria-label="Mejnik"
            required
            maxLength={200}
            placeholder="Npr. sam prehodi 5 korakov"
            value={m.title}
            onChange={(e) =>
              onChange({ ...milestones, [id]: { ...m, title: e.target.value } })
            }
          />
          <button
            type="button"
            aria-label="Odstrani mejnik"
            onClick={() =>
              onChange(Object.fromEntries(rows.filter(([key]) => key != id)))
            }
          >
            <X />
          </button>
        </div>
      ))}
      {rows.length < 20 && (
        <button
          type="button"
          onClick={() =>
            onChange({
              ...milestones,
              [crypto.randomUUID()]: {
                title: "",
                order: (rows.at(-1)?.[1].order ?? -1) + 1,
                done: "",
                by: "",
              },
            })
          }
        >
          <Plus />
          Dodaj mejnik
        </button>
      )}
    </fieldset>
  );
}
