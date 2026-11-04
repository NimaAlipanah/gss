/**
 * ارکستراسیون flow-runtime برای ثبت محل کارورزی — هم‌تراز timingPermissions + prereg FlowWizard.
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  LOCATION_REGISTRATION_FLOW_KEY,
  LOCATION_REGISTRATION_SUBJECT_TYPE,
  locationSubjectIdForStudent,
  normalizeLocationFlowEntryActor,
  type LocationFlowEntryActor,
} from './locationFlowKeys.js';
import {
  cancelFlowInstance,
  ensureHumanTask,
  getInstance,
  pump,
  saveFlowDraft,
  startFlowInstance,
  submitForm,
  type InstanceView,
} from './flowRuntime.js';
import {
  findById,
  clearLocationFlowInstance,
  updateLocationFlowMirror,
  type LocationRegistrationRow,
} from './locationRegistrationsRepo.js';
import { appendLocationRegistrationEvent } from './locationRegistrationEventsRepo.js';
import { provincePathFromOrgPath, regionPathFromOrgPath } from './orgPath.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function locationFormMirror(
  row: LocationRegistrationRow,
  formData: Record<string, unknown>,
): Record<string, unknown> {
  return {
    ...formData,
    registrationId: row.id,
    studentUserId: row.student_user_id,
    studentName: row.student_name,
    schoolOrgPath: row.school_org_path,
    school: row.school,
    province: row.province,
    region: row.region,
    orgName: row.org_name,
    orgType: row.org_type,
    status: row.status,
    assignedByManager: row.assigned_by_manager,
  };
}

export async function syncLocationFlowMirrorFromView(
  registrationId: string,
  view: InstanceView | null,
): Promise<void> {
  if (!view) return;
  await updateLocationFlowMirror(registrationId, {
    flowKey: LOCATION_REGISTRATION_FLOW_KEY,
    flowInstanceId: view.instance.id,
    currentNode: view.instance.currentNode,
  });
}

/** فقط instance فعال با spec معتبر قابل ادامه است — CANCELLED/COMPLETED دوباره استفاده نمی‌شود. */
function canReuseLocationFlowInstance(view: InstanceView | null): boolean {
  if (!view) return false;
  if (view.instance.status !== 'ACTIVE') return false;
  const node = str(view.instance.currentNode);
  if (!node || node === 'CANCELLED') return false;
  if (view.currentNodeInfo == null) return false;
  return true;
}

async function detachLocationFlowInstance(
  req: AuthenticatedRequest,
  registrationId: string,
  instanceId: string,
  view: InstanceView | null,
): Promise<void> {
  if (view?.instance.status === 'ACTIVE') {
    await cancelFlowInstance(req, instanceId, { reason: 'بازنشانی پیوند ثبت محل کارورزی' });
  }
  await clearLocationFlowInstance(registrationId);
}

export async function ensureLocationFlowInstance(
  req: AuthenticatedRequest,
  row: LocationRegistrationRow,
  formData: Record<string, unknown>,
  entryActor: LocationFlowEntryActor | 'MANAGER' = 'STUDENT',
): Promise<{ instanceId: string | null; error?: string; code?: string }> {
  const existing = str(row.flow_instance_id);
  if (existing) {
    const existingView = await getInstance(req, existing);
    if (canReuseLocationFlowInstance(existingView)) {
      return { instanceId: existing };
    }
    await detachLocationFlowInstance(req, row.id, existing, existingView);
  }

  const normalizedEntry = normalizeLocationFlowEntryActor(entryActor, row.assigned_by_manager);
  const subjectId = locationSubjectIdForStudent(row.student_user_id);
  const orgPath = str(row.school_org_path);
  const defaultNode =
    normalizedEntry === 'MANAGER_NO_LOCATION'
      ? 'manager_list_students_without_location'
      : normalizedEntry === 'MANAGER_GUEST'
        ? 'manager_register_guest_student'
        : 'student_location_wizard';
  const started = await startFlowInstance(req, LOCATION_REGISTRATION_FLOW_KEY, LOCATION_REGISTRATION_SUBJECT_TYPE, {
    subjectId,
    orgId: orgPath || undefined,
    regionId: orgPath ? regionPathFromOrgPath(orgPath) ?? undefined : undefined,
    districtId: orgPath ? provincePathFromOrgPath(orgPath) ?? undefined : undefined,
    userRole: normalizedEntry.startsWith('MANAGER') ? 'MANAGER' : 'STUDENT',
    initialData: {
      ...locationFormMirror(row, formData),
      entryActor: normalizedEntry,
      registrationId: row.id,
    },
  });

  if (started.code === 'FLOW_RUNTIME_UNAVAILABLE') {
    return { instanceId: null, error: started.error, code: started.code };
  }

  const instanceId = str(started.instanceId || started.existingInstanceId);
  if (!instanceId) {
    return { instanceId: null, error: started.error || 'شروع گردش‌کار ناموفق بود' };
  }

  await updateLocationFlowMirror(row.id, {
    flowKey: LOCATION_REGISTRATION_FLOW_KEY,
    flowInstanceId: instanceId,
    currentNode: started.currentNode ?? defaultNode,
  });
  return { instanceId };
}

