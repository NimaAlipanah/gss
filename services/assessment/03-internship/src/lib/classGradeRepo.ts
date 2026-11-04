import type { PoolClient } from 'pg';
import { pool, query } from '../db/index.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  fetchOrganDetailsByPathsMap,
  fetchStudentProfilesAtOrgan,
} from './baseEntityClient.js';
import { fetchPersonBriefsByRandIds } from './entityContactLookup.js';
import { normalizeOrgPath } from './orgPath.js';
import {
  getMajorLabelsByIds,
  getMajorInternshipCatalogByIds,
  getProfessionalGroupLabelsByKeys,
} from './majorInternshipCatalogRepo.js';
import { resolveSchoolLocalIdsByPathsInternal } from './schoolLocalIdSnapshot.js';
import {
  computeStudentGrade,
  hasFullEvaluationComplete,
  hasSupervisorCriteriaComplete,
  hasWorkshopCriteriaComplete,
  normalizeGradeLevel,
  type StudentGradeInput,
} from './classGradeCalculations.js';
import {
  defaultClassGradeExtra,
  extraToJson,
  isRoleUnlocked,
  parseClassGradeExtra,
  resolveGradeIncompleteAnnouncement,
  roleSubmittedAt,
  supervisorSubmitStatus,
  workshopSubmitStatus,
} from './classGradeExtra.js';
import {
  GRADE_SUBMISSION_FLOW_KEY,
  type GradeActorRole,
  isClassGradeFinalLocked,
  isPendingManagerReview,
  isReturnedToSupervisor,
  supervisorDraftVisibleToManager,
  gradeEventActionLabelFa,
  gradeStatusOrNodeLabelFa,
  workflowStatusLabelFa,
} from './classGradeFlowKeys.js';

export type ClassGradeProfileRow = {
  id: string;
  operational_class_id: string;
  school_org_path: string;
  course_permission_id: string;
  academic_year: string;
  workflow_status: string;
  manager_decision: string;
  manager_comment: string;
  manager_user_id: string | null;
  manager_decided_at: string | null;
  student_count: number;
  students_complete_count: number;
  flow_key: string | null;
  flow_instance_id: string | null;
  current_node: string | null;
  flow_business_state: string | null;
  tracking_code: string | null;
  sida_export_status?: string | null;
  sida_sent_at?: string | null;
  extra: Record<string, unknown>;
  supervisor_submit_stored: string | null;
  workshop_submit_stored: string | null;
  created_at: string;
  updated_at: string;
};

export type ClassStudentGradeRow = {
  id: string;
  profile_id: string;
  operational_class_id: string;
  student_user_id: string;
  student_name: string;
  supervisor_tech: number | null;
  supervisor_report: number | null;
  supervisor_attendance: number | null;
  workshop_tech: number | null;
  workshop_attendance: number | null;
  competency_attained: boolean | null;
  supervisor_score: number | null;
  workshop_score: number | null;
  continuous_score: number | null;
  final_score: number | null;
  pass_status: string | null;
  target_synced_at: string | null;
  student_national_id?: string;
  sida_school_local_id?: string;
  sida_sent_at?: string | null;
  sida_last_error?: string | null;
};

