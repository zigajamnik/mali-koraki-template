import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts";
import type { ChartRow } from "./MinutesChart";

export default function Chart({ data }: { data: ChartRow[] }) {
  return (
    <ResponsiveContainer width="100%" height={210}>
      <BarChart data={data}>
        <CartesianGrid vertical={false} strokeDasharray="4 5" />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={false}
          fontSize={12}
        />
        <Tooltip />
        <Bar
          dataKey="minutes"
          name="Minute"
          radius={[7, 7, 0, 0]}
          maxBarSize={38}
        >
          {data.map((row, i) => (
            <Cell key={i} fill={row.highlight ? "#245742" : "#a8bfa5"} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
