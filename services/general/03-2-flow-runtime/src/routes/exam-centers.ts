/**
 * Exam Centers Business Routes
 * API های مخصوص بیزینس exam-centers برای مدیریت فرایند تجهیزات
 * 
 * این روت‌ها کارتابل‌ها و اقدامات نقش‌های مختلف را مدیریت می‌کنند:
 * - مدیر مدرسه: پر کردن فرم تجهیزات
 * - کارشناس سنجش: بررسی اولیه و ارسال به واحدها
 * - حراست، امین اموال، ارزیابی عملکرد: بررسی موازی
 * - رئیس منطقه: تأیید نهایی
 */

import { Router, Request, Response, IRouter } from 'express';
import { query } from '../db/index.js';
import { v4 as uuidv4 } from 'uuid';
import { advanceInstance } from '../actions/flowInstance/AdvanceInstance.action.js';
import { getMyTasks } from '../actions/taskInstance/GetMyTasks.action.js';
import { resolveRuntimeWorkspaceId } from '../utils/resolveRuntimeWorkspaceId.js';

const router: IRouter = Router();

// Flow key for exam centers hardware form
const HARDWARE_FLOW_KEY = 'exam_centers.hardware_form';

// Role mappings
const ROLES = {
  SCHOOL_MANAGER: 'SCHOOL_MANAGER',
  SANJESH_REGION: 'SANJESH_REGION',
  SANJESH_PROVINCE: 'SANJESH_PROVINCE',
  SANJESH_HQ: 'SANJESH_HQ',
  REGION_TECH: 'REGION_TECH',
  SECURITY: 'SECURITY',
  ASSET_MANAGER: 'ASSET_MANAGER',
  PERFORMANCE_EVAL: 'PERFORMANCE_EVAL',
  REGION_HEAD: 'REGION_HEAD',
};

// Node IDs in the flow
const NODES = {
  START: 'start',
  CHECK_PERIOD: 'check_period',
  CHECK_ACCESS: 'check_access',
  LOAD_FORM: 'load_form',
  VALIDATE_FORM: 'validate_form',
  SUBMIT_FORM: 'submit_form',
  ROUTE_AFTER_SUBMIT: 'route_after_submit',
  PENDING_SANJESH: 'pending_sanjesh_review',
  ROUTE_SANJESH: 'route_sanjesh_decision',
  TECH_REVIEW: 'tech_review',
  ROUTE_TECH: 'route_tech_decision',
  PARALLEL_REVIEWS: 'parallel_reviews',
  SECURITY_REVIEW: 'security_review',
  ASSET_REVIEW: 'asset_review',
  PERFORMANCE_REVIEW: 'performance_review',
  AGGREGATE_REVIEWS: 'aggregate_reviews',
  ROUTE_AGGREGATE: 'route_aggregate_result',
  APPROVED_BY_UNITS: 'approved_by_units',
  PENDING_HEAD: 'pending_region_head',
  ROUTE_HEAD: 'route_region_head_decision',
  APPROVED_FINAL: 'approved_final',
  ACTIVATE_CENTER: 'activate_center',
  ACTIVATED: 'activated',
  NEEDS_CORRECTION: 'needs_correction',
  REJECTED: 'rejected',
};

// Status names in Persian
const STATUS_NAMES: Record<string, string> = {
  PENDING_SANJESH: 'در انتظار بررسی سنجش',
  TECH_REVIEW: 'در انتظار بررسی فناوری',
  PARALLEL_REVIEWS: 'در حال بررسی واحدها',
  PENDING_HEAD: 'در انتظار تأیید رئیس',
  APPROVED: 'تأیید شده',
  REJECTED: 'رد شده',
  NEEDS_CORRECTION: 'نیاز به اصلاح',
  ACTIVATED: 'فعال شده',
};

// Role names in Persian
const ROLE_NAMES: Record<string, string> = {
  SCHOOL_MANAGER: 'مدیر مدرسه',
  SANJESH_REGION: 'کارشناس سنجش منطقه',
  SANJESH_PROVINCE: 'کارشناس سنجش استان',
  SANJESH_HQ: 'کارشناس سنجش ستاد',
  REGION_TECH: 'کارشناس فناوری منطقه',
  SECURITY: 'حراست',
  ASSET_MANAGER: 'امین اموال',
  PERFORMANCE_EVAL: 'ارزیابی عملکرد',
  REGION_HEAD: 'رئیس منطقه',
};

/** برای کارتابل مبتنی بر فلو: نمایش هر نود (از تنظیمات فلو می‌توان نام را گرفت؛ اینجا fallback برای سازگاری با فرانت). */
const NODE_TO_KARTABL_DISPLAY: Record<string, { status: string; statusName: string; pendingAction: string }> = {
  [NODES.PENDING_SANJESH]: { status: 'SUBMITTED', statusName: 'ارسال شده', pendingAction: 'بررسی و تأیید فرم' },
  [NODES.TECH_REVIEW]: { status: 'TECH_REVIEW', statusName: 'در انتظار بررسی فناوری', pendingAction: 'بررسی فناوری' },
  [NODES.PARALLEL_REVIEWS]: { status: 'PARALLEL_REVIEW', statusName: 'در حال بررسی', pendingAction: 'بررسی' },
  [NODES.SECURITY_REVIEW]: { status: 'PARALLEL_REVIEW', statusName: 'بررسی حراست', pendingAction: 'بررسی حراست' },
  [NODES.ASSET_REVIEW]: { status: 'PARALLEL_REVIEW', statusName: 'بررسی امین اموال', pendingAction: 'بررسی امین اموال' },
  [NODES.PERFORMANCE_REVIEW]: { status: 'PARALLEL_REVIEW', statusName: 'بررسی ارزیابی', pendingAction: 'بررسی ارزیابی' },
  [NODES.PENDING_HEAD]: { status: 'PENDING_HEAD', statusName: 'در انتظار تأیید رئیس', pendingAction: 'تأیید رئیس' },
  [NODES.LOAD_FORM]: { status: 'LOAD_FORM', statusName: 'پر کردن فرم', pendingAction: 'تکمیل فرم' },
  [NODES.NEEDS_CORRECTION]: { status: 'NEEDS_CORRECTION', statusName: 'نیاز به اصلاح', pendingAction: 'اصلاح فرم' },
};

// ============================================================
// HELPER FUNCTIONS
// ============================================================

/**
 * نقش‌های IAM (نام نوتیشن از جدول roles) به نقش داخلی فلو (assigned_role در task_instances).
 * نوتیشن به صورت roleSpec@organPath است؛ مثلاً apps.final.roles.sanjesh-expert@IR2O2O(4) = کارشناس سنجش منطقه (لول ۴).
 * فقط roleSpec (قسمت قبل از @) برای مپینگ استفاده می‌شود.
 */
/** نقش‌های IAM استانداردشده (و نام‌های قدیمی برای سازگاری) به نقش داخلی فلو. */
const ROLE_SPEC_TO_INTERNAL_ROLE: Record<string, string> = {
  'apps.final.roles.sanjesh-expert': ROLES.SANJESH_REGION,
  'apps.final.roles.it-expert': ROLES.REGION_TECH,
  'region-tech-department-agent': ROLES.REGION_TECH,
  'apps.final.roles.asset-expert': ROLES.ASSET_MANAGER,
  'apps.final.roles.protection-expert': ROLES.SECURITY,
  'apps.final.roles.performance-evaluation-expert': ROLES.PERFORMANCE_EVAL,
  'apps.final.roles.head-region': ROLES.REGION_HEAD,
  'apps.final.roles.app-manager': ROLES.SANJESH_HQ,
  'apps.workflow.roles.workflow-admin': ROLES.SANJESH_HQ,
};
/** برای مقایسه با assigned_role: roleSpec از هدر را به نقش داخلی فلو map می‌کند. */
function toInternalRole(roleSpec: string | undefined): string | undefined {
  if (!roleSpec) return undefined;
  const r = roleSpec.trim();
  if (ROLE_SPEC_TO_INTERNAL_ROLE[r]) return ROLE_SPEC_TO_INTERNAL_ROLE[r];
  const lower = r.toLowerCase();
  if (lower.endsWith('it-expert') || lower.includes('region-tech')) return ROLES.REGION_TECH;
  if (lower.endsWith('sanjesh-expert')) return ROLES.SANJESH_REGION;
  return r;
}

/** کاربر از Gateway (X-User-Id, X-User-Roles). نقش می‌تواند به صورت roleSpec@organPath (branch از medu) باشد. */
function getEffectiveUser(req: Request & { user?: { id: string; roles?: string[] } }) {
  const u = req.user;
  if (u?.id) {
    const rawRole = (u.roles && u.roles[0]) || '';
    const roleSpec = rawRole.includes('@') ? rawRole.split('@')[0].trim() : rawRole.trim() || undefined;
    const internalRole = toInternalRole(roleSpec) ?? roleSpec;
    return { userId: u.id, userRole: roleSpec || undefined, internalRole: internalRole || undefined };
  }
  return { userId: undefined as string | undefined, userRole: undefined as string | undefined, internalRole: undefined as string | undefined };
}

/** از مسیر منطقه (مثلاً IR2O2O8O3) مسیر استان را برمی‌گرداند (IR2O2O8). */
function parentPathFromDistrict(path: string | undefined): string | null {
  if (!path || typeof path !== 'string') return null;
  const m = path.match(/^(.+)O[^O]*$/);
  return m ? m[1] : null;
}

/** لیست «در انتظار شروع فرایند» برای کارشناس سنجش (مدارس دارای فرم بدون فرایند فعال). */
async function fetchPendingStartForSanjesh(req: Request): Promise<Array<Record<string, unknown>>> {
  const allActiveResult = await query(
    `SELECT subject_id FROM flow_instances WHERE flow_key = $1 AND status = 'ACTIVE'`,
    [HARDWARE_FLOW_KEY]
  );
  const subjectIdsWithFlow = new Set((allActiveResult.rows as Array<{ subject_id: string }>).map((r) => r.subject_id));
  let userPath = '';
  let userLevel = '';
  const payloadHeader = req.headers['x-user-payload'];
  const rolesHeader = req.headers['x-user-roles'];
  if (payloadHeader && typeof payloadHeader === 'string') {
    try {
      const decoded = JSON.parse(decodeURIComponent(payloadHeader));
      const role = decoded?.role;
      if (role) {
        userPath = (Array.isArray(role.orgPath) ? role.orgPath[0] : role.orgPath) ?? '';
        userLevel = String(role.level ?? '');
      }
    } catch (_) {}
  }
  if (!userPath && rolesHeader && typeof rolesHeader === 'string') {
    for (const r of rolesHeader.split(',').map((x) => x.trim())) {
      const atIdx = r.indexOf('@');
      if (atIdx >= 0) {
        userPath = r.slice(atIdx + 1).trim();
        if (!userLevel) userLevel = 'district';
        break;
      }
    }
  }
  const baseEntityUrl = (process.env.BASE_ENTITY_URL || 'http://localhost:4001').replace(/\/+$/, '');
  const examCentersUrl = (process.env.EXAM_CENTERS_URL || 'http://localhost:4010').replace(/\/+$/, '');
  const authHeader = req.headers.authorization;
  const headers: Record<string, string> = {};
  const xUserId = req.headers['x-user-id'];
  const xUserRoles = req.headers['x-user-roles'];
  if (xUserId != null && String(xUserId).trim()) headers['X-User-Id'] = String(xUserId).trim();
  if (xUserRoles != null && typeof xUserRoles === 'string') headers['X-User-Roles'] = xUserRoles;
  if (authHeader) headers['Authorization'] = authHeader as string;
  const effectivePath = (userLevel === 'hq' || userLevel === '0') ? 'IR2O2' : userPath;
  if (!effectivePath) return [];
  try {
    const hierarchyRes = await fetch(
      `${baseEntityUrl}/api/v1/base-entity/organs/hierarchy?parentPath=${encodeURIComponent(effectivePath)}&userPath=${encodeURIComponent(effectivePath)}&userLevel=${encodeURIComponent(userLevel)}`,
      { headers }
    );
    if (!hierarchyRes.ok) return [];
    const hierarchyJson = await hierarchyRes.json();
    const data = hierarchyJson?.data;
    const type = data?.type;
    let hierarchyItems = Array.isArray(data?.items) ? data.items : [];
    if (type === 'districts' && hierarchyItems.length > 0) {
      const allSchools: Array<{ randId: string; localId: string; name: string; path: string }> = [];
      for (const d of hierarchyItems) {
        const path = (d as { path?: string }).path;
        if (!path) continue;
        const subRes = await fetch(
          `${baseEntityUrl}/api/v1/base-entity/organs/hierarchy?userPath=${encodeURIComponent(path)}&userLevel=district`,
          { headers }
        );
        if (!subRes.ok) continue;
        const subJson = await subRes.json();
        const subData = subJson?.data;
        if (subData?.type === 'schools' && Array.isArray(subData.items)) allSchools.push(...subData.items);
      }
      hierarchyItems = allSchools;
    }
    if (hierarchyItems.length === 0) return [];
    const formRes = await fetch(
      `${examCentersUrl}/api/v1/exam-centers/hardware-collections/schools-with-form`,
      { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ organsData: { type: 'schools', items: hierarchyItems } }) }
    );
    if (!formRes.ok) return [];
    const formJson = await formRes.json();
    const schools = (formJson?.data?.schools || []) as Array<{ randId: string; localId: string; name: string }>;
    return schools
      .filter((s) => !subjectIdsWithFlow.has(s.randId))
      .map((s) => ({
        id: `pending-${s.randId}`,
        instanceId: null,
        schoolId: s.randId,
        schoolName: s.name,
        schoolCode: s.localId,
        status: 'PENDING_START',
        statusName: 'در انتظار شروع فرایند',
        pendingAction: 'شروع فرایند و بررسی',
        createdAt: null,
        updatedAt: null,
      }));
  } catch {
    return [];
  }
}

