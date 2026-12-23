import { Component, lazy, Suspense, type ReactNode } from "react";

export type ChartRow = { label: string; minutes: number; highlight?: boolean };
// Knjižnica za grafe je velika, zato se naloži ločeno od dnevnika.
const Chart = lazy(() => import("./Chart"));

/** Če se graf ne naloži (npr. po objavi nove različice), ostalo deluje naprej. */
class ChartBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <p>Grafa ni bilo mogoče naložiti. Osvežite stran.</p>
    ) : (
      this.props.children
    );
  }
}
export function MinutesChart({
  title,
  data,
}: {
  title: string;
  data: ChartRow[];
}) {
  return (
    <article>
      <h2>
        {title} <small>min</small>
      </h2>
      <ChartBoundary>
        <Suspense fallback={<div style={{ height: 210 }} />}>
          <Chart data={data} />
        </Suspense>
      </ChartBoundary>
    </article>
  );
}
