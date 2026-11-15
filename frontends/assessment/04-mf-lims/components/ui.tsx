"use client";

import { useEffect, useRef } from "react";
import { Icon } from "./icon";
import { formatJalali, toFaDigits } from "@lims/shared";

export function Loading({ label = "در حال دریافت اطلاعات" }: { label?: string }) {
  return (
    <div className="state" role="status">
      <span className="spinner" aria-hidden />
      {label}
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

export function Badge({ status, label }: { status: string; label: string }) {
  return (
    <span className={`badge s-${status}`}>
      <i aria-hidden />
      {label}
    </span>
  );
}

export function SlaBadge({ level, label }: { level: string; label: string }) {
  const cls = level === "red" || level === "expired" ? "sla-red" : level === "yellow" ? "sla-yellow" : "sla-ok";
  return <span className={`badge ${cls}`}>{label}</span>;
}

export function FaDate({ value, time = false }: { value?: string | null; time?: boolean }) {
  if (!value) return <>—</>;
  return <>{formatJalali(value, time)}</>;
}

export function FaNum({ value }: { value: number | string }) {
  return <>{toFaDigits(value)}</>;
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
      <label htmlFor={id}>
        {label} {required ? <span className="req">*</span> : null}
      </label>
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
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog ref={dialog} className="dialog" aria-label={title} onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <h3>{title}</h3>
      {children}
    </dialog>
  );
}

export function Emblem({ light = false }: { light?: boolean }) {
  const ink = light ? "#f4efe4" : "#0c2340";
  const gold = "#c4a35a";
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
  if (page === 1 && last === 1) return null;
  return (
    <nav className="pagination" aria-label="صفحه‌بندی">
      <button className="btn small secondary" disabled={busy || page <= 1} onClick={() => onPage(page - 1)}>
        <span className="previous-icon"><Icon name="arrow" /></span> قبلی
      </button>
      <span aria-live="polite">صفحه {toFaDigits(page)} از {toFaDigits(last)}</span>
      <button className="btn small secondary" disabled={busy || page >= last} onClick={() => onPage(page + 1)}>
        بعدی <Icon name="arrow" />
      </button>
    </nav>
  );
}