/**
 * Get parallel review status from runtime context
 */
function getParallelReviewStatus(runtimeContext: Record<string, unknown>): Record<string, string> {
  const reviews = (runtimeContext.parallelReviews || {}) as Record<string, { status: string }>;
  return {
    security: reviews.security?.status || 'PENDING',
    asset: reviews.asset?.status || 'PENDING',
    performance: reviews.performance?.status || 'PENDING',
  };
}

/**
 * Check if all parallel reviews are complete
 */
function areAllReviewsComplete(runtimeContext: Record<string, unknown>): boolean {
  const status = getParallelReviewStatus(runtimeContext);
  return status.security !== 'PENDING' && 
         status.asset !== 'PENDING' && 
         status.performance !== 'PENDING';
}

/**
 * Check if all parallel reviews approved
 */
function areAllReviewsApproved(runtimeContext: Record<string, unknown>): boolean {
  const status = getParallelReviewStatus(runtimeContext);
  return status.security === 'APPROVED' && 
         status.asset === 'APPROVED' && 
         status.performance === 'APPROVED';
}

/**
 * Check if any review rejected
 */
function isAnyReviewRejected(runtimeContext: Record<string, unknown>): boolean {
  const status = getParallelReviewStatus(runtimeContext);
  return status.security === 'REJECTED' || 
         status.asset === 'REJECTED' || 
         status.performance === 'REJECTED';
}

// ============================================================
// KARTABL ENDPOINTS - کارتابل هر نقش
// ============================================================

/**
 * کارتابل مبتنی بر فلو (task_instances): هر نقش فقط تسک‌هایی را می‌بیند که در فلو به نقش او assign شده‌اند.
 * GET /exam-centers/kartabl
 * از تنظیمات فلو (و تسک‌های باز هر نود) استفاده می‌کند؛ فقط مورد «در انتظار شروع فرایند» برای سنجش از بیزینس است.
 */
router.get('/kartabl', async (req: Request, res: Response) => {
  try {
    const effective = getEffectiveUser(req as Request & { user?: { id: string; roles?: string[] } });
    const internalRole = effective.internalRole;
    if (!internalRole) {
      return res.status(400).json({ ok: false, error: 'نقش کاربر مشخص نیست. از طریق Gateway وارد شوید.' });
    }

    const workspaceId = await resolveRuntimeWorkspaceId(req);

    let districtId: string | undefined;
    let regionId: string | undefined;
    const payloadHeader = req.headers['x-user-payload'];
    const rolesHeader = req.headers['x-user-roles'];
    if (payloadHeader && typeof payloadHeader === 'string') {
      try {
        const decoded = JSON.parse(decodeURIComponent(payloadHeader));
        const path = Array.isArray(decoded?.role?.orgPath) ? decoded.role.orgPath[0] : decoded?.role?.orgPath;
        if (path) districtId = path;
      } catch (_) {}
    }
    if (!districtId && rolesHeader && typeof rolesHeader === 'string') {
      for (const r of rolesHeader.split(',').map((x) => x.trim())) {
        const atIdx = r.indexOf('@');
        if (atIdx >= 0) {
          districtId = r.slice(atIdx + 1).trim();
          break;
        }
      }
    }
    if (districtId) regionId = parentPathFromDistrict(districtId) ?? undefined;

    if (internalRole === 'SCHOOL_MANAGER') {
      const result = await query(
        `SELECT fi.*, fs.name as flow_name
         FROM flow_instances fi
         JOIN flow_specs fs ON fi.workspace_id = fs.workspace_id AND fi.flow_key = fs.key AND fi.flow_version = fs.version
         WHERE fi.workspace_id = $1 AND fi.flow_key = $2 AND fi.status = 'ACTIVE'
           AND fi.current_node IN ($3, $4, $5, $6)
         ORDER BY fi.updated_at DESC`,
        [
          workspaceId,
          HARDWARE_FLOW_KEY,
          NODES.LOAD_FORM,
          NODES.NEEDS_CORRECTION,
          NODES.CHECK_ACCESS,
          NODES.CHECK_PERIOD,
        ]
      );
      const items = (result.rows as Record<string, unknown>[]).map((row) => {
        const ctx = (row.runtime_context as Record<string, unknown>) || {};
        const formData = (ctx.formData as Record<string, unknown>) || {};
        return {
          id: row.id,
          instanceId: row.id,
          schoolId: row.subject_id,
          schoolName: formData.orgUnitName || formData.schoolName || 'نامشخص',
          schoolCode: formData.orgUnitCode || formData.schoolCode || '',
          status: row.current_node,
          statusName: row.current_node === NODES.NEEDS_CORRECTION ? 'نیاز به اصلاح' : 'پر کردن فرم',
          pendingAction: row.current_node === NODES.NEEDS_CORRECTION ? 'اصلاح فرم' : 'تکمیل فرم',
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        };
      });
      return res.json({ ok: true, data: items });
    }

    let pendingStart: Array<Record<string, unknown>> = [];
    if (['SANJESH_REGION', 'SANJESH_PROVINCE', 'SANJESH_HQ', 'SYSTEM_ADMIN'].includes(internalRole)) {
      pendingStart = await fetchPendingStartForSanjesh(req);
    }

    const myTasksResult = await getMyTasks({
      workspaceId,
      userRole: internalRole,
      districtId,
      regionId,
      flowKey: HARDWARE_FLOW_KEY,
    });
    if (!myTasksResult.success || !myTasksResult.tasks) {
      return res.json({ ok: true, data: pendingStart });
    }

    const taskItems = myTasksResult.tasks.map((t) => {
      const formData = (t.formData as Record<string, unknown>) || {};
      const display = NODE_TO_KARTABL_DISPLAY[t.nodeId] || {
        status: t.nodeId,
        statusName: t.nodeId,
        pendingAction: 'اقدام',
      };
      return {
        id: t.instanceId,
        instanceId: t.instanceId,
        schoolId: t.subjectId,
        schoolName: formData.orgUnitName || formData.schoolName || 'نامشخص',
        schoolCode: formData.orgUnitCode || formData.schoolCode || '',
        status: display.status,
        statusName: display.statusName,
        pendingAction: display.pendingAction,
        createdAt: t.createdAt,
        updatedAt: t.createdAt,
      };
    });

    res.json({ ok: true, data: [...pendingStart, ...taskItems] });
  } catch (error) {
    console.error('Error fetching flow-driven kartabl:', error);
    res.status(500).json({ ok: false, error: 'خطای سرور' });
  }
});

/**
 * کارتابل مدیر مدرسه - مدارسی که باید فرم پر کنند یا اصلاح کنند
 * GET /exam-centers/kartabl/school-manager
 */
