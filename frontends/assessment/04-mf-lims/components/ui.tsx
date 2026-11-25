"use client";

import { useEffect, useRef, useState } from "react";
import { STATUS_META, toFaDigits, formatJalali, type InquiryStatus } from "@lims/shared";
import { Icon, type IconName } from "./icon";

/** اسکلت صفحه — به‌جای صفحه سفید هنگام لود. */
export function Loading({ label = "در حال دریافت اطلاعات" }: { label?: string }) {
  return (
    <div className="page-skeleton" role="status" aria-busy="true" aria-label={label}>
      <div className="sk sk-title" />
      <div className="sk sk-sub" />
      <div className="sk-kpis">
        <div className="sk sk-card" />
        <div className="sk sk-card" />
        <div className="sk sk-card" />
        <div className="sk sk-card" />
      </div>
      <div className="sk sk-panel" />
      <div className="sk sk-line" />
      <div className="sk sk-line" />
      <div className="sk sk-line short" />
    </div>
  );
}

/** اسکلت پوسته وقتی نشست هنوز آماده نیست. */
export function ShellSkeleton({ label = "در حال بررسی نشست" }: { label?: string }) {
  return (
    <div className="shell-skeleton" aria-busy="true" aria-label={label}>
      <div className="demo-strip" />
      <header className="topbar">
        <div className="sk sk-brand" />
        <div className="sk sk-search" />
        <div className="sk sk-chip" />
      </header>
      <div className="shell">
        <nav className="side" aria-hidden>
          <div className="sk sk-nav" />
          <div className="sk sk-nav" />
          <div className="sk sk-nav" />
          <div className="sk sk-nav" />
          <div className="sk sk-nav" />
        </nav>
        <main className="main">
          <Loading label={label} />
        </main>
      </div>
    </div>
  );
}

export function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="state">
      <svg width="72" height="48" viewBox="0 0 72 48" aria-hidden>
        <rect x="6" y="8" width="60" height="32" rx="6" fill="#e7eef5" />
        <path d="M16 20h28M16 28h18" stroke="#8aa0b8" strokeWidth="2" />
      </svg>
      <h3 style={{ margin: "8px 0 0", color: "var(--navy)" }}>{title}</h3>
      <p>{text}</p>
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="banner bad" role="alert">
      {message}
      {onRetry ? (
        <button className="btn small secondary" style={{ marginInlineStart: 8 }} onClick={onRetry}>
          تلاش دوباره
        </button>
      ) : null}
    </div>
  );
}

const STATUS_ICON: Record<string, IconName> = {
  SUBMITTED: "inbox",
  IN_REVIEW: "search",
  PENDING_APPROVAL: "bell",
  RETURNED: "form",
  APPROVED: "check",
  PUBLISHED: "book",
  REJECTED: "close",
  EXPIRED: "pulse",
  CLOSED: "folder",
  UNPUBLISHED: "shield",
};

/** Color + icon + Persian label — never color-only. */
export function Badge({ status, label }: { status: string; label: string }) {
  const meta = STATUS_META[status as InquiryStatus];
  const text = label || meta?.label || status;
  const code = meta?.code;
  return (
    <span className={`badge s-${status}`} title={code ? `${code} · ${text}` : text}>
      <Icon name={STATUS_ICON[status] ?? "pulse"} />
      <span>{text}</span>
      {code ? <small className="tabular" aria-hidden>{code}</small> : null}
    </span>
  );
}

export function SlaBadge({ level, label }: { level: string; label: string }) {
  const cls =
    level === "red" || level === "expired"
      ? "sla-red"
      : level === "yellow"
        ? "sla-yellow"
        : level === "closed"
          ? "sla-closed"
          : "sla-ok";
  const icon: IconName = level === "red" || level === "expired" ? "pulse" : level === "yellow" ? "bell" : "check";
  return (
    <span className={`badge ${cls}`}>
      <Icon name={icon} />
      {label}
    </span>
  );
}

/** Compact SLA progress chrome for cartable rows. */
export function SlaBar({
  level,
  label,
  remainingDays,
}: {
  level: string;
  label: string;
  remainingDays?: number;
}) {
  const pct =
    level === "closed" || level === "expired"
      ? 100
      : level === "red"
        ? 18
        : level === "yellow"
          ? 48
          : Math.max(20, Math.min(92, ((remainingDays ?? 10) / 30) * 100));
  return (
    <div className={`sla-bar ${level}`} style={{ ["--pct" as string]: `${pct}%` }} title={label}>
      <div className="track" aria-hidden>
        <div className="fill" />
      </div>
      <SlaBadge level={level} label={label} />
    </div>
  );
}

