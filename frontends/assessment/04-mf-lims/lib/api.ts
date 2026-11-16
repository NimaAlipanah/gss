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
  // مرورگر همان‌origin است (پورت خود MF، بدون پروکسی Gateway)؛ مسیر `/api/...` را دست نمی‌زنیم
  // تا route handler سمت Next (`app/api/[...path]`) آن را به Gateway پروکسی کند.
  const res = await fetch(path, { ...init, headers });
  const text = await res.text();
  let data: Record<string, unknown> | null = null;
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = { message: text };
    }
  }
  if (res.status === 401 && token) {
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


export async function downloadFile(path: string, filename: string) {
  const token = getToken();
  // همان سیاست api(): در مرورگر مسیر `/api/...` باقی می‌ماند تا از پروکسی Next به Gateway برود.
  const response = await fetch(path, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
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
