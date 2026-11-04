import { sendBaleMessengerMessage, sendShaadMessengerMessage } from '../integrations/baleMessenger.js';
import { query } from '../db/index.js';
import { parseSubjectId } from './flowRuntime.js';
import {
  devFallbackNotifyPhone,
  findCellphonesForPersonIds,
  findExpertPersonIds,
  resolveSchoolOrgPathForManager,
} from './entityContactLookup.js';
import { resolveLocationRegistrationRow } from './locationSubjectResolve.js';
import { isValidIranMobileDigits, normalizeIranMobileDigits } from './iranMobile.js';
import {
  loadInternshipBaleTemplatesFromDb,
  renderInternshipBaleTemplate,
  type InternshipBaleMessageTemplateKey,
} from './internshipBaleMessageTemplates.js';

export type InternshipNotificationKind =
  | 'region-assigned'
  | 'province-assigned'
  | 'hq-assigned'
  | 'rejected'
  | 'permit-issued'
  | 'no-permit-required'
  | 'return-to-school'
  | 'return-to-region'
  | 'return-to-province'
  | 'location-manager-assigned'
  | 'location-return-to-student'
  | 'location-approved';

type RecipientRole = 'manager' | 'region_expert' | 'province_expert' | 'hq' | 'student';

type NotificationPlanItem = {
  templateKey: InternshipBaleMessageTemplateKey;
  recipientRole: RecipientRole;
};

const NOTIFICATION_PLAN: Record<InternshipNotificationKind, NotificationPlanItem[]> = {
  'region-assigned': [
    { templateKey: 'MANAGER_SUBMITTED', recipientRole: 'manager' },
    { templateKey: 'REGION_TASK_ASSIGNED', recipientRole: 'region_expert' },
  ],
  'province-assigned': [{ templateKey: 'PROVINCE_TASK_ASSIGNED', recipientRole: 'province_expert' }],
  'hq-assigned': [{ templateKey: 'HQ_TASK_ASSIGNED', recipientRole: 'hq' }],
  rejected: [{ templateKey: 'REJECTED', recipientRole: 'manager' }],
  'permit-issued': [{ templateKey: 'PERMIT_ISSUED', recipientRole: 'manager' }],
  'no-permit-required': [{ templateKey: 'NO_PERMIT_REQUIRED', recipientRole: 'manager' }],
  'return-to-school': [{ templateKey: 'RETURNED_FOR_EDIT', recipientRole: 'manager' }],
  'return-to-region': [{ templateKey: 'RETURNED_TO_REGION', recipientRole: 'region_expert' }],
  'return-to-province': [{ templateKey: 'RETURNED_TO_PROVINCE', recipientRole: 'province_expert' }],
  'location-manager-assigned': [
    { templateKey: 'LOCATION_SUBMITTED_TO_MANAGER', recipientRole: 'manager' },
  ],
  'location-return-to-student': [
    { templateKey: 'LOCATION_RETURNED_TO_STUDENT', recipientRole: 'student' },
  ],
  'location-approved': [{ templateKey: 'LOCATION_APPROVED', recipientRole: 'student' }],
};

interface PermitRequestRow {
  instance_id: string;
  subject_id: string | null;
  case_id: string | null;
  item_id: string | null;
  manager_user_id: string | null;
  school: string | null;
  region: string | null;
  province: string | null;
  period_type: string | null;
  location_scope: string | null;
  tracking_code: string | null;
  form_data: Record<string, unknown>;
}

interface CaseRow {
  manager_id: string;
  manager_name: string;
  school: string;
  region: string;
  province: string;
  case_title: string;
}

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function courseLabel(periodType?: string | null, locationScope?: string | null): string {
  const pt = str(periodType);
  const ls = str(locationScope);
  const ptFa = pt === 'summer' ? 'تابستان' : pt === 'during_year' ? 'ضمن‌سال' : pt;
  const lsFa =
    ls === 'inside_school' ? 'داخل هنرستان' : ls === 'outside_school' ? 'خارج هنرستان' : ls;
  if (ptFa && lsFa) return `${ptFa} — ${lsFa}`;
  return ptFa || lsFa || 'کارآموزی';
}

function phoneFromFormData(formData: Record<string, unknown>): string {
  for (const key of ['managerMobilePhone', 'notifyMobilePhone', 'mobilePhone', 'managerPhone']) {
    const digits = normalizeIranMobileDigits(formData[key]);
    if (isValidIranMobileDigits(digits)) return digits;
  }
  return '';
}

