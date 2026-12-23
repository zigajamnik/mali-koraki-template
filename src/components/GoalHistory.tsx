import { useEffect, useRef, useState } from "react";
import { fmt, goalSeries, type Item } from "../model";

const HEIGHT = 170,
  LEFT = 38,
  RIGHT = 14,
  TOP = 14,
  BOTTOM = 26;
/** Stopničast graf: napredek se spremeni samo ob zapisu. */
export function GoalHistory({
  goal,
  id,
  entries,
}: {
  goal: Item;
  id: string;
  entries: Item[];
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320),
    [active, setActive] = useState<number>();
  useEffect(() => {
    const observer = new ResizeObserver(([e]) =>
      setWidth(Math.max(220, e.contentRect.width)),
    );
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);
  const { start, points } = goalSeries(goal, id, entries);
  if (!points.length)
    return (
      <div ref={box}>
        <p>Potek se pokaže, ko zapis povežeš s ciljem in mu vpišeš napredek.</p>
      </div>
    );
  const times = points.map((p) => new Date(p.date).getTime());
  const first = times[0],
    span = Math.max(times[times.length - 1] - first, 864e5);
  const inner = width - LEFT - RIGHT;
  // Prvi korak je malo odmaknjen, da se vidi tudi začetno stanje.
  const x = (i: number) =>
    LEFT + inner * (0.08 + 0.92 * ((times[i] - first) / span));
  const y = (value: number) =>
    TOP + (HEIGHT - TOP - BOTTOM) * (1 - value / 100);
  const line =
    `M${LEFT} ${y(start)}` +
    points.map((p, i) => `H${x(i)}V${y(p.value)}`).join("") +
    `H${width - RIGHT}`;
  const nearest = (clientX: number) => {
    const at = clientX - box.current!.getBoundingClientRect().left;
    return points.reduce(
      (best, _, i) =>
        Math.abs(x(i) - at) <= Math.abs(x(best) - at) ? i : best,
      0,
    );
  };
  const last = points.length - 1;
  const shown = active === undefined ? undefined : points[active];
  return (
    <div className="goal-history" ref={box}>
      <svg
        width={width}
        height={HEIGHT}
        role="img"
        aria-label={`Napredek od ${start} % do ${points[last].value} %`}
        onPointerMove={(e) => setActive(nearest(e.clientX))}
        onPointerDown={(e) => setActive(nearest(e.clientX))}
        onPointerLeave={() => setActive(undefined)}
      >
        {[0, 50, 100].map((v) => (
          <g key={v}>
            <line
              className="grid"
              x1={LEFT}
              x2={width - RIGHT}
              y1={y(v)}
              y2={y(v)}
            />
            <text x={LEFT - 6} y={y(v) + 4} textAnchor="end">
              {v} %
            </text>
          </g>
        ))}
        {active !== undefined && (
          <line
            className="cursor"
            x1={x(active)}
            x2={x(active)}
            y1={TOP}
            y2={HEIGHT - BOTTOM}
          />
        )}
        <path d={line} />
        {points.map((p, i) => (
          <circle
            key={i}
            cx={x(i)}
            cy={y(p.value)}
            r={i == active || i == last ? 5 : 4}
          />
        ))}
        <text x={LEFT} y={HEIGHT - 6}>
          {fmt(points[0].date)}
        </text>
        {points[last].date != points[0].date && (
          <text x={width - RIGHT} y={HEIGHT - 6} textAnchor="end">
            {fmt(points[last].date)}
          </text>
        )}
      </svg>
      {shown && (
        <div
          className="tip"
          style={{ left: Math.min(Math.max(x(active!) - 90, 0), width - 180) }}
        >
          <b>
            {shown.value} % (+{shown.gain})
          </b>
          <small>
            {fmt(shown.date)} · {shown.title}
          </small>
        </div>
      )}
      <details>
        <summary>Zapisi, ki so prispevali ({points.length})</summary>
        <table>
          <thead>
            <tr>
              <th>Datum</th>
              <th>Zapis</th>
              <th>Dodano</th>
              <th>Skupaj</th>
            </tr>
          </thead>
          <tbody>
            {points
              .map((p, i) => (
                <tr key={i}>
                  <td>{fmt(p.date)}</td>
                  <td>{p.title}</td>
                  <td>+{p.gain} %</td>
                  <td>{p.value} %</td>
                </tr>
              ))
              .reverse()}
          </tbody>
        </table>
      </details>
    </div>
  );
}
