/**
 * اسنپ‌شات تأیید منطقه برای تخصیص ساعت — append-only.
 * هرگز UPDATE/DELETE روی ردیف نسخه نمی‌شود؛ تأیید بعدی فقط INSERT نسخهٔ بعد است.
 */
import type { PoolClient } from 'pg';
import { query } from '../db/index.js';
import type { CourseAdminStaffRow } from './courseAdminStaffAssignmentsRepo.js';
import type { HourCapSummary } from './courseStaffHourCap.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export const STAFF_SNAPSHOT_INSERT_FAILED_FA =
  'ثبت اسنپ‌شات تخصیص ناموفق بود؛ تأیید منطقه ذخیره نشد.';

export const STAFF_SNAPSHOT_PRESERVE_FAILED_FA =
  'نسخهٔ تأییدشدهٔ قبلی ذخیره نشد؛ درخواست ویرایش انجام نشد تا داده از بین نرود.';

export type StaffApprovedSnapshotLine = {
  personnelId: string;
  personnelPosition: string;
  employeeId: string;
  allocatedHours: number;
  assignmentId: string;
  status: string;
  /** نبودن فیلد یعنی نسخهٔ قدیمی اسنپ‌شات */
  hrmBacked?: boolean;
  /** افزودن دستی به فهرست هنرستان؛ شخص در HRM بوده است */
  manualRosterAdd?: boolean;
};

export type StaffApprovedSnapshotHourCap = {
  inside: number;
  outside: number;
  total: number;
  allocated: number;
  individualCap: number;
  formulaVersion: string;
};

export type StaffApprovedSnapshotPayload = {
  approvedAt: string;
  approvedBy: string;
  regionComment: string;
  schoolOrgPath: string;
  school: string;
  academicYear: string;
  coursePermissionId: string;
  hourCap: StaffApprovedSnapshotHourCap;
  adminStaff: StaffApprovedSnapshotLine[];
  snapshotVersion?: number;
};

export type StaffApprovedSnapshotRow = {
  id: string;
  profile_id: string;
  version: number;
  approved_at: string;
  approved_by_user_id: string;
  school_org_path: string;
  course_permission_id: string;
  lines: StaffApprovedSnapshotLine[];
  hour_cap: StaffApprovedSnapshotHourCap;
  summary: Record<string, unknown>;
  meta: Record<string, unknown>;
};

type Queryable = { query: PoolClient['query'] };

function dbOf(client?: PoolClient): Queryable {
  return client ?? { query: query as unknown as PoolClient['query'] };
}

export function staffLinesToSnapshotLines(
  lines: readonly CourseAdminStaffRow[],
  manualRosterPersonnelIds?: ReadonlySet<string>,
): StaffApprovedSnapshotLine[] {
  return lines.map((line) => {
    const personnelId = str(line.personnel_id);
    const base: StaffApprovedSnapshotLine = {
      personnelId,
      personnelPosition: str(line.personnel_position),
      employeeId: str(line.employee_id),
      allocatedHours: Number(line.allocated_hours) || 0,
      assignmentId: str(line.id),
      status: str(line.status) || 'active',
    };
    if (!manualRosterPersonnelIds) return base;
    const manual = manualRosterPersonnelIds.has(personnelId);
    return {
      ...base,
      hrmBacked: true,
      ...(manual ? { manualRosterAdd: true } : {}),
    };
  });
}

export function buildStaffApprovedSnapshotPayload(input: {
  approvedBy: string;
  regionComment?: string;
  schoolOrgPath: string;
  school?: string;
  academicYear: string;
  coursePermissionId: string;
  summary: Pick<
    HourCapSummary,
    | 'hourCapInside'
    | 'hourCapOutside'
    | 'hourCapTotal'
    | 'individualHourCap'
    | 'formulaVersion'
  >;
  allocatedHours: number;
  lines: readonly CourseAdminStaffRow[];
  approvedAt?: string;
  /** شناسهٔ کسانی که دستی به فهرست همین هنرستان اضافه شده‌اند */
  manualRosterPersonnelIds?: ReadonlySet<string>;
}): StaffApprovedSnapshotPayload {
  return {
    approvedAt: input.approvedAt || new Date().toISOString(),
    approvedBy: str(input.approvedBy),
    regionComment: str(input.regionComment),
    schoolOrgPath: str(input.schoolOrgPath),
    school: str(input.school),
    academicYear: str(input.academicYear),
    coursePermissionId: str(input.coursePermissionId),
    hourCap: {
      inside: Number(input.summary.hourCapInside) || 0,
      outside: Number(input.summary.hourCapOutside) || 0,
      total: Number(input.summary.hourCapTotal) || 0,
      allocated: Number(input.allocatedHours) || 0,
      individualCap: Number(input.summary.individualHourCap) || 0,
      formulaVersion: str(input.summary.formulaVersion),
    },
    adminStaff: staffLinesToSnapshotLines(input.lines, input.manualRosterPersonnelIds),
  };
}

