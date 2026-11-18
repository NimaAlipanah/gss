"use client";
import { useMemo, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Dialog, ErrorBox, Loading } from "@/components/ui";
import { Icon, type IconName } from "@/components/icon";

interface LocalUser {
  id: string;
  fullName: string;
  username: string;
  role: string;
  scope: string;
  province: string | null;
  active: boolean;
}

interface Assignment {
  rowId: number;
  prRandId: string;
  natcode: string;
  fullName: string;
  branch: string;
  roleLabel: string;
  orPath: string | null;
  active: boolean;
}

interface RoleOption {
  key: string;
  label: string;
  group: string;
  defaultOrPath: string;
}

interface LookupResult {
  person: { randId: string; natcode: string; fullName: string };
  profiles: { rowId: number; branch: string; roleLabel: string; orPath: string | null; active: boolean }[];
  availableRoles: RoleOption[];
}

type ExpertScope = "" | "hq" | "province";

const ROLE_BLURB: Record<string, string> = {
  cultural: "ثبت و پیگیری استعلام",
  student: "ثبت درخواست و پیگیری شخصی",
  director: "تأیید نهایی، امضای دیجیتال و انتشار",
  auditor: "پایش لاگ ممیزی و گزارش‌های SLA",
  expert: "بررسی پرونده‌ها و تدوین پاسخ حقوقی",
};

function roleTone(key: string): string {
  if (key === "cultural") return "tone-plum";
  if (key === "student") return "tone-amber";
  if (key === "director") return "tone-sky";
  if (key === "auditor") return "tone-slate";
  if (key === "expert" || key === "expert-province") return "tone-emerald";
  return "tone-slate";
}

function roleIcon(key: string): IconName {
  if (key === "student") return "student";
  if (key === "cultural") return "book";
  if (key === "director") return "check";
  if (key === "auditor") return "shield";
  if (key === "expert" || key === "expert-province") return "inbox";
  return "person";
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 1);
  return `${parts[0]!.slice(0, 1)}${parts[parts.length - 1]!.slice(0, 1)}`;
}

function toggleExclusive(selected: string[], role: RoleOption, on: boolean): string[] {
  if (!on) return selected.filter((key) => key !== role.key);
  let next = selected.filter((key) => key !== role.key);
  if (role.group === "public" || role.group === "staff") {
    const peers = new Set(
      role.group === "public" ? ["cultural", "student"] : ["expert", "expert-province", "director"],
    );
    next = next.filter((key) => !peers.has(key));
  }
  next.push(role.key);
  return next;
}

