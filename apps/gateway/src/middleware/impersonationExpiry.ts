import type { NextFunction, Request, Response } from 'express';

/**
 * انقضای خودکار سشن جانشینی (Impersonation TTL).
 *
 * اگر سشن کاربر در حال جانشینی (HQ → target) باشد و زمان expiresAt گذشته باشد،
 * Gateway قبل از پروکسی به سرویس‌های پایین‌دست، session.user را به مقدار اصلی برمی‌گرداند
 * تا هیچ درخواستی با هویت منقضی به سرویس‌ها نرسد. تکمیل ممیزی (ended_at) در اولین
 * فراخوانی /me سمت SSO انجام می‌شود (Gateway به DB سرویس SSO دسترسی مستقیم ندارد).
 */
export function impersonationExpiryMiddleware(req: Request, res: Response, next: NextFunction): void {
  const imp = req.session?.impersonation;
  if (!imp) return next();
  const expiresAtMs = new Date(imp.expiresAt).getTime();
  if (!Number.isFinite(expiresAtMs) || expiresAtMs > Date.now()) {
    return next();
  }

  const original = imp.original;
  /**
   * Gateway typing user.id را number می‌داند ولی SSO به‌صورت تاریخی persons_ucid (رشته) را
   * در session.user.id می‌نویسد. در زمان اجرا، Gateway فقط String(user.id) را به‌عنوان X-User-Id
   * می‌فرستد؛ پس همان مقدار اصلی را بدون تبدیل برمی‌گردانیم.
   */
  req.session.user = {
    id: original.id as unknown as number,
    username: original.username,
    displayName: original.displayName,
    roles: Array.isArray(original.roles) ? original.roles : [],
  };
  req.session.activeRoleByApp = original.activeRoleByApp ? { ...original.activeRoleByApp } : {};
  delete req.session.impersonation;

  req.session.save((err) => {
    if (err) {
      console.error('impersonationExpiry session save error:', err);
    }
    next();
  });
}
