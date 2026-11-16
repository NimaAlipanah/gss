import { mapGatewayRole } from "../auth/gateway-role";
import { getPool } from "../db/pool";

const MODULE_ID = "legal-inquiry";

/**
 * ماتریس پیش‌فرض — فقط bootstrap؛ منبع حقیقت seed است:
 * databases/assessment/04-legal-inquiry/03-module-access.sql
 * رشته‌ها با الگوی سامانهٔ جدید: apps.<app>.roles.<app>:<role>
 */
const DEFAULT_ACCESS: Record<string, "read" | "write"> = {
  "apps.legal-inquiry.roles.legal-inquiry:auditor": "read",
  "apps.legal-inquiry.roles.legal-inquiry:director": "write",
  "apps.legal-inquiry.roles.legal-inquiry:expert": "write",
  "apps.legal-inquiry.roles.legal-inquiry:expert-province": "write",
  "apps.legal-inquiry.roles.legal-inquiry:app-manager": "write",
  "apps.legal-inquiry.roles.legal-inquiry:teacher": "write",
  "apps.legal-inquiry.roles.legal-inquiry:public": "write",
  "roles.student": "write",
  "roles.admin": "write",
};

export async function ensureModuleAccess(): Promise<void> {
  const db = getPool();
  await db.query("CREATE SCHEMA IF NOT EXISTS lims");
  await db.query(`
    CREATE TABLE IF NOT EXISTS lims.app_config (
      config_key text PRIMARY KEY,
      config_data jsonb NOT NULL,
      is_active boolean NOT NULL DEFAULT true
    )
  `);
  const byRoleSpec = Object.fromEntries(
    Object.entries(DEFAULT_ACCESS).map(([role, level]) => [role, { [MODULE_ID]: level }]),
  );
  await db.query(
    `INSERT INTO lims.app_config (config_key, config_data)
     VALUES ('permissions', $1::jsonb)
     ON CONFLICT (config_key) DO UPDATE SET config_data = EXCLUDED.config_data, is_active = true`,
    [JSON.stringify({ byRoleSpec })],
  );
}

function specKey(raw: string): string {
  return raw.split("@")[0]?.trim().toLowerCase() ?? "";
}

/** نوشتن ماژول از lims.app_config. نقش ممیز فقط‌خواندنی است. */
export async function moduleWriteAllowed(activeRole: string, rolesHeader: string): Promise<boolean> {
  const mapped = mapGatewayRole({
    activeRole,
    roles: rolesHeader.split(",").map((role) => role.trim()).filter(Boolean),
  });
  const result = await getPool().query<{ config_data: { byRoleSpec?: Record<string, Record<string, string>> } }>(
    `SELECT config_data FROM lims.app_config WHERE config_key = 'permissions' AND is_active = true LIMIT 1`,
  );
  const byRole = result.rows[0]?.config_data?.byRoleSpec ?? {};
  const keys = [specKey(activeRole), ...rolesHeader.split(",").map(specKey)].filter(Boolean);
  for (const key of keys) {
    const level = byRole[key]?.[MODULE_ID];
    if (level === "write") return true;
    if (level === "read" || level === "none") return false;
  }
  return mapped.role !== "AUDITOR";
}