router.get('/kartabl/school-manager', async (req: Request, res: Response) => {
  try {
    const { userId, orgPath } = req.query;

    // مدارسی که فرایند ندارند یا نیاز به اصلاح دارند
    const result = await query(
      `SELECT fi.*, fs.name as flow_name
       FROM flow_instances fi
       JOIN flow_specs fs ON fi.workspace_id = fs.workspace_id AND fi.flow_key = fs.key AND fi.flow_version = fs.version
       WHERE fi.flow_key = $1 
         AND fi.status = 'ACTIVE'
         AND fi.current_node IN ($2, $3, $4, $5)
       ORDER BY fi.updated_at DESC`,
      [HARDWARE_FLOW_KEY, NODES.LOAD_FORM, NODES.NEEDS_CORRECTION, NODES.CHECK_ACCESS, NODES.CHECK_PERIOD]
    );

    const items = result.rows.map((row: Record<string, unknown>) => {
      const ctx = row.runtime_context as Record<string, unknown> || {};
      const formData = ctx.formData as Record<string, unknown> || {};
      
      return {
        id: row.id,
        instanceId: row.id,
        schoolId: row.subject_id,
        schoolName: formData.orgUnitName || formData.schoolName || 'نامشخص',
        schoolCode: formData.orgUnitCode || formData.schoolCode || '',
        status: row.current_node,
        statusName: row.current_node === NODES.NEEDS_CORRECTION ? 'نیاز به اصلاح' : 'پر کردن فرم',
        pendingAction: row.current_node === NODES.NEEDS_CORRECTION ? 'اصلاح فرم' : 'تکمیل فرم',
        rejectionReason: ctx.rejectionReason,
        returnedBy: ctx.returnedBy,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    });

    res.json({ ok: true, data: items });
  } catch (error) {
    console.error('Error fetching school manager kartabl:', error);
    res.status(500).json({ ok: false, error: 'خطای سرور' });
  }
});

/**
 * کارتابل کارشناس سنجش - فرم‌های ارسال شده منتظر بررسی
 * GET /exam-centers/kartabl/sanjesh
 */
router.get('/kartabl/sanjesh', async (req: Request, res: Response) => {
  try {
    const { orgPath, regionId, districtId } = req.query;

    let sql = `
      SELECT fi.*, fs.name as flow_name
      FROM flow_instances fi
      JOIN flow_specs fs ON fi.workspace_id = fs.workspace_id AND fi.flow_key = fs.key AND fi.flow_version = fs.version
      WHERE fi.flow_key = $1 
        AND fi.status = 'ACTIVE'
        AND fi.current_node IN ($2, $3)
    `;
    const params: unknown[] = [HARDWARE_FLOW_KEY, NODES.PENDING_SANJESH, NODES.SUBMIT_FORM];
    let paramIdx = 4;

    // Filter by organization
    if (regionId) {
      sql += ` AND fi.region_id = $${paramIdx++}`;
      params.push(regionId);
    }
    if (districtId) {
      sql += ` AND fi.district_id = $${paramIdx++}`;
      params.push(districtId);
    }

    sql += ' ORDER BY fi.updated_at DESC';

    const result = await query(sql, params);

    const items = result.rows.map((row: Record<string, unknown>) => {
      const ctx = row.runtime_context as Record<string, unknown> || {};
      const formData = ctx.formData as Record<string, unknown> || {};
      
      return {
        id: row.id,
        instanceId: row.id,
        schoolId: row.subject_id,
        schoolName: formData.orgUnitName || formData.schoolName || 'نامشخص',
        schoolCode: formData.orgUnitCode || formData.schoolCode || '',
        status: 'SUBMITTED',
        statusName: 'ارسال شده',
        pendingAction: 'بررسی و تأیید فرم',
        submittedBy: ctx.submittedBy,
        submittedAt: ctx.submittedAt,
        examCenterCapacity: formData.examCenterCapacity,
        centerGender: formData.centerGender,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    });

    // مدارسی که فرم دارند ولی فرایند شروع نشده — برای کارشناس سنجش منطقه/استان/ستاد قابل «شروع فرایند»
    // exam-centers فقط POST با organsData می‌پذیرد؛ پس ابتدا از base-entity سلسله‌مراتب (مدارس در scope کاربر) را می‌گیریم، بعد POST به exam-centers
    const subjectIdsWithFlow = new Set((items as Array<{ schoolId: string }>).map((i) => i.schoolId));
    const allActiveResult = await query(
      `SELECT subject_id FROM flow_instances WHERE flow_key = $1 AND status = 'ACTIVE'`,
      [HARDWARE_FLOW_KEY]
    );
    (allActiveResult.rows as Array<{ subject_id: string }>).forEach((r) => subjectIdsWithFlow.add(r.subject_id));
    let pendingStart: Array<Record<string, unknown>> = [];
    try {
      const authHeader = req.headers.authorization;
      const payloadHeader = req.headers['x-user-payload'];
      const rolesHeader = req.headers['x-user-roles'];
      let userPath = '';
      let userLevel = '';
      if (payloadHeader && typeof payloadHeader === 'string') {
        try {
          const decoded = JSON.parse(decodeURIComponent(payloadHeader));
          const role = decoded?.role;
          if (role) {
            userPath = (Array.isArray(role.orgPath) ? role.orgPath[0] : role.orgPath) ?? '';
            userLevel = String(role.level ?? '');
          }
        } catch (_) {
          // ignore parse errors
        }
      }
      // اگر مسیر از payload نیامد، از اولین نقش دارای @ در X-User-Roles استخراج می‌کنیم: roleSpec@IR2O2O8O3
      if (!userPath && rolesHeader && typeof rolesHeader === 'string') {
        const roles = rolesHeader.split(',').map((r) => r.trim());
        for (const r of roles) {
          const atIdx = r.indexOf('@');
          if (atIdx >= 0) {
            userPath = r.slice(atIdx + 1).trim();
            if (!userLevel) userLevel = 'district';
            break;
          }
        }
      }
      const baseEntityUrl = (process.env.BASE_ENTITY_URL || 'http://localhost:4001').replace(/\/+$/, '');
      const examCentersUrl = (process.env.EXAM_CENTERS_URL || 'http://localhost:4010').replace(/\/+$/, '');
      // base-entity اول X-User-Id و X-User-Roles را چک می‌کند (هماهنگ با Gateway)؛ در غیر این صورت Bearer را می‌خواند که ممکن است "session" باشد و رد شود
      const headers: Record<string, string> = {};
      const xUserId = req.headers['x-user-id'];
      const xUserRoles = req.headers['x-user-roles'];
      if (xUserId != null && String(xUserId).trim()) headers['X-User-Id'] = String(xUserId).trim();
      if (xUserRoles != null && typeof xUserRoles === 'string') headers['X-User-Roles'] = xUserRoles;
      if (authHeader) headers['Authorization'] = authHeader as string;
      const effectivePath = (userLevel === 'hq' || userLevel === '0') ? 'IR2O2' : userPath;
      if (effectivePath) {
        const hierarchyRes = await fetch(
          `${baseEntityUrl}/api/v1/base-entity/organs/hierarchy?parentPath=${encodeURIComponent(effectivePath)}&userPath=${encodeURIComponent(effectivePath)}&userLevel=${encodeURIComponent(userLevel)}`,
          { headers }
        );
        if (!hierarchyRes.ok) {
          const errText = await hierarchyRes.text();
          console.warn('Could not fetch hierarchy for sanjesh kartabl:', hierarchyRes.status, errText.slice(0, 200));
        } else {
          const hierarchyJson = await hierarchyRes.json();
          const data = hierarchyJson?.data;
          const type = data?.type;
          let hierarchyItems = Array.isArray(data?.items) ? data.items : [];
          // کارشناس استان: نوع districts برمی‌گردد — برای هر منطقه مدارس را می‌گیریم و تجمیع می‌کنیم
          if (type === 'districts' && hierarchyItems.length > 0) {
            const allSchools: Array<{ randId: string; localId: string; name: string; path: string }> = [];
            for (const d of hierarchyItems) {
              const path = (d as { path?: string }).path;
              if (!path) continue;
              const subRes = await fetch(
                `${baseEntityUrl}/api/v1/base-entity/organs/hierarchy?userPath=${encodeURIComponent(path)}&userLevel=district`,
                { headers }
              );
              if (!subRes.ok) continue;
              const subJson = await subRes.json();
              const subData = subJson?.data;
              if (subData?.type === 'schools' && Array.isArray(subData.items)) {
                allSchools.push(...subData.items);
              }
            }
            hierarchyItems = allSchools;
          }
          if (hierarchyItems.length > 0) {
            const organsData = { type: 'schools', items: hierarchyItems };
            const formRes = await fetch(
              `${examCentersUrl}/api/v1/exam-centers/hardware-collections/schools-with-form`,
              {
                method: 'POST',
                headers: { ...headers, 'Content-Type': 'application/json' },
                body: JSON.stringify({ organsData }),
              }
            );
            if (formRes.ok) {
              const formJson = await formRes.json();
              const schools = (formJson?.data?.schools || []) as Array<{ randId: string; localId: string; name: string }>;
              pendingStart = schools
                .filter((s: { randId: string }) => !subjectIdsWithFlow.has(s.randId))
                .map((s: { randId: string; localId: string; name: string }) => ({
                  id: `pending-${s.randId}`,
                  instanceId: null,
                  schoolId: s.randId,
                  schoolName: s.name,
                  schoolCode: s.localId,
                  status: 'PENDING_START',
                  statusName: 'در انتظار شروع فرایند',
                  pendingAction: 'شروع فرایند و بررسی',
                  createdAt: null,
                  updatedAt: null,
                }));
            } else {
              const errText = await formRes.text();
              console.warn('schools-with-form not ok:', formRes.status, errText.slice(0, 300));
            }
          }
        }
      } else {
        console.warn('sanjesh kartabl: no effectivePath (userPath/userLevel from headers). userPath=%s userLevel=%s', userPath || '(empty)', userLevel || '(empty)');
      }
    } catch (fetchErr) {
      console.warn('Could not fetch schools-with-form for sanjesh kartabl:', fetchErr);
    }

    res.json({ ok: true, data: [...items, ...pendingStart] });
  } catch (error) {
    console.error('Error fetching sanjesh kartabl:', error);
    res.status(500).json({ ok: false, error: 'خطای سرور' });
  }
});

/**
 * کارتابل کارشناس فناوری منطقه - فقط فرم‌های در نود tech_review (بدون «در انتظار شروع فرایند»)
 * GET /exam-centers/kartabl/tech
 */
router.get('/kartabl/tech', async (req: Request, res: Response) => {
  try {
    let { regionId, districtId } = req.query as { regionId?: string; districtId?: string };
    if (!districtId && (req.headers['x-user-payload'] || req.headers['x-user-roles'])) {
      const payloadHeader = req.headers['x-user-payload'];
      if (payloadHeader && typeof payloadHeader === 'string') {
        try {
          const decoded = JSON.parse(decodeURIComponent(payloadHeader));
          const path = Array.isArray(decoded?.role?.orgPath) ? decoded.role.orgPath[0] : decoded?.role?.orgPath;
          if (path) districtId = path;
        } catch (_) {}
      }
      if (!districtId && req.headers['x-user-roles']) {
        const roles = String(req.headers['x-user-roles']).split(',').map((r) => r.trim());
        for (const r of roles) {
          const atIdx = r.indexOf('@');
          if (atIdx >= 0) {
            districtId = r.slice(atIdx + 1).trim();
            break;
          }
        }
      }
      if (districtId && !regionId) regionId = parentPathFromDistrict(districtId) ?? undefined;
    }

    let sql = `
      SELECT fi.*, fs.name as flow_name
      FROM flow_instances fi
      JOIN flow_specs fs ON fi.workspace_id = fs.workspace_id AND fi.flow_key = fs.key AND fi.flow_version = fs.version
      WHERE fi.flow_key = $1 
        AND fi.status = 'ACTIVE'
        AND fi.current_node = $2
    `;
    const params: unknown[] = [HARDWARE_FLOW_KEY, NODES.TECH_REVIEW];
    let paramIdx = 3;

    if (regionId) {
      sql += ` AND fi.region_id = $${paramIdx++}`;
      params.push(regionId);
    }
    if (districtId) {
      sql += ` AND fi.district_id = $${paramIdx++}`;
      params.push(districtId);
    }

    sql += ' ORDER BY fi.updated_at DESC';

    const result = await query(sql, params);

    const items = result.rows.map((row: Record<string, unknown>) => {
      const ctx = row.runtime_context as Record<string, unknown> || {};
      const formData = ctx.formData as Record<string, unknown> || {};
      return {
        id: row.id,
        instanceId: row.id,
        schoolId: row.subject_id,
        schoolName: formData.orgUnitName || formData.schoolName || 'نامشخص',
        schoolCode: formData.orgUnitCode || formData.schoolCode || '',
        status: 'TECH_REVIEW',
        statusName: 'در انتظار بررسی فناوری',
        pendingAction: 'بررسی فناوری',
        submittedBy: ctx.submittedBy,
        submittedAt: ctx.submittedAt,
        examCenterCapacity: formData.examCenterCapacity,
        centerGender: formData.centerGender,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    });

    res.json({ ok: true, data: items });
  } catch (error) {
    console.error('Error fetching tech kartabl:', error);
    res.status(500).json({ ok: false, error: 'خطای سرور' });
  }
});

/**
 * کارتابل حراست - فرم‌های در حال بررسی موازی
 * GET /exam-centers/kartabl/security
 */
router.get('/kartabl/security', async (req: Request, res: Response) => {
  try {
    const { regionId, districtId, showAll } = req.query;

    let sql = `
      SELECT fi.*, fs.name as flow_name
      FROM flow_instances fi
      JOIN flow_specs fs ON fi.workspace_id = fs.workspace_id AND fi.flow_key = fs.key AND fi.flow_version = fs.version
      WHERE fi.flow_key = $1 
        AND fi.status = 'ACTIVE'
        AND fi.current_node = $2
    `;
    const params: unknown[] = [HARDWARE_FLOW_KEY, NODES.PARALLEL_REVIEWS];
    let paramIdx = 3;

    if (regionId) {
      sql += ` AND fi.region_id = $${paramIdx++}`;
      params.push(regionId);
    }
    if (districtId) {
      sql += ` AND fi.district_id = $${paramIdx++}`;
      params.push(districtId);
    }

    sql += ' ORDER BY fi.updated_at DESC';

    const result = await query(sql, params);

    const items = result.rows
      .filter((row: Record<string, unknown>) => {
        if (showAll === 'true') return true;
        const ctx = row.runtime_context as Record<string, unknown> || {};
        const status = getParallelReviewStatus(ctx);
        return status.security === 'PENDING';
      })
      .map((row: Record<string, unknown>) => {
        const ctx = row.runtime_context as Record<string, unknown> || {};
        const formData = ctx.formData as Record<string, unknown> || {};
        const reviews = ctx.parallelReviews as Record<string, { status: string; comments?: string; reviewedBy?: string; reviewedAt?: string }> || {};
        
        return {
          id: row.id,
          instanceId: row.id,
          schoolId: row.subject_id,
          schoolName: formData.orgUnitName || formData.schoolName || 'نامشخص',
          schoolCode: formData.orgUnitCode || formData.schoolCode || '',
          status: 'PARALLEL_REVIEW',
          statusName: 'در حال بررسی',
          reviewStatus: reviews.security?.status || 'PENDING',
          reviewedBy: reviews.security?.reviewedBy,
          reviewedAt: reviews.security?.reviewedAt,
          comments: reviews.security?.comments,
          pendingAction: reviews.security?.status === 'PENDING' ? 'بررسی حراست' : 'بررسی شده',
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        };
      });

    res.json({ ok: true, data: items });
  } catch (error) {
    console.error('Error fetching security kartabl:', error);
    res.status(500).json({ ok: false, error: 'خطای سرور' });
  }
});

/**
 * کارتابل امین اموال
 * GET /exam-centers/kartabl/asset
 */
router.get('/kartabl/asset', async (req: Request, res: Response) => {
  try {
    const { regionId, districtId, showAll } = req.query;

    let sql = `
      SELECT fi.*, fs.name as flow_name
      FROM flow_instances fi
      JOIN flow_specs fs ON fi.workspace_id = fs.workspace_id AND fi.flow_key = fs.key AND fi.flow_version = fs.version
      WHERE fi.flow_key = $1 
        AND fi.status = 'ACTIVE'
        AND fi.current_node = $2
    `;
    const params: unknown[] = [HARDWARE_FLOW_KEY, NODES.PARALLEL_REVIEWS];
    let paramIdx = 3;

    if (regionId) {
      sql += ` AND fi.region_id = $${paramIdx++}`;
      params.push(regionId);
    }
    if (districtId) {
      sql += ` AND fi.district_id = $${paramIdx++}`;
      params.push(districtId);
    }

    sql += ' ORDER BY fi.updated_at DESC';

    const result = await query(sql, params);

    const items = result.rows
      .filter((row: Record<string, unknown>) => {
        if (showAll === 'true') return true;
        const ctx = row.runtime_context as Record<string, unknown> || {};
        const status = getParallelReviewStatus(ctx);
        return status.asset === 'PENDING';
      })
      .map((row: Record<string, unknown>) => {
        const ctx = row.runtime_context as Record<string, unknown> || {};
        const formData = ctx.formData as Record<string, unknown> || {};
        const reviews = ctx.parallelReviews as Record<string, { status: string; comments?: string; reviewedBy?: string; reviewedAt?: string }> || {};
        
        return {
          id: row.id,
          instanceId: row.id,
          schoolId: row.subject_id,
          schoolName: formData.orgUnitName || formData.schoolName || 'نامشخص',
          schoolCode: formData.orgUnitCode || formData.schoolCode || '',
          status: 'PARALLEL_REVIEW',
          statusName: 'در حال بررسی',
          reviewStatus: reviews.asset?.status || 'PENDING',
          reviewedBy: reviews.asset?.reviewedBy,
          reviewedAt: reviews.asset?.reviewedAt,
          comments: reviews.asset?.comments,
          pendingAction: reviews.asset?.status === 'PENDING' ? 'بررسی امین اموال' : 'بررسی شده',
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        };
      });

    res.json({ ok: true, data: items });
  } catch (error) {
    console.error('Error fetching asset kartabl:', error);
    res.status(500).json({ ok: false, error: 'خطای سرور' });
  }
});

/**
 * کارتابل ارزیابی عملکرد
 * GET /exam-centers/kartabl/performance
 */
router.get('/kartabl/performance', async (req: Request, res: Response) => {
  try {
    const { regionId, districtId, showAll } = req.query;

    let sql = `
      SELECT fi.*, fs.name as flow_name
      FROM flow_instances fi
      JOIN flow_specs fs ON fi.workspace_id = fs.workspace_id AND fi.flow_key = fs.key AND fi.flow_version = fs.version
      WHERE fi.flow_key = $1 
        AND fi.status = 'ACTIVE'
        AND fi.current_node = $2
    `;
    const params: unknown[] = [HARDWARE_FLOW_KEY, NODES.PARALLEL_REVIEWS];
    let paramIdx = 3;

    if (regionId) {
      sql += ` AND fi.region_id = $${paramIdx++}`;
      params.push(regionId);
    }
    if (districtId) {
      sql += ` AND fi.district_id = $${paramIdx++}`;
      params.push(districtId);
    }

    sql += ' ORDER BY fi.updated_at DESC';

    const result = await query(sql, params);

    const items = result.rows
      .filter((row: Record<string, unknown>) => {
        if (showAll === 'true') return true;
        const ctx = row.runtime_context as Record<string, unknown> || {};
        const status = getParallelReviewStatus(ctx);
        return status.performance === 'PENDING';
      })
      .map((row: Record<string, unknown>) => {
        const ctx = row.runtime_context as Record<string, unknown> || {};
        const formData = ctx.formData as Record<string, unknown> || {};
        const reviews = ctx.parallelReviews as Record<string, { status: string; comments?: string; reviewedBy?: string; reviewedAt?: string }> || {};
        
        return {
          id: row.id,
          instanceId: row.id,
          schoolId: row.subject_id,
          schoolName: formData.orgUnitName || formData.schoolName || 'نامشخص',
          schoolCode: formData.orgUnitCode || formData.schoolCode || '',
          status: 'PARALLEL_REVIEW',
          statusName: 'در حال بررسی',
          reviewStatus: reviews.performance?.status || 'PENDING',
          reviewedBy: reviews.performance?.reviewedBy,
          reviewedAt: reviews.performance?.reviewedAt,
          comments: reviews.performance?.comments,
          pendingAction: reviews.performance?.status === 'PENDING' ? 'بررسی ارزیابی عملکرد' : 'بررسی شده',
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        };
      });

    res.json({ ok: true, data: items });
  } catch (error) {
    console.error('Error fetching performance kartabl:', error);
    res.status(500).json({ ok: false, error: 'خطای سرور' });
  }
});

/**
 * کارتابل رئیس منطقه - فرم‌هایی که همه واحدها تأیید کرده‌اند
 * GET /exam-centers/kartabl/head
 */
router.get('/kartabl/head', async (req: Request, res: Response) => {
  try {
    const { regionId, districtId } = req.query;

    let sql = `
      SELECT fi.*, fs.name as flow_name
      FROM flow_instances fi
      JOIN flow_specs fs ON fi.workspace_id = fs.workspace_id AND fi.flow_key = fs.key AND fi.flow_version = fs.version
      WHERE fi.flow_key = $1 
        AND fi.status = 'ACTIVE'
        AND fi.current_node IN ($2, $3)
    `;
    const params: unknown[] = [HARDWARE_FLOW_KEY, NODES.PENDING_HEAD, NODES.APPROVED_BY_UNITS];
    let paramIdx = 4;

    if (regionId) {
      sql += ` AND fi.region_id = $${paramIdx++}`;
      params.push(regionId);
    }
    if (districtId) {
      sql += ` AND fi.district_id = $${paramIdx++}`;
      params.push(districtId);
    }

    sql += ' ORDER BY fi.updated_at DESC';

    const result = await query(sql, params);

    const items = result.rows.map((row: Record<string, unknown>) => {
      const ctx = row.runtime_context as Record<string, unknown> || {};
      const formData = ctx.formData as Record<string, unknown> || {};
      const reviews = ctx.parallelReviews as Record<string, { status: string; comments?: string; reviewedBy?: string }> || {};
      const techReview = ctx.techReview as { status: string; comments?: string; reviewedBy?: string } | undefined;
      
      return {
        id: row.id,
        instanceId: row.id,
        schoolId: row.subject_id,
        schoolName: formData.orgUnitName || formData.schoolName || 'نامشخص',
        schoolCode: formData.orgUnitCode || formData.schoolCode || '',
        status: 'HEAD_REVIEW',
        statusName: 'منتظر تأیید رئیس',
        pendingAction: 'تصمیم نهایی',
        reviews: {
          tech: techReview ? {
            status: techReview.status || 'PENDING',
            comments: techReview.comments,
            reviewedBy: techReview.reviewedBy
          } : undefined,
          security: { 
            status: reviews.security?.status || 'PENDING', 
            comments: reviews.security?.comments,
            reviewedBy: reviews.security?.reviewedBy
          },
          asset: { 
            status: reviews.asset?.status || 'PENDING', 
            comments: reviews.asset?.comments,
            reviewedBy: reviews.asset?.reviewedBy
          },
          performance: { 
            status: reviews.performance?.status || 'PENDING', 
            comments: reviews.performance?.comments,
            reviewedBy: reviews.performance?.reviewedBy
          },
        },
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    });

    res.json({ ok: true, data: items });
  } catch (error) {
    console.error('Error fetching head kartabl:', error);
    res.status(500).json({ ok: false, error: 'خطای سرور' });
  }
});

/**
 * آمار فرایند برای لیست مدارس (برای گزارش)
 * POST /exam-centers/report-flow-stats
 * Body: { schoolIds: string[] }
 * Returns: { startedCount, completedCount } — مدارسی که فرایند شروع کرده‌اند / فرایندشان تکمیل شده
 */
router.post('/report-flow-stats', async (req: Request, res: Response) => {
  try {
    const { schoolIds } = req.body as { schoolIds?: string[] };
    if (!Array.isArray(schoolIds) || schoolIds.length === 0) {
      return res.json({ ok: true, data: { startedCount: 0, completedCount: 0 } });
    }

    const startedResult = await query(
      `SELECT COUNT(DISTINCT subject_id) as cnt
       FROM flow_instances
       WHERE flow_key = $1 AND subject_type = 'school' AND subject_id = ANY($2)
         AND status IN ('ACTIVE', 'COMPLETED')`,
      [HARDWARE_FLOW_KEY, schoolIds]
    );
    const completedResult = await query(
      `SELECT COUNT(DISTINCT subject_id) as cnt
       FROM flow_instances
       WHERE flow_key = $1 AND subject_type = 'school' AND subject_id = ANY($2)
         AND status = 'COMPLETED'`,
      [HARDWARE_FLOW_KEY, schoolIds]
    );

    const startedCount = parseInt(startedResult.rows[0]?.cnt || '0', 10);
    const completedCount = parseInt(completedResult.rows[0]?.cnt || '0', 10);

    return res.json({ ok: true, data: { startedCount, completedCount } });
  } catch (error) {
    console.error('Error in report-flow-stats:', error);
    res.status(500).json({ ok: false, error: 'خطای سرور' });
  }
});

/**
 * لیست مدرسه‌هایی که فرایندشان نهایی شده (رئیس منطقه را گذارنده و COMPLETED)
 * POST /exam-centers/report-flow-completed-ids
 * Body: { schoolIds: string[] }
 * Returns: { completedIds: string[] }
 */
router.post('/report-flow-completed-ids', async (req: Request, res: Response) => {
  try {
    const { schoolIds } = req.body as { schoolIds?: string[] };
    if (!Array.isArray(schoolIds) || schoolIds.length === 0) {
      return res.json({ ok: true, data: { completedIds: [] } });
    }
    const result = await query(
      `SELECT DISTINCT subject_id
       FROM flow_instances
       WHERE flow_key = $1 AND subject_type = 'school' AND subject_id = ANY($2)
         AND status = 'COMPLETED'`,
      [HARDWARE_FLOW_KEY, schoolIds]
    );
    const completedIds = result.rows.map((r: { subject_id: string }) => r.subject_id);
    return res.json({ ok: true, data: { completedIds } });
  } catch (error) {
    console.error('Error in report-flow-completed-ids:', error);
    res.status(500).json({ ok: false, error: 'خطای سرور' });
  }
});

/** نودهایی که یعنی فرایند به مرحلهٔ فناوری یا بعدش رسیده */
const NODES_AT_OR_AFTER_TECH = [
  NODES.TECH_REVIEW, NODES.ROUTE_TECH, NODES.PARALLEL_REVIEWS,
  NODES.SECURITY_REVIEW, NODES.ASSET_REVIEW, NODES.PERFORMANCE_REVIEW,
  NODES.AGGREGATE_REVIEWS, NODES.ROUTE_AGGREGATE, NODES.APPROVED_BY_UNITS,
  NODES.PENDING_HEAD, NODES.ROUTE_HEAD, NODES.APPROVED_FINAL, NODES.ACTIVATE_CENTER, NODES.ACTIVATED,
];
/** نودهایی که یعنی به مرحلهٔ بررسی واحدها (حراست/امین/ارزیابی) یا بعدش رسیده */
const NODES_AT_OR_AFTER_PARALLEL = [
  NODES.PARALLEL_REVIEWS, NODES.SECURITY_REVIEW, NODES.ASSET_REVIEW, NODES.PERFORMANCE_REVIEW,
  NODES.AGGREGATE_REVIEWS, NODES.ROUTE_AGGREGATE, NODES.APPROVED_BY_UNITS,
  NODES.PENDING_HEAD, NODES.ROUTE_HEAD, NODES.APPROVED_FINAL, NODES.ACTIVATE_CENTER, NODES.ACTIVATED,
];
/** نودهایی که یعنی به رئیس منطقه یا بعدش رسیده */
const NODES_AT_OR_AFTER_HEAD = [
  NODES.PENDING_HEAD, NODES.ROUTE_HEAD, NODES.APPROVED_FINAL, NODES.ACTIVATE_CENTER, NODES.ACTIVATED,
];

/**
 * آمار مراحل فلو برای لیست مدارس (برای نمودار گزارش)
 * POST /exam-centers/report-flow-stages
 * Body: { schoolIds: string[] }
 * Returns: { started, tech, security, performance, asset, head, completed }
 */
router.post('/report-flow-stages', async (req: Request, res: Response) => {
  try {
    const { schoolIds } = req.body as { schoolIds?: string[] };
    if (!Array.isArray(schoolIds) || schoolIds.length === 0) {
      return res.json({
        ok: true,
        data: {
          started: 0, tech: 0, security: 0, performance: 0, asset: 0, head: 0, completed: 0,
        },
      });
    }

    const startedR = await query(
      `SELECT COUNT(DISTINCT subject_id) as cnt FROM flow_instances
       WHERE flow_key = $1 AND subject_type = 'school' AND subject_id = ANY($2)
         AND status IN ('ACTIVE', 'COMPLETED')`,
      [HARDWARE_FLOW_KEY, schoolIds]
    );
    const techR = await query(
      `SELECT COUNT(DISTINCT subject_id) as cnt FROM flow_instances
       WHERE flow_key = $1 AND subject_type = 'school' AND subject_id = ANY($2)
         AND (current_node = ANY($3) OR status = 'COMPLETED')`,
      [HARDWARE_FLOW_KEY, schoolIds, NODES_AT_OR_AFTER_TECH]
    );
    const parallelR = await query(
      `SELECT COUNT(DISTINCT subject_id) as cnt FROM flow_instances
       WHERE flow_key = $1 AND subject_type = 'school' AND subject_id = ANY($2)
         AND (current_node = ANY($3) OR status = 'COMPLETED')`,
      [HARDWARE_FLOW_KEY, schoolIds, NODES_AT_OR_AFTER_PARALLEL]
    );
    const headR = await query(
      `SELECT COUNT(DISTINCT subject_id) as cnt FROM flow_instances
       WHERE flow_key = $1 AND subject_type = 'school' AND subject_id = ANY($2)
         AND (current_node = ANY($3) OR status = 'COMPLETED')`,
      [HARDWARE_FLOW_KEY, schoolIds, NODES_AT_OR_AFTER_HEAD]
    );
    const completedR = await query(
      `SELECT COUNT(DISTINCT subject_id) as cnt FROM flow_instances
       WHERE flow_key = $1 AND subject_type = 'school' AND subject_id = ANY($2) AND status = 'COMPLETED'`,
      [HARDWARE_FLOW_KEY, schoolIds]
    );

    const started = parseInt(startedR.rows[0]?.cnt || '0', 10);
    const tech = parseInt(techR.rows[0]?.cnt || '0', 10);
    const parallelCount = parseInt(parallelR.rows[0]?.cnt || '0', 10);
    const head = parseInt(headR.rows[0]?.cnt || '0', 10);
    const completed = parseInt(completedR.rows[0]?.cnt || '0', 10);

    return res.json({
      ok: true,
      data: {
        started,
        tech,
        security: parallelCount,
        performance: parallelCount,
        asset: parallelCount,
        head,
        completed,
      },
    });
  } catch (error) {
    console.error('Error in report-flow-stages:', error);
    res.status(500).json({ ok: false, error: 'خطای سرور' });
  }
});

// ============================================================
// ACTION ENDPOINTS - اقدامات نقش‌ها
// ============================================================

/**
 * شروع فرایند فرم تجهیزات برای یک مدرسه
 * POST /exam-centers/start-hardware-flow
 */
router.post('/start-hardware-flow', async (req: Request, res: Response) => {
  try {
    const workspaceId = await resolveRuntimeWorkspaceId(req);
    const body = req.body || {};
    let { schoolId, schoolName, schoolCode, orgPath, regionId, districtId, initialData, token } = body;
    const effective = getEffectiveUser(req as Request & { user?: { id: string; roles?: string[] } });
    const userId = effective.userId ?? body.userId;
    const userRole = effective.internalRole ?? effective.userRole ?? body.userRole;
    if (!districtId && orgPath) {
      districtId = orgPath;
      if (!regionId) regionId = parentPathFromDistrict(orgPath);
    }
    if (!regionId && req.headers['x-user-payload']) {
      try {
        const decoded = JSON.parse(decodeURIComponent(String(req.headers['x-user-payload'])));
        const role = decoded?.role;
        const path = Array.isArray(role?.orgPath) ? role.orgPath[0] : role?.orgPath;
        if (path) {
          if (!districtId) districtId = path;
          if (!regionId) regionId = parentPathFromDistrict(path);
        }
      } catch (_) {}
    }

    if (!schoolId) {
      return res.status(400).json({ ok: false, error: 'schoolId الزامی است' });
    }

    // Check if flow exists and published
    const flowResult = await query(
      `SELECT * FROM flow_specs WHERE workspace_id = $1 AND key = $2 AND status = 'PUBLISHED' ORDER BY version DESC LIMIT 1`,
      [workspaceId, HARDWARE_FLOW_KEY]
    );

    if (flowResult.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'فلو تجهیزات یافت نشد' });
    }

    const flowSpec = flowResult.rows[0];

    // Check for existing active instance
    const existing = await query(
      `SELECT id FROM flow_instances WHERE workspace_id = $1 AND flow_key = $2 AND subject_type = 'school' AND subject_id = $3 AND status = 'ACTIVE'`,
      [workspaceId, HARDWARE_FLOW_KEY, schoolId]
    );

    if (existing.rows.length > 0) {
      return res.status(409).json({
        ok: false,
        error: 'یک فرایند فعال برای این مدرسه وجود دارد',
        existingInstanceId: existing.rows[0].id
      });
    }

    // Try to fetch existing form data from hardware_collections (exam-centers service)
    let existingFormData = {};
    try {
      const examCentersUrl = process.env.EXAM_CENTERS_URL || 'http://localhost:4030';
      const authHeader = token || req.headers.authorization?.replace('Bearer ', '');
      
      const formResponse = await fetch(
        `${examCentersUrl}/hardware-collections/by-school/${schoolId}`,
        {
          headers: {
            ...(authHeader ? { Authorization: `Bearer ${authHeader}` } : {}),
          },
        }
      );
      
      if (formResponse.ok) {
        const formResult = await formResponse.json();
        if (formResult.ok && formResult.data) {
          const form = formResult.data;
          existingFormData = {
            orgUnitPostalCode: form.org_unit_postal_code,
            orgUnitPhone: form.org_unit_phone,
            accountNumber: form.account_number,
            examCenterCapacity: form.exam_center_capacity,
            centerGender: form.center_gender,
            hasFiberOptic: form.has_fiber_optic,
            hasEmergencyPower: form.has_emergency_power,
            desktopCount: form.desktop_count,
            desktopNeeded: form.desktop_needed,
            laptopCount: form.laptop_count,
            laptopNeeded: form.laptop_needed,
            laserPrinterCount: form.laser_printer_count,
            laserPrinterNeeded: form.laser_printer_needed,
            copierCount: form.copier_count,
            copierNeeded: form.copier_needed,
            mobileDetectorCount: form.mobile_detector_count,
            mobileDetectorNeeded: form.mobile_detector_needed,
            emWaveTrackerCount: form.em_wave_tracker_count,
            emWaveTrackerNeeded: form.em_wave_tracker_needed,
            adslModemCount: form.adsl_modem_count,
            adslModemNeeded: form.adsl_modem_needed,
            scannerCount: form.scanner_count,
            scannerNeeded: form.scanner_needed,
          };
          console.log('Fetched existing form data from hardware_collections for school', schoolId);
        }
      }
    } catch (fetchError) {
      console.warn('Could not fetch form data from hardware_collections:', fetchError);
    }

    // Create new instance
    const instanceId = uuidv4();
    const startNode = NODES.PENDING_SANJESH;

    await query(
      `INSERT INTO flow_instances 
       (id, workspace_id, flow_key, flow_version, subject_type, subject_id, current_node, status, org_id, region_id, district_id, runtime_context)
       VALUES ($1, $2, $3, $4, 'school', $5, $6, 'ACTIVE', $7, $8, $9, $10)`,
      [
        instanceId,
        workspaceId,
        HARDWARE_FLOW_KEY,
        flowSpec.version,
        schoolId,
        startNode,
        orgPath || null,
        regionId || null,
        districtId || null,
        JSON.stringify({
          formData: {
            ...existingFormData,
            ...initialData,
            orgUnitName: schoolName,
            orgUnitCode: schoolCode,
          },
          startedBy: userId,
          startedByRole: userRole,
          startedAt: new Date().toISOString(),
        })
      ]
    );

    // Record history
    await query(
      `INSERT INTO flow_instance_history (instance_id, from_node, to_node, action, actor_id, actor_role)
       VALUES ($1, NULL, $2, 'START', $3, $4)`,
      [instanceId, startNode, userId || 'system', userRole || 'system']
    );

    res.status(201).json({
      ok: true,
      data: {
        instanceId,
        flowKey: HARDWARE_FLOW_KEY,
        currentNode: startNode,
        status: 'ACTIVE'
      }
    });
  } catch (error) {
    console.error('Error starting hardware flow:', error);
    res.status(500).json({ ok: false, error: 'خطای سرور' });
  }
});

/**
 * سینک فرم از exam-centers به flow-runtime
 * این endpoint توسط exam-centers فراخوانی می‌شود وقتی فرم ذخیره می‌شود
 * POST /exam-centers/sync-form
 */
router.post('/sync-form', async (req: Request, res: Response) => {
  try {
    const workspaceId = await resolveRuntimeWorkspaceId(req);
    const body = req.body || {};
    const { schoolId, schoolName, schoolCode, orgPath, formData } = body;
    const effective = getEffectiveUser(req as Request & { user?: { id: string; roles?: string[] } });
    const userId = effective.userId ?? body.userId;
    const userRole = effective.internalRole ?? effective.userRole ?? body.userRole;

    if (!schoolId) {
      return res.status(400).json({ ok: false, error: 'schoolId الزامی است' });
    }

    // Check if flow exists and published
    const flowResult = await query(
      `SELECT * FROM flow_specs WHERE workspace_id = $1 AND key = $2 AND status = 'PUBLISHED' ORDER BY version DESC LIMIT 1`,
      [workspaceId, HARDWARE_FLOW_KEY]
    );

    if (flowResult.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'فلو تجهیزات یافت نشد' });
    }

    const flowSpec = flowResult.rows[0];

    // Check for existing instance for this school
    const existing = await query(
      `SELECT * FROM flow_instances WHERE workspace_id = $1 AND flow_key = $2 AND subject_type = 'school' AND subject_id = $3`,
      [workspaceId, HARDWARE_FLOW_KEY, schoolId]
    );

    if (existing.rows.length > 0) {
      // Update existing instance with new form data
      const instance = existing.rows[0] as Record<string, unknown>;
      const currentContext = instance.runtime_context as Record<string, unknown> || {};
      
      const updatedContext = {
        ...currentContext,
        formData: {
          ...(currentContext.formData as Record<string, unknown> || {}),
          ...formData
        },
        lastSyncedAt: new Date().toISOString(),
        lastSyncedBy: userId,
      };

      await query(
        `UPDATE flow_instances SET runtime_context = $1, updated_at = NOW() WHERE id = $2`,
        [JSON.stringify(updatedContext), instance.id]
      );

      // If instance is not yet at pending_sanjesh_review, move it there
      if (instance.current_node !== NODES.PENDING_SANJESH && 
          instance.current_node !== NODES.PARALLEL_REVIEWS &&
          instance.current_node !== NODES.PENDING_HEAD &&
          instance.status === 'ACTIVE') {
        await query(
          `UPDATE flow_instances SET current_node = $1, updated_at = NOW() WHERE id = $2`,
          [NODES.PENDING_SANJESH, instance.id]
        );
        
        // Record history
        await query(
          `INSERT INTO flow_instance_history (instance_id, from_node, to_node, action, actor_id, actor_role)
           VALUES ($1, $2, $3, 'SUBMIT', $4, $5)`,
          [instance.id, instance.current_node, NODES.PENDING_SANJESH, userId || 'system', userRole || 'SCHOOL_MANAGER']
        );
      }

      return res.json({
        ok: true,
        message: 'فرایند موجود بروزرسانی شد',
        data: {
          instanceId: instance.id,
          flowKey: HARDWARE_FLOW_KEY,
          currentNode: NODES.PENDING_SANJESH,
          status: 'ACTIVE',
          action: 'updated'
        }
      });
    }

    // Create new instance
    const instanceId = uuidv4();
    const startNode = NODES.PENDING_SANJESH;

    await query(
      `INSERT INTO flow_instances 
       (id, workspace_id, flow_key, flow_version, subject_type, subject_id, current_node, status, org_id, region_id, district_id, runtime_context)
       VALUES ($1, $2, $3, $4, 'school', $5, $6, 'ACTIVE', $7, $8, $9, $10)`,
      [
        instanceId,
        workspaceId,
        HARDWARE_FLOW_KEY,
        flowSpec.version,
        schoolId,
        startNode,
        orgPath ? JSON.stringify(orgPath) : null,
        null,
        null,
        JSON.stringify({
          formData: {
            ...formData,
            orgUnitName: schoolName,
            orgUnitCode: schoolCode,
          },
          startedBy: userId,
          startedByRole: userRole || 'SCHOOL_MANAGER',
          startedAt: new Date().toISOString(),
          submittedBy: userId,
          submittedAt: new Date().toISOString(),
        })
      ]
    );

    // Record history
    await query(
      `INSERT INTO flow_instance_history (instance_id, from_node, to_node, action, actor_id, actor_role)
       VALUES ($1, NULL, $2, 'START', $3, $4)`,
      [instanceId, startNode, userId || 'system', userRole || 'SCHOOL_MANAGER']
    );

    // تسک کارشناس سنجش وقتی فرایند در انتظار بررسی سنجش است
    await query(
      `INSERT INTO task_instances (instance_id, node_id, task_key, assigned_role, status)
       VALUES ($1, $2, $2, $3, 'OPEN')
       ON CONFLICT (instance_id, node_id) DO UPDATE SET status = 'OPEN', updated_at = NOW()`,
      [instanceId, NODES.PENDING_SANJESH, ROLES.SANJESH_REGION]
    );

    res.status(201).json({
      ok: true,
      message: 'فرایند جدید ایجاد شد',
      data: {
        instanceId,
        flowKey: HARDWARE_FLOW_KEY,
        currentNode: startNode,
        status: 'ACTIVE',
        action: 'created'
      }
    });
  } catch (error) {
    console.error('Error syncing form:', error);
    res.status(500).json({ ok: false, error: 'خطای سرور' });
  }
});

