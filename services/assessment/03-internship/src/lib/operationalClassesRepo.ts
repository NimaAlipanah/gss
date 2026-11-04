import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  clearInternalMentorAssignment,
  clearWorkshopExpertAssignment,
  findInternalMentorForClass,
  upsertInternalMentorAssignment,
  upsertWorkshopExpertAssignment,
} from './classStaffAssignmentsRepo.js';
import { mergePersistedFormData } from './internshipFormDataNormalize.js';
import {
  DUPLICATE_CLASS_NAME_MESSAGE,
  normalizePersistedClassName,
  shouldEnforceClassNameUniqueness,
} from './classNamingRules.js';
import {
  assertSupervisorAssignmentAllowed,
  assertWorkshopExpertAssignmentAllowed,
} from './supervisorPersonnelService.js';
import { pool, query } from '../db/index.js';
import { OPERATIONAL_CLASS_STATUS_DELETED, isOperationalClassVisibleInLists } from './operationalClassStatus.js';
import { SQL_OPERATIONAL_CLASS_LIST_VISIBLE } from './operationalClassStatus.js';
import { deactivateStudentsForClass } from './operationalClassStudentsRepo.js';
import { invalidateClassificationEligibleStudentsCache } from './classificationEligibleStudentsCache.js';
import { fetchOrganNamesByPathsMap } from './baseEntityClient.js';
import { resolveSchoolLocalIdByPath } from './schoolLocalIdSnapshot.js';
import { resolveSchoolHrmExportSnapshot } from './schoolHrmExportSnapshot.js';
import { classStaffHrmSnapshotFromRoster, emptyClassStaffHrmSnapshot } from './classStaffOriginKind.js';
import {
  activeSchoolOrgPath,
  isSchoolLevelStaffSession,
} from './schoolRoster.js';
import { isSchoolOrgPath, provincePathFromOrgPath, regionPathFromOrgPath } from './orgPath.js';
import {
  listEligibleStudentsForClassification,
  resolveCoursePermissionContext,
  buildClassifiedStudentsSnapshot,
  summarizeClassifiedStudentGenders,
  type ApprovedCourseOption,
} from './classClassificationRepo.js';
import {
  getMajorInternshipCatalogByIds,
  getMajorLabelsByIds,
  getProfessionalGroupLabelsByKeys,
} from './majorInternshipCatalogRepo.js';
import { resolveClassificationWorkshopExpertId } from './classificationWorkshopExpertPolicy.js';
import {
  mapGradesFinalizedByClassIds,
  mapSidaExportedByClassIds,
  pruneRemovedStudentGrades,
} from './operationalClassGradeMutationGate.js';
import {
  applyClassificationGradeTargetInvalidation,
  classificationDownstreamPlanFromDiff,
  loadClassificationDownstreamContext,
  markStaffHourCapStaleAfterClassificationRoster,
  readClassificationGradeStaleFlag,
} from './classificationPostCompletionService.js';
import {
  assertClassificationCompletedEditAllowed,
  assertClassificationDeleteAllowed,
  assertClassificationSidaUnlocked,
  classificationMutationUiFlags,
  loadClassificationMutationPolicy,
} from './classificationMutationPolicy.js';
import { diffCompletedClassification } from './classificationPostCompletion.js';
import { buildInternshipPermitNumber } from './permitNumber.js';
import { currentShamsiYear } from './shamsiCalendar.js';
import { getBaseEntityInternalClient } from './baseEntityInternalClient.js';
import { appendOperationalClassEvent, operationalClassEventCommentFa } from './operationalClassEventsRepo.js';
import {
  listActiveStudentIdsByClassIds,
  listActiveStudentIdsForClass,
  normalizeStudentUserIds,
  replaceClassStudents,
} from './operationalClassStudentsRepo.js';
import { buildWizardEventMeta } from './workflowEventSnapshot.js';
import {
  bootstrapClassificationFlowWorkspace,
  driveClassificationComplete,
  driveClassificationDraft,
  isClassificationFlowTerminal,
  syncClassificationFlowMirrorFromView,
} from './classificationFlowService.js';
import { getInstance } from './flowRuntime.js';

export type OperationalClassRow = {
  id: string;
  school_org_path: string;
  school_local_id?: string;
  school: string;
  province: string;
  region: string;
  created_by: string;
  class_name: string;
  major: string;
  major_group: string;
  grade: string;
  max_students: number;
  course_permission_id: string;
  timing_permission_id: string;
  permission_item_id: string;
  academic_year: string;
  period_type: string;
  location_scope: string;
  status: string;
  classification_complete: boolean;
  class_staff_status: string;
  supervisor_id: string | null;
  workshop_expert_id: string | null;
  supervisor_assigned_at: string | null;
  flow_key: string | null;
  flow_instance_id: string | null;
  current_node: string | null;
  tracking_code: string | null;
  flow_business_state: string | null;
  form_data: Record<string, unknown>;
  extra: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  school_ownership?: string;
  organizationtype_id?: number | null;
  school_gender?: string;
  /** hydrate از membership — ستون DB نیست */
  student_ids: string[];
};

export type SaveOperationalClassInput = {
  id?: string;
  className: string;
  coursePermissionId: string;
  studentIds: string[];
  maxStudents?: number;
  saveMode?: 'draft' | 'complete';
  /** 0=course, 1=class+students, 2=supervisor, 3=summary */
  wizardStep?: number;
  internalMentorId?: string;
  workshopExpertId?: string;
  formDataPatch?: Record<string, unknown>;
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function schoolHrmBind(snap: Awaited<ReturnType<typeof resolveSchoolHrmExportSnapshot>>) {
  return {
    schoolOwnership: snap?.schoolOwnership || '',
    organizationTypeId: snap?.organizationTypeId ?? null,
    schoolGender: snap?.schoolGender || '',
  };
}

/** کد پیگیری کلاس‌بندی: CLS-{سال شمسی}-{۸ کاراکتر اول uuid} */
export function buildClassificationTrackingCode(classId: string): string {
  const year = currentShamsiYear();
  const short = str(classId).replace(/-/g, '').slice(0, 8).toUpperCase();
  return short ? `CLS-${year}-${short}` : `CLS-${year}`;
}

function looksLikePersonId(name: string, personId: string): boolean {
  const n = str(name);
  const id = str(personId);
  if (!n) return true;
  if (id && n === id) return true;
  // uuid-like / long opaque token
  if (/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(n)) return true;
  if (n.length >= 20 && !/\s/.test(n)) return true;
  return false;
}

async function resolvePersonDisplayName(
  personId: string,
  fallbackName = '',
  fallbackNationalId = '',
): Promise<{ name: string; nationalId: string }> {
  const id = str(personId);
  if (!id) {
    return { name: str(fallbackName), nationalId: str(fallbackNationalId) };
  }
  try {
    const briefs = await getBaseEntityInternalClient().fetchPersonBriefsByRandIds([id]);
    const brief = briefs.get(id);
    const fromBrief = str(brief?.displayName);
    if (fromBrief && !looksLikePersonId(fromBrief, id)) {
      return {
        name: fromBrief,
        nationalId: str(brief?.nationalCode) || str(fallbackNationalId),
      };
    }
  } catch {
    /* brief optional */
  }
  const fb = str(fallbackName);
  return {
    name: looksLikePersonId(fb, id) ? '' : fb,
    nationalId: str(fallbackNationalId),
  };
}

async function ensureOperationalClassTrackingCode(
  row: OperationalClassRow,
): Promise<OperationalClassRow> {
  if (str(row.tracking_code)) return row;
  const code = buildClassificationTrackingCode(row.id);
  await query(
    `UPDATE internship.operational_classes
     SET tracking_code = $2, updated_at = NOW()
     WHERE id = $1::uuid
       AND (tracking_code IS NULL OR BTRIM(tracking_code) = '')`,
    [row.id, code],
  );
  return { ...row, tracking_code: code };
}

function parseStudentIds(raw: unknown): string[] {
  return normalizeStudentUserIds(raw);
}

function rowStudentIds(row: OperationalClassRow): string[] {
  return normalizeStudentUserIds(row.student_ids);
}

async function hydrateOperationalClassStudents(
  row: OperationalClassRow,
): Promise<OperationalClassRow> {
  const studentIds = await listActiveStudentIdsForClass(row.id);
  return { ...row, student_ids: studentIds };
}

async function hydrateOperationalClassStudentsMany(
  rows: OperationalClassRow[],
): Promise<OperationalClassRow[]> {
  if (!rows.length) return rows;
  const byClass = await listActiveStudentIdsByClassIds(rows.map((r) => r.id));
  return rows.map((row) => ({
    ...row,
    student_ids: byClass.get(row.id) || [],
  }));
}

function rowWizardStep(row: OperationalClassRow): number | undefined {
  const fd = row.form_data;
  if (!fd || typeof fd !== 'object') return undefined;
  const raw = (fd as Record<string, unknown>).wizardStep;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(0, Math.min(3, Math.trunc(raw)));
  }
  return undefined;
}

