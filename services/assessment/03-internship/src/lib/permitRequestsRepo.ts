/**
 * آینهٔ بیزینسیِ هر instance فلو در DB مختص internship (internship.permit_requests).
 * هم‌تراز با student_pre_registration.parent_cases:
 *   - یک ردیف به‌ازای هر instance (کلید instance_id)
 *   - form_data به‌عنوان آینهٔ context فلو
 *   - ستون‌های تصمیمِ هر مرحله (region/province/hq) + tracking_code
 *   - جدول رویدادها برای هر انتقال (permit_request_events)
 */
import { query } from '../db/index.js';
import type { StageRole } from './workflow.js';

export interface UpsertPermitRequestInput {
  instanceId: string;
  flowKey: string;
  flowVersion?: number;
  subjectType?: string;
  subjectId?: string;
  caseId?: string;
  itemId?: string;
  managerUserId?: string;
  school?: string;
  region?: string;
  province?: string;
  periodType?: string;
  locationScope?: string;
  courseRoute?: string;
  status?: string;
  currentNode?: string;
  formData?: Record<string, unknown>;
  submitted?: boolean;
  trackingCode?: string | null;
  issuedAt?: string | null;
}

/** درج/به‌روزرسانی ردیف per-instance (ON CONFLICT instance_id) — هم‌تراز با upsert پیش‌ثبت‌نام */
export async function upsertPermitRequest(input: UpsertPermitRequestInput): Promise<void> {
  await query(
    `INSERT INTO internship.permit_requests (
       instance_id, flow_key, flow_version, subject_type, subject_id, case_id, item_id,
       manager_user_id, school, region, province, period_type, location_scope, course_route,
       status, current_node, form_data, submitted_at, tracking_code, issued_at, created_at, updated_at
     ) VALUES (
       $1,$2,$3,$4,$5,$6,$7,
       $8,$9,$10,$11,$12,$13,$14,
       $15,$16,$17::jsonb, ${input.submitted ? 'NOW()' : 'NULL'}, $18, $19, NOW(), NOW()
     )
     ON CONFLICT (instance_id) DO UPDATE SET
       flow_key = EXCLUDED.flow_key,
       flow_version = COALESCE(EXCLUDED.flow_version, internship.permit_requests.flow_version),
       subject_type = COALESCE(EXCLUDED.subject_type, internship.permit_requests.subject_type),
       subject_id = COALESCE(EXCLUDED.subject_id, internship.permit_requests.subject_id),
       case_id = COALESCE(EXCLUDED.case_id, internship.permit_requests.case_id),
       item_id = COALESCE(EXCLUDED.item_id, internship.permit_requests.item_id),
       manager_user_id = COALESCE(EXCLUDED.manager_user_id, internship.permit_requests.manager_user_id),
       school = COALESCE(NULLIF(EXCLUDED.school, ''), internship.permit_requests.school),
       region = COALESCE(NULLIF(EXCLUDED.region, ''), internship.permit_requests.region),
       province = COALESCE(NULLIF(EXCLUDED.province, ''), internship.permit_requests.province),
       period_type = COALESCE(EXCLUDED.period_type, internship.permit_requests.period_type),
       location_scope = COALESCE(EXCLUDED.location_scope, internship.permit_requests.location_scope),
       course_route = COALESCE(EXCLUDED.course_route, internship.permit_requests.course_route),
       status = EXCLUDED.status,
       current_node = EXCLUDED.current_node,
       form_data = EXCLUDED.form_data,
       submitted_at = COALESCE(internship.permit_requests.submitted_at, ${input.submitted ? 'NOW()' : 'NULL'}),
       tracking_code = COALESCE(internship.permit_requests.tracking_code, EXCLUDED.tracking_code),
       issued_at = COALESCE(internship.permit_requests.issued_at, EXCLUDED.issued_at),
       updated_at = NOW()`,
    [
      input.instanceId,
      input.flowKey,
      input.flowVersion ?? null,
      input.subjectType ?? null,
      input.subjectId ?? null,
      input.caseId ?? null,
      input.itemId ?? null,
      input.managerUserId ?? null,
      input.school ?? '',
      input.region ?? '',
      input.province ?? '',
      input.periodType ?? null,
      input.locationScope ?? null,
      input.courseRoute ?? null,
      input.status ?? 'IN_PROGRESS',
      input.currentNode ?? null,
      JSON.stringify(input.formData ?? {}),
      input.trackingCode ?? null,
      input.issuedAt ?? null,
    ],
  );
}

const STAGE_COLUMN: Record<StageRole, string> = {
  region: 'region',
  province: 'province',
  hq: 'hq',
};

/** ثبت تصمیم یک مرحله روی ردیف per-instance — هم‌تراز با UPDATE ستون‌های shahed_* پیش‌ثبت‌نام */
export async function applyStageDecision(input: {
  instanceId: string;
  stage: StageRole;
  decision: string;
  comment?: string;
  reviewerUserId?: string;
  status: string;
  currentNode: string;
  trackingCode?: string | null;
  issuedAt?: string | null;
}): Promise<void> {
  const c = STAGE_COLUMN[input.stage];
  await query(
    `UPDATE internship.permit_requests SET
       ${c}_decision = $2,
       ${c}_comment = $3,
       ${c}_reviewer_user_id = $4,
       ${c}_decided_at = NOW(),
       status = $5,
       current_node = $6,
       tracking_code = COALESCE(internship.permit_requests.tracking_code, $7),
       issued_at = COALESCE(internship.permit_requests.issued_at, $8),
       updated_at = NOW()
     WHERE instance_id = $1`,
    [
      input.instanceId,
      input.decision,
      input.comment ?? null,
      input.reviewerUserId ?? null,
      input.status,
      input.currentNode,
      input.trackingCode ?? null,
      input.issuedAt ?? null,
    ],
  );
}

/** لاگ رویداد انتقال — هم‌تراز با parent_case_events */
export async function recordPermitEvent(input: {
  instanceId: string;
  eventType: string;
  fromNode?: string | null;
  toNode?: string | null;
  actorUserId?: string;
  actorRole?: string;
  comment?: string;
  meta?: Record<string, unknown>;
}): Promise<void> {
  await query(
    `INSERT INTO internship.permit_request_events
       (instance_id, event_type, from_node, to_node, actor_user_id, actor_role, comment, meta)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)`,
    [
      input.instanceId,
      input.eventType,
      input.fromNode ?? null,
      input.toNode ?? null,
      input.actorUserId ?? null,
      input.actorRole ?? null,
      input.comment ?? null,
      JSON.stringify(input.meta ?? {}),
    ],
  );
}