/**
 * ثبت فرم توسط مدیر مدرسه
 * POST /exam-centers/:instanceId/submit-form
 */
router.post('/:instanceId/submit-form', async (req: Request, res: Response) => {
  try {
    const { instanceId } = req.params;
    const body = req.body || {};
    const { formData } = body;
    const effective = getEffectiveUser(req as Request & { user?: { id: string; roles?: string[] } });
    const userId = effective.userId ?? body.userId;
    const userRole = effective.internalRole ?? effective.userRole ?? body.userRole;

    const result = await query(
      `SELECT * FROM flow_instances WHERE id = $1 AND status = 'ACTIVE'`,
      [instanceId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'فرایند یافت نشد' });
    }

    const instance = result.rows[0] as Record<string, unknown>;
    const currentContext = instance.runtime_context as Record<string, unknown> || {};

    // Update context with form data
    const updatedContext = {
      ...currentContext,
      formData: {
        ...(currentContext.formData as Record<string, unknown> || {}),
        ...formData
      },
      submittedBy: userId,
      submittedByRole: userRole,
      submittedAt: new Date().toISOString()
    };

    // Move to sanjesh review
    await query(
      `UPDATE flow_instances 
       SET current_node = $1, runtime_context = $2, updated_at = NOW()
       WHERE id = $3`,
      [NODES.PENDING_SANJESH, JSON.stringify(updatedContext), instanceId]
    );

    // تسک کارشناس سنجش
    await query(
      `INSERT INTO task_instances (instance_id, node_id, task_key, assigned_role, status)
       VALUES ($1, $2, $2, $3, 'OPEN')
       ON CONFLICT (instance_id, node_id) DO UPDATE SET status = 'OPEN', updated_at = NOW()`,
      [instanceId, NODES.PENDING_SANJESH, ROLES.SANJESH_REGION]
    );

    // Record history
    await query(
      `INSERT INTO flow_instance_history (instance_id, from_node, to_node, action, actor_id, actor_role, data)
       VALUES ($1, $2, $3, 'SUBMIT', $4, $5, $6)`,
      [instanceId, instance.current_node, NODES.PENDING_SANJESH, userId, userRole, JSON.stringify(formData)]
    );

    res.json({
      ok: true,
      message: 'فرم ارسال شد',
      data: { currentNode: NODES.PENDING_SANJESH }
    });
  } catch (error) {
    console.error('Error submitting form:', error);
    res.status(500).json({ ok: false, error: 'خطای سرور' });
  }
});

