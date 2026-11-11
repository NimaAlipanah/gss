import { useMemo, useState } from "react";
import { Check, Minus, Shield, UserCog } from "lucide-react";

import { PageHeader } from "@/components/ui/page-header";
import { SurfaceCard } from "@/components/ui/surface-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { ROLE_LABELS, type SystemRole } from "@/types";
import { useLimsStore } from "@/store/lims-store";

const ASSIGNABLE: SystemRole[] = [
  "ROLE_EXPERT",
  "ROLE_MANAGER",
  "ROLE_ADMIN",
  "ROLE_USER",
  "GUEST_INACTIVE",
];

/** ماتریس خلاصه — فقط نمایش ادمین؛ منطق دسترسی را تغییر نمی‌دهد */
const ACCESS_MATRIX: Array<{
  capability: string;
  admin: boolean;
  manager: boolean;
  expert: boolean;
  user: boolean;
}> = [
  { capability: "تنظیمات SLA و نقش‌ها", admin: true, manager: false, expert: false, user: false },
  { capability: "تأیید/رد/بازگردانی", admin: false, manager: true, expert: false, user: false },
  { capability: "تدوین پاسخ F01", admin: false, manager: false, expert: true, user: false },
  { capability: "ثبت استعلام پورتال", admin: false, manager: false, expert: false, user: true },
];

