import { useCallback, useEffect, useState } from "react";

function errorFromStatus(status: number, fallback: string): string {
  if (status === 403) return "شما با نقش فعلی به این بخش دسترسی ندارید.";
  if (status === 404) return "منبع درخواستی یافت نشد.";
  if (status === 502 || status === 503) {
    return "سرویس مدیریت دانش موقتاً در دسترس نیست.";
  }
  if (status >= 500) return "سرویس مدیریت دانش موقتاً در دسترس نیست.";
  return fallback;
}

export function useApi<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(!!url);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(() => {
    if (!url) return;
    setLoading(true);
    setError(null);
    fetch(url, { credentials: "include" })
      .then(async (r) => {
        if (!r.ok) {
          // B-34: non-UUID X-User-Id → 400 INVALID_USER_ID (SSO mapping gap), not 500.
          if (r.status === 400) {
            const j = await r.json().catch(() => null) as { code?: string } | null;
            if (j?.code === "INVALID_USER_ID") {
              throw new Error("شناسه کاربری معتبر نیست — با پشتیبانی تماس بگیرید");
            }
          }
          throw new Error(errorFromStatus(r.status, "خطا در دریافت اطلاعات"));
        }
        return r.json() as Promise<T>;
      })
      .then(setData)
      .catch((e) => {
        const msg = e instanceof Error ? e.message : "خطای ناشناخته";
        if (/Failed to fetch|NetworkError|ECONNREFUSED|Network Error/i.test(msg)) {
          setError("ارتباط با شبکه برقرار نشد. اتصال اینترنت خود را بررسی کنید.");
        } else {
          setError(msg);
        }
      })
      .finally(() => setLoading(false));
  }, [url]);

  useEffect(() => { reload(); }, [reload]);

  return { data, loading, error, reload, setData };
}

export async function apiPut<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(
      errorFromStatus(r.status, (j as { message?: string }).message || "عملیات ناموفق بود")
    );
  }
  return r.json() as Promise<T>;
}

export async function apiGet<T>(url: string): Promise<T> {
  const r = await fetch(url, { credentials: "include" });
  if (!r.ok) {
    // B-34: non-UUID X-User-Id → 400 INVALID_USER_ID (SSO mapping gap), not 500.
    if (r.status === 400) {
      const j = await r.json().catch(() => null) as { code?: string } | null;
      if (j?.code === "INVALID_USER_ID") {
        throw new Error("شناسه کاربری معتبر نیست — با پشتیبانی تماس بگیرید");
      }
    }
    throw new Error(errorFromStatus(r.status, "خطا در دریافت اطلاعات"));
  }
  return r.json() as Promise<T>;
}

export async function apiPost<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(
      errorFromStatus(r.status, (j as { message?: string }).message || "عملیات ناموفق بود")
    );
  }
  return r.json() as Promise<T>;
}
