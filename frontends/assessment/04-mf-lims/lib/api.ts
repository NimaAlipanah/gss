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

export function clearSession() {
  sessionStorage.removeItem(TOKEN);
  sessionStorage.removeItem(USER);
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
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
  // همان سیاست api(): مسیر `/api/...` + cookie session از طریق Vite → Gateway.
  const response = await fetch(path, {
    credentials: "include",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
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