export type OperationalClassGradeContext = {
  id: string;
  class_name: string;
  school_org_path: string;
  classification_complete: boolean;
  supervisor_id: string | null;
  workshop_expert_id: string | null;
  student_count: number;
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function rowToInput(row: ClassStudentGradeRow): StudentGradeInput {
  return {
    supervisorTech: row.supervisor_tech,
    supervisorReport: row.supervisor_report,
    supervisorAttendance: row.supervisor_attendance,
    workshopTech: row.workshop_tech,
    workshopAttendance: row.workshop_attendance,
    competencyAttained: row.competency_attained,
  };
}

/**
 * نمایش از مقادیر ذخیره‌شدهٔ DB — بدون رند مخفی‌کننده روی continuous/final.
 * ثبت جدید همچنان در persist با computeStudentGrade رند می‌شود.
 */
export function rowToApiStudentGrade(row: ClassStudentGradeRow) {
  const computed = computeStudentGrade(rowToInput(row));
  const continuousStored =
    row.continuous_score != null && Number.isFinite(Number(row.continuous_score))
      ? Number(row.continuous_score)
      : null;
  const finalStored =
    row.final_score != null && Number.isFinite(Number(row.final_score))
      ? Number(row.final_score)
      : null;
  const passStored =
    row.pass_status === 'pass' || row.pass_status === 'fail' ? row.pass_status : null;
  return {
    id: row.id,
    studentUserId: row.student_user_id,
    studentName: row.student_name,
    supervisor: {
      technicalActivity: row.supervisor_tech,
      reportQuality: row.supervisor_report,
      attendance: row.supervisor_attendance,
      calculated:
        row.supervisor_score != null && Number.isFinite(Number(row.supervisor_score))
          ? Number(row.supervisor_score)
          : computed.supervisorScore,
    },
    workshop: {
      technicalActivity: row.workshop_tech,
      attendance: row.workshop_attendance,
      calculated:
        row.workshop_score != null && Number.isFinite(Number(row.workshop_score))
          ? Number(row.workshop_score)
          : computed.workshopScore,
    },
    competencyAttained: row.competency_attained,
    continuousScore: continuousStored ?? computed.continuousScore,
    finalScore: finalStored ?? computed.finalScore,
    passStatus: passStored ?? computed.passStatus,
    targetSyncedAt: row.target_synced_at,
    sidaSentAt: row.sida_sent_at ?? null,
    sidaLastError: str(row.sida_last_error),
  };
}

export function profileToApi(profile: ClassGradeProfileRow, classCtx: OperationalClassGradeContext) {
  const pendingReview = isPendingManagerReview(profile);
  const returned = isReturnedToSupervisor(profile);
  const supSubmit = supervisorSubmitStatus(profile);
  const wsSubmit = workshopSubmitStatus(profile);
  const extra = parseClassGradeExtra(profile.extra);
  const postApprovalRevisionActive = !!extra.postApprovalRevision?.active;
  const managerDirectEdit =
    String(profile.workflow_status || '').trim() === 'manager_in_progress' || postApprovalRevisionActive;
  const isFinalized = isClassGradeFinalLocked(profile.workflow_status);
  const rosterStudentCount = Number(classCtx.student_count) || Number(profile.student_count) || 0;
  const incomplete = resolveGradeIncompleteAnnouncement({
    rosterStudentCount,
    studentsCompleteCount: profile.students_complete_count,
    extra,
    isFinalized,
  });
  return {
    id: profile.id,
    operationalClassId: profile.operational_class_id,
    className: classCtx.class_name,
    schoolOrgPath: profile.school_org_path,
    workflowStatus: profile.workflow_status,
    workflowStatusLabel: workflowStatusLabelFa(profile.workflow_status),
    supervisorSubmitStatus: supSubmit,
    workshopSubmitStatus: wsSubmit,
    supervisorSubmittedAt: roleSubmittedAt(profile, 'supervisor'),
    workshopSubmittedAt: roleSubmittedAt(profile, 'workshop'),
    supervisorUnlocked: isRoleUnlocked(profile, 'supervisor') || postApprovalRevisionActive,
    workshopUnlocked: isRoleUnlocked(profile, 'workshop'),
    managerComment: profile.manager_comment,
    managerDecision: profile.manager_decision,
    managerUserId: profile.manager_user_id,
    managerDecidedAt: profile.manager_decided_at,
    approvedAt: profile.manager_decided_at,
    trackingCode: profile.tracking_code,
    coursePermissionId: profile.course_permission_id,
    academicYear: profile.academic_year,
    flowInstanceId: profile.flow_instance_id,
    studentCount: rosterStudentCount,
    studentsCompleteCount: profile.students_complete_count,
    entryPath: extra.entryPath ?? null,
    postApprovalRevisionActive,
    classificationRosterStaleActive: incomplete.classificationRosterStaleActive,
    gradesIncomplete: incomplete.gradesIncomplete,
    gradesIncompleteMessage: incomplete.gradesIncompleteMessage,
    sidaExportStatus: str(profile.sida_export_status) || 'none',
    sidaSentAt: profile.sida_sent_at ?? null,
    isFinalized,
    pendingManagerReview: pendingReview && !managerDirectEdit,
    returnedToSupervisor: returned,
    supervisorSubmitted: !managerDirectEdit && (supSubmit === 'submitted' || pendingReview),
    supervisorSubmittedBadge:
      pendingReview && !managerDirectEdit ? 'نمره ثبت‌شده توسط مربی ناظر' : null,
    canManagerReturn: pendingReview && !managerDirectEdit && !isClassGradeFinalLocked(profile.workflow_status),
    canManagerApprove: !isClassGradeFinalLocked(profile.workflow_status),
    canManagerEditSupervisor: pendingReview && !managerDirectEdit && !isRoleUnlocked(profile, 'supervisor'),
  };
}

/** پاسخ API پروفایل نمره + اکشن‌های اختیاری پس از تأیید نهایی */
export type ClassGradeProfileApi = ReturnType<typeof profileToApi> & {
  postCompletion?: import('./classGradePostCompletion.js').GradePostCompletionActionsDto;
};

export function maskStudentGradesForManagerView(
  students: ReturnType<typeof rowToApiStudentGrade>[],
  profile: ClassGradeProfileRow,
): ReturnType<typeof rowToApiStudentGrade>[] {
  if (supervisorDraftVisibleToManager(profile)) return students;
  return students.map((s) => ({
    ...s,
    supervisor: {
      technicalActivity: null,
      reportQuality: null,
      attendance: null,
      calculated: 0,
    },
  }));
}

export async function refreshProfileProgressCounts(
  profileId: string,
  client?: PoolClient,
): Promise<void> {
  const q = client ? client.query.bind(client) : query;
  await q(
    `UPDATE internship.class_grade_profiles p SET
       student_count = sub.total,
       students_complete_count = sub.complete,
       updated_at = NOW()
     FROM (
       SELECT
         g.profile_id,
         COUNT(*)::smallint AS total,
         COUNT(*) FILTER (
           WHERE g.competency_attained = FALSE
              OR (
                g.supervisor_tech IS NOT NULL
                AND g.supervisor_report IS NOT NULL
                AND g.supervisor_attendance IS NOT NULL
                AND g.workshop_tech IS NOT NULL
                AND g.workshop_attendance IS NOT NULL
              )
         )::smallint AS complete
       FROM internship.class_student_grades g
       WHERE g.profile_id = $1::uuid
       GROUP BY g.profile_id
     ) sub
     WHERE p.id = sub.profile_id`,
    [profileId],
  );
}

export type ClassGradeEventRow = {
  id: string;
  profile_id: string;
  operational_class_id: string;
  action: string;
  actor_user_id: string | null;
  actor_role: string;
  from_status: string | null;
  to_status: string | null;
  comment: string;
  meta: Record<string, unknown>;
  created_at: string;
};

export type OperationalClassGradeSummary = {
  operationalClassId: string;
  className: string;
  courseTitle: string;
  permitCode: string;
  majorGroupLabel: string;
  majorLabel: string;
  major: string;
  majorGroup: string;
  grade: string;
  locationScope: string;
  periodType: string;
  academicYear: string;
  totalHours: number;
  studentCount: number;
  maxStudents: number;
  schoolName: string;
  trackingCode: string;
  supervisorName: string;
  supervisorNationalId: string;
  workshopExpertName: string;
  workshopExpertNationalId: string;
};

function formDataStr(fd: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const v = str(fd[key]);
    if (v) return v;
  }
  return '';
}

export function looksLikeOpaqueId(value: string): boolean {
  const v = str(value);
  if (!v) return false;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(v)) return true;
  if (/^cll:/i.test(v)) return true;
  if (v.length >= 18 && !/\s/.test(v)) return true;
  return false;
}

function looksLikeCatalogCode(value: string): boolean {
  const v = str(value);
  if (!v || v === '—') return true;
  if (/^grp[_-]/i.test(v)) return true;
  if (/^[\d._\-]+$/.test(v)) return true;
  if (/^[a-z0-9_\-]+$/i.test(v) && !/[\u0600-\u06FF]/.test(v)) return true;
  return false;
}

function extractStudentNameHintsFromFormData(fd: Record<string, unknown>): Map<string, string> {
  const hints = new Map<string, string>();
  const arrays = [fd.classifiedStudents, fd.selectedStudentsDetail].filter(Array.isArray);
  for (const arr of arrays) {
    for (const item of arr as unknown[]) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const id = str(rec.id ?? rec.studentUserId ?? rec.studentId);
      const name = str(rec.fullName ?? rec.name ?? rec.studentName);
      if (id && name && !looksLikeOpaqueId(name)) hints.set(id, name);
    }
  }
  return hints;
}

async function loadStudentNameHintsForClass(operationalClassId: string): Promise<Map<string, string>> {
  const r = await query<{ form_data: Record<string, unknown> | null }>(
    `SELECT form_data FROM internship.operational_classes WHERE id = $1::uuid`,
    [operationalClassId],
  );
  const fd = r.rows[0]?.form_data;
  if (!fd || typeof fd !== 'object') return new Map();
  return extractStudentNameHintsFromFormData(fd);
}