async function loadPermitContext(
  subjectId: string | undefined,
  body: Record<string, unknown>,
): Promise<{
  permit: PermitRequestRow | null;
  caseRow: CaseRow | null;
  formData: Record<string, unknown>;
  subjectId: string;
}> {
  let sid = str(subjectId);
  if (!sid) {
    sid = str(body.subjectId);
  }
  if (!sid) {
    const caseId = str(body.caseId);
    const itemId = str(body.itemId);
    if (caseId && itemId) sid = `${caseId}::${itemId}`;
  }

  let permit: PermitRequestRow | null = null;
  if (sid) {
    const r = await query<PermitRequestRow>(
      `SELECT instance_id, subject_id, case_id, item_id, manager_user_id, school, region, province,
              period_type, location_scope, tracking_code, form_data
       FROM internship.permit_requests
       WHERE subject_id = $1
       ORDER BY updated_at DESC
       LIMIT 1`,
      [sid],
    );
    permit = r.rows[0] ?? null;
  }

  const parsed = sid ? parseSubjectId(sid) : null;
  const caseId = permit?.case_id || parsed?.caseId || str(body.caseId);
  let caseRow: CaseRow | null = null;
  if (caseId) {
    const cr = await query<CaseRow>(
      `SELECT manager_id, manager_name, school, region, province, case_title
       FROM internship.timing_permission_cases WHERE id = $1 LIMIT 1`,
      [caseId],
    );
    caseRow = cr.rows[0] ?? null;
  }

  const formData =
    (permit?.form_data && typeof permit.form_data === 'object' ? permit.form_data : null) ||
    (body && typeof body === 'object' ? body : {});

  return { permit, caseRow, formData, subjectId: sid };
}

async function loadLocationNotificationContext(
  registrationId: string | undefined,
  body: Record<string, unknown>,
) {
  const row = await resolveLocationRegistrationRow(registrationId, body);
  if (!row) return null;
  const fd =
    row.form_data && typeof row.form_data === 'object'
      ? (row.form_data as Record<string, unknown>)
      : {};
  return {
    row,
    formData: { ...fd, ...body, registrationId: row.id },
    registrationId: row.id,
    schoolOrgPath: str(row.school_org_path) || null,
  };
}

async function resolvePhones(
  recipientRole: RecipientRole,
  ctx: {
    permit: PermitRequestRow | null;
    caseRow: CaseRow | null;
    formData: Record<string, unknown>;
    schoolOrgPath: string | null;
    studentUserId?: string | null;
  },
): Promise<string[]> {
  const phones: string[] = [];
  const push = (p: string) => {
    if (p && !phones.includes(p)) phones.push(p);
  };

  if (recipientRole === 'manager') {
    push(phoneFromFormData(ctx.formData));
    const managerId = str(ctx.permit?.manager_user_id || ctx.caseRow?.manager_id);
    if (managerId) {
      for (const p of await findCellphonesForPersonIds([managerId])) push(p);
    }
  } else if (recipientRole === 'student') {
    push(phoneFromFormData(ctx.formData));
    const studentId = str(ctx.studentUserId);
    if (studentId) {
      for (const p of await findCellphonesForPersonIds([studentId])) push(p);
    }
  } else {
    const role = recipientRole;
    if (ctx.schoolOrgPath) {
      const expertIds = await findExpertPersonIds(role, ctx.schoolOrgPath);
      for (const p of await findCellphonesForPersonIds(expertIds)) push(p);
    }
  }

  if (!phones.length) {
    const fallback = devFallbackNotifyPhone();
    if (fallback) push(fallback);
  }
  return phones;
}

async function sendToPhones(phones: string[], message: string, meta: Record<string, unknown>): Promise<void> {
  if (!message.trim() || !phones.length) {
    console.warn('[internship] messenger notification skipped: no phone or empty message', meta);
    return;
  }
  for (const phone of phones) {
    for (const channel of [
      { name: 'Bale', send: sendBaleMessengerMessage },
      { name: 'Shaad', send: sendShaadMessengerMessage },
    ] as const) {
      try {
        const result = await channel.send({ phone, message });
        if (!result.attempted && result.skippedReason !== 'disabled') {
          console.warn(`[internship] ${channel.name} notification skipped:`, {
            ...meta,
            phone: phone.slice(0, 4) + '***',
            reason: result.skippedReason,
          });
        }
      } catch (err) {
        console.error(`[internship] ${channel.name} notification failed:`, {
          ...meta,
          phone: phone.slice(0, 4) + '***',
          error: err instanceof Error ? err.message : err,
        });
      }
    }
  }
}

