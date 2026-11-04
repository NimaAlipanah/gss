import type { AuthenticatedRequest } from '../middleware/auth.js';
import { flowInternalFetch } from './hqInternshipReset.js';
import {
  listOperationalClassEvents,
  operationalClassEventActionFa,
  operationalClassStatusFa,
  type OperationalClassEventRow,
} from './operationalClassEventsRepo.js';
import {
  findOperationalClassById,
  type OperationalClassRow,
} from './operationalClassesRepo.js';
import { CLASSIFICATION_FLOW_KEY } from './classificationFlowKeys.js';
import {
  normalizeFlowOrchestratorInstant,
  normalizeInternshipInstant,
} from './internshipTehranTime.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type OperationalClassTimelineEvent = {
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

export type OperationalClassTimeline = {
  operationalClassId: string;
  flowKey: string | null;
  flowInstanceId: string | null;
  currentNode: string | null;
  status: string;
  source: 'db' | 'flow_internal' | 'domain_events' | 'merged';
  summary: Record<string, unknown>;
  events: OperationalClassTimelineEvent[];
};

function mapFlowActionToDomain(action: string): string {
  const a = str(action).toUpperCase().replace(/-/g, '_');
  if (a === 'START') return 'flow_started';
  if (a.includes('SUBMIT')) return 'submitted';
  if (a === 'AUTO_ADVANCE' || a === 'ADVANCE') return 'flow_step';
  if (a === 'CANCEL') return 'rejected';
  if (a === 'SAVE_DRAFT') return 'draft_saved';
  if (a === 'CREATE_CLASS') return 'updated';
  if (a === 'FINISH_CLASSIFICATION') return 'classification_complete';
  return 'flow_step';
}

function domainEventToDto(e: OperationalClassEventRow): OperationalClassTimelineEvent {
  return {
    id: e.id,
    action: e.action,
    actionFa: operationalClassEventActionFa(e.action),
    actorUserId: e.actor_user_id,
    actorRole: e.actor_role,
    fromStatus: operationalClassStatusFa(e.from_status || '') || e.from_status,
    toStatus: operationalClassStatusFa(e.to_status || '') || e.to_status,
    comment: str(e.comment),
    createdAt: normalizeInternshipInstant(e.created_at),
    meta: e.meta && typeof e.meta === 'object' ? e.meta : {},
  };
}

function flowHistoryToDto(
  history: Array<Record<string, unknown>>,
  startIndex: number,
): OperationalClassTimelineEvent[] {
  return history.map((h, idx) => {
    const action = mapFlowActionToDomain(str(h.action));
    const fromNode = str(h.fromNode);
    const toNode = str(h.toNode);
    return {
      id: str(h.id) || `flow-${startIndex + idx}`,
      action,
      actionFa: operationalClassEventActionFa(action),
      actorUserId: str(h.actorId) || null,
      actorRole: str(h.actorRole) || 'system',
      fromStatus: operationalClassStatusFa(fromNode) || fromNode || null,
      toStatus: operationalClassStatusFa(toNode) || toNode || null,
      comment: '',
      createdAt: normalizeFlowOrchestratorInstant(
        (h.createdAt as string | undefined) ?? (h.created_at as string | undefined),
      ),
      meta: { fromNode, toNode, flowAction: str(h.action) },
    };
  });
}

function compareEventsAsc(a: OperationalClassTimelineEvent, b: OperationalClassTimelineEvent): number {
  const ta = Date.parse(str(a.createdAt)) || 0;
  const tb = Date.parse(str(b.createdAt)) || 0;
  if (ta !== tb) return ta - tb;
  return str(a.id).localeCompare(str(b.id));
}

const BUSINESS_TIMELINE_ACTIONS = new Set([
  'draft_saved',
  'wizard_step_saved',
  'classification_complete',
  'updated',
  'archived',
]);

function mergeTimelineEvents(
  domain: OperationalClassTimelineEvent[],
  flow: OperationalClassTimelineEvent[],
): OperationalClassTimelineEvent[] {
  if (!flow.length) return domain;
  if (!domain.length) return flow;

  const hasBusiness = domain.some((e) => BUSINESS_TIMELINE_ACTIONS.has(str(e.action).toLowerCase()));
  if (hasBusiness) {
    // operational_class_events منبع حقیقت است؛ history فلو همان transitionها را تکرار می‌کند.
    return [...domain].sort(compareEventsAsc);
  }

  const domainHasStart = domain.some((e) => str(e.action).toLowerCase() === 'flow_started');
  return [
    ...domain,
    ...flow.filter((f) => !(domainHasStart && str(f.action).toLowerCase() === 'flow_started')),
  ].sort(compareEventsAsc);
}

function buildTimelineSummary(row: OperationalClassRow): Record<string, unknown> {
  const fd =
    row.form_data && typeof row.form_data === 'object'
      ? (row.form_data as Record<string, unknown>)
      : {};
  const wizardStep = typeof fd.wizardStep === 'number' ? fd.wizardStep : undefined;
  return {
    className: row.class_name,
    coursePermissionId: row.course_permission_id,
    grade: row.grade,
    major: row.major,
    studentCount: Array.isArray(row.student_ids) ? row.student_ids.length : 0,
    classificationComplete: row.classification_complete,
    classStaffStatus: row.class_staff_status,
    staffAssignmentStatus: row.class_staff_status,
    flowBusinessState: row.flow_business_state,
    school: row.school,
    schoolOrgPath: row.school_org_path,
    trackingCode: row.tracking_code,
    wizardStep,
    formData: fd,
    academicYear: row.academic_year,
    periodType: row.period_type,
    locationScope: row.location_scope,
  };
}

export async function resolveOperationalClassTimeline(
  row: OperationalClassRow,
  _req?: AuthenticatedRequest,
): Promise<OperationalClassTimeline> {
  const domainRows = await listOperationalClassEvents(row.id);
  const domainEvents = domainRows.map(domainEventToDto);

  const flowKey = str(row.flow_key) || CLASSIFICATION_FLOW_KEY;
  const flowInstanceId = str(row.flow_instance_id) || null;
  const summary = buildTimelineSummary(row);

  if (!flowInstanceId) {
    return {
      operationalClassId: row.id,
      flowKey,
      flowInstanceId,
      currentNode: row.current_node,
      status: row.status,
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
          operationalClassId: row.id,
          flowKey,
          flowInstanceId,
          currentNode: str(d?.currentNode) || row.current_node,
          status: row.status,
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
    operationalClassId: row.id,
    flowKey,
    flowInstanceId,
    currentNode: row.current_node,
    status: row.status,
    source: domainEvents.length ? 'domain_events' : 'db',
    summary,
    events: domainEvents,
  };
}

export async function resolveOperationalClassTimelineById(
  id: string,
  req?: AuthenticatedRequest,
): Promise<OperationalClassTimeline | null> {
  const row = await findOperationalClassById(id);
  if (!row) return null;
  return resolveOperationalClassTimeline(row, req);
}

export async function findOperationalClassByFlowInstanceId(
  flowInstanceId: string,
): Promise<OperationalClassRow | null> {
  const id = str(flowInstanceId);
  if (!id) return null;
  const { query } = await import('../db/index.js');
  const r = await query<{ id: string }>(
    `SELECT id FROM internship.operational_classes WHERE flow_instance_id = $1 LIMIT 1`,
    [id],
  );
  const operationalClassId = r.rows[0]?.id;
  if (!operationalClassId) return null;
  return findOperationalClassById(operationalClassId);
}
