import { AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

interface FormAlertProps {
  title?: string;
  errors: string[];
  className?: string;
}

export function FormAlert({
  title = "لطفاً موارد زیر را اصلاح فرمایید",
  errors,
  className,
}: FormAlertProps) {
  if (!errors.length) return null;
  return (
    <div
      role="alert"
      className={cn(
        "rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900",
        className,
      )}
    >
      <div className="mb-2 flex items-center gap-2 font-semibold">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        {title}
      </div>
      <ul className="list-disc space-y-1 pr-5 text-xs leading-6">
        {errors.map((err) => (
          <li key={err}>{err}</li>
        ))}
      </ul>
    </div>
  );
}

export function RequiredMark() {
  return <span className="mr-0.5 text-red-500">*</span>;
}
