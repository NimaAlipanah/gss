import { useState } from "react";
import { Plus, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  LEGAL_REF_MAX,
  LEGAL_REF_MIN,
  joinLegalRefs,
  parseLegalRefs,
} from "@/lib/legal-refs";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";

interface LegalRefsChipBuilderProps {
  value: string;
  onChange: (joined: string) => void;
  disabled?: boolean;
  label?: string;
}

/** Chip + برای مراجع قانونی — persist به‌صورت string با جداکننده ` | `. */
export function LegalRefsChipBuilder({
  value,
  onChange,
  disabled = false,
  label = "مراجع قانونی (الزامی برای PENDING)",
}: LegalRefsChipBuilderProps) {
  const chips = parseLegalRefs(value);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  const addChip = () => {
    const next = draft.trim();
    if (!next) return;
    if (next.length < LEGAL_REF_MIN || next.length > LEGAL_REF_MAX) {
      setError(`هر مرجع بین ${toPersianDigits(LEGAL_REF_MIN)} تا ${toPersianDigits(LEGAL_REF_MAX)} کاراکتر.`);
      return;
    }
    if (chips.includes(next)) {
      setError("این مرجع قبلاً افزوده شده است.");
      return;
    }
    setError(null);
    onChange(joinLegalRefs([...chips, next]));
    setDraft("");
  };

  const removeChip = (ref: string) => {
    onChange(joinLegalRefs(chips.filter((c) => c !== ref)));
  };

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-[color:var(--color-foreground)]">
        {label}
        <span className="mr-1 text-[color:var(--color-danger-fg)]">*</span>
      </label>
      <div className="flex flex-wrap gap-1.5">
        {chips.length === 0 ? (
          <p className="text-xs text-[color:var(--color-muted)]">هنوز مرجعی افزوده نشده.</p>
        ) : (
          chips.map((ref) => (
            <Badge
              key={ref}
              tone="neutral"
              className="max-w-full gap-1 px-2 py-1 text-[11px] font-normal"
            >
              <span className="truncate">{ref}</span>
              {!disabled ? (
                <button
                  type="button"
                  aria-label="حذف مرجع"
                  className="shrink-0 rounded-sm opacity-70 hover:opacity-100"
                  onClick={() => removeChip(ref)}
                >
                  <X className="h-3 w-3" />
                </button>
              ) : null}
            </Badge>
          ))
        )}
      </div>
      {!disabled ? (
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[12rem] flex-1 space-y-1">
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addChip();
                }
              }}
              placeholder="ماده / آیین‌نامه / بخشنامه…"
              className="h-9 bg-[color:var(--color-background)]"
              maxLength={LEGAL_REF_MAX}
            />
            <p
              className={cn(
                "text-[10px] tabular-nums",
                draft.trim().length > 0 &&
                  (draft.trim().length < LEGAL_REF_MIN || draft.trim().length > LEGAL_REF_MAX)
                  ? "text-[color:var(--color-danger-fg)]"
                  : "text-[color:var(--color-muted)]",
              )}
            >
              {toPersianDigits(draft.trim().length)} / {toPersianDigits(LEGAL_REF_MAX)}
            </p>
          </div>
          <Button type="button" size="sm" variant="secondary" onClick={addChip}>
            <Plus className="h-3.5 w-3.5" />
            افزودن
          </Button>
        </div>
      ) : null}
      {error ? (
        <p className="text-xs text-[color:var(--color-danger-fg)]" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