export default function SystemRolesPage() {
  const currentUser = useLimsStore((s) => s.currentUser);
  const staffDirectory = useLimsStore((s) => s.staffDirectory);
  const assignStaffRole = useLimsStore((s) => s.assignStaffRole);
  const toggleStaffActive = useLimsStore((s) => s.toggleStaffActive);
  const [message, setMessage] = useState<string | null>(null);
  const [draftRoles, setDraftRoles] = useState<Record<string, SystemRole>>({});
  const [query, setQuery] = useState("");
  const [pendingToggleId, setPendingToggleId] = useState<string | null>(null);

  const isAdmin = currentUser.role === "ROLE_ADMIN";
  const isManager = currentUser.role === "ROLE_MANAGER";

  const rows = useMemo(() => {
    return staffDirectory
      .filter((staff) => staff.id !== currentUser.id)
      .filter((staff) => {
        // RFP: مدیرکل دامنه ملی — بدون قفل استان؛ فقط کارشناس
        if (isManager) {
          return staff.role === "ROLE_EXPERT";
        }
        return true;
      })
      .filter((staff) => {
        const q = query.trim();
        if (!q) return true;
        return (
          staff.full_name.includes(q) ||
          staff.province.includes(q) ||
          (staff.hrm.personnel_code ?? "").includes(q)
        );
      });
  }, [staffDirectory, currentUser, isManager, query]);

  const pendingStaff = staffDirectory.find((s) => s.id === pendingToggleId) ?? null;

  return (
    <div className="space-y-5">
      <PageHeader
        title="مدیریت کاربران و نقش‌های ستادی"
        description={
          isManager
            ? "نمای ملی کارشناسان حقوقی (بدون قفل استان) — حساب جاری در جدول نیست"
            : "نمای سراسری مدیر سیستم — حساب جاری در جدول نمایش داده نمی‌شود"
        }
      />

      {message ? (
        <div className="rounded-[var(--radius-control)] border border-[color:var(--color-ok)]/25 bg-[color:var(--color-ok-bg)] px-3 py-2 text-sm text-[color:var(--color-ok-fg)]">
          {message}
        </div>
      ) : null}

      <SurfaceCard as="section" padded={false}>
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--color-border)] px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)]">
              <UserCog className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[color:var(--color-foreground)]">
                {isManager ? "کارشناسان استان" : "فهرست کارکنان"}
              </h2>
              <p className="text-xs text-[color:var(--color-muted)]">
                {isManager
                  ? "فقط وضعیت فعال/غیرفعال — اعطای نقش سیستمی مجاز نیست"
                  : "نقش سیستمی · وضعیت دسترسی ستادی"}
              </p>
            </div>
          </div>
          <Input
            className="h-9 max-w-md rounded-[var(--radius-control)] bg-[color:var(--color-background)]"
            placeholder="جستجو بر اساس نام، استان یا کد پرسنلی"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </header>

        <div className={cn("p-3", isManager ? "space-y-1.5" : "space-y-2")}>
          {rows.length === 0 ? (
            <p className="rounded-[var(--radius-control)] border border-dashed border-[color:var(--color-border)] bg-[color:var(--color-background)] px-4 py-8 text-center text-sm text-[color:var(--color-muted)]">
              کاربری با شرایط فعلی یافت نشد.
            </p>
          ) : (
            rows.map((staff) => {
              const selected = draftRoles[staff.id] ?? staff.role;
              const active = staff.is_active !== false;

              if (isManager) {
                return (
                  <div
                    key={staff.id}
                    className={cn(
                      "grid items-center gap-2 rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-background)] px-3 py-2.5",
                      "grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto]",
                      !active && "opacity-80",
                    )}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-[color:var(--color-foreground)]">
                          {staff.full_name}
                        </p>
                        <Badge
                          tone={staff.role === "GUEST_INACTIVE" ? "warning" : "draft"}
                          className="shrink-0"
                        >
                          {ROLE_LABELS[staff.role]}
                        </Badge>
                        <Badge tone={active ? "safe" : "danger"} className="shrink-0">
                          {active ? "فعال" : "غیرفعال"}
                        </Badge>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-[color:var(--color-muted)]">
                        {staff.province} · {staff.org_unit ?? "—"} ·{" "}
                        {staff.hrm.personnel_code ?? "بدون کد پرسنلی"}
                      </p>
                      <p className="mt-1 text-[11px] text-[color:var(--color-muted)]">
                        تغییر نقش فقط توسط مدیر سیستم
                      </p>
                    </div>

                    <div className="flex justify-end">
                      <Button
                        type="button"
                        size="sm"
                        variant={active ? "outline" : "success"}
                        className={cn(
                          "min-w-[5.5rem]",
                          active &&
                            "border-[color:var(--color-danger)]/30 text-[color:var(--color-danger-fg)] hover:bg-[color:var(--color-danger-bg)]",
                        )}
                        onClick={() => setPendingToggleId(staff.id)}
                      >
                        {active ? "غیرفعال‌سازی" : "فعال‌سازی"}
                      </Button>
                    </div>
                  </div>
                );
              }

              /* Admin (و سایر نقش‌های مجاز nav) — layout قبلی با کنترل نقش */
              return (
                <div
                  key={staff.id}
                  className={cn(
                    "grid items-center gap-3 rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-background)] px-3 py-3",
                    "grid-cols-1 sm:grid-cols-[1fr_220px_auto]",
                    !active && "opacity-80",
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[color:var(--color-foreground)]">
                      {staff.full_name}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[color:var(--color-muted)]">
                      {staff.province} · {staff.org_unit ?? "—"} ·{" "}
                      {staff.hrm.personnel_code ?? "بدون کد پرسنلی"}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Badge tone={staff.role === "GUEST_INACTIVE" ? "warning" : "draft"}>
                        {ROLE_LABELS[staff.role]}
                      </Badge>
                      <Badge tone={active ? "safe" : "danger"}>
                        {active ? "فعال" : "غیرفعال"}
                      </Badge>
                    </div>
                  </div>

                  <div className="min-w-0">
                    {isAdmin ? (
                      <label className="block space-y-1">
                        <span className="text-[11px] font-medium text-[color:var(--color-muted)]">
                          نقش پیشنهادی
                        </span>
                        <select
                          className="h-10 w-full rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-background)] px-3 text-sm text-[color:var(--color-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-action)]/30"
                          value={selected}
                          onChange={(e) =>
                            setDraftRoles((prev) => ({
                              ...prev,
                              [staff.id]: e.target.value as SystemRole,
                            }))
                          }
                        >
                          {ASSIGNABLE.map((role) => (
                            <option key={role} value={role}>
                              {ROLE_LABELS[role]}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : (
                      <p className="text-xs text-[color:var(--color-muted)]">
                        تغییر نقش فقط توسط مدیر سیستم
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {isAdmin ? (
                      <Button
                        type="button"
                        size="sm"
                        className="min-w-[5.5rem]"
                        onClick={() => {
                          const result = assignStaffRole(staff.id, selected);
                          setMessage(result.message);
                          if (result.ok) toast(result.message);
                        }}
                      >
                        اعمال نقش
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      size="sm"
                      variant={active ? "outline" : "success"}
                      className={cn(
                        "min-w-[5.5rem]",
                        active &&
                          "border-[color:var(--color-danger)]/30 text-[color:var(--color-danger-fg)] hover:bg-[color:var(--color-danger-bg)]",
                      )}
                      onClick={() => setPendingToggleId(staff.id)}
                    >
                      {active ? "غیرفعال‌سازی" : "فعال‌سازی"}
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </SurfaceCard>

      {isAdmin ? (
        <SurfaceCard as="section" padded={false}>
          <header className="flex items-center gap-3 border-b border-[color:var(--color-border)] px-4 py-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)]">
              <Shield className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[color:var(--color-foreground)]">
                ماتریس دسترسی خلاصه
              </h2>
              <p className="text-xs text-[color:var(--color-muted)]">
                ROLE_ADMIN · ROLE_MANAGER · ROLE_EXPERT · متقاضی پورتال
              </p>
            </div>
          </header>

          <div className="overflow-x-auto p-3">
            <table className="min-w-full border-separate border-spacing-0 text-sm">
              <thead className="sticky top-0 z-10">
                <tr className="text-xs text-[color:var(--color-muted)]">
                  <th className="sticky right-0 bg-[color:var(--color-surface-2)] px-3 py-2.5 text-right font-medium">
                    قابلیت
                  </th>
                  <th className="bg-[color:var(--color-surface-2)] px-3 py-2.5 text-center font-medium">ادمین</th>
                  <th className="bg-[color:var(--color-surface-2)] px-3 py-2.5 text-center font-medium">مدیرکل</th>
                  <th className="bg-[color:var(--color-surface-2)] px-3 py-2.5 text-center font-medium">کارشناس</th>
                  <th className="bg-[color:var(--color-surface-2)] px-3 py-2.5 text-center font-medium">کاربر</th>
                </tr>
              </thead>
              <tbody>
                {ACCESS_MATRIX.map((row) => (
                  <tr key={row.capability} className="border-t border-[color:var(--color-border)]">
                    <td className="sticky right-0 border-t border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2.5 font-medium text-[color:var(--color-foreground)]">
                      {row.capability}
                    </td>
                    <MatrixCell allowed={row.admin} />
                    <MatrixCell allowed={row.manager} />
                    <MatrixCell allowed={row.expert} />
                    <MatrixCell allowed={row.user} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SurfaceCard>
      ) : null}

      <ConfirmModal
        open={Boolean(pendingStaff)}
        title={
          pendingStaff && pendingStaff.is_active !== false
            ? "غیرفعال‌سازی کاربر"
            : "فعال‌سازی کاربر"
        }
        description="تغییر وضعیت دسترسی کاربر به سامانه ستادی"
        confirmLabel={
          pendingStaff && pendingStaff.is_active !== false ? "غیرفعال‌سازی" : "فعال‌سازی"
        }
        danger={pendingStaff?.is_active !== false}
        onClose={() => setPendingToggleId(null)}
        onConfirm={() => {
          if (!pendingStaff) return;
          const result = toggleStaffActive(pendingStaff.id);
          setMessage(result.message);
          if (result.ok) toast(result.message);
        }}
      />
    </div>
  );
}

function MatrixCell({ allowed }: { allowed: boolean }) {
  return (
    <td className="border-t border-[color:var(--color-border)] px-3 py-2.5 text-center">
      <span
        className={cn(
          "inline-flex h-7 w-7 items-center justify-center rounded-full",
          allowed
            ? "bg-[color:var(--color-ok-bg)] text-[color:var(--color-ok-fg)]"
            : "bg-[color:var(--color-background)] text-[color:var(--color-muted)]",
        )}
        aria-label={allowed ? "مجاز" : "غیرمجاز"}
      >
        {allowed ? <Check className="h-3.5 w-3.5" strokeWidth={2.25} /> : <Minus className="h-3.5 w-3.5" />}
      </span>
    </td>
  );
}
