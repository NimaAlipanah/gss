import { Router, type IRouter } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/auth.js';
import { assertModuleWriteAccess } from '../lib/internshipModuleAccess.js';
import { query } from '../db/index.js';
import {
  INTERNSHIP_GUIDES_CONFIG_KEY,
  mergeInternshipGuidesFromDb,
} from '../lib/internshipGuides.js';
import {
  INTERNSHIP_CONSENT_LOCATION_TEMPLATE_CONFIG_KEY,
  mergeConsentLocationTemplateFromDb,
} from '../lib/internshipConsentLocationTemplate.js';

const router: IRouter = Router();

type ModuleAccessLevel = 'none' | 'read' | 'write';
type ModuleAccessConfig = { byRoleSpec: Record<string, Record<string, ModuleAccessLevel>> };

function parseModuleAccess(raw: unknown): ModuleAccessConfig {
  if (!raw || typeof raw !== 'object') return { byRoleSpec: {} };
  const byRoleSpec =
    typeof (raw as ModuleAccessConfig).byRoleSpec === 'object' && (raw as ModuleAccessConfig).byRoleSpec
      ? ((raw as ModuleAccessConfig).byRoleSpec as Record<string, Record<string, ModuleAccessLevel>>)
      : {};
  return { byRoleSpec };
}

/** راهنماهای runtime — برای همه نقش‌های احراز هویت‌شده (هم‌تراز با pre-reg GET /cases/guides) */
router.get(
  '/guides',
  asyncRoute(async (_req, res) => {
    const result = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [INTERNSHIP_GUIDES_CONFIG_KEY],
    );
    const data = mergeInternshipGuidesFromDb(result.rows[0]?.config_data);
    return res.json({ ok: true, data });
  }),
);

/** فرم مرجع رضایت‌نامه محل کارورزی — برای همه نقش‌های احراز هویت‌شده */
router.get(
  '/consent-location-template',
  asyncRoute(async (_req, res) => {
    const result = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [INTERNSHIP_CONSENT_LOCATION_TEMPLATE_CONFIG_KEY],
    );
    const data = mergeConsentLocationTemplateFromDb(result.rows[0]?.config_data);
    return res.json({ ok: true, data });
  }),
);

router.get(
  '/permissions',
  asyncRoute(async (_req, res) => {
    const result = await query<{ config_data: Record<string, unknown> }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = 'permissions' AND is_active = true LIMIT 1`,
    );
    const data = result.rows[0]?.config_data ?? {};
    return res.json({
      ok: true,
      rolePermissions: data.rolePermissions ?? {},
      actionPermissions: data.actionPermissions ?? {},
      moduleAccess: parseModuleAccess(data.moduleAccess),
    });
  }),
);

router.put(
  '/permissions',
  asyncRoute(async (req: AuthenticatedRequest, res) => {
    const writeGate = await assertModuleWriteAccess(req, 'hq_role_access');
    if (!writeGate.ok) return res.status(writeGate.status).json({ ok: false, message: writeGate.message });
    const body = req.body ?? {};
    const existing = await query<{ config_data: Record<string, unknown> }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = 'permissions' AND is_active = true LIMIT 1`,
    );
    const prev = existing.rows[0]?.config_data ?? {};
    const config = {
      ...prev,
      rolePermissions:
        body.rolePermissions && typeof body.rolePermissions === 'object'
          ? body.rolePermissions
          : prev.rolePermissions ?? {},
      actionPermissions:
        body.actionPermissions && typeof body.actionPermissions === 'object'
          ? body.actionPermissions
          : prev.actionPermissions ?? {},
      moduleAccess:
        body.moduleAccess && typeof body.moduleAccess === 'object'
          ? body.moduleAccess
          : prev.moduleAccess ?? { byRoleSpec: {} },
    };
    await query(
      `INSERT INTO internship.app_config (config_key, config_data, description, is_active)
       VALUES ('permissions', $1::jsonb, 'Internship module access by IAM role', true)
       ON CONFLICT (config_key)
       DO UPDATE SET config_data = EXCLUDED.config_data, updated_at = NOW(), is_active = true`,
      [JSON.stringify(config)],
    );
    return res.json({ ok: true, message: 'Permissions updated' });
  }),
);

export default router;
