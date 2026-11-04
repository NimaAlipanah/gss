import type { AuthenticatedRequest } from '../middleware/auth.js';
import { flowInternalFetch } from './hqInternshipReset.js';
import {
  courseStaffEventActionFa,
  listCourseStaffAssignmentEvents,
  type CourseStaffAssignmentEventRow,
} from './courseStaffAssignmentEventsRepo.js';
import {
  findProfileByFlowInstanceId,
  findProfileById,
  type CourseStaffAssignmentProfileRow,
} from './courseStaffAssignmentProfileRepo.js';
import { STAFF_ASSIGNMENT_FLOW_KEY } from './staffAssignmentFlowKeys.js';
import { faMonitoringFlowAction } from './monitoringFlowPresentation.js';
import {
  normalizeFlowOrchestratorInstant,
  normalizeInternshipInstant,
} from './internshipTehranTime.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type CourseStaffTimelineEvent = {
  id: string;
  action: string;
  actionFa: string;
  actorUserId: string | null;
  actorRole: string;
  fromStatus: string | null;
  toStatus: string | null;
  comment: string;
  createdAt: string | null;
  meta?: Record<string, unknown>;
};

export type CourseStaffTimeline = {
  profileId: string;
  flowKey: string | null;
  flowInstanceId: string | null;
  currentNode: string | null;
  status: string;
  source: 'db' | 'flow_internal' | 'domain_events' | 'merged';
  summary: Record<string, unknown>;
  events: CourseStaffTimelineEvent[];
};

function mapFlowActionToDomain(action: string): string {
  const a = str(action).toUpperCase().replace(/-/g, '_');
  if (a === 'START') return 'flow_started';
  if (a.includes('SUBMIT')) return 'submitted_to_region';
  if (a === 'AUTO_ADVANCE' || a === 'ADVANCE') return 'flow_step';
  if (a === 'CANCEL') return 'region_rejected';
  if (a === 'SAVE_DRAFT') return 'draft_saved';
  if (a === 'REGION_APPROVE') return 'region_approved';
  if (a === 'REGION_REJECT') return 'region_rejected';
  return 'flow_step';
}

function domainEventToDto(e: CourseStaffAssignmentEventRow): CourseStaffTimelineEvent {
  return {
    id: e.id,
    action: e.action,
    actionFa: courseStaffEventActionFa(e.action),
    actorUserId: e.actor_user_id,
    actorRole: e.actor_role,
    fromStatus: e.from_status,
    toStatus: e.to_status,
    comment: str(e.comment),
    createdAt: normalizeInternshipInstant(e.created_at),
    meta:
      e.meta && typeof e.meta === 'object' ? (e.meta as Record<string, unknown>) : undefined,
  };
}

function flowHistoryToDto(
  history: Array<Record<string, unknown>>,
  startIndex: number,
): CourseStaffTimelineEvent[] {
  return history.map((h, idx) => {
    const action = mapFlowActionToDomain(str(h.action));
    return {
      id: str(h.id) || `flow-${startIndex + idx}`,
      action,
      actionFa: faMonitoringFlowAction(str(h.action)),
      actorUserId: str(h.actorId) || null,
      actorRole: str(h.actorRole) || 'system',
      fromStatus: str(h.fromNode) || null,
      toStatus: str(h.toNode) || null,
      comment: '',
      createdAt: normalizeFlowOrchestratorInstant(
        (h.createdAt as string | undefined) ?? (h.created_at as string | undefined),
      ),
    };
  });
}

