import 'express-session';

declare module 'express-session' {
  interface SessionData {
    user?: {
      id: number;
      username: string;
      displayName: string;
      roles: string[];
    };
    /** نقش فعال به‌ازای هر اپ (مثلاً exam-centers، workflow) برای سوییچ نقش در فرانت */
    activeRoleByApp?: Record<string, string>;
    /**
     * ورک‌اسپیس فعال فلو (UUID). توسط فرانت استودیو/شل در سشن ذخیره می‌شود تا Gateway برای
     * پروکسی به flow-runtime در صورت نبود هدر X-Workspace-Id همان را به upstream بفرستد.
     */
    flowWorkspaceId?: string;
    /**
     * جانشینی سشن (فقط برای تست/پایلوت ستاد). توسط سرویس SSO ست/پاک می‌شود.
     * Gateway در پروکسی فقط برای انقضای خودکار و افزودن هدرهای X-Impersonated-By استفاده می‌کند.
     */
    impersonation?: {
      original: {
        row_id: number;
        id: string | number;
        username: string;
        displayName: string;
        roles: string[];
        activeRoleByApp?: Record<string, string>;
      };
      target: {
        row_id: number | null;
        id: string;
        username: string;
        displayName: string;
        natcode: string;
        roles: string[];
      };
      app: string;
      activeRole: string | null;
      startedAt: string;
      expiresAt: string;
      ttlMinutes: number;
      reason: string;
      logId: number;
    };
  }
}