function pickStudentDisplayName(
  studentUserId: string,
  rawName: string,
  hints: Map<string, string>,
  briefs: Map<string, { displayName?: string }>,
): string {
  const id = str(studentUserId);
  const hint = str(hints.get(id));
  if (hint && !looksLikeOpaqueId(hint)) return hint;

  const name = str(rawName);
  if (name && !looksLikeOpaqueId(name) && name !== id) return name;

  const fromBrief = str(briefs.get(id)?.displayName);
  if (fromBrief && !looksLikeOpaqueId(fromBrief)) return fromBrief;

  return hint || fromBrief || '';
}

export async function enrichActiveStudentDisplayNames(
  students: Array<{ studentUserId: string; studentName: string }>,
  hints: Map<string, string> = new Map(),
): Promise<Array<{ studentUserId: string; studentName: string }>> {
  if (!students.length) return students;
  const allIds = [...new Set(students.map((s) => str(s.studentUserId)).filter(Boolean))];
  let briefs = new Map<string, { displayName?: string }>();
  if (allIds.length) {
    try {
      briefs = await fetchPersonBriefsByRandIds(allIds);
    } catch {
      /* optional */
    }
  }
  return students.map((s) => ({
    studentUserId: s.studentUserId,
    studentName: pickStudentDisplayName(str(s.studentUserId), str(s.studentName), hints, briefs),
  }));
}

async function enrichStudentNamesFromOrganProfiles(
  req: AuthenticatedRequest,
  schoolOrgPath: string,
  students: Array<{ studentUserId: string; studentName: string }>,
): Promise<Array<{ studentUserId: string; studentName: string }>> {
  const unresolved = students.filter((s) => {
    const name = str(s.studentName);
    return !name || looksLikeOpaqueId(name) || name === str(s.studentUserId);
  });
  if (!unresolved.length) return students;

  const path = normalizeOrgPath(schoolOrgPath);
  if (!path) return students;

  try {
    const organDetails = await fetchOrganDetailsByPathsMap(req, [path]);
    const organ = organDetails[path];
    const orRandId = str(organ?.randId ?? organ?.rand_id);
    if (!orRandId) return students;

    const profiles = await fetchStudentProfilesAtOrgan(req, orRandId);
    const nameById = new Map<string, string>();
    const needBriefIds: string[] = [];

    for (const profile of profiles) {
      const personId = str(profile.prRandId);
      if (!personId) continue;
      const meta =
        profile.meta && typeof profile.meta === 'object'
          ? (profile.meta as Record<string, unknown>)
          : {};
      const metaName = str(meta.fullName ?? meta.name ?? meta.studentName);
      if (metaName && !looksLikeOpaqueId(metaName)) {
        nameById.set(personId, metaName);
      } else {
        needBriefIds.push(personId);
      }
    }

    if (needBriefIds.length) {
      const briefs = await fetchPersonBriefsByRandIds(needBriefIds);
      for (const personId of needBriefIds) {
        if (nameById.has(personId)) continue;
        const displayName = str(briefs.get(personId)?.displayName);
        if (displayName && !looksLikeOpaqueId(displayName)) nameById.set(personId, displayName);
      }
    }

    return students.map((s) => {
      const existing = str(s.studentName);
      if (existing && !looksLikeOpaqueId(existing) && existing !== str(s.studentUserId)) return s;
      const fromOrgan = str(nameById.get(str(s.studentUserId)));
      return fromOrgan ? { ...s, studentName: fromOrgan } : s;
    });
  } catch {
    return students;
  }
}

async function enrichOperationalClassGradeSummary(
  summary: OperationalClassGradeSummary,
  row: {
    major: string | null;
    major_group: string | null;
    supervisor_id: string | null;
    workshop_expert_id: string | null;
    form_data: Record<string, unknown> | null;
  },
): Promise<OperationalClassGradeSummary> {
  const fd = row.form_data && typeof row.form_data === 'object' ? row.form_data : {};
  const majorId = str(row.major) || formDataStr(fd, 'major');
  const groupKey = str(row.major_group) || formDataStr(fd, 'majorGroup', 'vocationalGroupKey');

  const [majorLabels, groupLabels, catalog] = await Promise.all([
    getMajorLabelsByIds(majorId ? [majorId] : []),
    getProfessionalGroupLabelsByKeys(groupKey ? [groupKey] : []),
    getMajorInternshipCatalogByIds(majorId ? [majorId] : []),
  ]);

  const majorFromCatalog = majorId ? str(majorLabels[majorId]) : '';
  const catalogRec = majorId ? catalog[majorId] : undefined;
  const groupFromCatalog = groupKey ? str(groupLabels[groupKey]) : '';
  const majorFromFd = formDataStr(fd, 'majorLabel');
  const groupFromFd = formDataStr(fd, 'majorGroupLabel');

  summary.major = majorId;
  summary.majorGroup = groupKey;
  summary.majorLabel =
    majorFromCatalog ||
    str(catalogRec?.majorTitle) ||
    (majorFromFd && !looksLikeCatalogCode(majorFromFd) ? majorFromFd : '') ||
    summary.majorLabel;
  summary.majorGroupLabel =
    groupFromCatalog ||
    str(catalogRec?.professionalGroupLabel) ||
    (groupFromFd && !looksLikeCatalogCode(groupFromFd) ? groupFromFd : '') ||
    (summary.majorGroupLabel && !looksLikeCatalogCode(summary.majorGroupLabel)
      ? summary.majorGroupLabel
      : '—');

  const permitFromFd = formDataStr(fd, 'permitNumber');
  if (permitFromFd && !looksLikeOpaqueId(permitFromFd)) {
    summary.permitCode = permitFromFd;
  } else if (looksLikeOpaqueId(summary.permitCode)) {
    summary.permitCode = '';
  }

  const personIds = [str(row.supervisor_id), str(row.workshop_expert_id)].filter(Boolean);
  if (personIds.length) {
    try {
      const briefs = await fetchPersonBriefsByRandIds(personIds);
      const supId = str(row.supervisor_id);
      const wsId = str(row.workshop_expert_id);
      if (supId) {
        const supBrief = briefs.get(supId);
        const fromBrief = str(supBrief?.displayName);
        if (fromBrief && !looksLikeOpaqueId(fromBrief)) summary.supervisorName = fromBrief;
        if (!summary.supervisorNationalId && supBrief?.nationalCode) {
          summary.supervisorNationalId = str(supBrief.nationalCode);
        }
      }
      if (wsId) {
        const wsBrief = briefs.get(wsId);
        const fromBrief = str(wsBrief?.displayName);
        if (fromBrief && !looksLikeOpaqueId(fromBrief)) summary.workshopExpertName = fromBrief;
        if (!summary.workshopExpertNationalId && wsBrief?.nationalCode) {
          summary.workshopExpertNationalId = str(wsBrief.nationalCode);
        }
      }
    } catch {
      /* optional */
    }
  }

  if (looksLikeOpaqueId(summary.supervisorName)) summary.supervisorName = '';
  if (looksLikeOpaqueId(summary.workshopExpertName)) summary.workshopExpertName = '';

  return summary;
}

