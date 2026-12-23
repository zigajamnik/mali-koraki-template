import type { Item } from "../model";

/** Koliko je zapis dodal cilju, s prikazom napredka pred zapisom in po njem. */
export function GoalProgress({
  goal,
  base,
  gain,
  onChange,
}: {
  goal: Item;
  /** Napredek cilja brez tega zapisa. */
  base: number;
  gain: number;
  onChange: (gain: number) => void;
}) {
  const room = 100 - base;
  const set = (value: number) =>
    onChange(Math.min(room, Math.max(0, Math.round(value) || 0)));
  return (
    <section className="goal-progress" aria-label="Napredek cilja">
      <b>🎯 {goal.title}</b>
      <div className="goal-numbers">
        <span>
          <small>Trenutno</small>
          {base} %
        </span>
        <span aria-hidden="true">→</span>
        <span>
          <small>Po zapisu</small>
          <b>{base + gain} %</b>
        </span>
      </div>
      <div className="goal-bar" aria-hidden="true">
        <i style={{ width: base + "%" }} />
        <i style={{ width: gain + "%" }} />
      </div>
      {room > 0 ? (
        <>
          <label>
            Dodani napredek (%)
            <input
              type="number"
              min={0}
              max={room}
              value={String(gain)}
              onChange={(e) => set(Number(e.target.value))}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {[1, 5, 10].map((step) => (
              <button
                key={step}
                type="button"
                disabled={gain + step > room}
                onClick={() => set(gain + step)}
              >
                +{step} %
              </button>
            ))}
            {gain > 0 && (
              <button type="button" onClick={() => set(0)}>
                Brez napredka
              </button>
            )}
          </div>
        </>
      ) : (
        <small>Cilj je že dosežen.</small>
      )}
    </section>
  );
}