function resolveLegacyStaffAssignmentStatus(row: OperationalClassRow): string {
  const classStaff = str(row.class_staff_status);
  if (classStaff === 'supervisor_assigned') return 'class_staff_assigned';
  if (classStaff === 'complete') return 'complete';
  if (classStaff === 'draft') return 'pending';
  return 'pending';
}

export function rowToLegacyPrototype(row: OperationalClassRow): Record<string, unknown> {
  const studentIds = rowStudentIds(row);
  const wizardStep = rowWizardStep(row);
  const fd =
    row.form_data && typeof row.form_data === 'object'
      ? (row.form_data as Record<string, unknown>)
      : {};
  const classifiedStudents = Array.isArray(fd.classifiedStudents)
    ? fd.classifiedStudents
    : Array.isArray(fd.selectedStudentsDetail)
      ? fd.selectedStudentsDetail
      : [];
  const timingId = str(row.timing_permission_id);
  const itemId = str(row.permission_item_id);
  const permitNumber =
    str(fd.permitNumber) ||
    (timingId && itemId ? buildInternshipPermitNumber(timingId, itemId) : '');
  return {
    id: row.id,
    name: row.class_name,
    className: row.class_name,
    major: row.major || str(fd.major) || str(fd.classMajor),
    majorLabel: str(fd.majorLabel) || str(fd.major) || row.major,
    majorGroup: row.major_group || str(fd.majorGroup) || str(fd.classMajorGroup),
    majorGroupLabel:
      str(fd.majorGroupLabel) ||
      str(fd.classMajorGroupLabel) ||
      str(fd.majorGroup) ||
      row.major_group,
    grade: row.grade || str(fd.grade),
    maxStudents: row.max_students || Number(fd.maxStudents) || 30,
    supervisorId: row.supervisor_id,
    internalMentorId: row.supervisor_id || str(fd.internalMentorId),
    internalMentorName: str(fd.internalMentorName) || str(fd.internalMentorDisplayName),
    internalMentorNationalId: str(fd.internalMentorNationalId),
    internalMentorHrmBacked: fd.internalMentorHrmBacked !== false,
    internalMentorManualRosterAdd: fd.internalMentorManualRosterAdd === true,
    workshopExpertId: row.workshop_expert_id || str(fd.workshopExpertId),
    workshopExpertName: str(fd.workshopExpertName) || str(fd.workshopExpertDisplayName),
    workshopExpertNationalId: str(fd.workshopExpertNationalId),
    workshopExpertHrmBacked: fd.workshopExpertHrmBacked !== false,
    workshopExpertManualRosterAdd: fd.workshopExpertManualRosterAdd === true,
    courseId: row.permission_item_id,
    coursePermissionId: row.course_permission_id,
    timingPermissionId: row.timing_permission_id,
    permissionItemId: row.permission_item_id,
    permitNumber,
    courseDisplayName: str(fd.courseDisplayName) || str(fd.planTitle),
    planTitle: str(fd.planTitle) || str(fd.courseDisplayName),
    academicYear: row.academic_year || str(fd.academicYear),
    periodType: row.period_type || str(fd.periodType),
    locationScope: row.location_scope || str(fd.locationScope),
    classType: row.location_scope || str(fd.locationScope),
    totalHours: Number(fd.courseHours || fd.totalHours) || 0,
    school: row.school,
    province: row.province,
    region: row.region,
    createdBy: row.created_by,
    studentIds,
    classifiedStudents,
    studentGenderSummary:
      fd.studentGenderSummary && typeof fd.studentGenderSummary === 'object'
        ? fd.studentGenderSummary
        : null,
    status: row.status,
    classificationComplete: row.classification_complete,
    classStaffStatus: row.class_staff_status,
    staffAssignmentStatus: resolveLegacyStaffAssignmentStatus(row),
    flowKey: row.flow_key,
    flowInstanceId: row.flow_instance_id,
    currentNode: row.current_node,
    flowBusinessState: row.flow_business_state,
    trackingCode: str(row.tracking_code) || buildClassificationTrackingCode(row.id),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    wizardStep,
    formData: row.form_data,
    lastLiveEdit:
      row.extra && typeof row.extra === 'object' && !Array.isArray(row.extra)
        && (row.extra as Record<string, unknown>).lastLiveEdit &&
        typeof (row.extra as Record<string, unknown>).lastLiveEdit === 'object'
        ? (row.extra as Record<string, unknown>).lastLiveEdit
        : null,
  };
}

/** نمایش نام مربی/کارشناس از brief؛ برای کلاس‌های قدیمی که فقط randId ذخیره شده. */
export async function rowToLegacyPrototypeEnriched(
  row: OperationalClassRow,
): Promise<Record<string, unknown>> {
  const withStudents = await hydrateOperationalClassStudents(row);
  const ensured = await ensureOperationalClassTrackingCode(withStudents);
  const proto = rowToLegacyPrototype(ensured);
  const mentorId = str(proto.internalMentorId);
  const workshopId = str(proto.workshopExpertId);
  const gradeFlags = await mapGradesFinalizedByClassIds([str(row.id)]);
  proto.gradesFinalized = gradeFlags.get(str(row.id)) === true;
  const sidaFlags = await mapSidaExportedByClassIds([str(row.id)]);
  proto.sidaExported = sidaFlags.get(str(row.id)) === true;
  proto.classificationGradeStale = await readClassificationGradeStaleFlag(str(row.id));
  const policy = await loadClassificationMutationPolicy();
  const isDraft = String(row.status || '') === 'draft' || !row.classification_complete;
  const flags = classificationMutationUiFlags({
    policy,
    classificationComplete: Boolean(row.classification_complete),
    isDraft,
    gradesFinalized: proto.gradesFinalized === true,
    sidaExported: proto.sidaExported === true,
  });
  proto.canEditClassification = flags.canEditClassification;
  proto.canDeleteClassification = flags.canDeleteClassification;
  proto.classificationMutationPolicy = flags.classificationMutationPolicy;

  const ids = [mentorId, workshopId].filter(Boolean);
  if (!ids.length) return proto;

  try {
    const briefs = await getBaseEntityInternalClient().fetchPersonBriefsByRandIds(ids);
    if (mentorId) {
      const brief = briefs.get(mentorId);
      const display = str(brief?.displayName);
      if (display && !looksLikePersonId(display, mentorId)) {
        proto.internalMentorName = display;
      } else if (looksLikePersonId(str(proto.internalMentorName), mentorId)) {
        proto.internalMentorName = '';
      }
      if (!str(proto.internalMentorNationalId) && str(brief?.nationalCode)) {
        proto.internalMentorNationalId = str(brief?.nationalCode);
      }
    }
    if (workshopId) {
      const brief = briefs.get(workshopId);
      const display = str(brief?.displayName);
      if (display && !looksLikePersonId(display, workshopId)) {
        proto.workshopExpertName = display;
      } else if (looksLikePersonId(str(proto.workshopExpertName), workshopId)) {
        proto.workshopExpertName = '';
      }
      if (!str(proto.workshopExpertNationalId) && str(brief?.nationalCode)) {
        proto.workshopExpertNationalId = str(brief?.nationalCode);
      }
    }
  } catch {
    /* brief optional for detail UI */
  }
  return proto;
}

function classificationFormMirror(
  row: OperationalClassRow,
  course: ApprovedCourseOption,
  studentIds: string[],
  extra?: Record<string, unknown>,
): Record<string, unknown> {
  const coursePermissionId = row.course_permission_id || course.coursePermissionId;
  const timingId = str(row.timing_permission_id || course.timingPermissionId);
  const itemId = str(row.permission_item_id || course.permissionItemId);
  return {
    operationalClassId: row.id,
    className: row.class_name,
    coursePermissionId,
    approvedCoursePermissionId: coursePermissionId,
    timingPermissionId: row.timing_permission_id,
    permissionItemId: row.permission_item_id,
    permitNumber:
      str(course.permitNumber) ||
      (timingId && itemId ? buildInternshipPermitNumber(timingId, itemId) : ''),
    academicYear: row.academic_year,
    periodType: row.period_type,
    locationScope: row.location_scope,
    classType: row.location_scope,
    major: row.major,
    majorLabel: str(course.majorLabel) || row.major,
    majorGroup: row.major_group,
    majorGroupLabel: str(course.majorGroupLabel) || row.major_group,
    classMajor: row.major,
    classMajorGroup: row.major_group,
    classMajorGroupLabel: str(course.majorGroupLabel) || row.major_group,
    grade: row.grade,
    school: row.school,
    schoolName: row.school,
    schoolOrgPath: row.school_org_path,
    studentIds,
    selectedStudentIds: studentIds,
    maxStudents: row.max_students || 30,
    courseDisplayName: course.displayName,
    planTitle: str(course.planTitle) || course.displayName,
    totalHours: Number(course.totalHours) || 0,
    classificationComplete: row.classification_complete,
    classificationConfirmCheckbox: true,
    status: row.status,
    ...(extra && typeof extra === 'object' ? extra : {}),
  };
}

