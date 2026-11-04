import {
  isClassGradeFinalLocked,
  isSupervisorSectionLocked,
  isWorkshopSectionLocked,
  GRADE_SUBMISSION_FLOW_KEY,
  type GradeActorRole,
} from './classGradeFlowKeys.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { assertFlowAvailability } from './internshipReviewGate.js';
import {
  driveGradeDraft,
  GradeFlowOrchestrationError,
  submitGradeFlowDecision,
} from './classGradeSubmissionFlowService.js';
import {
  applyGradeDraftLines,
  appendClassGradeEvent,
  assertAllStudentsCompleteForRole,
  buildGradeProgressEventMeta,
  ensureClassGradeProfile,
  findClassGradeProfileByOperationalClassId,
  listActiveStudentsForClass,
  listStudentGradesForProfile,
  loadOperationalClassGradeContext,
  loadOperationalClassGradeSummary,
  looksLikeOpaqueId,
  maskStudentGradesForManagerView,
  profileToApi,
  rowToApiStudentGrade,
  syncStudentGradeRows,
  type ClassGradeProfileRow,
  type GradeDraftLine,
} from './classGradeRepo.js';
import {
  ClassGradeProfileConflictError,
  runWithLockedClassGradeByOperationalClass,
} from './classGradeProfileLock.js';
import {
  isGeneralAdminRoleNotation,
  roleBranchFromNotation,
} from './vocational/roleNotation.js';
import { query } from '../db/index.js';
import {
  applyStudentGradeSidaPlan,
  loadStudentGradeSidaSources,
} from './classStudentGradeSidaIdentity.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function roleBranchLower(roleNotation: string): string {
  return roleBranchFromNotation(roleNotation).toLowerCase();
}

function isManagerGradeRole(roleNotation: string): boolean {
  const br = roleBranchLower(roleNotation);
  return (
    isGeneralAdminRoleNotation(roleNotation) ||
    br.includes('school-manager') ||
    br.includes('school_manager')
  );
}

function isWorkshopExpertGradeRole(roleNotation: string): boolean {
  const br = roleBranchLower(roleNotation);
  return br.includes('workshop-expert') || br.includes('workshop_expert');
}

function isSupervisorGradeRole(roleNotation: string): boolean {
  const br = roleBranchLower(roleNotation);
  return (
    (br.includes('supervisor') || br.includes('internal-mentor')) &&
    !br.includes('school-manager') &&
    !br.includes('school_manager')
  );
}

function resolveGradeActorRoleFromNotations(notations: string[]): GradeActorRole | null {
  const roles = [...new Set(notations.map((r) => str(r)).filter(Boolean))];
  const active = roles[0] ?? '';

  if (active) {
    if (isManagerGradeRole(active)) return 'manager';
    if (isWorkshopExpertGradeRole(active)) return 'workshop_expert';
    if (isSupervisorGradeRole(active)) return 'supervisor';
  }

  if (roles.some(isManagerGradeRole)) return 'manager';
  if (roles.some(isWorkshopExpertGradeRole)) return 'workshop_expert';
  if (roles.some(isSupervisorGradeRole)) return 'supervisor';
  return null;
}

function rethrowFlowError(err: unknown): never {
  if (err instanceof GradeFlowOrchestrationError) {
    throw new ClassGradeAccessError(err.status, err.message);
  }
  throw err;
}

export class ClassGradeAccessError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'ClassGradeAccessError';
    this.status = status;
  }
}

export function resolveGradeActorRole(req: {
  user?: { id?: string; activeRole?: string | null; roles?: string[] };
}): GradeActorRole | null {
  const active = str(req.user?.activeRole);
  const allRoles = [
    active,
    ...(Array.isArray(req.user?.roles) ? req.user!.roles! : []),
  ];
  return resolveGradeActorRoleFromNotations(allRoles);
}

export function assertClassGradeAccess(
  classCtx: {
    school_org_path: string;
    supervisor_id: string | null;
    workshop_expert_id: string | null;
    classification_complete: boolean;
  },
  actorRole: GradeActorRole,
  userId: string,
  schoolOrgPath?: string,
) {
  if (!classCtx.classification_complete) {
    throw new ClassGradeAccessError(409, 'کلاس‌بندی این کلاس تکمیل نشده است.');
  }
  const uid = str(userId);
  if (actorRole === 'manager') {
    if (schoolOrgPath && str(classCtx.school_org_path) !== str(schoolOrgPath)) {
      throw new ClassGradeAccessError(403, 'دسترسی به این کلاس مجاز نیست.');
    }
    return;
  }
  if (actorRole === 'supervisor' && str(classCtx.supervisor_id) !== uid) {
    throw new ClassGradeAccessError(403, 'فقط مربی ناظر این کلاس می‌تواند نمره ثبت کند.');
  }
  if (actorRole === 'workshop_expert' && str(classCtx.workshop_expert_id) !== uid) {
    throw new ClassGradeAccessError(403, 'فقط کارشناس کارگاه این کلاس می‌تواند نمره ثبت کند.');
  }
}