export async function dispatchInternshipFlowNotification(
  kind: string,
  subjectId: string | undefined,
  body: Record<string, unknown>,
): Promise<{ previews: string[] }> {
  const plan = NOTIFICATION_PLAN[kind as InternshipNotificationKind];
  if (!plan?.length) {
    console.log(`[internship] notification kind without plan: ${kind}`);
    return { previews: [] };
  }

  const templates = await loadInternshipBaleTemplatesFromDb();
  const previews: string[] = [];

  const locationKinds = new Set([
    'location-manager-assigned',
    'location-return-to-student',
    'location-approved',
  ]);
  if (locationKinds.has(kind)) {
    const locCtx = await loadLocationNotificationContext(subjectId, body);
    if (!locCtx) {
      console.warn('[internship] location notification without registration context:', kind, subjectId);
      return { previews: [] };
    }
    const fd = locCtx.formData as Record<string, unknown>;
    const trackingCode =
      str(locCtx.row.tracking_code) ||
      str(fd.approvalCode) ||
      locCtx.registrationId;
    const templateCtx = {
      managerName: str(fd.managerName),
      schoolName: str(locCtx.row.school || fd.school),
      studentName: str(locCtx.row.student_name || fd.studentName),
      orgName: str(locCtx.row.org_name || fd.orgName),
      caseTitle: 'ثبت محل کارورزی',
      trackingCode,
      courseLabel: 'محل کارورزی',
    };
    const managerId = str(locCtx.row.manager_decision_by);
    const schoolOrgPath =
      locCtx.schoolOrgPath || (managerId ? await resolveSchoolOrgPathForManager(managerId) : null);

    for (const item of plan) {
      const message = renderInternshipBaleTemplate(item.templateKey, templates, templateCtx);
      if (message) previews.push(message);
      const phones = await resolvePhones(item.recipientRole, {
        permit: null,
        caseRow: null,
        formData: fd,
        schoolOrgPath,
        studentUserId: locCtx.row.student_user_id,
      });
      await sendToPhones(phones, message, {
        kind,
        templateKey: item.templateKey,
        recipientRole: item.recipientRole,
        subjectId: locCtx.registrationId,
        instanceId: locCtx.row.flow_instance_id,
      });
    }
    return { previews };
  }

  const ctx = await loadPermitContext(subjectId, body);
  const managerId = str(ctx.permit?.manager_user_id || ctx.caseRow?.manager_id);
  const schoolOrgPath = managerId ? await resolveSchoolOrgPathForManager(managerId) : null;

  const trackingCode =
    str(ctx.permit?.tracking_code) ||
    str(ctx.formData.trackingCode) ||
    str(ctx.formData.permitNumber) ||
    ctx.subjectId;
  const templateCtx = {
    managerName: str(ctx.caseRow?.manager_name || ctx.formData.managerName),
    schoolName: str(ctx.permit?.school || ctx.caseRow?.school || ctx.formData.school),
    caseTitle: str(ctx.formData.caseTitle || ctx.caseRow?.case_title),
    trackingCode,
    courseLabel: courseLabel(
      ctx.permit?.period_type || str(ctx.formData.periodType),
      ctx.permit?.location_scope || str(ctx.formData.locationScope),
    ),
  };

  for (const item of plan) {
    const message = renderInternshipBaleTemplate(item.templateKey, templates, templateCtx);
    if (message) previews.push(message);
    const phones = await resolvePhones(item.recipientRole, { ...ctx, schoolOrgPath });
    await sendToPhones(phones, message, {
      kind,
      templateKey: item.templateKey,
      recipientRole: item.recipientRole,
      subjectId: ctx.subjectId,
      instanceId: ctx.permit?.instance_id,
    });
  }
  return { previews };
}

export function dispatchInternshipFlowNotificationInBackground(
  kind: string,
  subjectId: string | undefined,
  body: Record<string, unknown>,
): void {
  setImmediate(() => {
    void dispatchInternshipFlowNotification(kind, subjectId, body).catch((err) => {
      console.error('[internship] flow notification background task failed:', {
        kind,
        subjectId,
        error: err instanceof Error ? err.message : err,
      });
    });
  });
}