function defaultDraftClassName(course: ApprovedCourseOption, provided: string): string {
  const name = str(provided);
  if (name) return name.slice(0, 100);
  const label = str(course.displayName) || str(course.planTitle) || 'کلاس';
  return `پیش‌نویس — ${label}`.slice(0, 100);
}

export async function findOperationalClassById(id: string): Promise<OperationalClassRow | null> {
  const r = await query<OperationalClassRow>(
    `SELECT * FROM internship.operational_classes WHERE id = $1`,
    [id],
  );
  const row = r.rows[0];
  if (!row) return null;
  return hydrateOperationalClassStudents(row);
}

export async function hydrateOperationalClassSupervisor(
  row: OperationalClassRow,
): Promise<OperationalClassRow> {
  if (str(row.supervisor_id)) return row;
  const mentor = await findInternalMentorForClass(row.id);
  if (!mentor) return row;
  return { ...row, supervisor_id: mentor.personnel_id };
}

export async function getOperationalClassForSchoolRequest(
  req: AuthenticatedRequest,
  id: string,
): Promise<OperationalClassRow | null> {
  const row = await findOperationalClassById(id);
  if (!row) return null;
  if (!isSchoolLevelStaffSession(req)) return hydrateOperationalClassSupervisor(row);
  const schoolOrgPath = activeSchoolOrgPath(req);
  if (schoolOrgPath && isSchoolOrgPath(schoolOrgPath) && str(row.school_org_path) !== schoolOrgPath) {
    return null;
  }
  if (!isOperationalClassVisibleInLists(row.status)) return null;
  return hydrateOperationalClassSupervisor(row);
}

export async function listOperationalClassesBySchoolOrgPath(
  schoolOrgPath: string,
): Promise<OperationalClassRow[]> {
  const path = str(schoolOrgPath);
  if (!path) return [];
  const r = await query<OperationalClassRow>(
    `SELECT * FROM internship.operational_classes
     WHERE school_org_path = $1 AND ${SQL_OPERATIONAL_CLASS_LIST_VISIBLE}
     ORDER BY updated_at DESC`,
    [path],
  );
  return hydrateOperationalClassStudentsMany(r.rows);
}

async function assertClassNameUniquePerSchool(
  schoolOrgPath: string,
  className: string,
  excludeId?: string,
): Promise<void> {
  const r = await query<{ id: string }>(
    `SELECT id FROM internship.operational_classes
     WHERE school_org_path = $1
       AND LOWER(TRIM(class_name)) = LOWER(TRIM($2))
       AND ${SQL_OPERATIONAL_CLASS_LIST_VISIBLE}
       AND ($3 = '' OR id <> $3::uuid)
     LIMIT 1`,
    [schoolOrgPath, className, str(excludeId)],
  );
  if (r.rows[0]) {
    throw new Error(DUPLICATE_CLASS_NAME_MESSAGE);
  }
}

async function assertEligibleStudentSelection(
  req: AuthenticatedRequest,
  coursePermissionId: string,
  studentIds: string[],
  excludeOperationalClassId?: string,
  options?: { allowEmpty?: boolean },
): Promise<void> {
  if (!studentIds.length) {
    if (options?.allowEmpty) return;
    throw new Error('حداقل یک هنرجو باید انتخاب شود.');
  }
  const eligible = await listEligibleStudentsForClassification(req, coursePermissionId, {
    excludeOperationalClassId,
    bypassCache: true,
  });
  const selectable = new Set(
    eligible.filter((row) => row.selectable).map((row) => str(row.id)),
  );
  for (const sid of studentIds) {
    if (!selectable.has(sid)) {
      const hit = eligible.find((row) => str(row.id) === sid);
      const reason = hit?.ineligibilityReason || 'هنرجو واجد شرایط این مجوز نیست.';
      throw new Error(reason);
    }
  }
}

function courseFieldsFromPermit(course: ApprovedCourseOption) {
  return {
    coursePermissionId: course.coursePermissionId,
    timingPermissionId: course.timingPermissionId,
    permissionItemId: course.permissionItemId,
    academicYear: course.academicYear,
    periodType: course.periodType,
    locationScope: course.locationScope,
    classType: course.locationScope || 'inside_school',
    major: course.major,
    majorGroup: course.majorGroup || course.vocationalGroupKey,
    grade: str(course.grade),
    schoolName: course.schoolName,
  };
}

async function persistCompletedClassificationLiveEdit(input: {
  existing: OperationalClassRow;
  schoolOrgPath: string;
  managerId: string;
  className: string;
  studentIds: string[];
  maxStudents: number;
  cf: ReturnType<typeof courseFieldsFromPermit>;
  permitGrade: string;
  classStaffStatus: string;
  mergedFormData: Record<string, unknown>;
  extraPayload: Record<string, unknown>;
  schoolLocalId: string;
  schoolOwnership: string;
  organizationTypeId: number | null;
  schoolGender: string;
  internalMentorId: string;
  workshopExpertId: string;
  guestFlag: boolean;
  workshopGuestFlag: boolean;
  supervisorMeta: Record<string, unknown>;
  workshopExpertMeta: Record<string, unknown>;
  mentorHrmSnapshot: ReturnType<typeof classStaffHrmSnapshotFromRoster>;
  workshopHrmSnapshot: ReturnType<typeof classStaffHrmSnapshotFromRoster>;
  prevSnapshot: {
    studentIds: string[];
    supervisorId: string;
    workshopExpertId: string;
    className: string;
    classificationComplete: boolean;
  };
}): Promise<OperationalClassRow> {
  const existing = input.existing;
  const studentIds = input.studentIds;
  const diff = diffCompletedClassification({
    beforeClassName: input.prevSnapshot.className,
    afterClassName: input.className,
    beforeSupervisorId: input.prevSnapshot.supervisorId,
    afterSupervisorId: input.internalMentorId,
    beforeStudentIds: input.prevSnapshot.studentIds,
    afterStudentIds: studentIds,
  });
  const editGate = await assertClassificationCompletedEditAllowed({
    operationalClassId: existing.id,
    rosterChanged: diff.rosterChanged,
    metaChanged: diff.metaChanged,
  });
  if (!editGate.ok) {
    throw new Error(editGate.message);
  }
  const ctx = await loadClassificationDownstreamContext({
    operationalClassId: existing.id,
    schoolOrgPath: input.schoolOrgPath,
    academicYear: input.cf.academicYear,
    coursePermissionId: input.cf.coursePermissionId,
  });
  const plan = classificationDownstreamPlanFromDiff(diff, ctx);

  const extraPayload = {
    ...input.extraPayload,
    lastLiveEdit: {
      at: new Date().toISOString(),
      rosterChanged: diff.rosterChanged,
      metaChanged: diff.metaChanged,
      gradesTargetInvalidated: plan.invalidateGradeTarget,
      staffHourCapStale: plan.markStaffHourCapStale,
      addedStudentIds: diff.addedStudentIds,
      removedStudentIds: diff.removedStudentIds,
      flowInstanceUntouched: true,
    },
  };

  const client = await pool.connect();
  let row: OperationalClassRow | undefined;
  try {
    await client.query('BEGIN');
    const r = await client.query<OperationalClassRow>(
      `UPDATE internship.operational_classes SET
         class_name = $2,
         major = $3,
         major_group = $4,
         grade = $5,
         max_students = $6,
         course_permission_id = $7,
         timing_permission_id = $8,
         permission_item_id = $9,
         academic_year = $10,
         period_type = $11,
         location_scope = $12,
         classification_complete = true,
         status = 'active',
         form_data = $13::jsonb,
         extra = $14::jsonb,
         class_staff_status = $15,
         school_local_id = CASE WHEN $16 <> '' THEN $16 ELSE internship.operational_classes.school_local_id END,
         school_ownership = CASE WHEN $17 <> '' THEN $17 ELSE internship.operational_classes.school_ownership END,
         organizationtype_id = COALESCE(internship.operational_classes.organizationtype_id, $18),
         school_gender = CASE WHEN $19 <> '' THEN $19 ELSE internship.operational_classes.school_gender END,
         updated_at = NOW()
       WHERE id = $1
         AND classification_complete = true
       RETURNING *`,
      [
        existing.id,
        input.className,
        input.cf.major,
        input.cf.majorGroup,
        input.permitGrade,
        input.maxStudents,
        input.cf.coursePermissionId,
        input.cf.timingPermissionId,
        input.cf.permissionItemId,
        input.cf.academicYear,
        input.cf.periodType,
        input.cf.locationScope,
        JSON.stringify(input.mergedFormData),
        JSON.stringify(extraPayload),
        input.classStaffStatus,
        input.schoolLocalId,
        input.schoolOwnership,
        input.organizationTypeId,
        input.schoolGender,
      ],
    );
    row = r.rows[0];
    if (!row) {
      throw new Error('کلاس تکمیل‌شده برای ویرایش درجا یافت نشد.');
    }
    await replaceClassStudents({
      operationalClassId: row.id,
      studentUserIds: studentIds,
      assignedBy: input.managerId,
      client,
    });
    if (plan.invalidateGradeTarget) {
      await applyClassificationGradeTargetInvalidation({
        db: client,
        operationalClassId: row.id,
        actorUserId: input.managerId,
        diff,
      });
    }
    await appendOperationalClassEvent({
      operationalClassId: row.id,
      action: 'updated',
      actorUserId: input.managerId,
      actorRole: 'manager',
      fromStatus: existing.status,
      toStatus: row.status,
      comment: operationalClassEventCommentFa({
        action: 'updated',
        className: input.className,
        studentCount: studentIds.length,
      }),
      meta: {
        liveEdit: true,
        flowInstanceId: str(existing.flow_instance_id) || null,
        currentNode: str(existing.current_node) || null,
        flowInstanceUntouched: true,
        gradesTargetInvalidated: plan.invalidateGradeTarget,
        staffHourCapStale: plan.markStaffHourCapStale,
        before: input.prevSnapshot,
        after: {
          studentIds,
          supervisorId: input.internalMentorId,
          workshopExpertId: input.workshopExpertId || null,
          className: input.className,
          classificationComplete: true,
        },
      },
      client,
    });
    await client.query('COMMIT');
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      /* ignore */
    }
    throw err;
  } finally {
    client.release();
  }

  if (!row) {
    throw new Error('کلاس تکمیل‌شده برای ویرایش درجا یافت نشد.');
  }

  if (plan.pruneRemovedGrades) {
    await pruneRemovedStudentGrades(row.id, studentIds);
  }

  if (input.internalMentorId) {
    await upsertInternalMentorAssignment({
      operationalClassId: row.id,
      schoolOrgPath: input.schoolOrgPath,
      coursePermissionId: input.cf.coursePermissionId,
      personnelId: input.internalMentorId,
      personnelPosition: 'مربی ناظر',
      guestFlag: input.guestFlag,
      assignedBy: input.managerId,
      extra: input.supervisorMeta,
      hrmSnapshot: input.mentorHrmSnapshot,
    });
  } else {
    await clearInternalMentorAssignment(row.id, input.managerId);
  }

  if (input.workshopExpertId) {
    await upsertWorkshopExpertAssignment({
      operationalClassId: row.id,
      schoolOrgPath: input.schoolOrgPath,
      coursePermissionId: input.cf.coursePermissionId,
      personnelId: input.workshopExpertId,
      personnelPosition: 'کارشناس کارگاه',
      guestFlag: input.workshopGuestFlag,
      assignedBy: input.managerId,
      extra: input.workshopExpertMeta,
      hrmSnapshot: input.workshopHrmSnapshot,
    });
  } else {
    await clearWorkshopExpertAssignment(row.id, input.managerId);
  }

  if (plan.markStaffHourCapStale) {
    try {
      await markStaffHourCapStaleAfterClassificationRoster({
        schoolOrgPath: input.schoolOrgPath,
        academicYear: input.cf.academicYear,
        coursePermissionId: input.cf.coursePermissionId,
        operationalClassId: row.id,
        actorUserId: input.managerId,
        previousStudentCount: input.prevSnapshot.studentIds.length,
        nextStudentCount: studentIds.length,
      });
    } catch {
      /* تارگت نمره در تراکنش اصلی باطل شده؛ علامت عوامل نباید ذخیرهٔ کلاس را برگرداند */
    }
  }

  row = (await findOperationalClassById(row.id))!;
  row = { ...row, student_ids: studentIds };
  void invalidateClassificationEligibleStudentsCache(input.schoolOrgPath);
  return ensureOperationalClassTrackingCode(row);
}