export async function loadOperationalClassGradeSummary(
  operationalClassId: string,
): Promise<OperationalClassGradeSummary | null> {
  const id = str(operationalClassId);
  if (!id) return null;
  const r = await query<{
    id: string;
    class_name: string;
    grade: string | null;
    major: string | null;
    major_group: string | null;
    period_type: string | null;
    location_scope: string | null;
    academic_year: string | null;
    course_permission_id: string | null;
    form_data: Record<string, unknown> | null;
    supervisor_id: string | null;
    workshop_expert_id: string | null;
    student_count: string;
  }>(
    `SELECT oc.id, oc.class_name, oc.grade, oc.major, oc.major_group,
            oc.period_type, oc.location_scope, oc.academic_year, oc.course_permission_id,
            oc.supervisor_id, oc.workshop_expert_id, oc.form_data,
            COUNT(s.id)::text AS student_count
     FROM internship.operational_classes oc
     LEFT JOIN internship.operational_class_students s
       ON s.operational_class_id = oc.id AND s.status = 'active'
     WHERE oc.id = $1::uuid
     GROUP BY oc.id`,
    [id],
  );
  const row = r.rows[0];
  if (!row) return null;
  const fd = row.form_data && typeof row.form_data === 'object' ? row.form_data : {};
  const permitCode = formDataStr(fd, 'permitNumber') || str(row.course_permission_id);
  const courseTitle =
    formDataStr(fd, 'courseDisplayName', 'planTitle') || '—';
  const maxStudents = Number(formDataStr(fd, 'maxStudents')) || 30;
  const totalHours = Number(formDataStr(fd, 'courseHours', 'totalHours')) || 0;
  const supervisorName = formDataStr(
    fd,
    'internalMentorName',
    'internalMentorDisplayName',
    'supervisorName',
  );
  const supervisorNationalId = formDataStr(fd, 'internalMentorNationalId', 'supervisorNationalId');
  const workshopExpertName = formDataStr(
    fd,
    'workshopExpertName',
    'workshopExpertDisplayName',
  );
  const workshopExpertNationalId = formDataStr(fd, 'workshopExpertNationalId');
  const summary: OperationalClassGradeSummary = {
    operationalClassId: row.id,
    className: row.class_name,
    courseTitle,
    permitCode,
    majorGroupLabel: formDataStr(fd, 'majorGroupLabel') || '—',
    majorLabel: formDataStr(fd, 'majorLabel') || '—',
    major: str(row.major) || formDataStr(fd, 'major'),
    majorGroup: str(row.major_group) || formDataStr(fd, 'majorGroup', 'vocationalGroupKey'),
    grade: str(row.grade) || formDataStr(fd, 'grade'),
    locationScope: str(row.location_scope) || formDataStr(fd, 'locationScope'),
    periodType: str(row.period_type) || formDataStr(fd, 'periodType'),
    academicYear: str(row.academic_year) || formDataStr(fd, 'academicYear'),
    totalHours,
    studentCount: Number(row.student_count || 0),
    maxStudents,
    schoolName: formDataStr(fd, 'school', 'schoolName'),
    trackingCode: formDataStr(fd, 'trackingCode'),
    supervisorName,
    supervisorNationalId,
    workshopExpertName,
    workshopExpertNationalId,
  };
  return enrichOperationalClassGradeSummary(summary, row);
}

export function classGradeEventToApi(row: ClassGradeEventRow) {
  const meta = row.meta && typeof row.meta === 'object' ? row.meta : {};
  const actionFa = gradeEventActionLabelFa(row.action, row.actor_role, meta);
  return {
    id: row.id,
    action: row.action,
    actionLabel: actionFa,
    actionFa,
    actorUserId: row.actor_user_id,
    actorRole: row.actor_role,
    fromStatus: row.from_status,
    toStatus: row.to_status,
    fromStatusLabel: gradeStatusOrNodeLabelFa(row.from_status),
    toStatusLabel: gradeStatusOrNodeLabelFa(row.to_status),
    comment: row.comment,
    createdAt: row.created_at,
    meta,
  };
}

export async function buildGradeProgressEventMeta(
  profileId: string,
  actorRole?: GradeActorRole,
): Promise<Record<string, unknown>> {
  const profile = await findClassGradeProfileById(profileId);
  if (!profile) return { recordedAt: new Date().toISOString() };
  const extra = parseClassGradeExtra(profile.extra);
  return {
    studentCount: profile.student_count,
    studentsCompleteCount: profile.students_complete_count,
    entryPath: extra.entryPath ?? null,
    actorRole: actorRole ?? null,
    workflowStatus: profile.workflow_status,
    recordedAt: new Date().toISOString(),
  };
}

export async function listClassGradeEvents(operationalClassId: string) {
  const id = str(operationalClassId);
  if (!id) return [];
  const r = await query<ClassGradeEventRow>(
    `SELECT id, profile_id, operational_class_id, action, actor_user_id, actor_role,
            from_status, to_status, comment, meta, created_at
     FROM internship.class_grade_events
     WHERE operational_class_id = $1::uuid
     ORDER BY created_at ASC`,
    [id],
  );
  return r.rows.map(classGradeEventToApi);
}

export async function loadOperationalClassGradeContext(
  operationalClassId: string,
): Promise<OperationalClassGradeContext | null> {
  const id = str(operationalClassId);
  if (!id) return null;
  const r = await query<{
    id: string;
    class_name: string;
    school_org_path: string;
    classification_complete: boolean;
    supervisor_id: string | null;
    workshop_expert_id: string | null;
    student_count: string;
  }>(
    `SELECT oc.id, oc.class_name, oc.school_org_path, oc.classification_complete,
            oc.supervisor_id, oc.workshop_expert_id,
            COUNT(s.id)::text AS student_count
     FROM internship.operational_classes oc
     LEFT JOIN internship.operational_class_students s
       ON s.operational_class_id = oc.id AND s.status = 'active'
     WHERE oc.id = $1::uuid
     GROUP BY oc.id`,
    [id],
  );
  const row = r.rows[0];
  if (!row) return null;
  return {
    ...row,
    student_count: Number(row.student_count || 0),
  };
}