/**
 * تأیید توسط کارشناس سنجش و ارسال به کارشناس فناوری
 * POST /exam-centers/:instanceId/sanjesh-approve
 */
router.post('/:instanceId/sanjesh-approve', async (req: Request, res: Response) => {
  try {
    const { instanceId } = req.params;
    const body = req.body || {};
    const { comments, formData } = body;
    const effective = getEffectiveUser(req as Request & { user?: { id: string; roles?: string[] } });
    const userId = effective.userId ?? body.userId;
    const userRole = effective.internalRole ?? effective.userRole ?? body.userRole;

    const result = await query(
      `SELECT * FROM flow_instances WHERE id = $1 AND status = 'ACTIVE'`,
      [instanceId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'فرایند یافت نشد' });
    }

    const instance = result.rows[0] as Record<string, unknown>;
    const currentContext = instance.runtime_context as Record<string, unknown> || {};

    const updatedContext = {
      ...currentContext,
      formData: formData && typeof formData === 'object'
        ? { ...(currentContext.formData as Record<string, unknown> || {}), ...formData }
        : (currentContext.formData as Record<string, unknown>),
      sanjeshReview: {
        status: 'APPROVED',
        reviewedBy: userId,
        reviewedByRole: userRole,
        reviewedAt: new Date().toISOString(),
        comments
      }
    };

    let districtId: string | null = (instance.district_id as string) || null;
    let regionId: string | null = (instance.region_id as string) || null;
    if (!districtId && (req.headers['x-user-payload'] || req.headers['x-user-roles'])) {
      const payloadHeader = req.headers['x-user-payload'];
      if (payloadHeader && typeof payloadHeader === 'string') {
        try {
          const decoded = JSON.parse(decodeURIComponent(payloadHeader));
          const path = Array.isArray(decoded?.role?.orgPath) ? decoded.role.orgPath[0] : decoded?.role?.orgPath;
          if (path) districtId = path;
        } catch (_) {}
      }
      if (!districtId && req.headers['x-user-roles']) {
        const roles = String(req.headers['x-user-roles']).split(',').map((r) => r.trim());
        for (const r of roles) {
          const atIdx = r.indexOf('@');
          if (atIdx >= 0) {
            districtId = r.slice(atIdx + 1).trim();
            break;
          }
        }
      }
      if (districtId && !regionId) regionId = parentPathFromDistrict(districtId);
    }

    await query(
      `UPDATE flow_instances 
       SET current_node = $1, runtime_context = $2, updated_at = NOW(),
           region_id = COALESCE(region_id, $4), district_id = COALESCE(district_id, $5)
       WHERE id = $3`,
      [NODES.TECH_REVIEW, JSON.stringify(updatedContext), instanceId, regionId, districtId]
    );

    await query(
      `INSERT INTO flow_instance_history (instance_id, from_node, to_node, action, actor_id, actor_role, data)
       VALUES ($1, $2, $3, 'SANJESH_APPROVE', $4, $5, $6)`,
      [instanceId, instance.current_node, NODES.TECH_REVIEW, userId, userRole, JSON.stringify({ comments })]
    );

    await query(
      `UPDATE task_instances SET status = 'DONE', updated_at = NOW() WHERE instance_id = $1 AND node_id = $2`,
      [instanceId, NODES.PENDING_SANJESH]
    );

    // تسک کارشناس فناوری
    await query(
      `INSERT INTO task_instances (instance_id, node_id, task_key, assigned_role, status)
       VALUES ($1, $2, $2, $3, 'OPEN')
       ON CONFLICT (instance_id, node_id) DO UPDATE SET status = 'OPEN', updated_at = NOW()`,
      [instanceId, NODES.TECH_REVIEW, ROLES.REGION_TECH]
    );

    res.json({
      ok: true,
      message: 'فرم تأیید و به کارشناس فناوری ارسال شد',
      data: { currentNode: NODES.TECH_REVIEW }
    });
  } catch (error) {
    console.error('Error approving by sanjesh:', error);
    res.status(500).json({ ok: false, error: 'خطای سرور' });
  }
});