/**
 * شروع/ادامهٔ instance فلو در ویزارد — هم‌تراز پیش‌ثبت‌نام:
 * pump تا نود فرم هنرجو، save-draft، ensureHumanTask (task_instances).
 */
export async function bootstrapLocationFlowWorkspace(
  req: AuthenticatedRequest,
  row: LocationRegistrationRow,
  formData: Record<string, unknown>,
  entryActor: LocationFlowEntryActor | 'MANAGER' = 'STUDENT',
  options?: { skipFlowDraftSave?: boolean },
): Promise<{ instanceId: string | null; error?: string; code?: string }> {
  const hadFlowInstance = !!str(row.flow_instance_id);
  const flowStart = await ensureLocationFlowInstance(req, row, formData, entryActor);
  if (flowStart.code === 'FLOW_RUNTIME_UNAVAILABLE') {
    return flowStart;
  }
  const instanceId = str(flowStart.instanceId);
  if (!instanceId) {
    return { instanceId: null, error: flowStart.error || 'شروع گردش‌کار ناموفق بود' };
  }

  await pump(req, instanceId);

  if (!options?.skipFlowDraftSave) {
    const mirrored = locationFormMirror(row, formData);
    const draftSave = await saveFlowDraft(req, instanceId, mirrored);
    if (!draftSave.ok) {
      return { instanceId, error: draftSave.error || 'ذخیره پیش‌نویس گردش‌کار ناموفق بود' };
    }
  }

  await ensureHumanTask(req, instanceId);
  const view = await getInstance(req, instanceId);
  await syncLocationFlowMirrorFromView(row.id, view);

  if (!hadFlowInstance) {
    const actorRole = entryActor.startsWith('MANAGER') ? 'manager' : 'student';
    await appendLocationRegistrationEvent({
      registrationId: row.id,
      action: 'flow_started',
      actorUserId: str(req.user?.id) || row.student_user_id,
      actorRole,
      fromStatus: null,
      toStatus: row.status,
      comment: '',
    });
  }

  return { instanceId };
}

export async function driveStudentLocationSubmission(
  req: AuthenticatedRequest,
  instanceId: string,
  row: LocationRegistrationRow,
  formData: Record<string, unknown>,
): Promise<InstanceView | null> {
  let view = await getInstance(req, instanceId);
  if (!view) return null;

  if (!canReuseLocationFlowInstance(view)) {
    await detachLocationFlowInstance(req, row.id, instanceId, view);
    const restarted = await ensureLocationFlowInstance(req, row, formData, 'STUDENT');
    if (!restarted.instanceId) return null;
    return driveStudentLocationSubmission(req, restarted.instanceId, row, formData);
  }

  view = (await pump(req, instanceId)) ?? view;

  const node = view.instance.currentNode;
  const studentNodes = new Set(['student_location_wizard', 'student_edit_after_return']);
  if (studentNodes.has(node)) {
    const decision = node === 'student_edit_after_return' ? 'RESUBMIT' : 'SUBMIT';
    const r = await submitForm(req, instanceId, {
      decision,
      formData: locationFormMirror(row, formData),
    });
    if (!r.ok) return await getInstance(req, instanceId);
    view = (await pump(req, instanceId)) ?? view;
  }

  await ensureHumanTask(req, instanceId);
  view = (await getInstance(req, instanceId)) ?? view;
  await syncLocationFlowMirrorFromView(row.id, view);
  return view;
}

