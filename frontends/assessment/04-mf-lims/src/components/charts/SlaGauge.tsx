import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";

import { CHART } from "@/components/charts/chart-theme";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";

export function SlaGauge({
  label,
  value,
  hint,
}: {
  label: string;
  value: number;
  hint?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const tone =
    clamped >= 85 ? CHART.teal : clamped >= 65 ? CHART.amber : CHART.rose;
  const data = [
    { name: "ok", value: clamped },
    { name: "rest", value: 100 - clamped },
  ];

  return (
    <div className="rounded-2xl border border-border/80 bg-gradient-to-b from-surface to-surface-2/90 p-4 text-center shadow-sm">
      <p className="text-xs font-medium text-muted">{label}</p>
      <div className="relative mx-auto mt-2 h-36 w-full max-w-[180px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              startAngle={210}
              endAngle={-30}
              innerRadius="72%"
              outerRadius="96%"
              stroke="none"
              paddingAngle={2}
            >
              <Cell fill={tone} />
              <Cell fill={CHART.track} />
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-3">
          <p className={cn("text-3xl font-bold tracking-tight")} style={{ color: tone }}>
            {toPersianDigits(clamped)}
            <span className="text-base">٪</span>
          </p>
        </div>
      </div>
      {hint ? <p className="mt-1 text-[11px] leading-5 text-muted">{hint}</p> : null}
    </div>
  );
}
