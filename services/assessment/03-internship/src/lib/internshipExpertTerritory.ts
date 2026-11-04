import { query } from '../db/index.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import type { StageRole } from './workflow.js';
import { resolveSchoolOrgPathsForManagers } from './entityContactLookup.js';
import {
  normalizeOrgPath,
  orgPathFromRoleNotation,
  orgPathWithinScope,
  provincePathFromOrgPath,
  regionPathFromOrgPath,
} from './orgPath.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type InternshipRuntimeTask = {
  id: string;
  instanceId: string;
  nodeId: string;
  subjectId: string;
  assignedRole: string | null;
  formKey?: string;
  formData?: Record<string, unknown>;
};

function parseSubjectId(subjectId: string): { caseId: string; itemId: string } | null {
  const idx = subjectId.indexOf('::');
  if (idx < 0) return null;
  return { caseId: subjectId.slice(0, idx), itemId: subjectId.slice(idx + 2) };
}

export function expertOrgPathFromRequest(req: AuthenticatedRequest): string {
  const activeHeader = str(req.headers['x-active-role']);
  const activeRole = activeHeader || str(req.user?.activeRole);
  if (activeRole.includes('@')) return normalizeOrgPath(orgPathFromRoleNotation(activeRole));
  const fromRole = str(req.user?.role?.orgPath?.[0]);
  if (fromRole) return normalizeOrgPath(fromRole);
  for (const notation of req.user?.roles ?? []) {
    const lower = notation.toLowerCase();
    if (lower.includes('region-expert') || lower.includes('province-expert')) {
      return normalizeOrgPath(orgPathFromRoleNotation(notation));
    }
  }
  return '';
}

const NATIONAL_ORG_ROOT = 'IR2O2';

/** آیا path ریشهٔ ملی / خالی است (معادل دید سراسری). */
export function isNationwideOrgScope(scopeRaw: unknown): boolean {
  const scope = normalizeOrgPath(scopeRaw);
  return !scope || scope === NATIONAL_ORG_ROOT;
}

/**
 * پیشوند لیست قلمرویی برای کارشناس.
 * فقط HQ / app-manager مجاز به prefix سراسری (خالی) هستند؛
 * region/province با scope خالی یا IR2O2 → 403 (fail-closed).
 */
export function resolveExpertListOrgPathPrefix(input: {
  allowNationwide: boolean;
  scopeRaw: unknown;
}): { ok: true; prefix: string } | { ok: false; status: number; message: string } {
  const scope = normalizeOrgPath(input.scopeRaw);
  if (isNationwideOrgScope(scope)) {
    if (input.allowNationwide) return { ok: true, prefix: '' };
    return {
      ok: false,
      status: 403,
      message: 'محدوده سازمانی نقش فعال مشخص نیست.',
    };
  }
  return { ok: true, prefix: scope };
}

/** مسیر مؤثر reviewer برای تطبیق با regionId/districtId روی FlowInstance. */
export function expertReviewerScopePath(stage: StageRole, rawOrgPath: string): string {
  const raw = normalizeOrgPath(rawOrgPath);
  if (!raw) return '';
  if (stage === 'region') return regionPathFromOrgPath(raw) ?? '';
  if (stage === 'province') return provincePathFromOrgPath(raw) ?? '';
  return raw;
}

export function schoolOrgPathInExpertScope(
  schoolOrgPath: string,
  stage: StageRole,
  reviewerScopePath: string,
): boolean {
  const school = normalizeOrgPath(schoolOrgPath);
  const scope = normalizeOrgPath(reviewerScopePath);
  if (!school || !scope) return false;
  if (stage === 'hq') return true;
  if (stage === 'region') {
    const schoolRegion = regionPathFromOrgPath(school);
    return Boolean(schoolRegion && schoolRegion.toLowerCase() === scope.toLowerCase());
  }
  if (stage === 'province') {
    const schoolProv = provincePathFromOrgPath(school);
    return Boolean(schoolProv && schoolProv.toLowerCase() === scope.toLowerCase());
  }
  return orgPathWithinScope(school, scope);
}

type SubjectKey = { caseId: string; itemId: string; instanceId?: string };

function subjectKey(caseId: string, itemId: string): string {
  return `${caseId}::${itemId}`;
}

function schoolPathFromTaskFormData(formData: unknown): string {
  if (!formData || typeof formData !== 'object') return '';
  const fd = formData as Record<string, unknown>;
  return normalizeOrgPath(
    fd.schoolOrgPath ?? fd.school_org_path ?? fd.orgId ?? fd.orgPath ?? '',
  );
}

const SQL_SCHOOL_ORG_PATH = `COALESCE(
  NULLIF(BTRIM(pr.form_data->>'schoolOrgPath'), ''),
  NULLIF(BTRIM(pr.form_data->>'school_org_path'), ''),
  ''
)`;