export async function saveOperationalClass(
  req: AuthenticatedRequest,
  input: SaveOperationalClassInput,
): Promise<OperationalClassRow> {
  if (!isSchoolLevelStaffSession(req)) {
    throw new Error('فقط کاربران سطح مدرسه می‌توانند کلاس عملیاتی ثبت کنند.');
  }

  const schoolOrgPath = activeSchoolOrgPath(req);
  if (!schoolOrgPath || !isSchoolOrgPath(schoolOrgPath)) {
    throw new Error('برای کلاس‌بندی باید نقش مدرسهٔ خود را در سوییچر نقش انتخاب کنید.');
  }

  const saveMode = input.saveMode === 'draft' ? 'draft' : 'complete';
  const wizardStep = Math.max(0, Math.min(3, Number(input.wizardStep) || 0));
  const isDraft = saveMode === 'draft';
  const internalMentorId = str(input.internalMentorId);

  let className = str(input.className);
  const requestedCoursePermissionId = str(input.coursePermissionId);
  const studentIds = parseStudentIds(input.studentIds);
  const maxStudents = Math.max(1, Number(input.maxStudents) || 30);

  if (studentIds.length > maxStudents) {
    throw new Error(`حداکثر ${maxStudents} هنرجو در هر کلاس مجاز است.`);
  }

  const existingId = str(input.id);
  const existing = existingId ? await findOperationalClassById(existingId) : null;
  if (existingId && !existing) {
    throw new Error('کلاس برای ویرایش یافت نشد.');
  }
  if (existing && str(existing.school_org_path) !== schoolOrgPath) {
    throw new Error('این کلاس در حوزه مدرسه شما نیست.');
  }
  if (existing) {
    const sidaGate = await assertClassificationSidaUnlocked(existing.id);
    if (!sidaGate.ok) throw new Error(sidaGate.message);
  }
  if (isDraft && existing?.classification_complete) {
    throw new Error('کلاس تکمیل‌شده را نمی‌توان به پیش‌نویس برگرداند.');
  }

  // کلاس تکمیل‌شده: مجوز دوره immutable — بقیه فیلدها قابل ویرایش
  let coursePermissionId = requestedCoursePermissionId;
  if (existing?.classification_complete) {
    const lockedPermit = str(existing.course_permission_id);
    if (lockedPermit && requestedCoursePermissionId && requestedCoursePermissionId !== lockedPermit) {
      throw new Error('پس از تکمیل کلاس‌بندی، تغییر مجوز دوره مجاز نیست.');
    }
    if (lockedPermit) coursePermissionId = lockedPermit;
  }
  if (!coursePermissionId) throw new Error('مجوز دوره انتخاب نشده است.');

  const course = await resolveCoursePermissionContext(req, coursePermissionId);
  if (!course) {
    throw new Error('مجوز دوره یافت نشد یا در وضعیت قابل‌استفاده نیست.');
  }

  // انتخاب جدید کارشناس کارگاه فعلاً غیرفعال است؛ تخصیص قدیمی در ویرایش حفظ می‌شود.
  const workshopExpertId = resolveClassificationWorkshopExpertId({
    locationScope: course.locationScope,
    requestedId: input.workshopExpertId,
    existingId: existing?.workshop_expert_id,
  });

  if (!isDraft && !className) throw new Error('نام کلاس الزامی است.');
  if (isDraft && !className) className = defaultDraftClassName(course, '');
  className = normalizePersistedClassName(className);

  const permitGrade = str(course.grade);
  if (!permitGrade) {
    throw new Error('پایه در مجوز دوره تعریف نشده است.');
  }

  if (!isDraft && existing && str(existing.status) === 'draft' && !className) {
    throw new Error('نام کلاس الزامی است.');
  }

  await assertEligibleStudentSelection(req, coursePermissionId, studentIds, existing?.id, {
    allowEmpty: isDraft,
  });

  const organNames = await fetchOrganNamesByPathsMap(req, [schoolOrgPath]);
  const schoolLocalId = await resolveSchoolLocalIdByPath(req, schoolOrgPath);
  const schoolHrm = schoolHrmBind(await resolveSchoolHrmExportSnapshot(req, schoolOrgPath));
  const schoolName = str(organNames[schoolOrgPath]) || courseFieldsFromPermit(course).schoolName;
  const provincePath = provincePathFromOrgPath(schoolOrgPath) || '';
  const regionPath = regionPathFromOrgPath(schoolOrgPath) || '';
  const provinceNames = provincePath ? await fetchOrganNamesByPathsMap(req, [provincePath]) : {};
  const regionNames = regionPath ? await fetchOrganNamesByPathsMap(req, [regionPath]) : {};
  const cf = courseFieldsFromPermit(course);
  const managerId = str(req.user?.id);
  const rowStatus = isDraft ? 'draft' : 'active';
  const classificationComplete = !isDraft;
  const mirrorRow = {
    id: existing?.id ?? '',
    class_name: className,
    course_permission_id: cf.coursePermissionId,
    timing_permission_id: cf.timingPermissionId,
    permission_item_id: cf.permissionItemId,
    academic_year: cf.academicYear,
    period_type: cf.periodType,
    location_scope: cf.locationScope,
    major: cf.major,
    major_group: cf.majorGroup,
    grade: permitGrade,
    school: schoolName,
    school_org_path: schoolOrgPath,
    classification_complete: classificationComplete,
    status: rowStatus,
  } as OperationalClassRow;

  if (shouldEnforceClassNameUniqueness(className, isDraft)) {
    await assertClassNameUniquePerSchool(schoolOrgPath, className, existing?.id);
  }

  if (!isDraft && !internalMentorId) {
    throw new Error('انتخاب مربی ناظر الزامی است.');
  }

  let supervisorMeta: Record<string, unknown> = {};
  let guestFlag = false;
  let mentorHrmSnapshot = emptyClassStaffHrmSnapshot();
  if (internalMentorId) {
    const supervisorCheck = await assertSupervisorAssignmentAllowed(req, {
      personnelId: internalMentorId,
      coursePermissionId,
      classMajor: cf.major,
      classMajorGroup: cf.majorGroup,
      excludeOperationalClassId: existing?.id,
      requireComplete: !isDraft,
    });
    guestFlag = supervisorCheck.guestFlag;
    const mentorDisplay = await resolvePersonDisplayName(
      internalMentorId,
      str(supervisorCheck.personnel.name),
      str(supervisorCheck.personnel.nationalId || supervisorCheck.personnel.natCode),
    );
    supervisorMeta = {
      internalMentorId,
      internalMentorName: mentorDisplay.name || str(supervisorCheck.personnel.name),
      internalMentorDisplayName: mentorDisplay.name || str(supervisorCheck.personnel.name),
      internalMentorNationalId:
        mentorDisplay.nationalId ||
        str(supervisorCheck.personnel.nationalId || supervisorCheck.personnel.natCode),
      internalMentorMajor: str(supervisorCheck.personnel.major),
      guestSupervisorFlag: guestFlag,
      supervisorMajorWarning: supervisorCheck.majorWarning || '',
      internalMentorHrmBacked: supervisorCheck.personnel.hrmBacked !== false,
      internalMentorManualRosterAdd: supervisorCheck.personnel.managerGrantActive === true,
    };
    mentorHrmSnapshot = classStaffHrmSnapshotFromRoster(supervisorCheck.personnel, {
      guestFlag,
      schoolOwnership: schoolHrm.schoolOwnership,
    });
  }

  let workshopExpertMeta: Record<string, unknown> = {};
  let workshopGuestFlag = false;
  let workshopHrmSnapshot = emptyClassStaffHrmSnapshot();
  if (workshopExpertId) {
    if (workshopExpertId === internalMentorId) {
      throw new Error('مربی ناظر و کارشناس کارگاه نمی‌توانند یک نفر باشند.');
    }
    const weCheck = await assertWorkshopExpertAssignmentAllowed(req, {
      personnelId: workshopExpertId,
      excludeOperationalClassId: existing?.id,
    });
    workshopGuestFlag = weCheck.guestFlag;
    const workshopDisplay = await resolvePersonDisplayName(
      workshopExpertId,
      str(weCheck.personnel.name),
      str(weCheck.personnel.nationalId || weCheck.personnel.natCode),
    );
    workshopExpertMeta = {
      workshopExpertId,
      workshopExpertName: workshopDisplay.name || str(weCheck.personnel.name),
      workshopExpertDisplayName: workshopDisplay.name || str(weCheck.personnel.name),
      workshopExpertNationalId:
        workshopDisplay.nationalId ||
        str(weCheck.personnel.nationalId || weCheck.personnel.natCode),
      guestWorkshopExpertFlag: workshopGuestFlag,
      workshopExpertHrmBacked: weCheck.personnel.hrmBacked !== false,
      workshopExpertManualRosterAdd: weCheck.personnel.managerGrantActive === true,
    };
    workshopHrmSnapshot = classStaffHrmSnapshotFromRoster(weCheck.personnel, {
      guestFlag: workshopGuestFlag,
      schoolOwnership: schoolHrm.schoolOwnership,
    });
  }

  const courseHours = Number(course.totalHours) || 0;
  // extra فقط متای سبک غیرتکراری؛ جزئیات ویزارد در form_data است
  const extraPayload: Record<string, unknown> = {
    courseHours,
  };

  const classifiedStudents = await buildClassifiedStudentsSnapshot(
    req,
    studentIds,
    coursePermissionId,
  );
  const studentGenderSummary = summarizeClassifiedStudentGenders(classifiedStudents);
  const authoritativeStudentMeta = {
    classifiedStudents,
    selectedStudentsDetail: classifiedStudents,
    studentGenderSummary,
    studentGenders: classifiedStudents.map((s) => s.gender || 'unknown'),
  };

  // فیلدهای هویتی/جنسیت از کلاینت trust نمی‌شوند
  const safeFormDataPatch =
    input.formDataPatch && typeof input.formDataPatch === 'object'
      ? { ...input.formDataPatch }
      : {};
  delete safeFormDataPatch.classifiedStudents;
  delete safeFormDataPatch.selectedStudentsDetail;
  delete safeFormDataPatch.studentGenderSummary;
  delete safeFormDataPatch.studentGenders;
  delete safeFormDataPatch.gender;
  delete safeFormDataPatch.registrantGender;
  delete safeFormDataPatch.studentGender;
  delete safeFormDataPatch.workshopExpertId;
  delete safeFormDataPatch.workshopExpertName;
  delete safeFormDataPatch.workshopExpertDisplayName;
  delete safeFormDataPatch.workshopExpertNationalId;
  delete safeFormDataPatch.guestWorkshopExpertFlag;
  delete safeFormDataPatch.internalMentorHrmBacked;
  delete safeFormDataPatch.internalMentorManualRosterAdd;
  delete safeFormDataPatch.workshopExpertHrmBacked;
  delete safeFormDataPatch.workshopExpertManualRosterAdd;
  delete safeFormDataPatch.hrmBacked;
  delete safeFormDataPatch.staffOriginKind;
  delete safeFormDataPatch.staff_origin_kind;
  delete safeFormDataPatch.schoolOwnership;
  delete safeFormDataPatch.school_ownership;
  delete safeFormDataPatch.schoolGender;
  delete safeFormDataPatch.school_gender;
  delete safeFormDataPatch.organizationTypeId;
  delete safeFormDataPatch.organizationtype_id;
  delete safeFormDataPatch.hasHrmEblagh;
  delete safeFormDataPatch.has_hrm_eblagh;
  delete safeFormDataPatch.personnelSource;
  delete safeFormDataPatch.personnel_source;
  delete safeFormDataPatch.employeeId;
  delete safeFormDataPatch.employee_id;
  delete safeFormDataPatch.orgPositionCode;
  delete safeFormDataPatch.org_position_code;

  const formData = classificationFormMirror(mirrorRow, course, studentIds, {
    wizardStep,
    saveMode,
    courseHours,
    ...supervisorMeta,
    ...workshopExpertMeta,
    ...authoritativeStudentMeta,
    ...safeFormDataPatch,
  });
  const mergedFormData = mergePersistedFormData(existing?.form_data, formData);

  const classStaffStatus = !isDraft
    ? 'supervisor_assigned'
    : internalMentorId
      ? 'draft'
      : existing?.class_staff_status || 'pending';

  const prevSnapshot = existing
    ? {
        studentIds: rowStudentIds(existing),
        supervisorId: str(existing.supervisor_id),
        workshopExpertId: str(existing.workshop_expert_id),
        className: str(existing.class_name),
        classificationComplete: Boolean(existing.classification_complete),
      }
    : null;

  if (existing && existing.classification_complete && !isDraft && prevSnapshot) {
    return persistCompletedClassificationLiveEdit({
      existing,
      schoolOrgPath,
      managerId,
      className,
      studentIds,
      maxStudents,
      cf,
      permitGrade,
      classStaffStatus,
      mergedFormData,
      extraPayload,
      schoolLocalId,
      schoolOwnership: schoolHrm.schoolOwnership,
      organizationTypeId: schoolHrm.organizationTypeId,
      schoolGender: schoolHrm.schoolGender,
      internalMentorId,
      workshopExpertId,
      guestFlag,
      workshopGuestFlag,
      supervisorMeta,
      workshopExpertMeta,
      mentorHrmSnapshot,
      workshopHrmSnapshot,
      prevSnapshot,
    });
  }

  let row: OperationalClassRow;
  if (existing) {
    const r = await query<OperationalClassRow>(
      `UPDATE internship.operational_classes SET
         class_name = $2,
         major = $3,
         major_group = $4,
         grade = $5,
         max_students = $6,
         course_permission_id = $7,
         timing_permission_id = $8,
         permission_item_id = $9,
         academic_year = $10,
         period_type = $11,
         location_scope = $12,
         classification_complete = $13,
         status = $14,
         form_data = $15::jsonb,
         extra = $16::jsonb,
         class_staff_status = $17,
         school_local_id = CASE WHEN $18 <> '' THEN $18 ELSE internship.operational_classes.school_local_id END,
         school_ownership = CASE WHEN $19 <> '' THEN $19 ELSE internship.operational_classes.school_ownership END,
         organizationtype_id = COALESCE(internship.operational_classes.organizationtype_id, $20),
         school_gender = CASE WHEN $21 <> '' THEN $21 ELSE internship.operational_classes.school_gender END,
         updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [
        existing.id,
        className,
        cf.major,
        cf.majorGroup,
        permitGrade,
        maxStudents,
        cf.coursePermissionId,
        cf.timingPermissionId,
        cf.permissionItemId,
        cf.academicYear,
        cf.periodType,
        cf.locationScope,
        classificationComplete,
        rowStatus,
        JSON.stringify(mergedFormData),
        JSON.stringify(extraPayload),
        classStaffStatus,
        schoolLocalId,
        schoolHrm.schoolOwnership,
        schoolHrm.organizationTypeId,
        schoolHrm.schoolGender,
      ],
    );
    row = r.rows[0]!;
    await replaceClassStudents({
      operationalClassId: row.id,
      studentUserIds: studentIds,
      assignedBy: managerId,
    });
    await pruneRemovedStudentGrades(row.id, studentIds);
    row = { ...row, student_ids: studentIds };
    await appendOperationalClassEvent({
      operationalClassId: row.id,
      action: isDraft ? 'draft_saved' : existing.classification_complete ? 'updated' : 'updated',
      actorUserId: managerId,
      actorRole: 'manager',
      fromStatus: existing.status,
      toStatus: row.status,
      comment: operationalClassEventCommentFa({
        action: isDraft ? 'draft_saved' : 'updated',
        wizardStep,
        className,
        studentCount: studentIds.length,
      }),
      meta: isDraft
        ? buildWizardEventMeta({
            wizardStep,
            flowInstanceId: str(existing.flow_instance_id) || null,
            currentNode: str(existing.current_node) || null,
            formData: mergedFormData,
            saveMode,
          })
        : {
            wizardStep,
            currentNode: str(row.current_node) || null,
            before: prevSnapshot,
            after: {
              studentIds,
              supervisorId: internalMentorId,
              workshopExpertId: workshopExpertId || null,
              className,
              classificationComplete,
            },
          },
    });
  } else {
    const r = await query<OperationalClassRow>(
      `INSERT INTO internship.operational_classes (
         school_org_path, school, province, region, created_by,
         class_name, major, major_group, grade, max_students,
         course_permission_id, timing_permission_id, permission_item_id,
         academic_year, period_type, location_scope,
         status, classification_complete, class_staff_status,
         extra, form_data, school_local_id, school_ownership, organizationtype_id, school_gender
       ) VALUES (
         $1,$2,$3,$4,$5,
         $6,$7,$8,$9,$10,
         $11,$12,$13,
         $14,$15,$16,
         $17,$18,$19,
         $20::jsonb, $21::jsonb, $22, $23, $24, $25
       )
       RETURNING *`,
      [
        schoolOrgPath,
        schoolName,
        str(provinceNames[provincePath]),
        str(regionNames[regionPath]),
        managerId,
        className,
        cf.major,
        cf.majorGroup,
        permitGrade,
        maxStudents,
        cf.coursePermissionId,
        cf.timingPermissionId,
        cf.permissionItemId,
        cf.academicYear,
        cf.periodType,
        cf.locationScope,
        rowStatus,
        classificationComplete,
        classStaffStatus,
        JSON.stringify(extraPayload),
        JSON.stringify(mergedFormData),
        schoolLocalId,
        schoolHrm.schoolOwnership,
        schoolHrm.organizationTypeId,
        schoolHrm.schoolGender,
      ],
    );
    row = r.rows[0]!;
    await replaceClassStudents({
      operationalClassId: row.id,
      studentUserIds: studentIds,
      assignedBy: managerId,
    });
    await pruneRemovedStudentGrades(row.id, studentIds);
    row = { ...row, student_ids: studentIds };
    if (isDraft) {
      await appendOperationalClassEvent({
        operationalClassId: row.id,
        action: 'draft_saved',
        actorUserId: managerId,
        actorRole: 'manager',
        fromStatus: null,
        toStatus: row.status,
        comment: operationalClassEventCommentFa({
          action: 'draft_saved',
          wizardStep,
          className,
          studentCount: studentIds.length,
        }),
        meta: buildWizardEventMeta({
          wizardStep,
          formData: mergedFormData,
          saveMode,
        }),
      });
    }
  }

  if (internalMentorId) {
    await upsertInternalMentorAssignment({
      operationalClassId: row.id,
      schoolOrgPath,
      coursePermissionId: cf.coursePermissionId,
      personnelId: internalMentorId,
      personnelPosition: 'مربی ناظر',
      guestFlag,
      assignedBy: managerId,
      extra: supervisorMeta,
      hrmSnapshot: mentorHrmSnapshot,
    });
    row = (await findOperationalClassById(row.id))!;
  } else if (existing) {
    await clearInternalMentorAssignment(row.id, managerId);
    row = (await findOperationalClassById(row.id))!;
  }

  if (workshopExpertId) {
    await upsertWorkshopExpertAssignment({
      operationalClassId: row.id,
      schoolOrgPath,
      coursePermissionId: cf.coursePermissionId,
      personnelId: workshopExpertId,
      personnelPosition: 'کارشناس کارگاه',
      guestFlag: workshopGuestFlag,
      assignedBy: managerId,
      extra: workshopExpertMeta,
      hrmSnapshot: workshopHrmSnapshot,
    });
    row = (await findOperationalClassById(row.id))!;
  } else if (existing) {
    await clearWorkshopExpertAssignment(row.id, managerId);
    row = (await findOperationalClassById(row.id))!;
  }

  row = await ensureOperationalClassTrackingCode(row);
  const trackingCode = str(row.tracking_code) || buildClassificationTrackingCode(row.id);

  const mirror = mergePersistedFormData(row.form_data, classificationFormMirror(row, course, studentIds, {
    wizardStep,
    saveMode,
    trackingCode,
    ...supervisorMeta,
    ...workshopExpertMeta,
    ...authoritativeStudentMeta,
  }));
  const flowStart = await bootstrapClassificationFlowWorkspace(req, row, mirror);
  if (flowStart.code === 'FLOW_RUNTIME_UNAVAILABLE') {
    throw new Error(
      flowStart.error ||
        'موتور گردش‌کار در دسترس نیست. لطفاً flow-runtime را بررسی کنید و دوباره تلاش کنید.',
    );
  }
  const instanceId = str(flowStart.instanceId);
  if (!instanceId) {
    throw new Error(flowStart.error || 'شروع گردش‌کار کلاس‌بندی ناموفق بود.');
  }

  row = (await findOperationalClassById(row.id))!;

  if (isDraft) {
    const draftView = await driveClassificationDraft(req, instanceId, row.id, mirror, wizardStep);
    if (draftView) {
      await syncClassificationFlowMirrorFromView(row.id, draftView);
    }
    await query(
      `UPDATE internship.operational_classes SET
         classification_complete = false,
         status = 'draft',
         flow_business_state = COALESCE(flow_business_state, 'draft'),
         form_data = $2::jsonb,
         updated_at = NOW()
       WHERE id = $1`,
      [row.id, JSON.stringify(mirror)],
    );
    row = (await findOperationalClassById(row.id))!;
    void invalidateClassificationEligibleStudentsCache(schoolOrgPath);
    return ensureOperationalClassTrackingCode(row);
  }

  const completedView = await driveClassificationComplete(req, instanceId, row.id, mirror);
  if (completedView) {
    await syncClassificationFlowMirrorFromView(row.id, completedView);
  } else {
    const view = await getInstance(req, instanceId);
    await syncClassificationFlowMirrorFromView(row.id, view);
  }

  row = (await findOperationalClassById(row.id))!;
  if (isClassificationFlowTerminal(completedView ?? (await getInstance(req, instanceId)))) {
    await query(
      `UPDATE internship.operational_classes SET
         classification_complete = true,
         class_staff_status = 'supervisor_assigned',
         flow_business_state = 'classification_complete',
         status = 'active',
         form_data = $2::jsonb,
         updated_at = NOW()
       WHERE id = $1`,
      [row.id, JSON.stringify(mirror)],
    );
    row = (await findOperationalClassById(row.id))!;
    // عوامل اداری فرآیند جداست؛ eligible پروفایل فقط هنگام ورود به staff-assignment refresh می‌شود.
  }

  await appendOperationalClassEvent({
    operationalClassId: row.id,
    action: 'classification_complete',
    actorUserId: managerId,
    actorRole: 'manager',
    fromStatus: existing?.status ?? null,
    toStatus: row.status,
    comment: operationalClassEventCommentFa({
      action: 'classification_complete',
      wizardStep: 3,
      className: row.class_name,
      studentCount: Array.isArray(row.student_ids) ? row.student_ids.length : null,
    }),
    meta: {
      wizardStep: 3,
      currentNode: 'end_classification_complete',
      toNode: 'end_classification_complete',
      flowInstanceId: str(row.flow_instance_id),
      trackingCode,
    },
  });

  void invalidateClassificationEligibleStudentsCache(schoolOrgPath);
  return ensureOperationalClassTrackingCode(row);
}

export type EnsureClassificationWorkspaceInput = {
  operationalClassId?: string;
  coursePermissionId?: string;
  locationScope?: string;
};

function courseStubForMirror(
  row: OperationalClassRow,
  course: ApprovedCourseOption | null,
): ApprovedCourseOption {
  if (course) return course;
  return {
    coursePermissionId: row.course_permission_id,
    timingPermissionId: row.timing_permission_id,
    permissionItemId: row.permission_item_id,
    academicYear: row.academic_year,
    periodType: row.period_type,
    locationScope: row.location_scope || 'inside_school',
    major: row.major,
    majorGroup: row.major_group,
    grade: row.grade,
    displayName: '',
    planTitle: '',
    schoolName: row.school,
  } as ApprovedCourseOption;
}

/**
 * پیش‌نویس باز قابل‌بازیابی برای جلوگیری از ساخت ردیف تکراری هر بار ورود به ویزارد.
 * بدون course → آخرین draft خالی؛ با course → همان مجوز یا draft خالی قابل‌claim.
 */
export async function findReusableClassificationWorkspaceDraft(
  schoolOrgPath: string,
  managerId: string,
  coursePermissionId = '',
  db: { query: typeof query } = { query },
): Promise<OperationalClassRow | null> {
  const path = str(schoolOrgPath);
  const actor = str(managerId);
  const courseId = str(coursePermissionId);
  if (!path || !actor) return null;

  if (courseId) {
    const exact = await db.query<OperationalClassRow>(
      `SELECT * FROM internship.operational_classes
       WHERE school_org_path = $1
         AND created_by = $2
         AND status = 'draft'
         AND classification_complete = false
         AND course_permission_id = $3
       ORDER BY updated_at DESC
       LIMIT 1`,
      [path, actor, courseId],
    );
    if (exact.rows[0]) return exact.rows[0];
  }

  const empty = await db.query<OperationalClassRow>(
    `SELECT * FROM internship.operational_classes
     WHERE school_org_path = $1
       AND created_by = $2
       AND status = 'draft'
       AND classification_complete = false
       AND COALESCE(NULLIF(TRIM(course_permission_id), ''), '') = ''
     ORDER BY updated_at DESC
     LIMIT 1`,
    [path, actor],
  );
  return empty.rows[0] ?? null;
}

/** ایجاد/بازیابی پیش‌نویس + شروع فلو هنگام ورود به ویزارد (قبل از اولین ذخیرهٔ دستی). */
export async function ensureClassificationWorkspace(
  req: AuthenticatedRequest,
  input: EnsureClassificationWorkspaceInput = {},
): Promise<OperationalClassRow> {
  if (!isSchoolLevelStaffSession(req)) {
    throw new Error('فقط کاربران سطح مدرسه می‌توانند کلاس عملیاتی ثبت کنند.');
  }

  const schoolOrgPath = activeSchoolOrgPath(req);
  if (!schoolOrgPath || !isSchoolOrgPath(schoolOrgPath)) {
    throw new Error('برای کلاس‌بندی باید نقش مدرسهٔ خود را در سوییچر نقش انتخاب کنید.');
  }

  const { assertFlowAvailability } = await import('./internshipReviewGate.js');
  const { CLASSIFICATION_FLOW_KEY } = await import('./classificationFlowKeys.js');
  const avail = await assertFlowAvailability(CLASSIFICATION_FLOW_KEY);
  if (!avail.ok) {
    throw new Error(avail.message);
  }

  const existingId = str(input.operationalClassId);
  let row: OperationalClassRow | null = null;

  if (existingId) {
    row = await getOperationalClassForSchoolRequest(req, existingId);
    if (!row) throw new Error('کلاس یافت نشد.');
    if (row.classification_complete) {
      throw new Error('کلاس تکمیل‌شده قابل بازگشایی در فضای پیش‌نویس نیست.');
    }
    if (str(row.flow_instance_id)) {
      return row;
    }
  } else {
    const coursePermissionId = str(input.coursePermissionId);
    let course: ApprovedCourseOption | null = null;
    if (coursePermissionId) {
      course = await resolveCoursePermissionContext(req, coursePermissionId);
      if (!course) {
        throw new Error('مجوز دوره یافت نشد یا در وضعیت قابل‌استفاده نیست.');
      }
    }

    const managerId = str(req.user?.id);
    const organNames = await fetchOrganNamesByPathsMap(req, [schoolOrgPath]);
    const schoolLocalId = await resolveSchoolLocalIdByPath(req, schoolOrgPath);
    const schoolHrm = schoolHrmBind(await resolveSchoolHrmExportSnapshot(req, schoolOrgPath));
    const schoolName = str(organNames[schoolOrgPath]) || str(course?.schoolName);
    const provincePath = provincePathFromOrgPath(schoolOrgPath) || '';
    const regionPath = regionPathFromOrgPath(schoolOrgPath) || '';
    const provinceNames = provincePath ? await fetchOrganNamesByPathsMap(req, [provincePath]) : {};
    const regionNames = regionPath ? await fetchOrganNamesByPathsMap(req, [regionPath]) : {};
    const locationScope = str(input.locationScope) || str(course?.locationScope) || 'inside_school';
    const cf = course
      ? courseFieldsFromPermit(course)
      : {
          coursePermissionId: '',
          timingPermissionId: '',
          permissionItemId: '',
          academicYear: '',
          periodType: '',
          locationScope,
          classType: locationScope,
          major: '',
          majorGroup: '',
          grade: '',
          schoolName,
        };
    const className = course ? defaultDraftClassName(course, '') : 'پیش‌نویس کلاس‌بندی';
    const formData: Record<string, unknown> = {
      wizardStep: 0,
      saveMode: 'workspace',
      locationScope,
      schoolOrgPath,
      school: schoolName,
      status: 'draft',
    };
    if (coursePermissionId) {
      formData.coursePermissionId = coursePermissionId;
      formData.approvedCoursePermissionId = coursePermissionId;
    }

    // قفل کوتاه تا Strict Mode / دوبار کلیک همزمان چند پیش‌نویس نسازد
    const lockKey = `oc-ws:${schoolOrgPath}:${managerId}`;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1::text))', [lockKey]);

      const reusable = await findReusableClassificationWorkspaceDraft(
        schoolOrgPath,
        managerId,
        coursePermissionId,
        client,
      );
      if (reusable) {
        if (
          coursePermissionId &&
          !str(reusable.course_permission_id) &&
          course
        ) {
          const claimed = await client.query<OperationalClassRow>(
            `UPDATE internship.operational_classes SET
               class_name = $2,
               major = $3,
               major_group = $4,
               grade = $5,
               course_permission_id = $6,
               timing_permission_id = $7,
               permission_item_id = $8,
               academic_year = $9,
               period_type = $10,
               location_scope = $11,
               form_data = $12::jsonb,
               updated_at = NOW()
             WHERE id = $1::uuid
             RETURNING *`,
            [
              reusable.id,
              className,
              cf.major,
              cf.majorGroup,
              cf.grade,
              cf.coursePermissionId,
              cf.timingPermissionId,
              cf.permissionItemId,
              cf.academicYear,
              cf.periodType,
              cf.locationScope,
              JSON.stringify(formData),
            ],
          );
          row = claimed.rows[0] ?? reusable;
        } else {
          row = reusable;
        }
      } else {
        const r = await client.query<OperationalClassRow>(
          `INSERT INTO internship.operational_classes (
             school_org_path, school, province, region, created_by,
             class_name, major, major_group, grade, max_students,
             course_permission_id, timing_permission_id, permission_item_id,
             academic_year, period_type, location_scope,
             status, classification_complete, class_staff_status,
             extra, form_data, school_local_id, school_ownership, organizationtype_id, school_gender
           ) VALUES (
             $1,$2,$3,$4,$5,
             $6,$7,$8,$9,$10,
             $11,$12,$13,
             $14,$15,$16,
             $17,$18,$19,
             $20::jsonb,$21::jsonb,$22,$23,$24,$25
           )
           RETURNING *`,
          [
            schoolOrgPath,
            schoolName,
            str(provinceNames[provincePath]),
            str(regionNames[regionPath]),
            managerId,
            className,
            cf.major,
            cf.majorGroup,
            cf.grade,
            30,
            cf.coursePermissionId,
            cf.timingPermissionId,
            cf.permissionItemId,
            cf.academicYear,
            cf.periodType,
            cf.locationScope,
            'draft',
            false,
            'pending',
            JSON.stringify({}),
            JSON.stringify(formData),
            schoolLocalId,
            schoolHrm.schoolOwnership,
            schoolHrm.organizationTypeId,
            schoolHrm.schoolGender,
          ],
        );
        row = r.rows[0]!;
      }
      await client.query('COMMIT');
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch {
        /* ignore */
      }
      throw err;
    } finally {
      client.release();
    }
  }

  if (!row) {
    throw new Error('آماده‌سازی پیش‌نویس کلاس‌بندی ناموفق بود.');
  }

  row = await hydrateOperationalClassStudents(row);

  const resolvedCourse = row.course_permission_id
    ? await resolveCoursePermissionContext(req, row.course_permission_id)
    : null;
  const studentIds = rowStudentIds(row);
  const mirror = mergePersistedFormData(
    row.form_data,
    classificationFormMirror(row, courseStubForMirror(row, resolvedCourse), studentIds, {
      wizardStep: 0,
      saveMode: 'workspace',
    }),
  );

  const flowStart = await bootstrapClassificationFlowWorkspace(req, row, mirror);
  if (flowStart.code === 'FLOW_RUNTIME_UNAVAILABLE') {
    throw new Error(
      flowStart.error ||
        'موتور گردش‌کار در دسترس نیست. لطفاً flow-runtime را بررسی کنید و دوباره تلاش کنید.',
    );
  }
  if (!str(flowStart.instanceId)) {
    throw new Error(flowStart.error || 'شروع گردش‌کار کلاس‌بندی ناموفق بود.');
  }

  return (await findOperationalClassById(row.id))!;
}

function looksLikeCatalogCode(value: string): boolean {
  const v = str(value);
  if (!v) return true;
  if (/^grp[_-]/i.test(v)) return true;
  if (/^[\d._\-]+$/.test(v)) return true;
  // کلید انگلیسی بدون حروف فارسی = کد فنی
  if (/^[a-z0-9_\-]+$/i.test(v) && !/[\u0600-\u06FF]/.test(v)) return true;
  return false;
}

async function enrichOperationalClassListRows(
  rows: Record<string, unknown>[],
): Promise<Record<string, unknown>[]> {
  if (!rows.length) return rows;
  const majorIds = rows
    .map((r) => str(r.major) || str(r.majorLabel))
    .filter((id) => /^\d+$/.test(id));
  const groupKeys = rows
    .map((r) => str(r.majorGroup) || str(r.majorGroupLabel))
    .filter((k) => k && looksLikeCatalogCode(k));
  const [majorLabels, groupLabels, catalog] = await Promise.all([
    getMajorLabelsByIds(majorIds),
    getProfessionalGroupLabelsByKeys(groupKeys),
    getMajorInternshipCatalogByIds(majorIds),
  ]);

  return rows.map((row) => {
    const majorId = str(row.major) || (looksLikeCatalogCode(str(row.majorLabel)) ? str(row.majorLabel) : '');
    const catalogRec = majorId ? catalog[majorId] : undefined;
    const majorLabel =
      (!looksLikeCatalogCode(str(row.majorLabel)) ? str(row.majorLabel) : '') ||
      str(catalogRec?.majorTitle) ||
      str(majorLabels[majorId]) ||
      str(row.majorLabel) ||
      majorId;

    const groupKey = str(row.majorGroup);
    const existingGroup = str(row.majorGroupLabel);
    const majorGroupLabel =
      (!looksLikeCatalogCode(existingGroup) ? existingGroup : '') ||
      str(groupLabels[groupKey]) ||
      str(catalogRec?.professionalGroupLabel) ||
      (!looksLikeCatalogCode(existingGroup) ? existingGroup : '') ||
      '';

    return {
      ...row,
      majorLabel: majorLabel || str(row.major) || '—',
      majorGroupLabel: majorGroupLabel || '—',
    };
  });
}

export async function listOperationalClassesForRequest(
  req: AuthenticatedRequest,
): Promise<Record<string, unknown>[]> {
  if (!isSchoolLevelStaffSession(req)) return [];
  const schoolOrgPath = activeSchoolOrgPath(req);
  if (!schoolOrgPath || !isSchoolOrgPath(schoolOrgPath)) return [];
  const rows = await listOperationalClassesBySchoolOrgPath(schoolOrgPath);
  const protos = rows.map(rowToLegacyPrototype);
  const enriched = await enrichOperationalClassListRows(protos);
  const ids = enriched.map((row) => str(row.id));
  const [gradeFlags, sidaFlags, policy] = await Promise.all([
    mapGradesFinalizedByClassIds(ids),
    mapSidaExportedByClassIds(ids),
    loadClassificationMutationPolicy(),
  ]);
  return enriched.map((row) => {
    const gradesFinalized = gradeFlags.get(str(row.id)) === true;
    const sidaExported = sidaFlags.get(str(row.id)) === true;
    const isDraft =
      String(row.status || '') === 'draft' || row.classificationComplete !== true;
    const flags = classificationMutationUiFlags({
      policy,
      classificationComplete: row.classificationComplete === true,
      isDraft,
      gradesFinalized,
      sidaExported,
    });
    return {
      ...row,
      gradesFinalized,
      sidaExported,
      canEditClassification: flags.canEditClassification,
      canDeleteClassification: flags.canDeleteClassification,
      classificationMutationPolicy: flags.classificationMutationPolicy,
    };
  });
}

/** حذف سخت پیش‌نویس؛ رویدادها، عضویت و تخصیص نیرو با ON DELETE CASCADE پاک می‌شوند. */
export async function deleteOperationalClassDraft(id: string): Promise<void> {
  const classId = str(id);
  if (!classId) return;
  await query(`DELETE FROM internship.operational_classes WHERE id = $1::uuid`, [classId]);
}

/** حذف نرم کلاس تکمیل‌شده — status=deleted؛ هنرجویان آزاد می‌شوند؛ سقف/ساعت اداری هم‌تراز می‌شود. */
export async function softDeleteOperationalClass(
  classId: string,
  actorUserId: string,
  actorRole = 'manager',
): Promise<{
  staffHoursReconcile: Awaited<
    ReturnType<
      typeof import('./staffAssignmentHoursReconcile.js').reconcileStaffAssignmentHoursAfterClassSoftDelete
    >
  >;
}> {
  const id = str(classId);
  if (!id) throw new Error('شناسه کلاس نامعتبر است');

  const existing = await findOperationalClassById(id);
  if (!existing) throw new Error('کلاس یافت نشد');

  const isDraft =
    String(existing.status || '') === 'draft' || !existing.classification_complete;
  const deleteGate = await assertClassificationDeleteAllowed({
    operationalClassId: id,
    isDraft,
  });
  if (!deleteGate.ok) {
    throw new Error(deleteGate.message);
  }

  const fromStatus = str(existing.status);
  await deactivateStudentsForClass(id);

  await query(
    `UPDATE internship.class_staff_assignments
     SET status = 'cleared', classification_slot_active = false, updated_at = NOW()
     WHERE operational_class_id = $1::uuid AND status = 'active'`,
    [id],
  );

  await query(
    `UPDATE internship.operational_classes
     SET status = $2,
         flow_business_state = $2,
         updated_at = NOW()
     WHERE id = $1::uuid`,
    [id, OPERATIONAL_CLASS_STATUS_DELETED],
  );

  await appendOperationalClassEvent({
    operationalClassId: id,
    action: 'deleted',
    actorUserId,
    actorRole,
    fromStatus,
    toStatus: OPERATIONAL_CLASS_STATUS_DELETED,
    comment: 'کلاس توسط مدیر حذف شد',
  });

  // سقف زنده و تخصیص اداری را همین‌جا به‌روز کن تا تأیید منطقه بلاک نشود
  const { reconcileStaffAssignmentHoursAfterClassSoftDelete } = await import(
    './staffAssignmentHoursReconcile.js'
  );
  const staffHoursReconcile = await reconcileStaffAssignmentHoursAfterClassSoftDelete({
    schoolOrgPath: str(existing.school_org_path),
    academicYear: str(existing.academic_year),
    actorUserId,
  });

  return { staffHoursReconcile };
}

export { archiveOperationalClass } from './operationalClassStudentsRepo.js';