export function assertSectionEditable(
  profile: ClassGradeProfileRow,
  actorRole: GradeActorRole,
) {
  if (actorRole === 'supervisor' && isSupervisorSectionLocked(profile)) {
    throw new ClassGradeAccessError(409, 'بخش مربی قفل است. پس از ارسال فقط مدیر می‌تواند ویرایش کند.');
  }
  if (actorRole === 'workshop_expert' && isWorkshopSectionLocked(profile)) {
    throw new ClassGradeAccessError(409, 'بخش کارشناس قفل است. پس از ارسال فقط مدیر می‌تواند ویرایش کند.');
  }
}

/** فقط دادهٔ نمرات — بدون تغییر workflow (مثل ذخیرهٔ case در مجوز زمان‌بندی) */
async function persistGradeDataOnly(input: {
  operationalClassId: string;
  actorRole: GradeActorRole;
  actorUserId: string;
  schoolOrgPath?: string;
  lines: GradeDraftLine[];
}) {
  const classCtx = await loadOperationalClassGradeContext(input.operationalClassId);
  if (!classCtx) throw new ClassGradeAccessError(404, 'کلاس یافت نشد.');
  assertClassGradeAccess(classCtx, input.actorRole, input.actorUserId, input.schoolOrgPath);
  const ensured = await ensureClassGradeProfile(input.operationalClassId, classCtx.school_org_path);
  const students = (
    await listActiveStudentsForClass(input.operationalClassId, {
      schoolOrgPath: classCtx.school_org_path,
    })
  ).map((s) => ({
    studentUserId: s.studentUserId,
    studentName: s.studentName,
  }));
  const sidaPlan = await loadStudentGradeSidaSources({
    profileId: ensured.id,
    operationalClassId: input.operationalClassId,
    studentUserIds: students.map((s) => s.studentUserId),
  });

  return runWithLockedClassGradeByOperationalClass(input.operationalClassId, async (client, raw) => {
    const profile = raw as ClassGradeProfileRow;
    assertSectionEditable(profile, input.actorRole);
    await syncStudentGradeRows(profile.id, input.operationalClassId, students, client);
    await applyStudentGradeSidaPlan({ profileId: profile.id, plan: sidaPlan, client });
    return applyGradeDraftLines(profile, input.actorRole, input.lines, client);
  });
}

export async function loadClassGradeBundle(
  operationalClassId: string,
  req?: AuthenticatedRequest,
  actorRole?: GradeActorRole,
) {
  const classCtx = await loadOperationalClassGradeContext(operationalClassId);
  if (!classCtx) return null;

  const students = await listActiveStudentsForClass(operationalClassId, {
    req,
    schoolOrgPath: classCtx.school_org_path,
  });
  const profile = await ensureClassGradeProfile(operationalClassId, classCtx.school_org_path);
  if (!isClassGradeFinalLocked(profile.workflow_status)) {
    await syncStudentGradeRows(
      profile.id,
      operationalClassId,
      students.map((s) => ({
        studentUserId: s.studentUserId,
        studentName: s.studentName,
      })),
    );
  }
  const refreshedProfile = (
    await query<ClassGradeProfileRow>(
      `SELECT * FROM internship.class_grade_profiles WHERE id = $1::uuid`,
      [profile.id],
    )
  ).rows[0]!;

  const gradeRows = await listStudentGradesForProfile(refreshedProfile.id);
  const nameByStudentId = new Map(students.map((s) => [s.studentUserId, s.studentName]));
  const activeStudentIds = new Set(students.map((s) => s.studentUserId));
  const classSummary = await loadOperationalClassGradeSummary(operationalClassId);

  return {
    class: classCtx,
    profile: refreshedProfile,
    students: gradeRows
      .filter((row) => activeStudentIds.has(row.student_user_id))
      .map((row) => {
      const api = rowToApiStudentGrade(row);
      const resolved = str(nameByStudentId.get(row.student_user_id));
      const dbName = str(api.studentName);
      const name =
        (resolved && !looksLikeOpaqueId(resolved) ? resolved : '') ||
        (dbName && !looksLikeOpaqueId(dbName) ? dbName : '') ||
        resolved ||
        dbName;
      return { ...api, studentName: name };
    }),
    profileApi: profileToApi(refreshedProfile, classCtx),
    classSummary,
  };
}

export async function loadClassGradeBundleForActor(
  operationalClassId: string,
  actorRole: GradeActorRole,
  req?: AuthenticatedRequest,
) {
  const bundle = await loadClassGradeBundle(operationalClassId, req, actorRole);
  if (!bundle) return null;
  if (actorRole === 'manager') {
    return {
      ...bundle,
      students: maskStudentGradesForManagerView(bundle.students, bundle.profile),
    };
  }
  return bundle;
}