export async function getLatestStaffApprovedSnapshotVersion(
  profileId: string,
  client?: PoolClient,
): Promise<number | null> {
  const db = dbOf(client);
  const r = await db.query(
    `SELECT version FROM internship.course_staff_approved_snapshots
     WHERE profile_id = $1::uuid
     ORDER BY version DESC LIMIT 1`,
    [str(profileId)],
  );
  const v = (r as { rows: Array<{ version: number }> }).rows[0]?.version;
  return v != null ? Number(v) : null;
}

export async function countStaffApprovedSnapshots(
  profileId: string,
  client?: PoolClient,
): Promise<number> {
  const db = dbOf(client);
  const r = await db.query(
    `SELECT COUNT(*)::int AS n FROM internship.course_staff_approved_snapshots
     WHERE profile_id = $1::uuid`,
    [str(profileId)],
  );
  return Number((r as { rows: Array<{ n: number }> }).rows[0]?.n) || 0;
}

/**
 * INSERT نسخهٔ بعدی. هرگز ردیف قبلی را UPDATE نمی‌کند.
 */
export async function insertStaffApprovedSnapshot(input: {
  profileId: string;
  schoolOrgPath: string;
  coursePermissionId: string;
  approvedByUserId: string;
  payload: StaffApprovedSnapshotPayload;
  schoolLocalId?: string;
  mainUnitLocalId?: string;
  meta?: Record<string, unknown>;
  client?: PoolClient;
}): Promise<number> {
  const db = dbOf(input.client);
  const profileId = str(input.profileId);
  if (!profileId) throw new Error(STAFF_SNAPSHOT_INSERT_FAILED_FA);

  const versionRes = await db.query(
    `SELECT COALESCE(MAX(version), 0) + 1 AS version
     FROM internship.course_staff_approved_snapshots
     WHERE profile_id = $1::uuid`,
    [profileId],
  );
  const version = Number((versionRes as { rows: Array<{ version: number }> }).rows[0]?.version ?? 1);
  const previousVersion = version > 1 ? version - 1 : null;
  const payload: StaffApprovedSnapshotPayload = {
    ...input.payload,
    snapshotVersion: version,
  };

  try {
    const inserted = await db.query(
      `INSERT INTO internship.course_staff_approved_snapshots (
         profile_id, version, approved_at, approved_by_user_id,
         school_org_path, course_permission_id, lines, hour_cap, summary, meta,
         school_local_id, main_unit_local_id
       ) VALUES (
         $1::uuid, $2, NOW(), $3,
         $4, $5, $6::jsonb, $7::jsonb, $8::jsonb, $9::jsonb,
         $10, $11
       )
       RETURNING version`,
      [
        profileId,
        version,
        str(input.approvedByUserId),
        str(input.schoolOrgPath),
        str(input.coursePermissionId),
        JSON.stringify(payload.adminStaff),
        JSON.stringify(payload.hourCap),
        JSON.stringify({
          lineCount: payload.adminStaff.length,
          allocatedHours: payload.hourCap.allocated,
        }),
        JSON.stringify({
          revisionOfVersion: previousVersion,
          regionComment: payload.regionComment,
          approvedAt: payload.approvedAt,
          ...(input.meta || {}),
        }),
        str(input.schoolLocalId),
        str(input.mainUnitLocalId),
      ],
    );
    const saved = Number((inserted as { rows: Array<{ version: number }> }).rows[0]?.version);
    if (!Number.isFinite(saved) || saved !== version) {
      throw new Error(STAFF_SNAPSHOT_INSERT_FAILED_FA);
    }
  } catch (err) {
    if (err instanceof Error && err.message === STAFF_SNAPSHOT_INSERT_FAILED_FA) throw err;
    throw new Error(STAFF_SNAPSHOT_INSERT_FAILED_FA);
  }

  return version;
}

export function snapshotPayloadFromApprovedAssignmentJson(
  raw: unknown,
): StaffApprovedSnapshotPayload | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const hourCap =
    o.hourCap && typeof o.hourCap === 'object' && !Array.isArray(o.hourCap)
      ? (o.hourCap as Record<string, unknown>)
      : {};
  const staff = Array.isArray(o.adminStaff) ? o.adminStaff : [];
  return {
    approvedAt: str(o.approvedAt) || new Date().toISOString(),
    approvedBy: str(o.approvedBy),
    regionComment: str(o.regionComment),
    schoolOrgPath: str(o.schoolOrgPath),
    school: str(o.school),
    academicYear: str(o.academicYear),
    coursePermissionId: str(o.coursePermissionId),
    hourCap: {
      inside: Number(hourCap.inside) || 0,
      outside: Number(hourCap.outside) || 0,
      total: Number(hourCap.total) || 0,
      allocated: Number(hourCap.allocated) || 0,
      individualCap: Number(hourCap.individualCap) || 0,
      formulaVersion: str(hourCap.formulaVersion),
    },
    adminStaff: staff
      .filter((row) => row && typeof row === 'object')
      .map((row) => {
        const r = row as Record<string, unknown>;
        return {
          personnelId: str(r.personnelId || r.personnel_id),
          personnelPosition: str(r.personnelPosition || r.personnel_position),
          employeeId: str(r.employeeId || r.employee_id),
          allocatedHours: Number(r.allocatedHours ?? r.allocated_hours) || 0,
          assignmentId: str(r.assignmentId || r.id),
          status: str(r.status) || 'active',
        };
      }),
  };
}
