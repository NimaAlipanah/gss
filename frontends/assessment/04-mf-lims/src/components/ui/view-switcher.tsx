import { LayoutGrid, List, Table2 } from "lucide-react";
import { cn } from "@/lib/utils";

export type ListViewMode = "table" | "list" | "grid";

const MODES: Array<{ id: ListViewMode; label: string; icon: typeof Table2 }> = [
  { id: "table", label: "جدولی", icon: Table2 },
  { id: "list", label: "زیر هم", icon: List },
  { id: "grid", label: "پنجره‌ای", icon: LayoutGrid },
];

interface ViewSwitcherProps {
  value: ListViewMode;
  onChange: (mode: ListViewMode) => void;
  className?: string;
}

export function ViewSwitcher({ value, onChange, className }: ViewSwitcherProps) {
  return (
    <div
      className={cn(
        "inline-flex rounded-xl border border-border bg-white p-0.5 shadow-sm",
        className,
      )}
      role="group"
      aria-label="حالت نمایش فهرست"
    >
      {MODES.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => onChange(id)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition",
            value === id
              ? "bg-brand text-white"
              : "text-muted hover:bg-slate-50 hover:text-foreground",
          )}
        >
          <Icon className="h-3.5 w-3.5" />
          {label}
        </button>
      ))}
    </div>
  );
}
