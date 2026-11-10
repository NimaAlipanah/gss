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
    <div className="rounded-xl border border-white/10 bg-slate-950/95 px-3 py-2.5 text-xs text-slate-50 shadow-xl backdrop-blur">
      {label !== undefined && label !== "" ? (
        <p className="mb-1.5 border-b border-white/10 pb-1.5 font-semibold text-white">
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
            <span className="text-slate-300">{item.name}</span>
            <span className="mr-auto font-semibold text-white">
              {toPersianDigits(item.value ?? "—")}
              {valueSuffix}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
