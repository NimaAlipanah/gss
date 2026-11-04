import type { PoolClient } from 'pg';
import { query } from '../db/index.js';
import { queryOnClient } from './staffAssignmentProfileLock.js';
import { getBaseEntityInternalClient } from './baseEntityInternalClient.js';
import { loadStaffHourCapParams } from './courseStaffHourCap.js';
import { knownAdminPositionLabel, resolveAdminPositionLabel } from './hrmAdministrativePersonnel.js';
import { managerGrantPositionLabel } from './managerGrantAssignGate.js';
import { listActiveManagerGrantPersonnelIds } from './managerGrantMembershipsRepo.js';
import {
  isStaffAssignmentFinalLockedStatus,
  STAFF_ASSIGNMENT_FINAL_LOCKED_STATUSES,
} from './staffAssignmentFlowKeys.js';

export type AdminStaffPersonnelSource = 'hrm_eblagh' | 'school_personnel_view';

export type AdminStaffLineInput = {
  personnelId: string;
  personnelPosition?: string;
  /** کد پرسنلی HRM یا view — در ذخیره نگه داشته می‌شود */
  employeeId?: string;
  allocatedHours: number;
  selected?: boolean;
  /**
   * فقط از کادر سرور پر می‌شود. اگر نباشد، در به‌روزرسانی مقدار قبلی ستون حفظ می‌شود.
   */
  personnelSource?: AdminStaffPersonnelSource;
  hasHrmEblagh?: boolean;
  sourceMeta?: Record<string, unknown>;
};

/** ساعت تخصیصی — حداکثر ۲ رقم اعشار (هم‌تراز NUMERIC(10,2) و UI). */
export function normalizeAllocatedHours(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 100) / 100;
}

export type CourseAdminStaffRow = {
  id: string;
  profile_id?: string | null;
  course_permission_id: string;
  school_org_path: string;
  personnel_id: string;
  personnel_position: string;
  employee_id?: string | null;
  allocated_hours: string;
  personnel_source?: string | null;
  has_hrm_eblagh?: boolean | null;
  meta?: Record<string, unknown> | null;
  workflow_role: string;
  status: string;
};

/** ردیف تخصیص اداری برای API — با نام و کد ملی از person-briefs (+ ابلاغ HRM در صورت وجود) */
export type EnrichedAdminStaffLine = CourseAdminStaffRow & {
  personnelId: string;
  personnelPosition: string;
  employeeId: string;
  allocatedHours: number;
  displayName: string;
  fullName: string;
  nationalId: string;
  nationalCode: string;
  personnelPositionLabel: string;
  /** @deprecated ابلاغ ساعت دیگر در UI استفاده نمی‌شود */
  hrmSignificationHours?: string | null;
  source: 'hrm_eblagh' | 'assignment_row' | 'manager_grant';
  hrmBacked: boolean;
  managerGrantActive: boolean;
};

/** نسخهٔ قرارداد خروجی ساعت‌های تأییدشده برای سرویس‌های بین‌سامانه‌ای */
export const APPROVED_ADMIN_HOURS_EXPORT_SCHEMA_VERSION = 1 as const;

export type ApprovedAdminHourExportItem = {
  schemaVersion: typeof APPROVED_ADMIN_HOURS_EXPORT_SCHEMA_VERSION;
  profileId: string;
  coursePermissionId: string;
  schoolOrgPath: string;
  academicYear: string;
  personnelId: string;
  personnelPosition: string;
  employeeId: string;
  allocatedHours: number;
  approvedAt: string | null;
  workflowStatus: string;
  hasHrmEblagh: boolean;
  personnelSource: string;
};

