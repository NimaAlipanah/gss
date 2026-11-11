import * as React from "react";

import { RequiredMark } from "@/components/ui/form-alert";
import { Input } from "@/components/ui/input";
import { findUnauthorizedChars, isAllowedPersianAdminText } from "@/lib/input-sanitize";
import { cn } from "@/lib/utils";

interface PersianTextFieldProps extends Omit<React.ComponentProps<"input">, "onChange"> {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  required?: boolean;
  invalid?: boolean;
  error?: string;
  hint?: string;
}

/** ورودی متنی با اعتبارسنجی حروف فارسی/عربی و علائم اداری */
export function PersianTextField({
  value,
  onChange,
  label,
  required,
  invalid,
  error,
  hint,
  className,
  id,
  ...props
}: PersianTextFieldProps) {
  const inputId = id ?? "persian-field";
  const unauthorized = findUnauthorizedChars(value);
  const charInvalid = value.length > 0 && !isAllowedPersianAdminText(value);
  const showInvalid = Boolean(invalid || charInvalid || error);

  return (
    <div className="space-y-1.5">
      {label ? (
        <label htmlFor={inputId} className="block text-sm font-medium text-foreground">
          {label}
          {required ? <RequiredMark /> : null}
        </label>
      ) : null}
      <Input
        id={inputId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "bg-[color:var(--color-background)]",
          showInvalid &&
            "border-[color:var(--color-danger)] focus-visible:ring-[color:var(--color-danger)]/30",
          className,
        )}
        aria-invalid={showInvalid}
        {...props}
      />
      {charInvalid ? (
        <p className="text-xs text-status-danger-fg">
          نویسه‌های غیرمجاز: {unauthorized.map((c) => `"${c}"`).join("، ")}
        </p>
      ) : null}
      {error && !charInvalid ? <p className="text-xs text-status-danger-fg">{error}</p> : null}
      {hint && !error && !charInvalid ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}
