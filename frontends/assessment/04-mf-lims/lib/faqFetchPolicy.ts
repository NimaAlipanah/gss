import { ApiError } from "./api";
import {
  defaultFaqDetail,
  defaultFaqList,
  type FaqDetail,
  type FaqListResponse,
} from "../src/data/defaultFaqs";

export type FaqFailureKind = "auth" | "network" | "other";

export function classifyFaqFailure(err: unknown): FaqFailureKind {
  if (err instanceof ApiError) {
    if (err.status === 401 || err.status === 403) return "auth";
    if (err.status === 0) return "network";
    return "other";
  }
  if (err instanceof TypeError) return "network";
  if (err instanceof Error && /failed to fetch|network/i.test(err.message)) return "network";
  return "other";
}

export type FaqListFailureResult =
  | { ok: true; data: FaqListResponse; fromDemoSeed: true }
  | { ok: false; authDenied: boolean; error: string; data: null; fromDemoSeed: false };

export type FaqDetailFailureResult =
  | { ok: true; data: FaqDetail; fromDemoSeed: true }
  | { ok: false; authDenied: boolean; error: string; data: null; fromDemoSeed: false };

const AUTH_LIST_MSG = "دریافت بانک پرسش‌ها نیاز به نشست معتبر دارد یا مسیر عمومی در دسترس نیست.";
const AUTH_DETAIL_MSG = "مشاهدهٔ این پرسش نیاز به نشست معتبر دارد یا مسیر عمومی در دسترس نیست.";
const NETWORK_MSG = "ارتباط با سرویس برقرار نشد.";

/** Seed فقط وقتی DEMO صریح روشن است — هرگز پیش‌فرض استک یکپارچه. */
export function resolveFaqListFailure(
  err: unknown,
  path: string,
  demoSeed: boolean,
): FaqListFailureResult {
  const kind = classifyFaqFailure(err);
  if (demoSeed && (kind === "auth" || kind === "network")) {
    const url = new URL(path, "http://local.invalid");
    return {
      ok: true,
      fromDemoSeed: true,
      data: defaultFaqList({
        q: url.searchParams.get("q") ?? "",
        categoryCode: url.searchParams.get("categoryCode") ?? "",
        page: Number(url.searchParams.get("page") ?? 1) || 1,
      }),
    };
  }
  if (kind === "auth") {
    return { ok: false, authDenied: true, error: AUTH_LIST_MSG, data: null, fromDemoSeed: false };
  }
  if (kind === "network") {
    return {
      ok: false,
      authDenied: false,
      error: err instanceof Error ? err.message || NETWORK_MSG : NETWORK_MSG,
      data: null,
      fromDemoSeed: false,
    };
  }
  return {
    ok: false,
    authDenied: false,
    error: err instanceof Error ? err.message : "خطا در دریافت اطلاعات",
    data: null,
    fromDemoSeed: false,
  };
}

export function resolveFaqDetailFailure(
  err: unknown,
  id: string,
  demoSeed: boolean,
): FaqDetailFailureResult {
  const kind = classifyFaqFailure(err);
  if (demoSeed && (kind === "auth" || kind === "network")) {
    const local = defaultFaqDetail(id);
    if (local) return { ok: true, data: local, fromDemoSeed: true };
  }
  if (kind === "auth") {
    return { ok: false, authDenied: true, error: AUTH_DETAIL_MSG, data: null, fromDemoSeed: false };
  }
  if (err instanceof ApiError && err.status === 404) {
    return {
      ok: false,
      authDenied: false,
      error: "پرسش منتشرشده‌ای با این شناسه نیست",
      data: null,
      fromDemoSeed: false,
    };
  }
  if (kind === "network") {
    return {
      ok: false,
      authDenied: false,
      error: err instanceof Error ? err.message || NETWORK_MSG : NETWORK_MSG,
      data: null,
      fromDemoSeed: false,
    };
  }
  return {
    ok: false,
    authDenied: false,
    error: err instanceof Error ? err.message : "خطا در دریافت اطلاعات",
    data: null,
    fromDemoSeed: false,
  };
}
