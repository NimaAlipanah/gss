/**
 * ذخیرهٔ مدیر — با قفل FOR UPDATE وقتی پرونده در صف منطقه است.
 */
import type { PoolClient } from 'pg';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  replaceAdminStaffLines,
  sumAllocatedHours,
  type AdminStaffLineInput,
} from './courseAdminStaffAssignmentsRepo.js';
import {
  persistSchoolOwnershipSnapshot,
  type CourseStaffAssignmentProfileRow,
} from './courseStaffAssignmentProfileRepo.js';
import { resolveSchoolOwnershipByPath } from './schoolOrganizationOwnership.js';
import { resolveSchoolAndMainUnitLocalIds } from './schoolLocalIdSnapshot.js';
import { computeCourseHourCapSummary, persistHourCapOnProfile } from './courseStaffHourCap.js';
import { prepareAdminStaffLinesForPersist } from './staffAssignmentGates.js';
import { prepareStaffAssignmentFormDataForPersist } from './staffHourCapMismatch.js';
import { mergeStaffAssignmentFormDataPreservingOfficial } from './staffAssignmentPostCompletion.js';
import {
  canManagerEditStaffAssignmentProfile,
  hasStaffAssignmentRegionDecision,
} from './staffAssignmentFlowKeys.js';
import {
  runWithLockedStaffAssignmentProfile,
  SQL_PROFILE_PENDING_REGION_WHERE,
  StaffAssignmentProfileConflictError,
} from './staffAssignmentProfileLock.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

/** سقف ساعت کلاینت را دور می‌ریزد و متای رسمی بازنگری پس از تأیید را از نسخهٔ ذخیره‌شده برمی‌گرداند. */
export function mergeStaffAssignmentFormDataForPersist(
  existing: Record<string, unknown> | null | undefined,
  body: Record<string, unknown>,
  mergePersistedFormData: (
    existing: Record<string, unknown>,
    patch: Record<string, unknown>,
  ) => Record<string, unknown>,
): Record<string, unknown> {
  return mergeStaffAssignmentFormDataPreservingOfficial(existing, body, (base, patch) =>
    prepareStaffAssignmentFormDataForPersist(base, patch, (ex, p) =>
      mergePersistedFormData(
        ex && typeof ex === 'object' ? ex : {},
        p && typeof p === 'object' ? p : {},
      ),
    ),
  );
}

export function managerSaveNeedsConcurrencyLock(profile: {
  workflow_status: string;
  region_decision?: string | null;
}): boolean {
  return (
    str(profile.workflow_status) === 'submitted_to_region' &&
    !hasStaffAssignmentRegionDecision(profile)
  );
}

async function persistManagerSaveOnClient(input: {
  client: PoolClient;
  locked: CourseStaffAssignmentProfileRow;
  req: AuthenticatedRequest;
  mergedForm: Record<string, unknown>;
  preparedLines: AdminStaffLineInput[] | null;
  requireAtLeastOneLines: boolean;
  schoolOwnership: {
    schoolOwnership: string;
    organizationTypeId: number | null;
    schoolLocalId?: string;
    mainUnitLocalId?: string;
  };
}): Promise<CourseStaffAssignmentProfileRow> {
  const { client, locked, req, mergedForm, preparedLines, requireAtLeastOneLines, schoolOwnership } = input;

  if (!canManagerEditStaffAssignmentProfile(locked)) {
    throw new StaffAssignmentProfileConflictError(
      hasStaffAssignmentRegionDecision(locked)
        ? 'کارشناس منطقه هم‌زمان تصمیم ثبت کرده است؛ امکان ذخیره وجود ندارد.'
        : 'پس از تأیید نهایی منطقه/HRM، فرم قابل ویرایش نیست.',
    );
  }

  await persistSchoolOwnershipSnapshot(locked.id, schoolOwnership, client);

  const pendingRegion = managerSaveNeedsConcurrencyLock(locked);

  if (preparedLines?.length) {
    const savedLines = await replaceAdminStaffLines({
      coursePermissionId: locked.course_permission_id,
      schoolOrgPath: locked.school_org_path,
      lines: preparedLines,
      assignedBy: str(req.user?.id),
      profileId: locked.id,
      client,
    });
    const summary = await computeCourseHourCapSummary(
      locked.course_permission_id,
      locked.school_org_path,
    );
    const allocated = sumAllocatedHours(savedLines);
    await persistHourCapOnProfile(locked.id, { ...summary, hourCapAllocated: allocated }, client);
  } else if (requireAtLeastOneLines && pendingRegion) {
    throw new Error('انتخاب حداقل یک عامل اداری الزامی است.');
  }

  const formSql = pendingRegion
    ? `UPDATE internship.course_staff_assignment_profiles SET
         form_data = $2::jsonb,
         updated_at = NOW()
       WHERE id = $1
         AND ${SQL_PROFILE_PENDING_REGION_WHERE}
       RETURNING *`
    : `UPDATE internship.course_staff_assignment_profiles SET
         form_data = $2::jsonb,
         updated_at = NOW()
       WHERE id = $1
       RETURNING *`;

  const r = await client.query<CourseStaffAssignmentProfileRow>(formSql, [
    locked.id,
    JSON.stringify(mergedForm),
  ]);

  if ((r.rowCount ?? 0) === 0 && pendingRegion) {
    throw new StaffAssignmentProfileConflictError(
      'کارشناس منطقه هم‌زمان تصمیم ثبت کرده است؛ امکان ذخیره وجود ندارد.',
    );
  }

  return r.rows[0] ?? locked;
}