function mergeTimelineEvents(
  domain: CourseStaffTimelineEvent[],
  flow: CourseStaffTimelineEvent[],
): CourseStaffTimelineEvent[] {
  if (!flow.length) return domain;
  if (!domain.length) return flow;
  const businessActions = new Set([
    'draft_saved',
    'wizard_step_saved',
    'admin_draft_saved',
    'submitted_to_region',
    'region_approved',
    'region_rejected',
    'submitted_to_hrm',
    'hrm_approved',
    'hrm_rejected',
  ]);
  const hasBusiness = domain.some((e) => businessActions.has(str(e.action).toLowerCase()));
  if (!hasBusiness && domain.some((e) => str(e.action).toLowerCase() === 'flow_started')) {
    return [...domain, ...flow.filter((f) => str(f.action).toLowerCase() !== 'flow_started')];
  }
  return domain.length >= flow.length ? domain : [...domain, ...flow];
}

function buildTimelineSummary(row: CourseStaffAssignmentProfileRow): Record<string, unknown> {
  const fd =
    row.form_data && typeof row.form_data === 'object'
      ? (row.form_data as Record<string, unknown>)
      : {};
  const wizardStep = typeof fd.wizardStep === 'number' ? fd.wizardStep : undefined;
  return {
    coursePermissionId: row.course_permission_id,
    school: row.school,
    schoolOrgPath: row.school_org_path,
    workflowStatus: row.workflow_status,
    flowBusinessState: row.flow_business_state,
    regionStatus: row.region_status,
    hrmStatus: row.hrm_status,
    hourCapTotal: row.hour_cap_total,
    hourCapAllocated: row.hour_cap_allocated,
    trackingCode: row.tracking_code,
    wizardStep,
    formData: fd,
    academicYear: row.academic_year,
  };
}

export async function resolveCourseStaffTimeline(
  row: CourseStaffAssignmentProfileRow,
  _req?: AuthenticatedRequest,
): Promise<CourseStaffTimeline> {
  const domainRows = await listCourseStaffAssignmentEvents(row.id);
  const domainEvents = domainRows.map(domainEventToDto);

  const flowKey = str(row.flow_key) || STAFF_ASSIGNMENT_FLOW_KEY;
  const flowInstanceId = str(row.flow_instance_id) || null;
  const summary = buildTimelineSummary(row);

  if (!flowInstanceId) {
    return {
      profileId: row.id,
      flowKey,
      flowInstanceId,
      currentNode: row.current_node,
      status: row.workflow_status,
      source: domainEvents.length ? 'domain_events' : 'db',
      summary,
      events: domainEvents,
    };
  }

  try {
    const { ok, status, json } = await flowInternalFetch<{
      ok?: boolean;
      data?: {
        currentNode?: string;
        history?: Array<Record<string, unknown>>;
      };
    }>(`/instances/${encodeURIComponent(flowInstanceId)}/timeline`);
    if (ok && status === 200 && json && typeof json === 'object' && (json as { ok?: boolean }).ok) {
      const d = (json as { data?: Record<string, unknown> }).data;
      const history = d?.history;
      if (Array.isArray(history) && history.length > 0) {
        const flowEvents = flowHistoryToDto(history, domainEvents.length);
        const merged = mergeTimelineEvents(domainEvents, flowEvents);
        return {
          profileId: row.id,
          flowKey,
          flowInstanceId,
          currentNode: str(d?.currentNode) || row.current_node,
          status: row.workflow_status,
          source: merged.length > domainEvents.length ? 'merged' : 'flow_internal',
          summary,
          events: merged.length ? merged : flowEvents,
        };
      }
    }
  } catch {
    /* fallback به رویدادهای دامنه */
  }

  return {
    profileId: row.id,
    flowKey,
    flowInstanceId,
    currentNode: row.current_node,
    status: row.workflow_status,
    source: domainEvents.length ? 'domain_events' : 'db',
    summary,
    events: domainEvents,
  };
}

export async function resolveCourseStaffTimelineById(
  profileId: string,
  req?: AuthenticatedRequest,
): Promise<CourseStaffTimeline | null> {
  const row = await findProfileById(profileId);
  if (!row) return null;
  return resolveCourseStaffTimeline(row, req);
}

export { findProfileByFlowInstanceId };