export async function findClassGradeProfileById(profileId: string): Promise<ClassGradeProfileRow | null> {
  const r = await query<ClassGradeProfileRow>(
    `SELECT * FROM internship.class_grade_profiles WHERE id = $1::uuid`,
    [profileId],
  );
  return r.rows[0] ?? null;
}

export async function findClassGradeProfileByOperationalClassId(
  operationalClassId: string,
): Promise<ClassGradeProfileRow | null> {
  const r = await query<ClassGradeProfileRow>(
    `SELECT * FROM internship.class_grade_profiles WHERE operational_class_id = $1::uuid`,
    [operationalClassId],
  );
  return r.rows[0] ?? null;
}

export async function ensureClassGradeProfile(
  operationalClassId: string,
  schoolOrgPath: string,
  client?: PoolClient,
): Promise<ClassGradeProfileRow> {
  const classId = str(operationalClassId);
  const school = str(schoolOrgPath);
  const q = client ? client.query.bind(client) : query;

  const ocRow = await q<{
    school_org_path: string;
    course_permission_id: string;
    academic_year: string;
  }>(
    `SELECT school_org_path, course_permission_id, academic_year
     FROM internship.operational_classes WHERE id = $1::uuid`,
    [classId],
  );
  const oc = ocRow.rows[0];
  const coursePermissionId = str(oc?.course_permission_id);
  const academicYear = str(oc?.academic_year);
  const resolvedSchool = school || str(oc?.school_org_path);
  const defaultExtra = extraToJson(defaultClassGradeExtra());

  const existing = await q<ClassGradeProfileRow>(
    `SELECT * FROM internship.class_grade_profiles WHERE operational_class_id = $1::uuid`,
    [classId],
  );
  if (existing.rows[0]) {
    const row = existing.rows[0];
    if (
      (!str(row.course_permission_id) && coursePermissionId) ||
      (!str(row.academic_year) && academicYear)
    ) {
      const patched = await q<ClassGradeProfileRow>(
        `UPDATE internship.class_grade_profiles SET
           course_permission_id = CASE WHEN BTRIM(course_permission_id) = '' THEN $2 ELSE course_permission_id END,
           academic_year = CASE WHEN BTRIM(academic_year) = '' THEN $3 ELSE academic_year END,
           updated_at = NOW()
         WHERE id = $1::uuid
         RETURNING *`,
        [row.id, coursePermissionId, academicYear],
      );
      return patched.rows[0]!;
    }
    return row;
  }

  const inserted = await q<ClassGradeProfileRow>(
    `INSERT INTO internship.class_grade_profiles (
       operational_class_id, school_org_path, course_permission_id, academic_year,
       flow_key, current_node, extra
     ) VALUES ($1::uuid, $2, $3, $4, $5, 'grade_entry_table', $6::jsonb)
     RETURNING *`,
    [classId, resolvedSchool, coursePermissionId, academicYear, GRADE_SUBMISSION_FLOW_KEY, JSON.stringify(defaultExtra)],
  );
  return inserted.rows[0]!;
}

export async function syncStudentGradeRows(
  profileId: string,
  operationalClassId: string,
  students: Array<{ studentUserId: string; studentName: string }>,
  client?: PoolClient,
): Promise<void> {
  const q = client ? client.query.bind(client) : query;
  for (const s of students) {
    const raw = str(s.studentName);
    const safeName = raw && !looksLikeOpaqueId(raw) ? raw : '';
    await q(
      `INSERT INTO internship.class_student_grades (
         profile_id, operational_class_id, student_user_id, student_name, competency_attained
       ) VALUES ($1::uuid, $2::uuid, $3, $4, TRUE)
       ON CONFLICT (profile_id, student_user_id) DO UPDATE
         SET student_name = CASE
           WHEN BTRIM(EXCLUDED.student_name) <> '' THEN EXCLUDED.student_name
           ELSE internship.class_student_grades.student_name
         END,
         competency_attained = COALESCE(
           internship.class_student_grades.competency_attained,
           EXCLUDED.competency_attained
         ),
         updated_at = NOW()`,
      [profileId, operationalClassId, s.studentUserId, safeName],
    );
  }
  await refreshProfileProgressCounts(profileId, client);
}

export async function listActiveStudentsForClass(
  operationalClassId: string,
  options?: { req?: AuthenticatedRequest; schoolOrgPath?: string },
) {
  const hints = await loadStudentNameHintsForClass(operationalClassId);
  const r = await query<{ student_user_id: string; student_name: string }>(
    `SELECT ocs.student_user_id,
            COALESCE(
              NULLIF(BTRIM(lr.student_name), ''),
              NULLIF(BTRIM(lr.form_data->>'fullName'), ''),
              NULLIF(BTRIM(lr.form_data->>'studentName'), ''),
              NULLIF(BTRIM(lr.form_data->>'name'), '')
            ) AS student_name
     FROM internship.operational_class_students ocs
     JOIN internship.operational_classes oc ON oc.id = ocs.operational_class_id
     LEFT JOIN LATERAL (
       SELECT lr.student_name, lr.form_data
       FROM internship.location_registrations lr
       WHERE lr.student_user_id = ocs.student_user_id
         AND lr.school_org_path = oc.school_org_path
       ORDER BY lr.updated_at DESC NULLS LAST
       LIMIT 1
     ) lr ON true
     WHERE ocs.operational_class_id = $1::uuid AND ocs.status = 'active'
     ORDER BY student_name ASC NULLS LAST, ocs.student_user_id ASC`,
    [operationalClassId],
  );
  const rows = r.rows.map((row) => ({
    studentUserId: row.student_user_id,
    studentName: str(row.student_name),
  }));
  let enriched = await enrichActiveStudentDisplayNames(rows, hints);
  if (options?.req && options?.schoolOrgPath) {
    enriched = await enrichStudentNamesFromOrganProfiles(options.req, options.schoolOrgPath, enriched);
  }
  return enriched;
}

export async function listStudentGradesForProfile(profileId: string, client?: PoolClient) {
  const q = client ? client.query.bind(client) : query;
  const r = await q<ClassStudentGradeRow>(
    `SELECT * FROM internship.class_student_grades
     WHERE profile_id = $1::uuid
     ORDER BY student_name ASC, student_user_id ASC`,
    [profileId],
  );
  return r.rows;
}

