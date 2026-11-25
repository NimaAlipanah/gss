export class ApiError extends Error {
  status: number;
  code?: string;
  payload?: Record<string, unknown>;
  constructor(message: string, status: number, code?: string, payload?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.payload = payload;
  }
}

const TOKEN = "lims_token";
const USER = "lims_user";
/** نقش فعال SSO — Gateway برای legal-inquiry X-Active-Role نمی‌گذارد؛ FE می‌فرستد. */
const ACTIVE_ROLE = "lims_active_role";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(TOKEN);
}

export function saveSession(token: string, user: unknown) {
  sessionStorage.setItem(TOKEN, token);
  sessionStorage.setItem(USER, JSON.stringify(user));
}

export function readUser<T>(): T | null {
  if (typeof window === "undefined") return null;
  const raw = sessionStorage.getItem(USER);
  return raw ? (JSON.parse(raw) as T) : null;
}

export function saveActiveRole(notation: string | null | undefined) {
  if (typeof window === "undefined") return;
  const value = typeof notation === "string" ? notation.trim() : "";
  if (value) sessionStorage.setItem(ACTIVE_ROLE, value);
  else sessionStorage.removeItem(ACTIVE_ROLE);
}

export function getActiveRole(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(ACTIVE_ROLE);
}

/** فقط JWT دمو — نقش فعال SSO را پاک نکن (وگرنه X-Active-Role بعد از SSO از دست می‌رود). */
export function clearMockSession() {
  sessionStorage.removeItem(TOKEN);
  sessionStorage.removeItem(USER);
}

export function clearSession() {
  clearMockSession();
  sessionStorage.removeItem(ACTIVE_ROLE);
}

function withActiveRoleHeader(headers: Headers) {
  const active = getActiveRole();
  if (active && !headers.has("X-Active-Role")) headers.set("X-Active-Role", active);
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  withActiveRoleHeader(headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  // مسیر `/api/...` همان‌origin می‌ماند؛ Vite به Gateway پروکسی می‌کند.
  // Cookie `_lsr` با credentials:include (بدون Bearer جعلی برای سشن Shell).
  const res = await fetch(path, { ...init, headers, credentials: init.credentials ?? "include" });
  const text = await res.text();
  let data: Record<string, unknown> | null = null;
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = { message: text };
    }
  }
  // مسیرهای عمومی FAQ: 401 مهمان = بدون clearSession و بدون پرش لاگین
  if (res.status === 401 && token && !isGuestReadableApiPath(path)) {
    clearSession();
    const BASE = "/legal-inquiry";
    if (typeof window !== "undefined" && !window.location.pathname.startsWith(BASE)) window.location.href = BASE + "/";
  }
  if (!res.ok) {
    throw new ApiError(
      (data?.message as string) || "خطا در انجام عملیات",
      res.status,
      data?.code as string | undefined,
      data ?? undefined,
    );
  }
  return data as T;
}


/** FAQ/بانک عمومی — مهمان بدون سشن Gateway نباید به لاگین پرتاب شود. */
export function isGuestReadableApiPath(path: string): boolean {
  const p = path.split("?")[0] ?? "";
  return p === "/api/faq" || p.startsWith("/api/faq/") || p.startsWith("/api/public/");
}

export async function downloadFile(path: string, filename: string) {
  const token = getToken();
  const headers = new Headers(token ? { Authorization: `Bearer ${token}` } : {});
  withActiveRoleHeader(headers);
  // همان سیاست api(): مسیر `/api/...` + cookie session از طریق Vite → Gateway.
  const response = await fetch(path, {
    credentials: "include",
    headers,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message || "دریافت فایل انجام نشد.");
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