export type ManagerLocationFlowDecision = 'APPROVE_STANDARD' | 'APPROVE_INSIDE' | 'RETURN';

export function resolveManagerLocationFlowDecision(
  status: 'approved' | 'returned' | 'rejected',
  decisionMode: 'standard' | 'inside_school_classify',
): ManagerLocationFlowDecision | null {
  if (status === 'returned') return 'RETURN';
  if (status === 'approved') {
    return decisionMode === 'inside_school_classify' ? 'APPROVE_INSIDE' : 'APPROVE_STANDARD';
  }
  return null;
}

export async function driveManagerLocationDecision(
  req: AuthenticatedRequest,
  instanceId: string,
  registrationId: string,
  decision: ManagerLocationFlowDecision,
  formData: Record<string, unknown>,
  comment?: string,
): Promise<InstanceView | null> {
  let view = await getInstance(req, instanceId);
  if (!view) return null;

  if (!canReuseLocationFlowInstance(view)) {
    await detachLocationFlowInstance(req, registrationId, instanceId, view);
    return null;
  }

  view = (await pump(req, instanceId)) ?? view;

  if (view.instance.currentNode === 'manager_group_review') {
    const r = await submitForm(req, instanceId, {
      decision,
      comment,
      formData,
    });
    if (!r.ok) return await getInstance(req, instanceId);
    view = (await pump(req, instanceId)) ?? view;
  }

  view = (await getInstance(req, instanceId)) ?? view;
  await syncLocationFlowMirrorFromView(registrationId, view);
  return view;
}

/**
 * مسیر تعیین محل توسط مدیر (فاقد محل):
 * manager_list_students_without_location → manager_assign_location_form1 → end_manager_assigned_approved
 *
 * پس از assign در DB باید همین دو نود فرم را submit کنیم؛ در غیر این صورت نمونه در فلو مانیتور
 * روی لیست هنرجویان بدون محل و وضعیت «در حال انجام» می‌ماند.
 */
export async function driveManagerLocationAssignment(
  req: AuthenticatedRequest,
  instanceId: string,
  row: LocationRegistrationRow,
  formData: Record<string, unknown>,
): Promise<InstanceView | null> {
  let view = await getInstance(req, instanceId);
  if (!view) return null;

  if (!canReuseLocationFlowInstance(view)) {
    await detachLocationFlowInstance(req, row.id, instanceId, view);
    return null;
  }

  view = (await pump(req, instanceId)) ?? view;

  const assignFormNodes = new Set([
    'manager_list_students_without_location',
    'manager_assign_location_form1',
  ]);
  const mirrored = locationFormMirror(row, formData);

  for (let step = 0; step < 4; step += 1) {
    if (!view || view.instance.status !== 'ACTIVE') break;
    const node = str(view.instance.currentNode);
    if (node === 'end_manager_assigned_approved') break;
    if (!assignFormNodes.has(node)) break;

    const r = await submitForm(req, instanceId, { formData: mirrored });
    if (!r.ok) {
      view = (await getInstance(req, instanceId)) ?? view;
      await syncLocationFlowMirrorFromView(row.id, view);
      return view;
    }
    view = (await pump(req, instanceId)) ?? (await getInstance(req, instanceId)) ?? view;
  }

  view = (await getInstance(req, instanceId)) ?? view;
  await syncLocationFlowMirrorFromView(row.id, view);
  return view;
}

export async function cancelLocationFlowInstance(
  req: AuthenticatedRequest,
  instanceId: string,
): Promise<void> {
  try {
    await cancelFlowInstance(req, instanceId, { reason: 'لغو ثبت محل کارورزی' });
  } catch {
    /* بهترین تلاش */
  }
}

export async function reloadLocationRow(id: string): Promise<LocationRegistrationRow | null> {
  return findById(id);
}
