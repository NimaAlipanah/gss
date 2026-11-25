"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, getToken } from "@/lib/api";
import { env } from "@/src/env";
import {
  PUBLIC_ROLE_CODES,
  ROLE_FA,
  SessionUser,
  labelForNotation,
  mapNotation,
  useAuth,
} from "./auth";
import { DEMO_ACCOUNTS, demoRoleLabel } from "./demo-accounts";
import { Icon, type IconName } from "./icon";

type SwitchItem = {
  key: string;
  kind: "sso" | "demo";
  label: string;
  name: string;
  roleCode: string;
  scope: "NATIONAL" | "PROVINCE";
};

/** کاتالوگ سوییچ مدیر سیستم — نوتیشن‌های UPRO استاندارد پایلوت */
const ADMIN_SWITCH_CATALOG: {
  branch: string;
  notation: string;
  label: string;
  roleCode: string;
  scope: "NATIONAL" | "PROVINCE";
}[] = [
  {
    // فرهنگی فعلاً = roles.admin (نقش :cultural از upro برداشته شده)
    branch: "roles.admin",
    notation: "roles.admin@IR2O2O9zOq1Ot1",
    label: "متقاضی",
    roleCode: "CULTURAL",
    scope: "NATIONAL",
  },
  {
    branch: "roles.student",
    notation: "roles.student@IR2O2O9zOq1Ot1",
    label: "دانش‌آموز",
    roleCode: "STUDENT",
    scope: "NATIONAL",
  },
  {
    branch: "apps.legal-inquiry.roles.legal-inquiry:expert",
    notation: "apps.legal-inquiry.roles.legal-inquiry:expert@IR2O2O9zOq1Ot1",
    label: "کارشناس حقوقی ستاد",
    roleCode: "LEGAL_EXPERT",
    scope: "NATIONAL",
  },
  {
    branch: "apps.legal-inquiry.roles.legal-inquiry:expert-province",
    notation: "apps.legal-inquiry.roles.legal-inquiry:expert-province@IR2O2O9z",
    label: "کارشناس استان",
    roleCode: "LEGAL_EXPERT",
    scope: "PROVINCE",
  },
  {
    branch: "apps.legal-inquiry.roles.legal-inquiry:director",
    notation: "apps.legal-inquiry.roles.legal-inquiry:director@IR2O2",
    label: "مدیرکل حقوقی",
    roleCode: "DIRECTOR_GENERAL",
    scope: "NATIONAL",
  },
  {
    branch: "apps.legal-inquiry.roles.legal-inquiry:auditor",
    notation: "apps.legal-inquiry.roles.legal-inquiry:auditor@IR2O2O9zOq1Ot1",
    label: "واحد نظارتی",
    roleCode: "AUDITOR",
    scope: "NATIONAL",
  },
  {
    branch: "apps.legal-inquiry.roles.legal-inquiry:app-manager",
    notation: "apps.legal-inquiry.roles.legal-inquiry:app-manager@IR2O2",
    label: "مدیر سیستم",
    roleCode: "ADMIN",
    scope: "NATIONAL",
  },
];

/** خط ۱ سوییچر: فقط نام نقش فارسی. */
function roleLine(user: SessionUser): string {
  if (user.role === "LEGAL_EXPERT" && user.scope === "PROVINCE") return "کارشناس استان";
  return ROLE_FA[user.role] ?? "نقش";
}

function roleIcon(roleCode: string, scope: "NATIONAL" | "PROVINCE"): IconName {
  if (roleCode === "STUDENT") return "student";
  if (roleCode === "CULTURAL" || roleCode === "TEACHER" || roleCode === "PUBLIC" || roleCode === "APPLICANT") {
    return "book";
  }
  if (roleCode === "LEGAL_EXPERT") return "inbox";
  if (roleCode === "DIRECTOR_GENERAL") return "check";
  if (roleCode === "ADMIN") return "settings";
  if (roleCode === "AUDITOR") return "shield";
  if (scope === "PROVINCE") return "inbox";
  return "person";
}