/**
 * برگشت فرم توسط کارشناس سنجش
 * POST /exam-centers/:instanceId/sanjesh-return
 */
router.post('/:instanceId/sanjesh-return', async (req: Request, res: Response) => {
  try {
    const { instanceId } = req.params;
    const body = req.body || {};
    const { comments } = body;
    const effective = getEffectiveUser(req as Request & { user?: { id: string; roles?: string[] } });
    const userId = effective.userId ?? body.userId;
    const userRole = effective.internalRole ?? effective.userRole ?? body.userRole;

    if (!comments) {
      return res.status(400).json({ ok: false, error: 'دلیل برگشت الزامی است' });
    }

    const result = await query(
      `SELECT * FROM flow_instances WHERE id = $1 AND status = 'ACTIVE'`,
      [instanceId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'فرایند یافت نشد' });
    }

    const instance = result.rows[0] as Record<string, unknown>;
    const currentContext = instance.runtime_context as Record<string, unknown> || {};

    const updatedContext = {
      ...currentContext,
      rejectionReason: comments,
      returnedBy: userId,
      returnedByRole: userRole,
      returnedAt: new Date().toISOString()
    };

    // Move to needs correction
    await query(
      `UPDATE flow_instances 
       SET current_node = $1, runtime_context = $2, updated_at = NOW()
       WHERE id = $3`,
      [NODES.NEEDS_CORRECTION, JSON.stringify(updatedContext), instanceId]
    );

    // Record history
    await query(
      `INSERT INTO flow_instance_history (instance_id, from_node, to_node, action, actor_id, actor_role, data)
       VALUES ($1, $2, $3, 'SANJESH_RETURN', $4, $5, $6)`,
      [instanceId, instance.current_node, NODES.NEEDS_CORRECTION, userId, userRole, JSON.stringify({ comments })]
    );

    res.json({
      ok: true,
      message: 'فرم برای اصلاح برگشت داده شد',
      data: { currentNode: NODES.NEEDS_CORRECTION }
    });
  } catch (error) {
    console.error('Error returning by sanjesh:', error);
    res.status(500).json({ ok: false, error: 'خطای سرور' });
  }
});

/**
 * تأیید توسط کارشناس فناوری و ارسال موازی به واحدها
 * POST /exam-centers/:instanceId/tech-approve
 */
router.post('/:instanceId/tech-approve', async (req: Request, res: Response) => {
  try {
    const { instanceId } = req.params;
    const body = req.body || {};
    const { comments } = body;
    const effective = getEffectiveUser(req as Request & { user?: { id: string; roles?: string[] } });
    const userId = effective.userId ?? body.userId;
    const userRole = effective.internalRole ?? effective.userRole ?? body.userRole;

    const result = await query(
      `SELECT * FROM flow_instances WHERE id = $1 AND status = 'ACTIVE'`,
      [instanceId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'فرایند یافت نشد' });
    }

    const instance = result.rows[0] as Record<string, unknown>;
    if (instance.current_node !== NODES.TECH_REVIEW) {
      return res.status(400).json({ ok: false, error: 'فرایند در مرحله بررسی فناوری نیست' });
    }

    const currentContext = instance.runtime_context as Record<string, unknown> || {};
    const updatedContext = {
      ...currentContext,
      techReview: {
        status: 'APPROVED',
        reviewedBy: userId,
        reviewedByRole: userRole,
        reviewedAt: new Date().toISOString(),
        comments
      },
      parallelReviews: {
        security: { status: 'PENDING' },
        asset: { status: 'PENDING' },
        performance: { status: 'PENDING' }
      }
    };

    await query(
      `UPDATE flow_instances 
       SET current_node = $1, runtime_context = $2, updated_at = NOW()
       WHERE id = $3`,
      [NODES.PARALLEL_REVIEWS, JSON.stringify(updatedContext), instanceId]
    );

    await query(
      `UPDATE task_instances SET status = 'DONE', updated_at = NOW() WHERE instance_id = $1 AND node_id = $2`,
      [instanceId, NODES.TECH_REVIEW]
    );

    const roles = [ROLES.SECURITY, ROLES.ASSET_MANAGER, ROLES.PERFORMANCE_EVAL];
    const nodeIds = [NODES.SECURITY_REVIEW, NODES.ASSET_REVIEW, NODES.PERFORMANCE_REVIEW];
    for (let i = 0; i < roles.length; i++) {
      await query(
        `INSERT INTO task_instances (instance_id, node_id, task_key, assigned_role, status)
         VALUES ($1, $2, $3, $4, 'OPEN')
         ON CONFLICT (instance_id, node_id) DO UPDATE SET status = 'OPEN', updated_at = NOW()`,
        [instanceId, nodeIds[i], nodeIds[i], roles[i]]
      );
    }

    await query(
      `INSERT INTO flow_instance_history (instance_id, from_node, to_node, action, actor_id, actor_role, data)
       VALUES ($1, $2, $3, 'TECH_APPROVE', $4, $5, $6)`,
      [instanceId, instance.current_node, NODES.PARALLEL_REVIEWS, userId, userRole, JSON.stringify({ comments })]
    );

    res.json({
      ok: true,
      message: 'فرم تأیید و به واحدها ارسال شد',
      data: { currentNode: NODES.PARALLEL_REVIEWS }
    });
  } catch (error) {
    console.error('Error approving by tech:', error);
    res.status(500).json({ ok: false, error: 'خطای سرور' });
  }
});

/**
 * برگشت فرم توسط کارشناس فناوری به سنجش
 * POST /exam-centers/:instanceId/tech-return
 */
router.post('/:instanceId/tech-return', async (req: Request, res: Response) => {
  try {
    const { instanceId } = req.params;
    const body = req.body || {};
    const { comments } = body;
    const effective = getEffectiveUser(req as Request & { user?: { id: string; roles?: string[] } });
    const userId = effective.userId ?? body.userId;
    const userRole = effective.internalRole ?? effective.userRole ?? body.userRole;

    if (!comments) {
      return res.status(400).json({ ok: false, error: 'دلیل برگشت الزامی است' });
    }

    const result = await query(
      `SELECT * FROM flow_instances WHERE id = $1 AND status = 'ACTIVE'`,
      [instanceId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'فرایند یافت نشد' });
    }

    const instance = result.rows[0] as Record<string, unknown>;
    if (instance.current_node !== NODES.TECH_REVIEW) {
      return res.status(400).json({ ok: false, error: 'فرایند در مرحله بررسی فناوری نیست' });
    }

    const currentContext = instance.runtime_context as Record<string, unknown> || {};
    const updatedContext = {
      ...currentContext,
      techReview: {
        status: 'RETURNED',
        reviewedBy: userId,
        reviewedByRole: userRole,
        reviewedAt: new Date().toISOString(),
        comments
      },
      rejectionReason: comments,
      returnedBy: userId,
      returnedByRole: userRole,
      returnedAt: new Date().toISOString()
    };

    await query(
      `UPDATE flow_instances 
       SET current_node = $1, runtime_context = $2, updated_at = NOW()
       WHERE id = $3`,
      [NODES.PENDING_SANJESH, JSON.stringify(updatedContext), instanceId]
    );

    // تسک کارشناس سنجش (برگشت از فناوری)
    await query(
      `INSERT INTO task_instances (instance_id, node_id, task_key, assigned_role, status)
       VALUES ($1, $2, $2, $3, 'OPEN')
       ON CONFLICT (instance_id, node_id) DO UPDATE SET status = 'OPEN', updated_at = NOW()`,
      [instanceId, NODES.PENDING_SANJESH, ROLES.SANJESH_REGION]
    );

    await query(
      `INSERT INTO flow_instance_history (instance_id, from_node, to_node, action, actor_id, actor_role, data)
       VALUES ($1, $2, $3, 'TECH_RETURN', $4, $5, $6)`,
      [instanceId, instance.current_node, NODES.PENDING_SANJESH, userId, userRole, JSON.stringify({ comments })]
    );

    res.json({
      ok: true,
      message: 'فرم برای اصلاح به سنجش برگشت داده شد',
      data: { currentNode: NODES.PENDING_SANJESH }
    });
  } catch (error) {
    console.error('Error returning by tech:', error);
    res.status(500).json({ ok: false, error: 'خطای سرور' });
  }
});

/**
 * بررسی توسط واحد (حراست/امین اموال/ارزیابی عملکرد)
 * POST /exam-centers/:instanceId/review/:reviewType
 */