export type GradeDraftLine = {
  studentUserId: string;
  supervisorTech?: number | null;
  supervisorReport?: number | null;
  supervisorAttendance?: number | null;
  workshopTech?: number | null;
  workshopAttendance?: number | null;
  competencyAttained?: boolean | null;
};

export async function applyGradeDraftLines(
  profile: ClassGradeProfileRow,
  actorRole: GradeActorRole,
  lines: GradeDraftLine[],
  client: PoolClient,
): Promise<ClassStudentGradeRow[]> {
  const sidaStatus = str(profile.sida_export_status);
  const partialSidaEdit =
    isClassGradeFinalLocked(profile.workflow_status) &&
    sidaStatus === 'partial' &&
    actorRole === 'manager';
  if (isClassGradeFinalLocked(profile.workflow_status) && !partialSidaEdit) {
    throw new Error(
      sidaStatus === 'sent'
        ? 'نمرات این کلاس به سیدا ارسال شده و قابل ویرایش نیست.'
        : 'نمره این کلاس نهایی شده و قابل ویرایش نیست.',
    );
  }

  for (const line of lines) {
    const studentUserId = str(line.studentUserId);
    if (!studentUserId) continue;

    const existing = await client.query<ClassStudentGradeRow>(
      `SELECT * FROM internship.class_student_grades
       WHERE profile_id = $1::uuid AND student_user_id = $2
       FOR UPDATE`,
      [profile.id, studentUserId],
    );
    const row = existing.rows[0];
    if (!row) continue;
    if (partialSidaEdit && row.sida_sent_at) continue;

    const patch: Partial<ClassStudentGradeRow> = { ...row };

    if (actorRole === 'supervisor' || actorRole === 'manager') {
      if (line.supervisorTech !== undefined) {
        patch.supervisor_tech = normalizeGradeLevel(line.supervisorTech);
      }
      if (line.supervisorReport !== undefined) {
        patch.supervisor_report = normalizeGradeLevel(line.supervisorReport);
      }
      if (line.supervisorAttendance !== undefined) {
        patch.supervisor_attendance = normalizeGradeLevel(line.supervisorAttendance);
      }
    }
    if (actorRole === 'workshop_expert' || actorRole === 'manager') {
      if (line.workshopTech !== undefined) {
        patch.workshop_tech = normalizeGradeLevel(line.workshopTech);
      }
      if (line.workshopAttendance !== undefined) {
        patch.workshop_attendance = normalizeGradeLevel(line.workshopAttendance);
      }
    }
    if (actorRole === 'manager' && line.competencyAttained !== undefined) {
      patch.competency_attained =
        line.competencyAttained === null ? null : Boolean(line.competencyAttained);
    }

    const computed = computeStudentGrade(rowToInput(patch as ClassStudentGradeRow));
    await client.query(
      `UPDATE internship.class_student_grades SET
         supervisor_tech = $3,
         supervisor_report = $4,
         supervisor_attendance = $5,
         workshop_tech = $6,
         workshop_attendance = $7,
         competency_attained = $8,
         supervisor_score = $9,
         workshop_score = $10,
         continuous_score = $11,
         final_score = $12,
         pass_status = $13,
         sida_last_error = CASE WHEN sida_sent_at IS NULL THEN '' ELSE sida_last_error END,
         updated_at = NOW()
       WHERE id = $1::uuid AND profile_id = $2::uuid`,
      [
        row.id,
        profile.id,
        patch.supervisor_tech,
        patch.supervisor_report,
        patch.supervisor_attendance,
        patch.workshop_tech,
        patch.workshop_attendance,
        patch.competency_attained,
        computed.supervisorScore,
        computed.workshopScore,
        computed.continuousScore,
        computed.finalScore,
        computed.passStatus,
      ],
    );
  }

  if (partialSidaEdit) {
    await refreshProfileProgressCounts(profile.id, client);
    return listStudentGradesForProfile(profile.id, client);
  }

  const nextStatus =
    profile.workflow_status === 'not_started'
      ? actorRole === 'manager'
        ? 'manager_in_progress'
        : 'supervisor_draft'
      : isReturnedToSupervisor(profile) && actorRole === 'supervisor'
        ? 'supervisor_draft'
        : actorRole === 'manager' && profile.workflow_status !== 'pending_manager_review'
          ? 'manager_in_progress'
          : actorRole === 'supervisor' && supervisorSubmitStatus(profile) === 'none'
            ? 'supervisor_draft'
            : profile.workflow_status;

  let nextExtra = parseClassGradeExtra(profile.extra);
  if (actorRole === 'supervisor' && supervisorSubmitStatus(profile) === 'none' && nextStatus === 'supervisor_draft') {
    nextExtra = {
      ...nextExtra,
      roles: {
        ...nextExtra.roles,
        supervisor: { ...nextExtra.roles.supervisor, submit: 'draft' },
      },
    };
  }

  await client.query(
    `UPDATE internship.class_grade_profiles SET
       workflow_status = $2,
       extra = $3::jsonb,
       updated_at = NOW()
     WHERE id = $1::uuid`,
    [profile.id, nextStatus, JSON.stringify(extraToJson(nextExtra))],
  );
  await refreshProfileProgressCounts(profile.id, client);

  return listStudentGradesForProfile(profile.id, client);
}

export async function assertAllStudentsCompleteForRole(
  profileId: string,
  role: 'supervisor' | 'workshop_expert' | 'manager',
  client?: PoolClient,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const q = client ? client.query.bind(client) : query;
  const rows = await q<ClassStudentGradeRow>(
    `SELECT g.*
     FROM internship.class_student_grades g
     INNER JOIN internship.class_grade_profiles p ON p.id = g.profile_id
     INNER JOIN internship.operational_class_students ocs
       ON ocs.operational_class_id = g.operational_class_id
      AND ocs.student_user_id = g.student_user_id
      AND ocs.status = 'active'
     WHERE g.profile_id = $1::uuid
     ORDER BY g.student_name ASC, g.student_user_id ASC`,
    [profileId],
  );
  if (rows.rows.length === 0) {
    return { ok: false, message: 'هنرجوی فعالی در این کلاس یافت نشد.' };
  }
  for (const row of rows.rows) {
    const input = rowToInput(row);
    if (role === 'supervisor' && !hasSupervisorCriteriaComplete(input)) {
      return { ok: false, message: 'برای ارسال، نمره همه هنرجویان (بخش مربی) باید تکمیل شود.' };
    }
    if (role === 'workshop_expert' && !hasWorkshopCriteriaComplete(input)) {
      return { ok: false, message: 'برای ارسال، نمره همه هنرجویان (بخش کارشناس) باید تکمیل شود.' };
    }
    if (role === 'manager' && !hasFullEvaluationComplete(input)) {
      return { ok: false, message: 'برای تأیید نهایی، ارزیابی همه هنرجویان باید کامل باشد.' };
    }
  }
  return { ok: true };
}

