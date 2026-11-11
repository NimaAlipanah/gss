import * as React from "react";

import { RequiredMark } from "@/components/ui/form-alert";
import { Textarea } from "@/components/ui/textarea";
import { findUnauthorizedChars, isAllowedPersianAdminText } from "@/lib/input-sanitize";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";

interface CharacterCounterTextareaProps extends Omit<React.ComponentProps<"textarea">, "onChange"> {
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  minLength?: number;
  label?: string;
  hint?: string;
  required?: boolean;
  invalid?: boolean;
}

export function CharacterCounterTextarea({
  value,
  onChange,
  maxLength,
  minLength,
  label,
  hint,
  required,
  invalid,
  className,
  id,
  ...props
}: CharacterCounterTextareaProps) {
  const count = value.length;
  const over = count > maxLength;
  const underMin = typeof minLength === "number" && count > 0 && count < minLength;
  const charInvalid = value.length > 0 && !isAllowedPersianAdminText(value);
  const unauthorized = findUnauthorizedChars(value);
  const inputId = id ?? "char-textarea";
  const showInvalid = Boolean(invalid || over || underMin || charInvalid);

  return (
    <div className="space-y-1.5">
      {label ? (
        <label htmlFor={inputId} className="block text-sm font-medium text-foreground">
          {label}
          {required ? <RequiredMark /> : null}
        </label>
      ) : null}
      <Textarea
        id={inputId}
        value={value}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          "bg-[color:var(--color-background)]",
          showInvalid &&
            "border-[color:var(--color-danger)] focus-visible:ring-[color:var(--color-danger)]/30",
          className,
        )}
        aria-invalid={showInvalid}
        {...props}
      />
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className={cn(underMin || charInvalid ? "text-status-danger-fg" : "text-muted")}>
          {charInvalid
            ? `نویسه‌های غیرمجاز: ${unauthorized.map((c) => `"${c}"`).join("، ")}`
            : hint ?? (minLength ? `حداقل ${toPersianDigits(minLength)} کاراکتر` : "")}
        </span>
        <span className={cn("tabular-nums", over ? "text-status-danger-fg" : "text-muted")}>
          {toPersianDigits(count)} / {toPersianDigits(maxLength)}
        </span>
      </div>
    </div>
  );
}