router.post('/:instanceId/review/:reviewType', async (req: Request, res: Response) => {
  try {
    const { instanceId, reviewType } = req.params;
    const body = req.body || {};
    const { action, comments } = body;
    const effective = getEffectiveUser(req as Request & { user?: { id: string; roles?: string[] } });
    const userId = effective.userId ?? body.userId;
    const userRole = effective.internalRole ?? effective.userRole ?? body.userRole;

    if (!['security', 'asset', 'performance'].includes(reviewType)) {
      return res.status(400).json({ ok: false, error: 'نوع بررسی نامعتبر است' });
    }

    if (!action || !['approve', 'reject'].includes(action)) {
      return res.status(400).json({ ok: false, error: 'action باید approve یا reject باشد' });
    }

    if (action === 'reject' && !comments) {
      return res.status(400).json({ ok: false, error: 'دلیل رد الزامی است' });
    }

    const result = await query(
      `SELECT * FROM flow_instances WHERE id = $1 AND status = 'ACTIVE'`,
      [instanceId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'فرایند یافت نشد' });
    }

    const instance = result.rows[0] as Record<string, unknown>;
    const expectedWorkspaceId = String(instance.workspace_id ?? '').trim().toLowerCase();
    if (!expectedWorkspaceId) {
      return res.status(500).json({ ok: false, error: 'نمونه فاقد workspace_id است؛ مهاجرت دیتابیس را اجرا کنید' });
    }

    if (instance.current_node !== NODES.PARALLEL_REVIEWS) {
      return res.status(400).json({ ok: false, error: 'فرایند در مرحله بررسی موازی نیست' });
    }

    const currentContext = instance.runtime_context as Record<string, unknown> || {};
    const parallelReviews = (currentContext.parallelReviews || {}) as Record<string, { status: string; comments?: string; reviewedBy?: string; reviewedAt?: string }>;

    // Update the specific review
    parallelReviews[reviewType] = {
      status: action === 'approve' ? 'APPROVED' : 'REJECTED',
      comments,
      reviewedBy: userId,
      reviewedAt: new Date().toISOString()
    };

    const updatedContext = {
      ...currentContext,
      parallelReviews
    };

    // Check if all reviews are done
    const allComplete = areAllReviewsComplete(updatedContext);
    let nextNode = NODES.PARALLEL_REVIEWS;
    let newStatus = 'ACTIVE';

    const nodeIdMap: Record<string, string> = {
      security: NODES.SECURITY_REVIEW,
      asset: NODES.ASSET_REVIEW,
      performance: NODES.PERFORMANCE_REVIEW
    };

    if (allComplete) {
      // عبور از نود محاسبه (aggregate_reviews) و مسیریاب (route_aggregate_result) طبق فلو
      await query(
        `UPDATE flow_instances 
         SET current_node = $1, runtime_context = $2, updated_at = NOW()
         WHERE id = $3`,
        [NODES.AGGREGATE_REVIEWS, JSON.stringify(updatedContext), instanceId]
      );

      const r1 = await advanceInstance({
        instanceId,
        expectedWorkspaceId,
        actorUserId: userId,
        actorRole: userRole,
      });
      if (!r1.success) {
        return res.status(500).json({ ok: false, error: r1.error || 'خطا در پیشروی فلو' });
      }
      const r2 = await advanceInstance({
        instanceId,
        expectedWorkspaceId,
        actorUserId: userId,
        actorRole: userRole,
      });
      if (!r2.success) {
        return res.status(500).json({ ok: false, error: r2.error || 'خطا در پیشروی فلو' });
      }
      nextNode = r2.newNode!;
      if (nextNode === NODES.REJECTED) {
        newStatus = 'COMPLETED';
      } else if (nextNode === NODES.APPROVED_BY_UNITS) {
        const r3 = await advanceInstance({
          instanceId,
          expectedWorkspaceId,
          actorUserId: userId,
          actorRole: userRole,
        });
        if (r3.success && r3.newNode === NODES.PENDING_HEAD) {
          nextNode = NODES.PENDING_HEAD;
          await query(
            `INSERT INTO task_instances (instance_id, node_id, task_key, assigned_role, status)
             VALUES ($1, $2, $3, $4, 'OPEN')
             ON CONFLICT (instance_id, node_id) DO UPDATE SET status = 'OPEN', updated_at = NOW()`,
            [instanceId, NODES.PENDING_HEAD, NODES.PENDING_HEAD, ROLES.REGION_HEAD]
          );
        }
      }
      // اگر nextNode برابر tech_review باشد، فلو به بررسی فناوری برگشته است
    } else {
      // Update instance only when not going through aggregate path
      await query(
        `UPDATE flow_instances 
         SET current_node = $1, runtime_context = $2, status = $3, updated_at = NOW()
         WHERE id = $4`,
        [nextNode, JSON.stringify(updatedContext), newStatus, instanceId]
      );
    }

    // Mark task as done
    await query(
      `UPDATE task_instances SET status = 'DONE', updated_at = NOW() WHERE instance_id = $1 AND node_id = $2`,
      [instanceId, nodeIdMap[reviewType]]
    );

    // Record history (when allComplete we already advanced; history written by advanceInstance; one extra for PARALLEL -> AGGREGATE)
    await query(
      `INSERT INTO flow_instance_history (instance_id, from_node, to_node, action, actor_id, actor_role, data)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        instanceId,
        NODES.PARALLEL_REVIEWS,
        allComplete ? NODES.AGGREGATE_REVIEWS : nextNode,
        `${reviewType.toUpperCase()}_${action.toUpperCase()}`,
        userId,
        userRole,
        JSON.stringify({ reviewType, action, comments })
      ]
    );

    const reviewTypeNames: Record<string, string> = {
      security: 'حراست',
      asset: 'امین اموال',
      performance: 'ارزیابی عملکرد'
    };

    res.json({
      ok: true,
      message: action === 'approve' 
        ? `تأیید ${reviewTypeNames[reviewType]} ثبت شد` 
        : `رد ${reviewTypeNames[reviewType]} ثبت شد`,
      data: { 
        currentNode: nextNode,
        allReviewsComplete: allComplete
      }
    });
  } catch (error) {
    console.error('Error reviewing:', error);
    res.status(500).json({ ok: false, error: 'خطای سرور' });
  }
});

/**
 * تصمیم نهایی رئیس منطقه
 * POST /exam-centers/:instanceId/head-decision
 */
router.post('/:instanceId/head-decision', async (req: Request, res: Response) => {
  try {
    const { instanceId } = req.params;
    const body = req.body || {};
    const { action, comments, returnTo } = body;
    const effective = getEffectiveUser(req as Request & { user?: { id: string; roles?: string[] } });
    const userId = effective.userId ?? body.userId;
    const userRole = effective.internalRole ?? effective.userRole ?? body.userRole;

    if (!action || !['approve', 'reject'].includes(action)) {
      return res.status(400).json({ ok: false, error: 'action باید approve یا reject باشد' });
    }

    if (action === 'reject') {
      if (!comments) {
        return res.status(400).json({ ok: false, error: 'دلیل رد الزامی است' });
      }
      if (!returnTo || !['SANJESH', 'SECURITY', 'ASSET', 'PERFORMANCE'].includes(returnTo)) {
        return res.status(400).json({ ok: false, error: 'باید مشخص کنید به کدام واحد برگردد' });
      }
    }

    const result = await query(
      `SELECT * FROM flow_instances WHERE id = $1 AND status = 'ACTIVE'`,
      [instanceId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'فرایند یافت نشد' });
    }

    const instance = result.rows[0] as Record<string, unknown>;
    
    if (instance.current_node !== NODES.PENDING_HEAD) {
      return res.status(400).json({ ok: false, error: 'فرایند در مرحله تأیید رئیس نیست' });
    }

    const currentContext = instance.runtime_context as Record<string, unknown> || {};
    let nextNode: string;
    let newStatus = 'ACTIVE';

    if (action === 'approve') {
      nextNode = NODES.ACTIVATED;
      newStatus = 'COMPLETED';

      const updatedContext = {
        ...currentContext,
        headDecision: {
          status: 'APPROVED',
          reviewedBy: userId,
          reviewedByRole: userRole,
          reviewedAt: new Date().toISOString(),
          comments
        },
        activatedAt: new Date().toISOString()
      };

      await query(
        `UPDATE flow_instances 
         SET current_node = $1, runtime_context = $2, status = $3, updated_at = NOW()
         WHERE id = $4`,
        [nextNode, JSON.stringify(updatedContext), newStatus, instanceId]
      );
    } else {
      // Determine where to return
      if (returnTo === 'SANJESH') {
        nextNode = NODES.NEEDS_CORRECTION;
      } else {
        // Return to parallel reviews and reset the specific unit
        nextNode = NODES.PARALLEL_REVIEWS;
        const parallelReviews = (currentContext.parallelReviews || {}) as Record<string, { status: string }>;
        
        const returnToMap: Record<string, string> = {
          SECURITY: 'security',
          ASSET: 'asset',
          PERFORMANCE: 'performance'
        };
        
        parallelReviews[returnToMap[returnTo]] = { status: 'PENDING' };

        const updatedContext = {
          ...currentContext,
          parallelReviews,
          headDecision: {
            status: 'REJECTED',
            reviewedBy: userId,
            reviewedByRole: userRole,
            reviewedAt: new Date().toISOString(),
            comments,
            returnedTo: returnTo
          }
        };

        await query(
          `UPDATE flow_instances 
           SET current_node = $1, runtime_context = $2, updated_at = NOW()
           WHERE id = $3`,
          [nextNode, JSON.stringify(updatedContext), instanceId]
        );

        // Create task for the unit
        const roleMap: Record<string, string> = {
          SECURITY: ROLES.SECURITY,
          ASSET: ROLES.ASSET_MANAGER,
          PERFORMANCE: ROLES.PERFORMANCE_EVAL
        };
        const nodeMap: Record<string, string> = {
          SECURITY: NODES.SECURITY_REVIEW,
          ASSET: NODES.ASSET_REVIEW,
          PERFORMANCE: NODES.PERFORMANCE_REVIEW
        };

        await query(
          `INSERT INTO task_instances (instance_id, node_id, task_key, assigned_role, status)
           VALUES ($1, $2, $3, $4, 'OPEN')
           ON CONFLICT (instance_id, node_id) DO UPDATE SET status = 'OPEN', updated_at = NOW()`,
          [instanceId, nodeMap[returnTo], nodeMap[returnTo], roleMap[returnTo]]
        );
      }
    }

    // Mark head task as done
    await query(
      `UPDATE task_instances SET status = 'DONE', updated_at = NOW() WHERE instance_id = $1 AND node_id = $2`,
      [instanceId, NODES.PENDING_HEAD]
    );

    // Record history
    await query(
      `INSERT INTO flow_instance_history (instance_id, from_node, to_node, action, actor_id, actor_role, data)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        instanceId,
        NODES.PENDING_HEAD,
        nextNode,
        action === 'approve' ? 'HEAD_APPROVE' : 'HEAD_REJECT',
        userId,
        userRole,
        JSON.stringify({ action, comments, returnTo })
      ]
    );

    const returnToNames: Record<string, string> = {
      SANJESH: 'سنجش منطقه',
      SECURITY: 'حراست',
      ASSET: 'امین اموال',
      PERFORMANCE: 'ارزیابی عملکرد'
    };

    res.json({
      ok: true,
      message: action === 'approve' 
        ? 'مرکز آزمون فعال شد' 
        : `درخواست برای بررسی مجدد به ${returnToNames[returnTo]} برگشت داده شد`,
      data: { 
        currentNode: nextNode,
        status: newStatus
      }
    });
  } catch (error) {
    console.error('Error head decision:', error);
    res.status(500).json({ ok: false, error: 'خطای سرور' });
  }
});

/**
 * دریافت جزئیات فرایند
 * GET /exam-centers/:instanceId/details
 */