/** بارگذاری schoolOrgPath برای آیتم‌های کارتابل از permit_requests، پرونده، و مدیر. */
export async function loadSchoolOrgPathsForSubjects(
  keys: SubjectKey[],
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!keys.length) return out;

  const instanceIds = [...new Set(keys.map((k) => str(k.instanceId)).filter(Boolean))];
  const caseIds = [...new Set(keys.map((k) => k.caseId).filter(Boolean))];

  if (instanceIds.length) {
    const r = await query<{
      instance_id: string;
      case_id: string | null;
      item_id: string | null;
      school_org_path: string;
    }>(
      `SELECT pr.instance_id, pr.case_id, pr.item_id, ${SQL_SCHOOL_ORG_PATH} AS school_org_path
       FROM internship.permit_requests pr
       WHERE pr.instance_id = ANY($1::text[])`,
      [instanceIds],
    );
    for (const row of r.rows) {
      const path = normalizeOrgPath(row.school_org_path);
      if (!path) continue;
      if (row.case_id && row.item_id) out.set(subjectKey(row.case_id, row.item_id), path);
      if (row.instance_id) out.set(`inst:${row.instance_id}`, path);
    }
  }

  const missingCaseIds = caseIds.filter((caseId) =>
    keys.some((k) => k.caseId === caseId && !out.has(subjectKey(k.caseId, k.itemId))),
  );
  if (missingCaseIds.length) {
    const r2 = await query<{
      case_id: string | null;
      item_id: string | null;
      school_org_path: string;
    }>(
      `SELECT pr.case_id, pr.item_id, ${SQL_SCHOOL_ORG_PATH} AS school_org_path
       FROM internship.permit_requests pr
       WHERE pr.case_id = ANY($1::uuid[])`,
      [missingCaseIds],
    );
    for (const row of r2.rows) {
      if (!row.case_id || !row.item_id) continue;
      const path = normalizeOrgPath(row.school_org_path);
      if (path) out.set(subjectKey(row.case_id, row.item_id), path);
    }
  }

  const stillMissingCaseIds = caseIds.filter((caseId) =>
    keys.some((k) => k.caseId === caseId && !out.has(subjectKey(k.caseId, k.itemId))),
  );
  if (stillMissingCaseIds.length) {
    const mgrRows = await query<{ id: string; manager_id: string | null }>(
      `SELECT id, manager_id FROM internship.timing_permission_cases WHERE id = ANY($1::uuid[])`,
      [stillMissingCaseIds],
    );
    const managerIds = [
      ...new Set(mgrRows.rows.map((row) => str(row.manager_id)).filter(Boolean)),
    ];
    const managerSchoolPaths = managerIds.length
      ? await resolveSchoolOrgPathsForManagers(managerIds)
      : new Map<string, string>();
    const managerByCase = new Map(
      mgrRows.rows.map((row) => [row.id, str(row.manager_id)] as const),
    );
    for (const key of keys) {
      const sk = subjectKey(key.caseId, key.itemId);
      if (out.has(sk)) continue;
      const managerId = managerByCase.get(key.caseId) || '';
      const fromManager = managerId
        ? normalizeOrgPath(managerSchoolPaths.get(managerId) || '')
        : '';
      if (!fromManager) continue;
      out.set(sk, fromManager);
      if (key.instanceId) out.set(`inst:${key.instanceId}`, fromManager);
    }
  }

  return out;
}

export async function resolveSchoolOrgPathForSubject(
  caseId: string,
  itemId: string,
  instanceId?: string,
): Promise<string> {
  const map = await loadSchoolOrgPathsForSubjects([{ caseId, itemId, instanceId }]);
  return (
    map.get(subjectKey(caseId, itemId)) ||
    (instanceId ? map.get(`inst:${instanceId}`) : '') ||
    ''
  );
}

export async function filterInternshipTasksForExpertScope(
  req: AuthenticatedRequest,
  stage: StageRole,
  tasks: InternshipRuntimeTask[],
): Promise<InternshipRuntimeTask[]> {
  if (!tasks.length) return tasks;
  if (stage === 'hq') return tasks;

  const reviewerScope = expertReviewerScopePath(stage, expertOrgPathFromRequest(req));
  if (!reviewerScope) return [];

  const subjectKeys: SubjectKey[] = [];
  for (const t of tasks) {
    const parsed = parseSubjectId(t.subjectId);
    if (!parsed) continue;
    subjectKeys.push({
      caseId: parsed.caseId,
      itemId: parsed.itemId,
      instanceId: t.instanceId,
    });
  }
  const pathBySubject = await loadSchoolOrgPathsForSubjects(subjectKeys);

  return tasks.filter((t) => {
    const parsed = parseSubjectId(t.subjectId);
    if (!parsed) return false;
    const schoolPath =
      pathBySubject.get(subjectKey(parsed.caseId, parsed.itemId)) ||
      pathBySubject.get(`inst:${t.instanceId}`) ||
      schoolPathFromTaskFormData(t.formData) ||
      '';
    if (!schoolPath) return false;
    return schoolOrgPathInExpertScope(schoolPath, stage, reviewerScope);
  });
}

export function assertExpertTerritoryAllowed(
  schoolOrgPath: string,
  stage: StageRole,
  req: AuthenticatedRequest,
): { ok: true } | { ok: false; status: number; message: string } {
  if (stage === 'hq') return { ok: true };
  const reviewerScope = expertReviewerScopePath(stage, expertOrgPathFromRequest(req));
  if (!reviewerScope) {
    return { ok: false, status: 400, message: 'orgPath نقش کاربر یافت نشد' };
  }
  const school = normalizeOrgPath(schoolOrgPath);
  if (!school) {
    return { ok: false, status: 409, message: 'مسیر سازمانی مدرسه برای این مجوز ثبت نشده است' };
  }
  if (!schoolOrgPathInExpertScope(school, stage, reviewerScope)) {
    return { ok: false, status: 403, message: 'این پرونده در محدوده سازمانی نقش فعال شما نیست' };
  }
  return { ok: true };
}