export async function appendClassGradeEvent(
  input: {
    profileId: string;
    operationalClassId: string;
    action: string;
    actorUserId?: string;
    actorRole?: string;
    fromStatus?: string;
    toStatus?: string;
    comment?: string;
    meta?: Record<string, unknown>;
  },
  client?: PoolClient,
) {
  const q = client ? client.query.bind(client) : query;
  await q(
    `INSERT INTO internship.class_grade_events (
       profile_id, operational_class_id, action, actor_user_id, actor_role,
       from_status, to_status, comment, meta
     ) VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8, $9::jsonb)`,
    [
      input.profileId,
      input.operationalClassId,
      input.action,
      input.actorUserId || null,
      input.actorRole || '',
      input.fromStatus || null,
      input.toStatus || null,
      input.comment || '',
      JSON.stringify(input.meta || {}),
    ],
  );
}

export async function listGradeClassesForActor(input: {
  schoolOrgPath?: string;
  supervisorUserId?: string;
  workshopExpertUserId?: string;
  scope?: 'all' | 'kartabl';
  actorRole?: GradeActorRole;
}) {
  const params: unknown[] = [];
  let where = `oc.classification_complete = true AND oc.status = 'active'`;
  if (input.supervisorUserId) {
    params.push(input.supervisorUserId);
    where += ` AND oc.supervisor_id = $${params.length}`;
  }
  if (input.workshopExpertUserId) {
    params.push(input.workshopExpertUserId);
    where += ` AND oc.workshop_expert_id = $${params.length}`;
  }
  if (input.schoolOrgPath) {
    params.push(input.schoolOrgPath);
    where += ` AND oc.school_org_path = $${params.length}`;
  }

  if (input.scope === 'kartabl' && input.actorRole === 'manager') {
    where += ` AND (
      COALESCE(cgp.workflow_status, 'not_started') IN (
        'pending_manager_review', 'supervisor_submitted', 'both_submitted'
      )
      OR cgp.supervisor_submit_stored = 'submitted'
    )
    AND COALESCE(cgp.workflow_status, 'not_started') NOT IN ('manager_approved', 'returned_to_supervisor', 'supervisor_returned')
    AND NOT (
      COALESCE(cgp.workflow_status, 'not_started') IN ('not_started', 'supervisor_draft', 'in_progress')
      AND COALESCE(cgp.supervisor_submit_stored, 'none') = 'none'
      AND COALESCE(cgp.workshop_submit_stored, 'none') = 'none'
    )`;
  }

  const r = await query<
    OperationalClassGradeContext & {
      profile_id: string | null;
      workflow_status: string | null;
      supervisor_submit_stored: string | null;
      workshop_submit_stored: string | null;
      manager_decision: string | null;
      course_permission_id: string | null;
      permission_item_id: string | null;
      academic_year: string | null;
      major: string | null;
      major_group: string | null;
      grade: string | null;
      period_type: string | null;
      location_scope: string | null;
      course_display_name: string | null;
      plan_title: string | null;
      cached_student_count: number | null;
      students_complete_count: number | null;
      extra: unknown;
    }
  >(
    `SELECT oc.id, oc.class_name, oc.school_org_path, oc.classification_complete,
            oc.supervisor_id, oc.workshop_expert_id,
            oc.major, oc.major_group, oc.grade, oc.period_type, oc.location_scope,
            oc.permission_item_id,
            COALESCE(
              NULLIF(BTRIM(oc.form_data->>'courseDisplayName'), ''),
              NULLIF(BTRIM(oc.form_data->>'planTitle'), ''),
              ''
            ) AS course_display_name,
            NULLIF(BTRIM(oc.form_data->>'planTitle'), '') AS plan_title,
            COUNT(s.id)::int AS student_count,
            cgp.id AS profile_id,
            cgp.workflow_status,
            cgp.supervisor_submit_stored,
            cgp.workshop_submit_stored,
            cgp.manager_decision,
            COALESCE(NULLIF(BTRIM(cgp.course_permission_id), ''), oc.course_permission_id, '') AS course_permission_id,
            COALESCE(NULLIF(BTRIM(cgp.academic_year), ''), oc.academic_year, '') AS academic_year,
            cgp.student_count AS cached_student_count,
            cgp.students_complete_count,
            cgp.extra
     FROM internship.operational_classes oc
     LEFT JOIN internship.operational_class_students s
       ON s.operational_class_id = oc.id AND s.status = 'active'
     LEFT JOIN internship.class_grade_profiles cgp
       ON cgp.operational_class_id = oc.id
     WHERE ${where}
     GROUP BY oc.id, cgp.id
     ORDER BY oc.class_name ASC`,
    params,
  );

  return enrichGradeClassListRows(
    r.rows.map((row) => {
      const rosterStudentCount = row.student_count;
      const studentsCompleteCount = row.students_complete_count ?? 0;
      const incomplete = resolveGradeIncompleteAnnouncement({
        rosterStudentCount,
        studentsCompleteCount,
        extra: row.extra,
        isFinalized: isClassGradeFinalLocked(row.workflow_status || 'not_started'),
      });
      return {
      operationalClassId: row.id,
      className: row.class_name,
      schoolOrgPath: row.school_org_path,
      studentCount: rosterStudentCount,
      studentsCompleteCount,
      classificationRosterStaleActive: incomplete.classificationRosterStaleActive,
      gradesIncomplete: incomplete.gradesIncomplete,
      gradesIncompleteMessage: incomplete.gradesIncompleteMessage,
      profileId: row.profile_id,
      workflowStatus: row.workflow_status || 'not_started',
      workflowStatusLabel: workflowStatusLabelFa(row.workflow_status || 'not_started'),
      supervisorSubmitStatus: row.supervisor_submit_stored || 'none',
      workshopSubmitStatus: row.workshop_submit_stored || 'none',
      supervisorSubmitted:
        row.supervisor_submit_stored === 'submitted' ||
        row.workflow_status === 'pending_manager_review' ||
        row.workflow_status === 'supervisor_submitted' ||
        row.workflow_status === 'both_submitted',
      workshopSubmitted: row.workshop_submit_stored === 'submitted',
      pendingManagerReview:
        row.workflow_status === 'pending_manager_review' ||
        row.workflow_status === 'supervisor_submitted' ||
        row.workflow_status === 'both_submitted',
      managerDecision: row.manager_decision || 'none',
      coursePermissionId: row.course_permission_id || '',
      permissionItemId: row.permission_item_id || '',
      courseDisplayName: row.course_display_name || row.plan_title || '',
      planTitle: row.plan_title || row.course_display_name || '',
      academicYear: row.academic_year || '',
      major: row.major || '',
      majorGroup: row.major_group || '',
      grade: row.grade || '',
      periodType: row.period_type || '',
      locationScope: row.location_scope || '',
    };
    }),
  );
}