async function persistManagerSaveUnlocked(input: {
  profile: CourseStaffAssignmentProfileRow;
  req: AuthenticatedRequest;
  mergedForm: Record<string, unknown>;
  preparedLines: AdminStaffLineInput[] | null;
  requireAtLeastOneLines: boolean;
  schoolOwnership: {
    schoolOwnership: string;
    organizationTypeId: number | null;
    schoolLocalId?: string;
    mainUnitLocalId?: string;
  };
}): Promise<CourseStaffAssignmentProfileRow> {
  const { profile, req, mergedForm, preparedLines, requireAtLeastOneLines, schoolOwnership } = input;
  await persistSchoolOwnershipSnapshot(profile.id, schoolOwnership);

  if (preparedLines?.length) {
    const savedLines = await replaceAdminStaffLines({
      coursePermissionId: profile.course_permission_id,
      schoolOrgPath: profile.school_org_path,
      lines: preparedLines,
      assignedBy: str(req.user?.id),
      profileId: profile.id,
    });
    const summary = await computeCourseHourCapSummary(
      profile.course_permission_id,
      profile.school_org_path,
    );
    const allocated = sumAllocatedHours(savedLines);
    await persistHourCapOnProfile(profile.id, { ...summary, hourCapAllocated: allocated });
  } else if (requireAtLeastOneLines) {
    throw new Error('انتخاب حداقل یک عامل اداری الزامی است.');
  }

  const { query } = await import('../db/index.js');
  const r = await query<CourseStaffAssignmentProfileRow>(
    `UPDATE internship.course_staff_assignment_profiles SET
       form_data = $2::jsonb,
       updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [profile.id, JSON.stringify(mergedForm)],
  );
  return r.rows[0] ?? profile;
}

export async function persistManagerStaffAssignmentSave(input: {
  profile: CourseStaffAssignmentProfileRow;
  req: AuthenticatedRequest;
  body: Record<string, unknown>;
  lines: AdminStaffLineInput[];
  mergePersistedFormData: (
    existing: Record<string, unknown>,
    body: Record<string, unknown>,
  ) => Record<string, unknown>;
  editingWhilePendingRegion: boolean;
}): Promise<CourseStaffAssignmentProfileRow> {
  const { profile, req, body, lines, mergePersistedFormData, editingWhilePendingRegion } = input;

  let preparedLines: AdminStaffLineInput[] | null = null;
  if (lines.length) {
    preparedLines = await prepareAdminStaffLinesForPersist(
      req,
      profile.course_permission_id,
      profile.school_org_path,
      lines,
      { requireAtLeastOne: editingWhilePendingRegion },
    );
  }

  const schoolOwnership = await resolveSchoolOwnershipByPath(req, profile.school_org_path);
  if (!schoolOwnership) {
    throw new Error('نوع مدرسه از پایگاه واحد سازمانی خوانده نشد؛ ذخیره انجام نشد.');
  }
  const localIds = await resolveSchoolAndMainUnitLocalIds(req, profile.school_org_path);
  const schoolIdentity = {
    ...schoolOwnership,
    schoolLocalId: localIds.schoolLocalId,
    mainUnitLocalId: localIds.mainUnitLocalId,
  };

  const mergedForm = mergeStaffAssignmentFormDataForPersist(
    profile.form_data,
    body,
    mergePersistedFormData,
  );
  const needsLock = managerSaveNeedsConcurrencyLock(profile);

  if (needsLock) {
    return runWithLockedStaffAssignmentProfile(profile.id, async (client, locked) =>
      persistManagerSaveOnClient({
        client,
        locked,
        req,
        mergedForm,
        preparedLines,
        requireAtLeastOneLines: editingWhilePendingRegion,
        schoolOwnership: schoolIdentity,
      }),
    );
  }

  return persistManagerSaveUnlocked({
    profile,
    req,
    mergedForm,
    preparedLines,
    requireAtLeastOneLines: editingWhilePendingRegion,
    schoolOwnership: schoolIdentity,
  });
}