export async function saveClassGradeDraft(input: {
  req: AuthenticatedRequest;
  operationalClassId: string;
  actorRole: GradeActorRole;
  actorUserId: string;
  schoolOrgPath?: string;
  lines: GradeDraftLine[];
}) {
  const rows = await persistGradeDataOnly(input);

  const avail = await assertFlowAvailability(GRADE_SUBMISSION_FLOW_KEY);
  if (avail.ok) {
    try {
      await driveGradeDraft(input.req, input.operationalClassId, input.actorRole);
    } catch (err) {
      rethrowFlowError(err);
    }
  }

  const profile = await findClassGradeProfileByOperationalClassId(input.operationalClassId);
  const progressMeta = profile?.id
    ? await buildGradeProgressEventMeta(profile.id, input.actorRole)
    : {};
  await appendClassGradeEvent({
    profileId: profile?.id || '',
    operationalClassId: input.operationalClassId,
    action: 'draft_saved',
    actorUserId: input.actorUserId,
    actorRole: input.actorRole,
    fromStatus: profile?.workflow_status ?? 'not_started',
    toStatus: profile?.workflow_status ?? 'in_progress',
    meta: progressMeta,
  });

  return rows.map(rowToApiStudentGrade);
}

export async function submitClassGrades(input: {
  req: AuthenticatedRequest;
  operationalClassId: string;
  actorRole: 'supervisor' | 'workshop_expert';
  actorUserId: string;
  schoolOrgPath?: string;
  lines?: GradeDraftLine[];
}) {
  const classCtx = await loadOperationalClassGradeContext(input.operationalClassId);
  if (!classCtx) throw new ClassGradeAccessError(404, 'کلاس یافت نشد.');
  assertClassGradeAccess(classCtx, input.actorRole, input.actorUserId, input.schoolOrgPath);
  await ensureClassGradeProfile(input.operationalClassId, classCtx.school_org_path);

  if (input.lines?.length) {
    await persistGradeDataOnly({
      operationalClassId: input.operationalClassId,
      actorRole: input.actorRole,
      actorUserId: input.actorUserId,
      schoolOrgPath: input.schoolOrgPath,
      lines: input.lines,
    });
  }

  await runWithLockedClassGradeByOperationalClass(input.operationalClassId, async (client, raw) => {
    const profile = raw as ClassGradeProfileRow;
    assertSectionEditable(profile, input.actorRole);
    const gate = await assertAllStudentsCompleteForRole(profile.id, input.actorRole, client);
    if (!gate.ok) throw new ClassGradeAccessError(409, gate.message);
    return profile;
  });

  const before = await findClassGradeProfileByOperationalClassId(input.operationalClassId);
  const fromStatus = before?.workflow_status ?? 'not_started';

  try {
    await submitGradeFlowDecision(
      input.req,
      input.operationalClassId,
      input.actorRole,
      'SUBMIT',
      { expectedNodes: ['manager_review'] },
    );
  } catch (err) {
    rethrowFlowError(err);
  }

  const profile = await findClassGradeProfileByOperationalClassId(input.operationalClassId);
  if (!profile) throw new ClassGradeAccessError(404, 'پروفایل نمره یافت نشد.');

  await appendClassGradeEvent({
    profileId: profile.id,
    operationalClassId: input.operationalClassId,
    action: `${input.actorRole}_submitted`,
    actorUserId: input.actorUserId,
    actorRole: input.actorRole,
    fromStatus,
    toStatus: profile.workflow_status,
    meta: await buildGradeProgressEventMeta(profile.id, input.actorRole),
  });

  return profileToApi(profile, classCtx);
}

export async function managerUnlockSection(input: {
  req: AuthenticatedRequest;
  operationalClassId: string;
  section: 'supervisor' | 'workshop';
  actorUserId: string;
  schoolOrgPath?: string;
}) {
  const classCtx = await loadOperationalClassGradeContext(input.operationalClassId);
  if (!classCtx) throw new ClassGradeAccessError(404, 'کلاس یافت نشد.');
  assertClassGradeAccess(classCtx, 'manager', input.actorUserId, input.schoolOrgPath);
  await ensureClassGradeProfile(input.operationalClassId, classCtx.school_org_path);

  const before = await findClassGradeProfileByOperationalClassId(input.operationalClassId);

  try {
    await submitGradeFlowDecision(input.req, input.operationalClassId, 'manager', 'UNLOCK', {
      section: input.section,
      expectedNodes: ['manager_review'],
    });
  } catch (err) {
    rethrowFlowError(err);
  }

  const profile = await findClassGradeProfileByOperationalClassId(input.operationalClassId);
  if (!profile) throw new ClassGradeAccessError(404, 'پروفایل نمره یافت نشد.');

  await appendClassGradeEvent({
    profileId: profile.id,
    operationalClassId: input.operationalClassId,
    action: `${input.section}_unlocked`,
    actorUserId: input.actorUserId,
    actorRole: 'manager',
    fromStatus: before?.workflow_status,
    toStatus: profile.workflow_status,
    meta: await buildGradeProgressEventMeta(profile.id, 'manager'),
  });

  return profileToApi(profile, classCtx);
}

