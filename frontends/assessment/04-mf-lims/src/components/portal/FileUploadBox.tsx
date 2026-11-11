import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, FileImage, FileText, FileUp, Replace, UploadCloud, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { MOTION_MS, enterTransition, tapTransition } from "@/components/ui/motion-presets";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";
import type { Attachment } from "@/types";

interface FileUploadBoxProps {
  files: Attachment[];
  onChange: (files: Attachment[]) => void;
  label?: string;
  hint?: string;
  multiple?: boolean;
  disabled?: boolean;
  /** سقف حجم به مگابایت؛ اگر نباشد از systemSettings خوانده می‌شود (۱–۲۰). */
  maxSizeMB?: number;
}

const ACCEPT = ".pdf,.jpg,.jpeg,.png,.doc,.docx,.zip";
const ALLOWED_EXT = new Set(["pdf", "jpg", "jpeg", "png", "doc", "docx", "zip"]);

function isImageMime(mime: string) {
  return mime.startsWith("image/");
}

function fileExt(name: string) {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i + 1).toLowerCase() : "";
}

/** کارت آپلود فایل پرمیوم — الگوی 21st File Upload Card */
export function FileUploadBox({
  files,
  onChange,
  label = "بارگذاری پیوست",
  hint,
  multiple = true,
  disabled = false,
  maxSizeMB,
}: FileUploadBoxProps) {
  const settingsMax = useLimsStore((s) => s.systemSettings.maxAttachmentSizeMB ?? 10);
  const limitMB = Math.min(20, Math.max(1, maxSizeMB ?? settingsMax ?? 10));
  const limitBytes = limitMB * 1024 * 1024;
  const resolvedHint =
    hint ??
    `فرمت‌های مجاز: PDF, JPG, PNG, DOC, DOCX, ZIP — حداکثر ${toPersianDigits(limitMB)} مگابایت`;

  const inputRef = useRef<HTMLInputElement>(null);
  const replaceIdRef = useRef<string | null>(null);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [dragging, setDragging] = useState(false);
  const [formatError, setFormatError] = useState<string | null>(null);

  const handleFiles = (list: FileList | null) => {
    if (!list?.length || disabled) return;

    const accepted: File[] = [];
    const rejected: string[] = [];
    Array.from(list).forEach((file) => {
      const ext = fileExt(file.name);
      if (!ALLOWED_EXT.has(ext) || file.size > limitBytes) {
        rejected.push(file.name);
        return;
      }
      accepted.push(file);
    });

    if (rejected.length) {
      setFormatError(
        `فرمت یا حجم نامعتبر (سقف ${toPersianDigits(limitMB)}MB): ${rejected.slice(0, 3).join("، ")}${rejected.length > 3 ? "…" : ""}`,
      );
    } else {
      setFormatError(null);
    }
    if (!accepted.length) return;

    const mapped = accepted.map((file, index) => {
      const id = `local-${Date.now()}-${index}`;
      if (isImageMime(file.type)) {
        const url = URL.createObjectURL(file);
        setPreviews((prev) => ({ ...prev, [id]: url }));
      }
      return {
        id,
        file_name: file.name,
        file_url: "#",
        mime_type: file.type || "application/octet-stream",
        size_kb: Math.max(1, Math.round(file.size / 1024)),
        uploaded_by: "کاربر",
        uploaded_at_jalali: "همین حالا",
      } satisfies Attachment;
    });

    const replaceId = replaceIdRef.current;
    replaceIdRef.current = null;
    if (replaceId && mapped[0]) {
      onChange(files.map((f) => (f.id === replaceId ? mapped[0] : f)));
      setPreviews((prev) => {
        const next = { ...prev };
        delete next[replaceId];
        return next;
      });
      return;
    }

    onChange(multiple ? [...files, ...mapped].slice(0, 10) : mapped.slice(0, 1));
  };

  const removeFile = (id: string) => {
    onChange(files.filter((f) => f.id !== id));
    setPreviews((prev) => {
      const url = prev[id];
      if (url) URL.revokeObjectURL(url);
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium text-foreground">{label}</p>
      <motion.button
        type="button"
        disabled={disabled}
        onClick={() => {
          replaceIdRef.current = null;
          setFormatError(null);
          inputRef.current?.click();
        }}
        onDragEnter={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        whileHover={disabled ? undefined : { scale: 1.005 }}
        whileTap={disabled ? undefined : { scale: 0.995 }}
        transition={tapTransition}
        className={cn(
          "flex w-full flex-col items-center justify-center gap-2 rounded-[var(--radius-card)] border-2 border-dashed px-4 py-8 text-center",
          "transition-[border-color,background-color,box-shadow] duration-[var(--motion-hover)]",
          dragging
            ? "border-brand bg-brand-soft/70 shadow-[var(--elevation-card-shadow-hover)] ring-2 ring-brand/20"
            : "border-border bg-gradient-to-b from-[color:var(--color-background)] to-[color:var(--color-surface-2)] hover:border-brand/40",
          disabled && "cursor-not-allowed opacity-60",
        )}
      >
        <span
          className={cn(
            "inline-flex h-12 w-12 items-center justify-center rounded-[var(--radius-control)] transition-colors duration-[var(--motion-hover)]",
            dragging ? "bg-brand text-white" : "bg-brand/10 text-brand",
          )}
        >
          {dragging ? <UploadCloud className="h-6 w-6" /> : <FileUp className="h-6 w-6" />}
        </span>
        <span className="text-sm font-semibold text-foreground">
          {dragging ? "رها کنید تا بارگذاری شود" : "انتخاب فایل یا کشیدن و رها کردن"}
        </span>
        <span className="max-w-sm text-xs leading-6 text-muted">{resolvedHint}</span>
      </motion.button>
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        multiple={multiple}
        disabled={disabled}
        accept={ACCEPT}
        onChange={(event) => {
          handleFiles(event.target.files);
          event.target.value = "";
        }}
      />

      <AnimatePresence>
        {formatError ? (
          <motion.p
            key="fmt-err"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 2 }}
            transition={{ duration: MOTION_MS.enter / 1000 }}
            className="flex items-start gap-2 rounded-[var(--radius-control)] border border-[color:var(--color-danger)]/30 bg-[color:var(--color-danger-bg)] px-3 py-2 text-xs text-status-danger-fg"
            role="alert"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{formatError}</span>
          </motion.p>
        ) : null}
      </AnimatePresence>

      <ul className="grid gap-2 sm:grid-cols-2">
        <AnimatePresence initial={false}>
          {files.map((file) => {
            const preview = previews[file.id];
            return (
              <motion.li
                key={file.id}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={enterTransition}
                className={cn(
                  "flex items-center gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-3 text-sm",
                  "shadow-[var(--elevation-card-shadow)] transition-[box-shadow,border-color] duration-[var(--motion-hover)]",
                  "[@media(hover:hover)_and_(pointer:fine)]:hover:border-brand/25 [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[var(--elevation-card-shadow-hover)]",
                )}
              >
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[var(--radius-control)] bg-surface-2">
                  {preview ? (
                    <img src={preview} alt="" className="h-full w-full object-cover" />
                  ) : isImageMime(file.mime_type) ? (
                    <FileImage className="h-6 w-6 text-brand" />
                  ) : (
                    <FileText className="h-6 w-6 text-muted" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-foreground">{file.file_name}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    {toPersianDigits(file.size_kb)} کیلوبایت
                  </p>
                  {!disabled ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7"
                        onClick={() => {
                          replaceIdRef.current = file.id;
                          setFormatError(null);
                          inputRef.current?.click();
                        }}
                      >
                        <Replace className="h-3 w-3" />
                        جایگزینی
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 text-status-danger-fg"
                        onClick={() => removeFile(file.id)}
                      >
                        <X className="h-3 w-3" />
                        حذف
                      </Button>
                    </div>
                  ) : null}
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </div>
  );
}
