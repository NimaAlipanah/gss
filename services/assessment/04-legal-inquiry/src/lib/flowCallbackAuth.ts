import type { Request } from "express";

function readInternalSecret(): string {
  // فقط secret اختصاصی flow-runtime — بدون fallback عمومی (اسکیل product-service)
  return (process.env.FLOW_RUNTIME_INTERNAL_SECRET || "").trim();
}

function strictFlowCallbacksRequired(): boolean {
  const flag = (process.env.LIMS_REQUIRE_FLOW_CALLBACK_SECRET || "").trim().toLowerCase();
  return flag === "1" || flag === "true" || flag === "yes";
}

function isProductionEnv(): boolean {
  return (process.env.NODE_ENV || "").trim().toLowerCase() === "production";
}

/** وقتی secret تنظیم شده باشد، فقط flow-runtime (یا سرویس داخلی) مجاز است. */
export function verifyFlowRuntimeInternalSecret(req: Request): boolean {
  const internalSecret = readInternalSecret();
  if (!internalSecret) {
    if (strictFlowCallbacksRequired()) return false;
    return true;
  }
  const header = String(req.headers["x-internal-secret"] ?? req.headers["x-flow-internal-secret"] ?? "").trim();
  return header === internalSecret;
}

/** NestJS guard — فقط روی مسیرهای callback سرور-به-سرور mount می‌شود. */
export function requireFlowRuntimeInternalSecret(req: Request): boolean {
  return verifyFlowRuntimeInternalSecret(req);
}

/** هشدار startup — در production بدون secret هشدار؛ با LIMS_REQUIRE_FLOW_CALLBACK_SECRET=1 متوقف می‌شود */
export function assertFlowCallbackSecretConfiguredForDeploy(): void {
  if (!isProductionEnv()) return;
  if (readInternalSecret()) return;
  const msg = "[lims] FLOW_RUNTIME_INTERNAL_SECRET در production تنظیم نشده — callback فلو بدون احراز هویت است.";
  if (strictFlowCallbacksRequired()) {
    throw new Error(msg);
  }
  console.warn(msg);
}
