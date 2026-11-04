import type { Request, Response, NextFunction } from 'express';

function readInternalSecret(): string {
  return (
    process.env.FLOW_RUNTIME_INTERNAL_SECRET ||
    process.env.INTERNAL_API_SECRET ||
    ''
  ).trim();
}

function strictFlowCallbacksRequired(): boolean {
  const flag = (process.env.INTERNSHIP_REQUIRE_FLOW_CALLBACK_SECRET || '').trim().toLowerCase();
  return flag === '1' || flag === 'true' || flag === 'yes';
}

function isProductionEnv(): boolean {
  return (process.env.NODE_ENV || '').trim().toLowerCase() === 'production';
}

/** وقتی secret تنظیم شده باشد، فقط flow-runtime (یا سرویس داخلی) مجاز است. */
export function verifyFlowRuntimeInternalSecret(req: {
  headers: Record<string, unknown>;
}): boolean {
  const internalSecret = readInternalSecret();
  if (!internalSecret) {
    if (strictFlowCallbacksRequired()) {
      return false;
    }
    return true;
  }
  const header = String(
    req.headers['x-internal-secret'] ?? req.headers['x-flow-internal-secret'] ?? '',
  ).trim();
  return header === internalSecret;
}

export function requireFlowRuntimeInternalSecret(req: Request, res: Response, next: NextFunction): void {
  if (!verifyFlowRuntimeInternalSecret(req)) {
    res.status(401).json({ ok: false, message: 'Unauthorized' });
    return;
  }
  next();
}

/** هشدار startup — در production بدون secret هشدار می‌دهد؛ با INTERNSHIP_REQUIRE_FLOW_CALLBACK_SECRET=1 متوقف می‌شود */
export function assertFlowCallbackSecretConfiguredForDeploy(): void {
  if (!isProductionEnv()) return;
  if (readInternalSecret()) return;
  const msg =
    '[internship] FLOW_RUNTIME_INTERNAL_SECRET در production تنظیم نشده — callback فلو بدون احراز هویت است.';
  if (strictFlowCallbacksRequired()) {
    throw new Error(msg);
  }
  console.warn(msg);
}
