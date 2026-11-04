import 'express-session';

declare module 'express-session' {
  interface SessionData {
    user?: {
      row_id: number;
      id: string;
      contact: {
        cellphone?: string;
        cellverif?: boolean;
        email?: string;
        emailverif?: boolean;
      };
      username: string;
      displayName: string;
      roles: string[];
      shadow?: {
        activeRoleByApp?: Record<string, string>;
        [key: string]: unknown;
      };
    };
    /** نقش فعال هر اپ — POST /sso/active-role (هم‌ردیس Gateway و fava) */
    activeRoleByApp?: Record<string, string>;
    /** وضعیت موقت شروع SSO بیرونی تا زمان بازگشت callback. */
    externalSso?: {
      [provider: string]: {
        provider: string;
        state: string;
        returnTo: string;
        host: string;
        createdAt: string;
      };
    };
    /**
     * جانشینی سشن برای تست/پایلوت ستاد. تا وقتی فعال است، session.user به‌جای کاربر اصلی،
     * کاربر هدف را نشان می‌دهد و کاربر اصلی در original نگهداری می‌شود تا با stop بازگردانده شود.
     */
    impersonation?: {
      original: {
        row_id: number;
        id: string;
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
