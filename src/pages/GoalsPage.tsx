import { useState } from "react";
import { Plus, Target } from "lucide-react";
import {
  categoriesOf,
  fmt,
  iso,
  milestonesOf,
  type Item,
  type Milestone,
} from "../model";
import type { EntryActions } from "../components/EntryCard";
import { GoalHistory } from "../components/GoalHistory";
import { Reactions } from "../components/Reactions";

const closed = ["Dosežen", "Arhiviran"];
type Actions = EntryActions & {
  add?: () => void;
  tick: (goal: string, id: string, milestone: Milestone) => void;
  linked: (goal: string) => Promise<Item[]>;
};
function GoalCard({
  id,
  goal,
  actions,
}: {
  id: string;
  goal: Item;
  actions: Actions;
}) {
  const { uid, write, owns, edit, remove, react, tick } = actions;
  const [entries, setEntries] = useState<Item[]>(),
    [loading, setLoading] = useState(false);
  const category = actions.category(goal);
  const milestones = milestonesOf(goal);
  const late = goal.end && goal.end < iso() && !closed.includes(goal.status);
  return (
    <article className="goal-card">
      <header>
        <i
          style={{
            background: (category?.color || "#52967b") + "28",
            color: category?.color,
          }}
        >
          {category?.icon || "✦"}
        </i>
        <div>
          <h2>{goal.title}</h2>
          <small>
            {categoriesOf(goal).map(actions.categoryName).join(" + ")} ·{" "}
            {goal.status}
            {goal.audience == "Družina" && " · 🔒 Skrito"}
          </small>
        </div>
        <strong>{goal.progress} %</strong>
      </header>
      <div className="goal-bar" aria-hidden="true">
        <i style={{ width: goal.progress + "%" }} />
      </div>
      {goal.end && (
        <small className={late ? "late" : ""}>
          {late ? "Rok je potekel" : "Rok"}: {fmt(goal.end)}
        </small>
      )}
      {goal.details && <p className="whitespace-pre-line">{goal.details}</p>}
      {milestones.length > 0 && (
        <ul className="milestones" aria-label="Mejniki">
          {milestones.map(([key, m]) => (
            <li key={key} className={m.done ? "done" : ""}>
              <label>
                <input
                  type="checkbox"
                  checked={!!m.done}
                  disabled={!write}
                  onChange={(e) =>
                    tick(id, key, {
                      ...m,
                      done: e.target.checked ? iso() : "",
                      by: e.target.checked ? actions.name : "",
                    })
                  }
                />
                {m.title}
              </label>
              {m.done && (
                <small>
                  {fmt(m.done)} · {m.by}
                </small>
              )}
            </li>
          ))}
        </ul>
      )}
      <Reactions item={goal} uid={uid} react={(emoji) => react(id, emoji)} />
      {entries && <GoalHistory goal={goal} id={id} entries={entries} />}
      <div className="actions">
        <button
          disabled={loading}
          onClick={async () => {
            if (entries) return setEntries(undefined);
            setLoading(true);
            setEntries(await actions.linked(id).catch(() => undefined));
            setLoading(false);
          }}
        >
          {loading ? "Nalagam …" : entries ? "Skrij potek" : "Pokaži potek"}
        </button>
        {owns(goal) && (
          <>
            <button onClick={() => edit(goal, id)}>Uredi</button>
            <button className="danger" onClick={() => remove(id, goal)}>
              Izbriši
            </button>
          </>
        )}
      </div>
    </article>
  );
}
export function GoalsPage({
  goals,
  actions,
}: {
  goals: [string, Item][];
  actions: Actions;
}) {
  const active = goals.filter(([, x]) => !closed.includes(x.status)),
    finished = goals.filter(([, x]) => closed.includes(x.status));
  const cards = (rows: [string, Item][]) => (
    <div className="goal-grid">
      {rows.map(([id, goal]) => (
        <GoalCard
          // Ob spremembi napredka se potek naloži znova.
          key={id + goal.progress}
          id={id}
          goal={goal}
          actions={actions}
        />
      ))}
    </div>
  );
  return (
    <>
      {actions.add && (
        <div className="filters">
          <button className="primary" onClick={actions.add}>
            <Plus />
            Dodaj cilj
          </button>
        </div>
      )}
      {active.length ? (
        cards(active)
      ) : (
        <article className="empty">
          <Target />
          <p>Ni aktivnih ciljev.</p>
        </article>
      )}
      {finished.length > 0 && (
        <details className="finished">
          <summary>Doseženi in arhivirani ({finished.length})</summary>
          {cards(finished)}
        </details>
      )}
    </>
  );
}
/** Kratek seznam ciljev za Pregled in Statistiko. */
export function GoalList({
  goals,
  open,
}: {
  goals: [string, Item][];
  open: () => void;
}) {
  if (!goals.length) return <p>Ni aktivnih ciljev.</p>;
  return (
    <div className="goal-list">
      {goals.map(([id, goal]) => {
        const milestones = milestonesOf(goal);
        return (
          <button key={id} onClick={open}>
            <span>
              <b>{goal.title}</b>
              <b>{goal.progress} %</b>
            </span>
            <span className="goal-bar" aria-hidden="true">
              <i style={{ width: goal.progress + "%" }} />
            </span>
            {milestones.length > 0 && (
              <small>
                Mejniki {milestones.filter(([, m]) => m.done).length}/
                {milestones.length}
              </small>
            )}
          </button>
        );
      })}
    </div>
  );
}