export async function managerReturnGrades(input: {
  req: AuthenticatedRequest;
  operationalClassId: string;
  section: 'supervisor' | 'workshop';
  comment: string;
  actorUserId: string;
  schoolOrgPath?: string;
}) {
  const comment = str(input.comment);
  if (!comment) throw new ClassGradeAccessError(400, 'ثبت توضیحات برای بازگشت الزامی است.');

  const classCtx = await loadOperationalClassGradeContext(input.operationalClassId);
  if (!classCtx) throw new ClassGradeAccessError(404, 'کلاس یافت نشد.');
  assertClassGradeAccess(classCtx, 'manager', input.actorUserId, input.schoolOrgPath);
  await ensureClassGradeProfile(input.operationalClassId, classCtx.school_org_path);

  const before = await findClassGradeProfileByOperationalClassId(input.operationalClassId);
  const fromStatus = before?.workflow_status ?? 'not_started';
  const expectedAfter =
    input.section === 'supervisor' ? ['supervisor_after_return'] : ['manager_review'];

  try {
    await submitGradeFlowDecision(input.req, input.operationalClassId, 'manager', 'RETURN', {
      section: input.section,
      comment,
      expectedNodes: expectedAfter,
    });
  } catch (err) {
    rethrowFlowError(err);
  }

  const profile = await findClassGradeProfileByOperationalClassId(input.operationalClassId);
  if (!profile) throw new ClassGradeAccessError(404, 'پروفایل نمره یافت نشد.');

  await appendClassGradeEvent({
    profileId: profile.id,
    operationalClassId: input.operationalClassId,
    action: `${input.section}_returned`,
    actorUserId: input.actorUserId,
    actorRole: 'manager',
    fromStatus,
    toStatus: profile.workflow_status,
    comment,
    meta: await buildGradeProgressEventMeta(profile.id, 'manager'),
  });

  return profileToApi(profile, classCtx);
}

export async function managerApproveGrades(input: {
  req: AuthenticatedRequest;
  operationalClassId: string;
  actorUserId: string;
  schoolOrgPath?: string;
  lines?: GradeDraftLine[];
}) {
  const classCtx = await loadOperationalClassGradeContext(input.operationalClassId);
  if (!classCtx) throw new ClassGradeAccessError(404, 'کلاس یافت نشد.');
  assertClassGradeAccess(classCtx, 'manager', input.actorUserId, input.schoolOrgPath);
  await ensureClassGradeProfile(input.operationalClassId, classCtx.school_org_path);

  if (input.lines?.length) {
    await persistGradeDataOnly({
      operationalClassId: input.operationalClassId,
      actorRole: 'manager',
      actorUserId: input.actorUserId,
      schoolOrgPath: input.schoolOrgPath,
      lines: input.lines,
    });
  }

  await runWithLockedClassGradeByOperationalClass(input.operationalClassId, async (client, raw) => {
    const profile = raw as ClassGradeProfileRow;
    if (profile.workflow_status === 'manager_approved') {
      throw new ClassGradeAccessError(409, 'نمره این کلاس قبلاً تأیید شده است.');
    }
    const gate = await assertAllStudentsCompleteForRole(profile.id, 'manager', client);
    if (!gate.ok) throw new ClassGradeAccessError(409, gate.message);
    return profile;
  });

  const before = await findClassGradeProfileByOperationalClassId(input.operationalClassId);
  const fromStatus = before?.workflow_status ?? 'not_started';

  try {
    await submitGradeFlowDecision(input.req, input.operationalClassId, 'manager', 'APPROVE', {
      expectedNodes: ['end_manager_approved'],
    });
  } catch (err) {
    rethrowFlowError(err);
  }

  const profile = await findClassGradeProfileByOperationalClassId(input.operationalClassId);
  if (!profile) throw new ClassGradeAccessError(404, 'پروفایل نمره یافت نشد.');

  await appendClassGradeEvent({
    profileId: profile.id,
    operationalClassId: input.operationalClassId,
    action: 'manager_approved',
    actorUserId: input.actorUserId,
    actorRole: 'manager',
    fromStatus,
    toStatus: profile.workflow_status,
    meta: await buildGradeProgressEventMeta(profile.id, 'manager'),
  });

  return profileToApi(profile, classCtx);
}

export { ClassGradeProfileConflictError };