type GradeClassListRow = {
  major: string;
  majorGroup: string;
  majorLabel?: string;
  majorGroupLabel?: string;
  [key: string]: unknown;
};

async function enrichGradeClassListRows<T extends GradeClassListRow>(rows: T[]): Promise<T[]> {
  if (!rows.length) return rows;
  const majorIds = rows.map((r) => str(r.major)).filter((id) => /^\d+$/.test(id));
  const groupKeys = rows
    .map((r) => str(r.majorGroup))
    .filter((k) => k && looksLikeCatalogCode(k));
  const [majorLabels, groupLabels, catalog] = await Promise.all([
    getMajorLabelsByIds(majorIds),
    getProfessionalGroupLabelsByKeys(groupKeys),
    getMajorInternshipCatalogByIds(majorIds),
  ]);

  return rows.map((row) => {
    const majorId = str(row.major);
    const catalogRec = majorId ? catalog[majorId] : undefined;
    const groupKey = str(row.majorGroup);
    const majorLabel =
      str(majorLabels[majorId]) ||
      str(catalogRec?.majorTitle) ||
      (row.majorLabel && !looksLikeCatalogCode(str(row.majorLabel)) ? str(row.majorLabel) : '') ||
      majorId ||
      '—';
    const majorGroupLabel =
      str(groupLabels[groupKey]) ||
      str(catalogRec?.professionalGroupLabel) ||
      (row.majorGroupLabel && !looksLikeCatalogCode(str(row.majorGroupLabel))
        ? str(row.majorGroupLabel)
        : '') ||
      '—';
    return { ...row, majorLabel, majorGroupLabel };
  });
}

export async function finalizeTargetData(profileId: string, client?: PoolClient) {
  const q = client ? client.query.bind(client) : query;
  await q(
    `UPDATE internship.class_student_grades
     SET target_synced_at = NOW(), updated_at = NOW()
     WHERE profile_id = $1::uuid`,
    [profileId],
  );
}

export function classStudentGradeToSnapshotLine(row: ClassStudentGradeRow) {
  return {
    studentUserId: row.student_user_id,
    studentName: row.student_name,
    studentNationalId: str(row.student_national_id),
    sidaSchoolLocalId: str(row.sida_school_local_id),
    supervisor: {
      tech: row.supervisor_tech,
      report: row.supervisor_report,
      attendance: row.supervisor_attendance,
      score: row.supervisor_score,
    },
    workshop: {
      tech: row.workshop_tech,
      attendance: row.workshop_attendance,
      score: row.workshop_score,
    },
    competencyAttained: row.competency_attained,
    finalScore: row.final_score,
    passStatus: row.pass_status,
  };
}

export async function insertClassGradeFinalizedSnapshot(
  profile: ClassGradeProfileRow,
  gradeRows: ClassStudentGradeRow[],
  actorUserId: string,
  client?: PoolClient,
  metaPatch?: Record<string, unknown>,
): Promise<number> {
  const q = client ? client.query.bind(client) : query;
  const versionRes = await q<{ version: number }>(
    `SELECT COALESCE(MAX(version), 0) + 1 AS version
     FROM internship.class_grade_finalized_snapshots
     WHERE profile_id = $1::uuid`,
    [profile.id],
  );
  const version = Number(versionRes.rows[0]?.version ?? 1);
  const previousVersion = version > 1 ? version - 1 : null;
  const grades = gradeRows.map((row) => classStudentGradeToSnapshotLine(row));
  const passCount = grades.filter((g) => g.passStatus === 'pass').length;
  const failCount = grades.filter((g) => g.passStatus === 'fail').length;
  const avgFinal =
    grades.length > 0
      ? grades.reduce((sum, g) => sum + Number(g.finalScore || 0), 0) / grades.length
      : 0;

  const extra = parseClassGradeExtra(profile.extra);
  const revisionMeta =
    extra.postApprovalRevision && extra.postApprovalRevision.active
      ? {
          postApprovalRevision: true,
          revisionOfVersion:
            extra.postApprovalRevision.previousSnapshotVersion ?? previousVersion,
          revisionReason: extra.postApprovalRevision.reason || '',
        }
      : previousVersion
        ? { revisionOfVersion: previousVersion }
        : {};

  const classLocal = await q<{ school_local_id: string }>(
    `SELECT school_local_id FROM internship.operational_classes WHERE id = $1::uuid`,
    [profile.operational_class_id],
  );
  let schoolLocalId = str(classLocal.rows[0]?.school_local_id);
  if (!schoolLocalId && str(profile.school_org_path)) {
    const map = await resolveSchoolLocalIdsByPathsInternal([profile.school_org_path]);
    schoolLocalId = str(map.get(normalizeOrgPath(profile.school_org_path)));
  }

  await q(
    `INSERT INTO internship.class_grade_finalized_snapshots (
       profile_id, operational_class_id, version, approved_at, approved_by_user_id,
       school_org_path, course_permission_id, grades, summary, meta, school_local_id
     ) VALUES (
       $1::uuid, $2::uuid, $3, NOW(), $4,
       $5, $6, $7::jsonb, $8::jsonb, $9::jsonb, $10
     )`,
    [
      profile.id,
      profile.operational_class_id,
      version,
      actorUserId,
      profile.school_org_path,
      profile.course_permission_id,
      JSON.stringify(grades),
      JSON.stringify({
        studentCount: grades.length,
        passCount,
        failCount,
        avgFinal: Math.round(avgFinal * 100) / 100,
      }),
      JSON.stringify({
        flowInstanceId: profile.flow_instance_id,
        scoringRulesVersion: 'appendix2-v1',
        ...revisionMeta,
        ...(metaPatch || {}),
      }),
      schoolLocalId,
    ],
  );
  return version;
}

export async function updateProfileExtra(
  profileId: string,
  extra: Record<string, unknown>,
  client: PoolClient,
): Promise<ClassGradeProfileRow> {
  const updated = await client.query<ClassGradeProfileRow>(
    `UPDATE internship.class_grade_profiles SET extra = $2::jsonb, updated_at = NOW()
     WHERE id = $1::uuid RETURNING *`,
    [profileId, JSON.stringify(extra)],
  );
  return updated.rows[0]!;
}