router.get('/:instanceId/details', async (req: Request, res: Response) => {
  try {
    const { instanceId } = req.params;

    const result = await query(
      `SELECT fi.*, fs.name as flow_name, fs.spec as flow_spec
       FROM flow_instances fi
       JOIN flow_specs fs ON fi.workspace_id = fs.workspace_id AND fi.flow_key = fs.key AND fi.flow_version = fs.version
       WHERE fi.id = $1`,
      [instanceId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'فرایند یافت نشد' });
    }

    const instance = result.rows[0] as Record<string, unknown>;
    const ctx = instance.runtime_context as Record<string, unknown> || {};
    const formData = ctx.formData as Record<string, unknown> || {};
    const parallelReviews = ctx.parallelReviews as Record<string, { status: string; comments?: string; reviewedBy?: string; reviewedAt?: string }> || {};
    const techReviewRaw = ctx.techReview as { status: string; comments?: string; reviewedBy?: string; reviewedAt?: string } | undefined;
    const headDecision = ctx.headDecision as { status: string; comments?: string; reviewedBy?: string; reviewedAt?: string } | undefined;
    // فناوری همیشه در پاسخ باشد (مورد اول در بررسی واحدها)
    const techReview = techReviewRaw ?? { status: 'PENDING', comments: undefined, reviewedBy: undefined, reviewedAt: undefined };

    // Get history
    const historyResult = await query(
      `SELECT * FROM flow_instance_history WHERE instance_id = $1 ORDER BY created_at DESC`,
      [instanceId]
    );

    res.json({
      ok: true,
      data: {
        id: instance.id,
        flowKey: instance.flow_key,
        flowName: instance.flow_name,
        schoolId: instance.subject_id,
        schoolName: formData.orgUnitName || formData.schoolName,
        schoolCode: formData.orgUnitCode || formData.schoolCode,
        currentNode: instance.current_node,
        status: instance.status,
        formData,
        sanjeshReview: ctx.sanjeshReview,
        techReview: {
          status: techReview.status,
          statusName: techReview.status === 'APPROVED' ? 'تأیید شده' : techReview.status === 'RETURNED' ? 'برگشت داده شده' : 'در انتظار',
          comments: techReview.comments ?? undefined,
          reviewedBy: techReview.reviewedBy ?? undefined,
          reviewedAt: techReview.reviewedAt ?? undefined
        },
        parallelReviews: {
          security: {
            status: parallelReviews.security?.status || 'PENDING',
            statusName: parallelReviews.security?.status === 'APPROVED' ? 'تأیید شده' :
                        parallelReviews.security?.status === 'REJECTED' ? 'رد شده' : 'در انتظار',
            comments: parallelReviews.security?.comments,
            reviewedBy: parallelReviews.security?.reviewedBy,
            reviewedAt: parallelReviews.security?.reviewedAt
          },
          asset: {
            status: parallelReviews.asset?.status || 'PENDING',
            statusName: parallelReviews.asset?.status === 'APPROVED' ? 'تأیید شده' :
                        parallelReviews.asset?.status === 'REJECTED' ? 'رد شده' : 'در انتظار',
            comments: parallelReviews.asset?.comments,
            reviewedBy: parallelReviews.asset?.reviewedBy,
            reviewedAt: parallelReviews.asset?.reviewedAt
          },
          performance: {
            status: parallelReviews.performance?.status || 'PENDING',
            statusName: parallelReviews.performance?.status === 'APPROVED' ? 'تأیید شده' :
                        parallelReviews.performance?.status === 'REJECTED' ? 'رد شده' : 'در انتظار',
            comments: parallelReviews.performance?.comments,
            reviewedBy: parallelReviews.performance?.reviewedBy,
            reviewedAt: parallelReviews.performance?.reviewedAt
          }
        },
        headDecision: headDecision ? {
          status: headDecision.status,
          statusName: headDecision.status === 'APPROVED' ? 'تأیید شده' : 'رد شده',
          comments: headDecision.comments,
          reviewedBy: headDecision.reviewedBy,
          reviewedAt: headDecision.reviewedAt
        } : null,
        rejectionReason: ctx.rejectionReason,
        returnedBy: ctx.returnedBy,
        activatedAt: ctx.activatedAt,
        createdAt: instance.created_at,
        updatedAt: instance.updated_at,
        history: historyResult.rows
      }
    });
  } catch (error) {
    console.error('Error fetching details:', error);
    res.status(500).json({ ok: false, error: 'خطای سرور' });
  }
});

// ============================================================
// WORKFLOW LIST ENDPOINTS - لیست فرایندها برای هر نقش
// ============================================================

/**
 * فرایندهای من (مدیر مدرسه) - فرایندهای مربوط به مدرسه کاربر
 * GET /exam-centers/my-workflows
 */
router.get('/my-workflows', async (req: Request, res: Response) => {
  try {
    const { schoolId } = req.query;

    if (!schoolId) {
      return res.status(400).json({ ok: false, error: 'شناسه مدرسه الزامی است' });
    }

    const result = await query(
      `SELECT fi.*, fs.name as flow_name
       FROM flow_instances fi
       JOIN flow_specs fs ON fi.workspace_id = fs.workspace_id AND fi.flow_key = fs.key AND fi.flow_version = fs.version
       WHERE fi.subject_type = 'school' 
         AND fi.subject_id = $1
         AND fi.flow_key = $2
       ORDER BY fi.updated_at DESC`,
      [schoolId, HARDWARE_FLOW_KEY]
    );

    const items = result.rows.map((row: Record<string, unknown>) => {
      const ctx = row.runtime_context as Record<string, unknown> || {};
      const formData = ctx.formData as Record<string, unknown> || {};
      const parallelReviews = ctx.parallelReviews as Record<string, { status: string }> || {};

      return {
        id: row.id,
        flowKey: row.flow_key,
        flowName: row.flow_name,
        schoolId: row.subject_id,
        schoolName: formData.orgUnitName || formData.schoolName || row.subject_id,
        schoolCode: formData.orgUnitCode || formData.schoolCode || '-',
        currentNode: row.current_node,
        status: row.status,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        parallelReviews: {
          security: { status: parallelReviews.security?.status || 'PENDING' },
          asset: { status: parallelReviews.asset?.status || 'PENDING' },
          performance: { status: parallelReviews.performance?.status || 'PENDING' },
        }
      };
    });

    res.json({ ok: true, items });
  } catch (error) {
    console.error('Error fetching my workflows:', error);
    res.status(500).json({ ok: false, error: 'خطای سرور' });
  }
});

/**
 * فرایندهای منطقه/استان - برای کارشناسان و مدیران
 * GET /exam-centers/district-workflows
 */
router.get('/district-workflows', async (req: Request, res: Response) => {
  try {
    const { orgPath, status, search, page = '1', limit = '20', schoolIds: schoolIdsParam } = req.query;

    // Build WHERE conditions
    const conditions: string[] = [
      `fi.subject_type = 'school'`,
      `fi.flow_key = $1`
    ];
    const params: (string | number | string[])[] = [HARDWARE_FLOW_KEY];
    let paramIndex = 2;

    if (schoolIdsParam && String(schoolIdsParam).trim()) {
      const ids = String(schoolIdsParam).split(',').map((s) => s.trim()).filter(Boolean);
      if (ids.length > 0) {
        conditions.push(`fi.subject_id = ANY($${paramIndex}::text[])`);
        params.push(ids);
        paramIndex++;
      }
    }

    if (status) {
      conditions.push(`fi.status = $${paramIndex}`);
      params.push(String(status));
      paramIndex++;
    }

    if (search) {
      conditions.push(`(
        fi.subject_id ILIKE $${paramIndex} OR
        (fi.runtime_context->>'formData')::text ILIKE $${paramIndex}
      )`);
      params.push(`%${search}%`);
      paramIndex++;
    }

    const whereClause = conditions.join(' AND ');
    const offset = (parseInt(String(page)) - 1) * parseInt(String(limit));

    // Get total count
    const countResult = await query(
      `SELECT COUNT(*) as total
       FROM flow_instances fi
       WHERE ${whereClause}`,
      params
    );
    const total = parseInt(countResult.rows[0].total);

    // Summary counts (same filter)
    const [activeRes, completedRes, canceledRes] = await Promise.all([
      query(`SELECT COUNT(*) as c FROM flow_instances fi WHERE ${whereClause} AND fi.status = 'ACTIVE'`, params),
      query(`SELECT COUNT(*) as c FROM flow_instances fi WHERE ${whereClause} AND fi.status = 'COMPLETED'`, params),
      query(`SELECT COUNT(*) as c FROM flow_instances fi WHERE ${whereClause} AND fi.status = 'CANCELED'`, params),
    ]);
    const summary = {
      active: parseInt(activeRes.rows[0]?.c || '0'),
      completed: parseInt(completedRes.rows[0]?.c || '0'),
      canceled: parseInt(canceledRes.rows[0]?.c || '0'),
    };

    // Get paginated results
    const result = await query(
      `SELECT fi.*, fs.name as flow_name
       FROM flow_instances fi
       JOIN flow_specs fs ON fi.workspace_id = fs.workspace_id AND fi.flow_key = fs.key AND fi.flow_version = fs.version
       WHERE ${whereClause}
       ORDER BY fi.updated_at DESC
       LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      [...params, parseInt(String(limit)), offset]
    );

    const items = result.rows.map((row: Record<string, unknown>) => {
      const ctx = row.runtime_context as Record<string, unknown> || {};
      const formData = ctx.formData as Record<string, unknown> || {};
      const parallelReviews = ctx.parallelReviews as Record<string, { status: string }> || {};

      return {
        id: row.id,
        flowKey: row.flow_key,
        flowName: row.flow_name,
        schoolId: row.subject_id,
        schoolName: formData.orgUnitName || formData.schoolName || row.subject_id,
        schoolCode: formData.orgUnitCode || formData.schoolCode || '-',
        currentNode: row.current_node,
        status: row.status,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        parallelReviews: {
          security: { status: parallelReviews.security?.status || 'PENDING' },
          asset: { status: parallelReviews.asset?.status || 'PENDING' },
          performance: { status: parallelReviews.performance?.status || 'PENDING' },
        }
      };
    });

    res.json({
      ok: true,
      items,
      summary,
      pagination: {
        page: parseInt(String(page)),
        limit: parseInt(String(limit)),
        total,
        totalPages: Math.ceil(total / parseInt(String(limit)))
      }
    });
  } catch (error) {
    console.error('Error fetching district workflows:', error);
    res.status(500).json({ ok: false, error: 'خطای سرور' });
  }
});

/**
 * جزئیات یک فرایند خاص
 * GET /exam-centers/instances/:instanceId
 */
router.get('/instances/:instanceId', async (req: Request, res: Response) => {
  try {
    const { instanceId } = req.params;

    const result = await query(
      `SELECT fi.*, fs.name as flow_name
       FROM flow_instances fi
       JOIN flow_specs fs ON fi.workspace_id = fs.workspace_id AND fi.flow_key = fs.key AND fi.flow_version = fs.version
       WHERE fi.id = $1`,
      [instanceId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'فرایند یافت نشد' });
    }

    const instance = result.rows[0] as Record<string, unknown>;
    const ctx = instance.runtime_context as Record<string, unknown> || {};
    const formData = ctx.formData as Record<string, unknown> || {};
    const parallelReviews = ctx.parallelReviews as Record<string, { status: string; statusName?: string; comments?: string; reviewedBy?: string; reviewedAt?: string }> || {};
    const techReviewRaw = ctx.techReview as { status: string; comments?: string; reviewedBy?: string; reviewedAt?: string } | undefined;
    // فناوری همیشه در پاسخ (مورد اول در بررسی واحدها)
    const techReview = techReviewRaw ?? { status: 'PENDING', comments: undefined, reviewedBy: undefined, reviewedAt: undefined };

    // Get history
    const historyResult = await query(
      `SELECT * FROM flow_instance_history WHERE instance_id = $1 ORDER BY created_at DESC`,
      [instanceId]
    );

    // Get tasks
    const tasksResult = await query(
      `SELECT * FROM task_instances WHERE instance_id = $1 ORDER BY created_at DESC`,
      [instanceId]
    );

    res.json({
      id: instance.id,
      flowKey: instance.flow_key,
      flowName: instance.flow_name,
      schoolId: instance.subject_id,
      schoolName: formData.orgUnitName || formData.schoolName || instance.subject_id,
      schoolCode: formData.orgUnitCode || formData.schoolCode || '-',
      currentNode: instance.current_node,
      status: instance.status,
      createdAt: instance.created_at,
      updatedAt: instance.updated_at,
      formData,
      techReview: {
        status: techReview.status,
        statusName: techReview.status === 'APPROVED' ? 'تأیید شده' : techReview.status === 'RETURNED' ? 'برگشت داده شده' : 'در انتظار',
        comments: techReview.comments ?? undefined,
        reviewedBy: techReview.reviewedBy ?? undefined,
        reviewedAt: techReview.reviewedAt ?? undefined
      },
      parallelReviews: {
        security: {
          status: parallelReviews.security?.status || 'PENDING',
          statusName: parallelReviews.security?.status === 'APPROVED' ? 'تأیید شده' :
                      parallelReviews.security?.status === 'REJECTED' ? 'رد شده' : 'در انتظار',
          comments: parallelReviews.security?.comments,
        },
        asset: {
          status: parallelReviews.asset?.status || 'PENDING',
          statusName: parallelReviews.asset?.status === 'APPROVED' ? 'تأیید شده' :
                      parallelReviews.asset?.status === 'REJECTED' ? 'رد شده' : 'در انتظار',
          comments: parallelReviews.asset?.comments,
        },
        performance: {
          status: parallelReviews.performance?.status || 'PENDING',
          statusName: parallelReviews.performance?.status === 'APPROVED' ? 'تأیید شده' :
                      parallelReviews.performance?.status === 'REJECTED' ? 'رد شده' : 'در انتظار',
          comments: parallelReviews.performance?.comments,
        }
      },
      history: historyResult.rows.map((h: Record<string, unknown>) => ({
        from_node: h.from_node,
        to_node: h.to_node,
        action: h.action,
        changed_at: h.created_at,
        actor_role: h.actor_role,
      })),
      tasks: tasksResult.rows.map((t: Record<string, unknown>) => ({
        id: t.id,
        task_key: t.task_key,
        state_key: t.state_key,
        assigned_role: t.assigned_role,
        status: t.status,
      }))
    });
  } catch (error) {
    console.error('Error fetching instance details:', error);
    res.status(500).json({ ok: false, error: 'خطای سرور' });
  }
});

export default router;