export default function UsersPage() {
  const locals = useApi<LocalUser[]>("/api/admin/users");
  const assignments = useApi<Assignment[]>("/api/admin/roles/assignments");
  const [assignOpen, setAssignOpen] = useState(false);
  const [natcode, setNatcode] = useState("");
  const [lookup, setLookup] = useState<LookupResult | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [expertOn, setExpertOn] = useState(false);
  const [expertScope, setExpertScope] = useState<ExpertScope>("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  const canExpertHq = Boolean(lookup?.availableRoles.some((r) => r.key === "expert"));
  const canExpertProvince = Boolean(lookup?.availableRoles.some((r) => r.key === "expert-province"));
  const showExpert = canExpertHq || canExpertProvince;

  const flatRoles = useMemo(
    () => (lookup?.availableRoles ?? []).filter((r) => r.key !== "expert" && r.key !== "expert-province"),
    [lookup],
  );

  const staffRoles = useMemo(
    () => flatRoles.filter((r) => r.group === "staff" || r.group === "auditor"),
    [flatRoles],
  );
  const publicRoles = useMemo(
    () => flatRoles.filter((r) => r.group === "public"),
    [flatRoles],
  );

  const expertReady =
    !expertOn
    || (expertScope === "hq" && canExpertHq)
    || (expertScope === "province" && canExpertProvince);

  const canSubmit = (picked.length > 0 || expertOn) && expertReady;

  function resetExpert() {
    setExpertOn(false);
    setExpertScope("");
  }

  function onExpertToggle(on: boolean) {
    if (!on) {
      resetExpert();
      return;
    }
    setExpertOn(true);
    setPicked((prev) => prev.filter((key) => key !== "director"));
    setExpertScope(canExpertHq ? "hq" : canExpertProvince ? "province" : "");
  }

  function onPickRole(role: RoleOption, on: boolean) {
    if (on && role.group === "staff") resetExpert();
    setPicked((prev) => toggleExclusive(prev, role, on));
  }

  function closeAssign() {
    if (busy) return;
    setAssignOpen(false);
    setError(null);
    setLookup(null);
    setPicked([]);
    resetExpert();
  }

  async function runLookup() {
    setBusy(true);
    setError(null);
    setOkMsg(null);
    setLookup(null);
    setPicked([]);
    resetExpert();
    try {
      const data = await api<LookupResult>(`/api/admin/roles/lookup?nationalCode=${encodeURIComponent(natcode.trim())}`);
      setLookup(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : err instanceof Error ? err.message : "استعلام ناموفق");
    } finally {
      setBusy(false);
    }
  }

  async function runAssign() {
    if (!lookup || !canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      const jobs: Array<{ roleKey: string }> = picked.map((roleKey) => ({ roleKey }));
      if (expertOn) {
        if (expertScope === "hq") jobs.push({ roleKey: "expert" });
        // استان: بدون UI استان — سرور defaultOrPath نقش expert-province را می‌گذارد
        if (expertScope === "province") jobs.push({ roleKey: "expert-province" });
      }
      for (const job of jobs) {
        await api("/api/admin/roles/assign", {
          method: "POST",
          body: JSON.stringify({
            nationalCode: lookup.person.natcode,
            roleKey: job.roleKey,
          }),
        });
      }
      setOkMsg(jobs.length > 1 ? "نقش‌ها ثبت شد." : "نقش ثبت شد.");
      setLookup(null);
      setNatcode("");
      setPicked([]);
      resetExpert();
      setAssignOpen(false);
      await assignments.reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : err instanceof Error ? err.message : "تخصیص ناموفق");
      await assignments.reload();
    } finally {
      setBusy(false);
    }
  }

  function renderRoleCard(role: RoleOption) {
    const checked = picked.includes(role.key);
    const tone = roleTone(role.key);
    return (
      <label key={role.key} className={`ra-role ${tone}${checked ? " is-on" : ""}`}>
        <span className="ra-role-main">
          <input
            type="checkbox"
            checked={checked}
            disabled={busy}
            onChange={(e) => onPickRole(role, e.target.checked)}
          />
          <span className="ra-badge" aria-hidden>
            <Icon name={roleIcon(role.key)} />
          </span>
          <span className="ra-role-text">
            <span className="ra-role-title">{role.label}</span>
            <span className="ra-role-sub">{ROLE_BLURB[role.key] ?? "سطح دسترسی این نقش"}</span>
          </span>
        </span>
        {checked ? <span className="ra-active-pill">فعال</span> : null}
      </label>
    );
  }

  if ((locals.loading && !locals.data) || (assignments.loading && !assignments.data)) return <Loading />;
  if (locals.error && !locals.data) return <ErrorBox message={locals.error} onRetry={locals.reload} />;

  return (
    <>
      <div className="page-head">
        <div>
          <h2>مدیریت نقش کاربران</h2>
          <p>نقش‌های UPRO از entity؛ تخصیص با کد ملی. مدیر سیستم از این مسیر داده نمی‌شود.</p>
        </div>
        <button
          type="button"
          className="btn"
          onClick={() => { setAssignOpen(true); setError(null); setOkMsg(null); }}
        >
          تخصیص نقش
        </button>
      </div>
      {okMsg ? <div className="banner good" role="status">{okMsg}</div> : null}
      {error && !assignOpen ? <ErrorBox message={error} /> : null}
      {assignments.error ? <ErrorBox message={assignments.error} onRetry={assignments.reload} /> : null}

      <div className="card table-wrap" style={{ marginBottom: 18 }}>
        <h3 style={{ marginTop: 0 }}>نقش‌های فعلی (entity)</h3>
        {!assignments.data?.length ? (
          <p className="hint">تخصیص LIMS در upro یافت نشد.</p>
        ) : (
          <table className="responsive">
            <thead>
              <tr>
                <th>نام</th>
                <th>کد ملی</th>
                <th>نقش</th>
                <th>مسیر سازمان</th>
                <th>وضعیت</th>
              </tr>
            </thead>
            <tbody>
              {assignments.data.map((row) => (
                <tr key={row.rowId}>
                  <td data-label="نام">{row.fullName}</td>
                  <td data-label="کد ملی"><bdi className="tabular">{row.natcode}</bdi></td>
                  <td data-label="نقش">{row.roleLabel}</td>
                  <td data-label="مسیر"><bdi>{row.orPath || "—"}</bdi></td>
                  <td data-label="وضعیت">
                    <span className={`badge ${row.active ? "sla-ok" : ""}`}>{row.active ? "فعال" : "غیرفعال"}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card table-wrap">
        <h3 style={{ marginTop: 0 }}>کاربران محلی سامانه</h3>
        <p className="hint">آینهٔ دمو/سشن محلی — منبع حقیقت نقش، جدول بالا است.</p>
        {locals.data ? (
          <table className="responsive">
            <thead>
              <tr>
                <th>نام</th>
                <th>شناسه</th>
                <th>نقش محلی</th>
                <th>دامنه</th>
                <th>وضعیت</th>
              </tr>
            </thead>
            <tbody>
              {locals.data.map((user) => (
                <tr key={user.id}>
                  <td data-label="نام">{user.fullName}</td>
                  <td data-label="شناسه"><bdi>{user.username}</bdi></td>
                  <td data-label="نقش">{user.role}</td>
                  <td data-label="دامنه">{user.scope === "NATIONAL" ? "ملی" : user.province}</td>
                  <td data-label="وضعیت">
                    <span className={`badge ${user.active ? "sla-ok" : ""}`}>{user.active ? "فعال" : "غیرفعال"}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </div>

      {assignOpen ? (
        <Dialog
          title="تخصیص نقش و سطح دسترسی"
          icon="shield"
          className="ra-dialog"
          flush
          onClose={closeAssign}
        >
          <div className="ra-body">
            {error ? <ErrorBox message={error} /> : null}

            <div className="ra-lookup">
              <label htmlFor="assign-natcode">کد ملی کاربر</label>
              <div className="ra-lookup-row">
                <input
                  id="assign-natcode"
                  inputMode="numeric"
                  autoComplete="off"
                  className="ra-input"
                  value={natcode}
                  disabled={busy}
                  onChange={(e) => setNatcode(e.target.value.replace(/\D/g, "").slice(0, 12))}
                  placeholder="۰۰۱۲۳۴۵۶۷۸"
                />
                <button
                  type="button"
                  className="ra-btn-primary"
                  disabled={busy || natcode.length < 8}
                  onClick={() => void runLookup()}
                >
                  {busy && !lookup ? "…" : "استعلام"}
                </button>
              </div>
            </div>

            {lookup ? (
              <>
                <div className="ra-person">
                  <div className="ra-person-main">
                    <span className="ra-avatar" aria-hidden>{initials(lookup.person.fullName)}</span>
                    <span className="ra-person-text">
                      <strong>{lookup.person.fullName}</strong>
                      <bdi className="ra-rand">{lookup.person.randId}</bdi>
                    </span>
                  </div>
                  <span className="ra-verified">
                    <Icon name="check" />
                    هویت تأییدشده
                  </span>
                </div>

                {lookup.profiles.length > 0 ? (
                  <p className="ra-current hint">
                    نقش فعلی:
                    {" "}
                    {lookup.profiles.map((p) => p.roleLabel).join(" · ")}
                  </p>
                ) : (
                  <p className="ra-current hint">نقشی برای این اپ ندارد.</p>
                )}

                {!showExpert && flatRoles.length === 0 ? (
                  <p className="hint">نقش قابل افزودن با قوانین انحصار باقی نمانده.</p>
                ) : (
                  <div className="ra-sections">
                    {(showExpert || staffRoles.length > 0) ? (
                      <section className="ra-section">
                        <div className="ra-section-label">نقش‌های سازمانی (اختصاصی)</div>
                        <div className="ra-role-list">
                          {showExpert ? (
                            <div className={`ra-role tone-emerald${expertOn ? " is-on" : ""}`}>
                              <label className="ra-role-main">
                                <input
                                  type="checkbox"
                                  checked={expertOn}
                                  disabled={busy}
                                  onChange={(e) => onExpertToggle(e.target.checked)}
                                />
                                <span className="ra-badge" aria-hidden>
                                  <Icon name="inbox" />
                                </span>
                                <span className="ra-role-text">
                                  <span className="ra-role-title">کارشناس حقوقی</span>
                                  <span className="ra-role-sub">{ROLE_BLURB.expert}</span>
                                </span>
                              </label>
                              {expertOn ? <span className="ra-active-pill">فعال</span> : null}
                              {expertOn ? (
                                <div className="ra-scope" role="group" aria-label="دامنه کارشناس">
                                  <div className="ra-seg">
                                    <button
                                      type="button"
                                      className={expertScope === "hq" ? "on" : ""}
                                      disabled={busy || !canExpertHq}
                                      onClick={() => setExpertScope("hq")}
                                    >
                                      ستاد
                                    </button>
                                    <button
                                      type="button"
                                      className={expertScope === "province" ? "on" : ""}
                                      disabled={busy || !canExpertProvince}
                                      onClick={() => setExpertScope("province")}
                                    >
                                      استان
                                    </button>
                                  </div>
                                </div>
                              ) : null}
                            </div>
                          ) : null}
                          {staffRoles.map(renderRoleCard)}
                        </div>
                      </section>
                    ) : null}

                    {publicRoles.length > 0 ? (
                      <section className="ra-section">
                        {(showExpert || staffRoles.length > 0) ? <div className="ra-divider" role="separator" /> : null}
                        <div className="ra-section-label">نقش‌های عمومی</div>
                        <div className="ra-role-list">
                          {publicRoles.map(renderRoleCard)}
                        </div>
                      </section>
                    ) : null}
                  </div>
                )}
              </>
            ) : null}
          </div>

          {lookup ? (
            <div className="ra-foot">
              <button
                type="button"
                className="ra-btn-primary"
                disabled={busy || !canSubmit}
                onClick={() => void runAssign()}
              >
                <Icon name="shield" />
                ثبت تخصیص نقش‌ها
              </button>
              <button type="button" className="ra-btn-secondary" disabled={busy} onClick={closeAssign}>
                انصراف
              </button>
            </div>
          ) : null}
        </Dialog>
      ) : null}
    </>
  );
}
