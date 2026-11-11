import { Paperclip } from "lucide-react";

import { FileUploadBox } from "@/components/portal/FileUploadBox";
import { cn } from "@/lib/utils";
import type { Attachment } from "@/types";

interface DocumentUploaderProps {
  files: Attachment[];
  onChange: (files: Attachment[]) => void;
  disabled?: boolean;
  label?: string;
}

/** پوشش سازگار F01 روی File Upload Card — فقط ظاهر؛ API آپلود دست‌نخورده */
export function DocumentUploader({
  files,
  onChange,
  disabled = false,
  label = "پیوست‌های پاسخ کارشناسی",
}: DocumentUploaderProps) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-background)]/60 p-3",
        disabled && "opacity-70",
      )}
    >
      <div className="mb-2.5 flex items-center gap-2">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)]">
          <Paperclip className="h-4 w-4" strokeWidth={1.75} />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-[color:var(--color-foreground)]">{label}</p>
          <p className="text-[11px] text-[color:var(--color-muted)]">
            PDF / JPG / PNG / DOC / DOCX / ZIP — سقف حجم از تنظیمات سیستم (پیش‌فرض ۱۰MB)
          </p>
        </div>
      </div>
      <FileUploadBox
        files={files}
        onChange={onChange}
        disabled={disabled}
        label={label}
        hint="مدارک حقوقی مرتبط با پاسخ — PDF، JPG، PNG، DOC، DOCX یا ZIP"
      />
    </div>
  );
}
