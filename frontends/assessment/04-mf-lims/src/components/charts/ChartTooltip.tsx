import { toPersianDigits } from "@/lib/persian";

type TooltipPayloadItem = {
  name?: string;
  value?: number | string;
  color?: string;
  dataKey?: string | number;
};

interface ChartTooltipProps {
  active?: boolean;
  label?: string | number;
  payload?: TooltipPayloadItem[];
  valueSuffix?: string;
}

export function ChartTooltip({ active, label, payload, valueSuffix = "" }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-xl border border-border bg-[color:var(--color-surface-2)] px-3 py-2.5 text-xs text-foreground shadow-xl backdrop-blur">
      {label !== undefined && label !== "" ? (
        <p className="mb-1.5 border-b border-border pb-1.5 font-semibold text-foreground">
          {toPersianDigits(String(label))}
        </p>
      ) : null}
      <ul className="space-y-1">
        {payload.map((item, idx) => (
          <li key={`${item.dataKey ?? item.name}-${idx}`} className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ background: item.color ?? "#60A5FA" }}
            />
            <span className="text-muted">{item.name}</span>
            <span className="mr-auto font-semibold text-foreground">
              {toPersianDigits(item.value ?? "—")}
              {valueSuffix}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