export function PargarChip({
  status,
  letterNo,
}: {
  status?: string | null;
  letterNo?: string | null;
}) {
  if (!status && !letterNo) return <span className="hint">—</span>;
  const cls = status === "FAILED" ? "failed" : status === "SENT" ? "sent" : "";
  const label =
    status === "FAILED"
      ? "خطای پرگار"
      : status === "SENT"
        ? "ارسال‌شده"
        : status === "PENDING"
          ? "در صف پرگار"
          : letterNo
            ? "دارای نامه"
            : "پرگار";
  return (
    <span className={`pargar-chip ${cls}`} title={letterNo || label}>
      <Icon name="send" />
      <span>{label}</span>
      {letterNo ? <bdi className="tabular">{letterNo}</bdi> : null}
    </span>
  );
}

export function TrackingCode({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard may be blocked */
    }
  }
  return (
    <button type="button" className="btn small ghost tracking-id" onClick={() => void copy()} title="کپی کد رهگیری" aria-label={`کپی ${value}`}>
      <bdi className="tabular">{value}</bdi>
      {copied ? " ✓" : ""}
    </button>
  );
}

export function FaDate({ value, time = false }: { value?: string | null; time?: boolean }) {
  if (!value) return <>—</>;
  return <span className="tabular">{formatJalali(value, time)}</span>;
}

export function FaNum({ value }: { value: number | string }) {
  return <span className="tabular">{toFaDigits(value)}</span>;
}

export function Field({
  id,
  label,
  required,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`field ${error ? "invalid" : ""}`}>
      {label ? (
        <label htmlFor={id}>
          {label} {required ? <span className="req">*</span> : null}
        </label>
      ) : null}
      {children}
      <div className="hint">
        <span>{hint}</span>
      </div>
      {error ? (
        <span className="err" id={`${id}-err`} role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}

export function Dialog({
  title,
  children,
  onClose,
  header,
  className,
  icon,
  flush = false,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  /** اگر ست شود، به‌جای هدر استاندارد سبز رندر می‌شود. */
  header?: React.ReactNode;
  className?: string;
  /** آیکن اختیاری در بج هدر سبز */
  icon?: IconName;
  /** بدون wrapper بدنه — وقتی خود caller بدنه/فوتر دارد (مثل تخصیص نقش) */
  flush?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
      element?.close();
    };
  }, []);

  const head = header ?? (
    <div className="dialog-head">
      <div className="dialog-head-main">
        {icon ? (
          <span className="dialog-head-badge" aria-hidden>
            <Icon name={icon} />
          </span>
        ) : null}
        <h3>{title}</h3>
      </div>
      <button type="button" className="dialog-close" aria-label="بستن" onClick={onClose}>
        ×
      </button>
    </div>
  );

  return (
    <dialog
      ref={dialog}
      className={`dialog${className ? ` ${className}` : ""}`}
      aria-label={title}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
    >
      {head}
      {flush ? children : <div className="dialog-body">{children}</div>}
    </dialog>
  );
}

export function Emblem({ light = false }: { light?: boolean }) {
  const ink = light ? "#f4efe4" : "#103B3A";
  const gold = "#C29346";
  return (
    <svg className="emblem" viewBox="0 0 64 64" role="img" aria-label="نماد نمایشی سامانه، نه نشان رسمی">
      <circle cx="32" cy="32" r="30" fill={light ? "none" : "#f8f1de"} stroke={gold} strokeWidth="2" />
      <path d="M18 40 V28 h6 l8-8 8 8 h6 v12 h-8 v-6 h-12 v6 z" fill={ink} />
      <rect x="22" y="42" width="20" height="3" fill={gold} />
    </svg>
  );
}

export function Pagination({ page, pageSize, total, busy, onPage }: {
  page: number; pageSize: number; total: number; busy?: boolean; onPage: (page: number) => void;
}) {
  const last = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  if (total === 0) return null;
  const pages = Array.from({ length: last }, (_, i) => i + 1)
    .filter((n) => n === 1 || n === last || Math.abs(n - page) <= 1);
  return (
    <nav className="pagination" aria-label="صفحه‌بندی">
      <span className="pagination-range" aria-live="polite">
        نمایش {toFaDigits(from)} تا {toFaDigits(to)} از {toFaDigits(total)}
      </span>
      <div className="pagination-controls">
        <button className="btn small secondary" type="button" disabled={busy || page <= 1} onClick={() => onPage(page - 1)}>
          <span className="previous-icon"><Icon name="arrow" /></span> قبلی
        </button>
        {pages.map((n, idx) => {
          const prev = pages[idx - 1];
          return (
            <span key={n} className="pagination-pages">
              {prev != null && n - prev > 1 ? <span className="pagination-gap">…</span> : null}
              <button
                type="button"
                className={`btn small ${n === page ? "" : "secondary"}`}
                aria-current={n === page ? "page" : undefined}
                disabled={busy}
                onClick={() => onPage(n)}
              >
                {toFaDigits(n)}
              </button>
            </span>
          );
        })}
        <button className="btn small secondary" type="button" disabled={busy || page >= last} onClick={() => onPage(page + 1)}>
          بعدی <Icon name="arrow" />
        </button>
      </div>
    </nav>
  );
}