type ApprovedAdminHourJoinRow = {
  profile_id: string;
  course_permission_id: string;
  school_org_path: string;
  academic_year: string;
  workflow_status: string;
  region_decided_at: Date | string | null;
  personnel_id: string;
  personnel_position: string;
  employee_id?: string | null;
  allocated_hours: string | number;
  has_hrm_eblagh?: boolean | null;
  personnel_source?: string | null;
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

async function resolveProfileId(
  coursePermissionId: string,
  schoolOrgPath: string,
  client?: PoolClient,
): Promise<string | null> {
  const r = await queryOnClient<{ id: string }>(
    client,
    `SELECT id FROM internship.course_staff_assignment_profiles
     WHERE course_permission_id = $1 AND school_org_path = $2
     LIMIT 1`,
    [coursePermissionId, schoolOrgPath],
  );
  return r.rows[0]?.id ? str(r.rows[0].id) : null;
}

export async function listAdminStaffLines(
  coursePermissionId: string,
  schoolOrgPath: string,
  client?: PoolClient,
): Promise<CourseAdminStaffRow[]> {
  const r = await queryOnClient<CourseAdminStaffRow>(
    client,
    `SELECT * FROM internship.course_admin_staff_assignments
     WHERE course_permission_id = $1 AND school_org_path = $2 AND status = 'active'
     ORDER BY assigned_at`,
    [str(coursePermissionId), str(schoolOrgPath)],
  );
  return r.rows;
}

type HrmEnrichItem = {
  prRandId?: string | null;
  employeeId?: string | null;
  orgPositionDesc?: string | null;
  significationHours?: string | null;
  isMainOrgUnit?: boolean;
};

/** غنی‌سازی نام/کدملی/برچسب سمت + ساعت/کد پرسنلی ابلاغ HRM برای کارتابل و جزئیات */
export async function enrichAdminStaffLinesForDisplay(
  lines: CourseAdminStaffRow[],
): Promise<EnrichedAdminStaffLine[]> {
  const ids = [...new Set(lines.map((row) => str(row.personnel_id)).filter(Boolean))];
  const client = getBaseEntityInternalClient();
  const briefs =
    ids.length > 0 ? await client.fetchPersonBriefsByRandIds(ids) : new Map();

  const hrmByPerson = new Map<string, HrmEnrichItem>();
  if (ids.length > 0) {
    try {
      const chunkSize = 40;
      for (let i = 0; i < ids.length; i += chunkSize) {
        const chunk = ids.slice(i, i + chunkSize);
        const res = await client.lookupHrmEblaghMoalemNemone({ prRandIds: chunk });
        for (const item of (res.items || []) as HrmEnrichItem[]) {
          const pid = str(item.prRandId);
          if (!pid) continue;
          const prev = hrmByPerson.get(pid);
          if (!prev || item.isMainOrgUnit) hrmByPerson.set(pid, item);
        }
      }
    } catch (err) {
      console.warn('[enrichAdminStaffLinesForDisplay] HRM lookup failed', err);
    }
  }

  const hostPath = str(lines[0]?.school_org_path);
  const grantIds = await listActiveManagerGrantPersonnelIds({
    personnelIds: ids,
    hostSchoolOrgPath: hostPath,
  });

  return lines.map((row) => {
    const personnelId = str(row.personnel_id);
    const brief = personnelId ? briefs.get(personnelId) : undefined;
    const hrm = personnelId ? hrmByPerson.get(personnelId) : undefined;
    const granted = personnelId ? grantIds.has(personnelId) : false;
    const displayName = str(brief?.displayName);
    const nationalId = str(brief?.nationalCode);
    const personnelPosition = str(row.personnel_position) || 'ADMINISTRATIVE';
    const employeeId = str(row.employee_id) || str(hrm?.employeeId);
    const meta =
      row.meta && typeof row.meta === 'object' && !Array.isArray(row.meta) ? row.meta : {};
    const view =
      meta.view && typeof meta.view === 'object' && !Array.isArray(meta.view)
        ? (meta.view as Record<string, unknown>)
        : null;
    const viewName = view
      ? `${str(view.firstname)} ${str(view.lastname)}`.trim()
      : '';
    const resolvedName = displayName || viewName;
    const grantLabel = granted
      ? managerGrantPositionLabel(personnelPosition) || knownAdminPositionLabel(personnelPosition)
      : null;
    return {
      ...row,
      personnelId,
      personnelPosition,
      employeeId,
      allocatedHours: Number(row.allocated_hours) || 0,
      displayName: resolvedName,
      fullName: resolvedName,
      nationalId,
      nationalCode: nationalId,
      personnelPositionLabel: grantLabel || resolveAdminPositionLabel({
        positionCode: personnelPosition,
        hrmDesc: str(hrm?.orgPositionDesc),
      }),
      source: hrm ? 'hrm_eblagh' : granted ? 'manager_grant' : 'assignment_row',
      hrmBacked: true,
      managerGrantActive: granted,
    };
  });
}

export async function replaceAdminStaffLines(input: {
  coursePermissionId: string;
  schoolOrgPath: string;
  lines: AdminStaffLineInput[];
  assignedBy: string;
  profileId?: string | null;
  client?: PoolClient;
}): Promise<CourseAdminStaffRow[]> {
  const course = str(input.coursePermissionId);
  const school = str(input.schoolOrgPath);
  const selected = input.lines.filter((line) => line.selected !== false && str(line.personnelId));
  const profileId =
    str(input.profileId) || (await resolveProfileId(course, school, input.client));

  await queryOnClient(
    input.client,
    `UPDATE internship.course_admin_staff_assignments
     SET status = 'removed', updated_at = NOW()
     WHERE course_permission_id = $1 AND school_org_path = $2 AND status = 'active'`,
    [course, school],
  );

  const out: CourseAdminStaffRow[] = [];
  const caps = await loadStaffHourCapParams();
  for (const line of selected) {
    const hours = normalizeAllocatedHours(line.allocatedHours);
    if (!Number.isFinite(hours) || hours <= 0) {
      throw new Error('ساعت تخصیصی هر عامل اداری باید بزرگ‌تر از صفر باشد.');
    }
    if (hours > caps.individualCap) {
      throw new Error(`حداکثر ساعت قابل تخصیص برای هر نفر ${caps.individualCap} ساعت است.`);
    }
    const employeeId = str(line.employeeId);
    const personnelSource =
      line.personnelSource === 'hrm_eblagh' || line.personnelSource === 'school_personnel_view'
        ? line.personnelSource
        : null;
    const hasHrmEblagh = typeof line.hasHrmEblagh === 'boolean' ? line.hasHrmEblagh : null;
    const sourceMeta =
      line.sourceMeta && typeof line.sourceMeta === 'object' ? line.sourceMeta : null;
    const r = await queryOnClient<CourseAdminStaffRow>(
      input.client,
      `INSERT INTO internship.course_admin_staff_assignments (
         profile_id, course_permission_id, school_org_path, personnel_id, personnel_position,
         employee_id, allocated_hours, workflow_role, status, assigned_by,
         personnel_source, has_hrm_eblagh, meta
       ) VALUES (
         $1,$2,$3,$4,$5,$6,$7,'ADMINISTRATIVE_AGENT','active',$8,
         COALESCE($9, 'hrm_eblagh'), COALESCE($10, TRUE), COALESCE($11::jsonb, '{}'::jsonb)
       )
       ON CONFLICT (course_permission_id, school_org_path, personnel_id) DO UPDATE SET
         profile_id = COALESCE(EXCLUDED.profile_id, internship.course_admin_staff_assignments.profile_id),
         personnel_position = EXCLUDED.personnel_position,
         employee_id = CASE
           WHEN BTRIM(EXCLUDED.employee_id) <> '' THEN EXCLUDED.employee_id
           ELSE internship.course_admin_staff_assignments.employee_id
         END,
         allocated_hours = EXCLUDED.allocated_hours,
         personnel_source = CASE
           WHEN $9::text IS NULL THEN internship.course_admin_staff_assignments.personnel_source
           ELSE $9::text
         END,
         has_hrm_eblagh = CASE
           WHEN $10::boolean IS NULL THEN internship.course_admin_staff_assignments.has_hrm_eblagh
           ELSE $10::boolean
         END,
         meta = CASE
           WHEN $11::jsonb IS NULL THEN internship.course_admin_staff_assignments.meta
           ELSE $11::jsonb
         END,
         status = 'active',
         assigned_by = EXCLUDED.assigned_by,
         assigned_at = NOW(),
         updated_at = NOW()
       RETURNING *`,
      [
        profileId || null,
        course,
        school,
        str(line.personnelId),
        str(line.personnelPosition) || 'عامل اداری',
        employeeId,
        hours,
        str(input.assignedBy),
        personnelSource,
        hasHrmEblagh,
        sourceMeta ? JSON.stringify(sourceMeta) : null,
      ],
    );
    if (r.rows[0]) out.push(r.rows[0]);
  }
  return out;
}

export function sumAllocatedHours(lines: CourseAdminStaffRow[]): number {
  return lines.reduce((sum, row) => sum + (Number(row.allocated_hours) || 0), 0);
}

/** نگاشت ردیف join به قرارداد خروجی ساعت تأییدشده (بدون وابستگی به form_data JSON). */
export function toApprovedAdminHourExportItem(
  row: ApprovedAdminHourJoinRow,
): ApprovedAdminHourExportItem | null {
  if (!isStaffAssignmentFinalLockedStatus(row.workflow_status)) return null;
  const profileId = str(row.profile_id);
  const personnelId = str(row.personnel_id);
  const hours = Number(row.allocated_hours);
  if (!profileId || !personnelId || !Number.isFinite(hours) || hours <= 0) return null;
  const approvedAtRaw = row.region_decided_at;
  const approvedAt =
    approvedAtRaw instanceof Date
      ? approvedAtRaw.toISOString()
      : approvedAtRaw
        ? str(approvedAtRaw)
        : null;
  return {
    schemaVersion: APPROVED_ADMIN_HOURS_EXPORT_SCHEMA_VERSION,
    profileId,
    coursePermissionId: str(row.course_permission_id),
    schoolOrgPath: str(row.school_org_path),
    academicYear: str(row.academic_year),
    personnelId,
    personnelPosition: str(row.personnel_position) || 'ADMINISTRATIVE',
    employeeId: str(row.employee_id),
    allocatedHours: hours,
    approvedAt: approvedAt || null,
    workflowStatus: str(row.workflow_status),
    hasHrmEblagh: row.has_hrm_eblagh !== false,
    personnelSource: str(row.personnel_source) || 'hrm_eblagh',
  };
}

/**
 * فقط‌خواندنی: ساعت‌های فعال روی پرونده‌های تأیید/قفل منطقه.
 * منبع حقیقت: course_admin_staff_assignments (نه snapshot JSON).
 * nationalId در لایهٔ enrich جداگانه است — در این قرارداد فقط personnelId (randId).
 */
export async function listApprovedAdminHoursForExport(filter: {
  schoolOrgPath?: string;
  academicYear?: string;
  profileId?: string;
}): Promise<ApprovedAdminHourExportItem[]> {
  const profileId = str(filter.profileId);
  const schoolOrgPath = str(filter.schoolOrgPath);
  const academicYear = str(filter.academicYear);

  const params: unknown[] = [];
  const lockedStatuses = [...STAFF_ASSIGNMENT_FINAL_LOCKED_STATUSES];
  params.push(lockedStatuses);
  const where: string[] = [
    `p.workflow_status = ANY($${params.length}::text[])`,
    `casa.status = 'active'`,
    `casa.allocated_hours > 0`,
  ];

  if (profileId) {
    params.push(profileId);
    where.push(`p.id = $${params.length}`);
  }
  if (schoolOrgPath) {
    params.push(schoolOrgPath);
    where.push(`p.school_org_path = $${params.length}`);
  }
  if (academicYear) {
    params.push(academicYear);
    where.push(`p.academic_year = $${params.length}`);
  }

  const r = await query<ApprovedAdminHourJoinRow>(
    `SELECT
       p.id AS profile_id,
       p.course_permission_id,
       p.school_org_path,
       p.academic_year,
       p.workflow_status,
       p.region_decided_at,
       casa.personnel_id,
       casa.personnel_position,
       casa.employee_id,
       casa.allocated_hours,
       casa.has_hrm_eblagh,
       casa.personnel_source
     FROM internship.course_admin_staff_assignments casa
     INNER JOIN internship.course_staff_assignment_profiles p
       ON p.id = casa.profile_id
     WHERE ${where.join(' AND ')}
     ORDER BY p.school_org_path, p.academic_year, casa.personnel_id`,
    params,
  );

  return r.rows
    .map((row) => toApprovedAdminHourExportItem(row))
    .filter((item): item is ApprovedAdminHourExportItem => item != null);
}