function roleTone(roleCode: string, scope: "NATIONAL" | "PROVINCE"): string {
  if (roleCode === "STUDENT") return "tone-amber";
  if (roleCode === "CULTURAL" || roleCode === "TEACHER") return "tone-plum";
  if (roleCode === "PUBLIC" || roleCode === "APPLICANT") return "tone-gold";
  if (roleCode === "LEGAL_EXPERT" && scope === "PROVINCE") return "tone-teal";
  if (roleCode === "LEGAL_EXPERT") return "tone-emerald";
  if (roleCode === "DIRECTOR_GENERAL") return "tone-sky";
  if (roleCode === "ADMIN") return "tone-teal";
  if (roleCode === "AUDITOR") return "tone-slate";
  return "tone-slate";
}

function partitionItems(items: SwitchItem[]) {
  const general: SwitchItem[] = [];
  const org: SwitchItem[] = [];
  for (const item of items) {
    if (PUBLIC_ROLE_CODES.has(item.roleCode)) general.push(item);
    else org.push(item);
  }
  return { general, org };
}

function CheckMark() {
  return (
    <svg className="rs-check" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 12l5 5L20 6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** سوییچ نقش — لیست از سشن SSO (یا حساب‌های آزمایشی موجود در DEV). */
export function RoleSwitcher() {
  const { user, setUser, refreshSession } = useAuth();
  const router = useRouter();
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [focusIndex, setFocusIndex] = useState(0);

  const canDemoSwitch = Boolean(import.meta.env.DEV && (env.MOCK_LOGIN_ENABLED || getToken()));

  const items = useMemo((): SwitchItem[] => {
    if (!user) return [];
    const sessionRoles = Array.isArray(user.roles) ? user.roles : [];
    const isAppManager = sessionRoles.some((r) =>
      (r.split("@")[0] ?? "").toLowerCase().includes("legal-inquiry:app-manager"),
    ) || user.role === "ADMIN";

    if (sessionRoles.length > 0) {
      const fromSession = sessionRoles.map((notation) => {
        const mapped = mapNotation(notation);
        const roleCode = mapped?.role ?? "UNKNOWN";
        const scope = mapped?.scope ?? "NATIONAL";
        return {
          key: notation,
          kind: "sso" as const,
          label: labelForNotation(notation),
          name: user.fullName,
          roleCode,
          scope,
        };
      });
      // مدیر سیستم: اگر هنوز همه نقش‌ها در سشن نیست، کاتالوگ کامل را هم نشان بده (سوییچ SSO)
      if (!isAppManager) return fromSession;
      const have = new Set(fromSession.map((i) => (i.key.split("@")[0] ?? "").toLowerCase()));
      const extras: SwitchItem[] = ADMIN_SWITCH_CATALOG.filter((n) => !have.has(n.branch)).map((n) => ({
        key: n.notation,
        kind: "sso" as const,
        label: n.label,
        name: user.fullName,
        roleCode: n.roleCode,
        scope: n.scope,
      }));
      return [...fromSession, ...extras];
    }
    if (!canDemoSwitch) return [];
    return DEMO_ACCOUNTS.map((account) => ({
      key: account.username,
      kind: "demo" as const,
      label: demoRoleLabel(account, ROLE_FA),
      name: account.name,
      roleCode: account.role,
      scope: account.username === "expert2" ? ("PROVINCE" as const) : ("NATIONAL" as const),
    }));
  }, [user, canDemoSwitch]);

  const { general, org } = useMemo(() => partitionItems(items), [items]);
  const flat = useMemo(() => [...general, ...org], [general, org]);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!user) return null;

  const activeKey =
    items.find((item) =>
      item.kind === "sso"
        ? item.key === (user.activeRole ?? items[0]?.key)
        : item.key === user.username,
    )?.key ?? items[0]?.key;

  const triggerRole = roleLine(user);
  const triggerName = user.fullName || "کاربر";
  const triggerCode = user.role;
  const triggerScope = user.scope;

  if (items.length <= 1 && !canDemoSwitch) {
    return (
      <div className="userchip rs-duotone">
        <div>
          <strong>{triggerRole}</strong>
          <small>{triggerName}</small>
        </div>
      </div>
    );
  }

  async function switchSso(notation: string) {
    if (!user || notation === user.activeRole) {
      setOpen(false);
      return;
    }
    setPending(true);
    setError(null);
    try {
      const res = await fetch(`${env.API_SSO}/active-role`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ app: env.APP_NAME, role: notation }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        throw new Error(body?.message || "سوییچ نقش ناموفق بود");
      }
      await refreshSession();
      setOpen(false);
      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "سوییچ نقش ناموفق بود");
    } finally {
      setPending(false);
    }
  }

  async function switchDemo(username: string) {
    if (!username || username === user?.username) {
      setOpen(false);
      return;
    }
    setPending(true);
    setError(null);
    try {
      const result = await api<{ token: string; user: SessionUser }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username }),
      });
      setUser(result.user, result.token);
      setOpen(false);
      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "سوییچ نقش ناموفق بود");
    } finally {
      setPending(false);
    }
  }

  function selectItem(item: SwitchItem) {
    if (pending) return;
    if (item.kind === "sso") void switchSso(item.key);
    else void switchDemo(item.key);
  }

  function onTriggerKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setOpen(true);
      const idx = Math.max(0, flat.findIndex((i) => i.key === activeKey));
      setFocusIndex(idx);
    }
  }

  function onListKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocusIndex((i) => Math.min(flat.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocusIndex((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const item = flat[focusIndex];
      if (item) selectItem(item);
    } else if (e.key === "Home") {
      e.preventDefault();
      setFocusIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setFocusIndex(flat.length - 1);
    }
  }

  function renderSection(title: string, sectionItems: SwitchItem[], showDivider: boolean) {
    if (sectionItems.length === 0) return null;
    return (
      <>
        {showDivider ? <div className="rs-divider" role="separator" /> : null}
        <div className="rs-section-label">{title}</div>
        {sectionItems.map((item) => {
          const isActive = item.key === activeKey;
          const flatIndex = flat.findIndex((f) => f.key === item.key);
          const focused = open && flatIndex === focusIndex;
          return (
            <button
              key={item.key}
              type="button"
              role="option"
              aria-selected={isActive}
              disabled={pending}
              className={`rs-option${isActive ? " is-active" : ""}${focused ? " is-focused" : ""}`}
              onClick={() => selectItem(item)}
              onMouseEnter={() => setFocusIndex(flatIndex)}
            >
              <span className="rs-option-main">
                <span className={`rs-badge ${roleTone(item.roleCode, item.scope)}`} aria-hidden>
                  <Icon name={roleIcon(item.roleCode, item.scope)} />
                </span>
                <span className="rs-option-text">
                  <span className="rs-option-title">{item.label}</span>
                  <span className="rs-option-name">{item.name}</span>
                </span>
              </span>
              {isActive ? <CheckMark /> : <span className="rs-check-slot" aria-hidden />}
            </button>
          );
        })}
      </>
    );
  }

  const bothSections = general.length > 0 && org.length > 0;

  return (
    <div className={`rs-root${pending ? " is-pending" : ""}`} ref={rootRef} dir="rtl">
      <button
        type="button"
        className="rs-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        disabled={pending}
        title={`${triggerRole} — ${triggerName}`}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={onTriggerKey}
      >
        <span className={`rs-badge ${roleTone(triggerCode, triggerScope)}`} aria-hidden>
          <Icon name={roleIcon(triggerCode, triggerScope)} />
        </span>
        <span className="rs-trigger-text">
          <strong className="rs-trigger-role">{triggerRole}</strong>
          <small className="rs-trigger-name">{triggerName}</small>
        </span>
        <span className={`rs-chevron${open ? " is-open" : ""}`} aria-hidden>
          <svg viewBox="0 0 24 24" fill="none">
            <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>

      {open ? (
        <div
          id={listId}
          className="rs-popover"
          role="listbox"
          aria-label="انتخاب نقش"
          tabIndex={-1}
          onKeyDown={onListKey}
        >
          <div className="rs-scroll">
            {renderSection("نقش‌های عمومی (عمومی)", general, false)}
            {renderSection("نقش‌های سازمانی (اختصاصی)", org, bothSections)}
          </div>
        </div>
      ) : null}

      {error ? (
        <span className="userchip-error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
