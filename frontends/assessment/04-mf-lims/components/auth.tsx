"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { clearSession, readUser, saveSession } from "@/lib/api";
import { env } from "@/src/env";

export interface SessionUser {
  id: string;
  username: string;
  fullName: string;
  role: string;
  scope: "NATIONAL" | "PROVINCE";
  province: string | null;
  orgUnit: string | null;
  /** نوتیشن‌های IAM اپ از visible-sections — منبع دینامیک سوییچر */
  roles?: string[];
  activeRole?: string | null;
  unread?: number;
}

const Ctx = createContext<{
  user: SessionUser | null;
  ready: boolean;
  setUser: (user: SessionUser | null, token?: string) => void;
  logout: () => void;
  refreshSession: () => Promise<void>;
} | null>(null);

type GatewayScope = "NATIONAL" | "PROVINCE";

/**
 * نگاشت نقش Gateway به نقش داخلی — آینهٔ read-only از
 * `services/assessment/04-legal-inquiry/src/auth/gateway-role.ts`
 * (import مستقیم از سرویس ممنوع است؛ مرز فرانت/بک).
 */
const ROLE_TABLE: Record<string, { role: string; scope: GatewayScope }> = {
  "apps.legal-inquiry.roles.legal-inquiry:director": { role: "DIRECTOR_GENERAL", scope: "NATIONAL" },
  "apps.legal-inquiry.roles.legal-inquiry:expert-province": { role: "LEGAL_EXPERT", scope: "PROVINCE" },
  "apps.legal-inquiry.roles.legal-inquiry:expert": { role: "LEGAL_EXPERT", scope: "NATIONAL" },
  "apps.legal-inquiry.roles.legal-inquiry:app-manager": { role: "ADMIN", scope: "NATIONAL" },
  "apps.legal-inquiry.roles.legal-inquiry:auditor": { role: "AUDITOR", scope: "NATIONAL" },
  "apps.legal-inquiry.roles.legal-inquiry:cultural": { role: "CULTURAL", scope: "NATIONAL" },
  "roles.student": { role: "STUDENT", scope: "NATIONAL" },
  "roles.admin": { role: "ADMIN", scope: "NATIONAL" },
};

const ROLE_RANK = ["DIRECTOR_GENERAL", "ADMIN", "AUDITOR", "LEGAL_EXPERT", "STUDENT", "CULTURAL"];

function lookup(raw: string): { role: string; scope: GatewayScope } | null {
  const key = raw.split("@")[0]?.trim().toLowerCase() ?? "";
  return ROLE_TABLE[key] ?? null;
}

function pickRole(roles: string[]): { role: string; scope: GatewayScope } {
  const mapped = (roles ?? [])
    .map((entry) => lookup(entry))
    .filter((item): item is { role: string; scope: GatewayScope } => item !== null)
    .sort((a, b) => ROLE_RANK.indexOf(a.role) - ROLE_RANK.indexOf(b.role));
  return mapped[0] ?? { role: "CULTURAL", scope: "NATIONAL" };
}

interface VisibleSectionsResponse {
  ok?: boolean;
  sections?: string[];
  user?: {
    id?: string;
    username?: string;
    displayName?: string;
    roles?: string[];
    activeRole?: string | null;
  };
}

/** نقش داخلی + scope از نوتیشن IAM (آینهٔ ROLE_TABLE). */
export function mapNotation(raw: string): { role: string; scope: GatewayScope } | null {
  return lookup(raw);
}

function mapSessionUser(payload: VisibleSectionsResponse | null): SessionUser | null {
  const raw = payload?.user;
  if (!raw?.id) return null;
  const roles = Array.isArray(raw.roles) ? raw.roles.filter((r) => typeof r === "string" && r.trim()) : [];
  const activeRaw = typeof raw.activeRole === "string" ? raw.activeRole.trim() : "";
  const activeRole = activeRaw && roles.includes(activeRaw) ? activeRaw : null;
  const fromActive = activeRole ? lookup(activeRole) : null;
  const chosen = fromActive ?? pickRole(roles);
  const provincePart = activeRole?.includes("@") ? activeRole.split("@")[1]?.trim() || null : null;
  return {
    id: String(raw.id),
    username: raw.username ?? String(raw.id),
    fullName: raw.displayName ?? raw.username ?? String(raw.id),
    role: chosen.role,
    scope: chosen.scope,
    province: chosen.scope === "PROVINCE" ? provincePart : null,
    orgUnit: null,
    roles,
    activeRole,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);

  const fetchSession = useCallback(async () => {
    try {
      const res = await fetch(`${env.API_SSO}/me/legal-inquiry/visible-sections`, {
        credentials: "include",
      });
      if (!res.ok) {
        setUserState((current) => (current && readUser<SessionUser>() ? current : null));
        return;
      }
      const data = (await res.json().catch(() => null)) as VisibleSectionsResponse | null;
      const next = mapSessionUser(data);
      // در حالت cookie-session چیزی در sessionStorage ذخیره نمی‌کنیم (بدون token ساختگی)
      setUserState(next);
    } catch {
      setUserState((current) => (current && readUser<SessionUser>() ? current : null));
    }
  }, []);

  useEffect(() => {
    const local = readUser<SessionUser>();
    if (local) {
      setUserState(local);
      setReady(true);
      return;
    }
    void fetchSession().finally(() => setReady(true));
  }, [fetchSession]);

  function setUser(next: SessionUser | null, token?: string) {
    if (next && token) saveSession(token, next);
    if (!next) clearSession();
    setUserState(next);
  }

  const refreshSession = useCallback(async () => {
    await fetchSession();
  }, [fetchSession]);

  return (
    <Ctx.Provider value={{ user, ready, setUser, logout: () => setUser(null), refreshSession }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("auth");
  return ctx;
}

export const ROLE_FA: Record<string, string> = {
  ADMIN: "مدیر سیستم",
  DIRECTOR_GENERAL: "مدیرکل حقوقی",
  LEGAL_EXPERT: "کارشناس حقوقی ستاد",
  STUDENT: "دانش‌آموز",
  CULTURAL: "فرهنگی",
  AUDITOR: "واحد نظارتی",
  PUBLIC: "عموم",
  TEACHER: "فرهنگی",
  APPLICANT: "متقاضی",
};

/** نقش‌های عمومی — بقیه سازمانی/اختصاصی (شامل نقش ناشناختهٔ DB). */
export const PUBLIC_ROLE_CODES = new Set(["STUDENT", "CULTURAL", "PUBLIC", "TEACHER", "APPLICANT"]);

export function labelForNotation(notation: string): string {
  const mapped = lookup(notation);
  if (mapped?.role === "LEGAL_EXPERT" && mapped.scope === "PROVINCE") {
    const organ = notation.split("@")[1]?.trim();
    return organ ? `کارشناس استان` : "کارشناس استان";
  }
  if (mapped) return ROLE_FA[mapped.role] ?? mapped.role;
  const branch = notation.split("@")[0] ?? notation;
  const leaf = branch.split(/[:.]/).filter(Boolean).pop() ?? notation;
  return leaf;
}

export function inquiryPath(role: string, id: string) {
  if (role === "DIRECTOR_GENERAL") return `/manager/inquiries/${id}`;
  if (role === "LEGAL_EXPERT") return `/expert/inquiries/${id}`;
  if (role === "ADMIN" || role === "AUDITOR") return `/my/inquiries/${id}`;
  return `/my/inquiries/${id}`;
}
