import type { AuthenticatedRequest } from '../middleware/auth.js';
import { flowInternalFetch } from './hqInternshipReset.js';
import {
  findClassGradeProfileByOperationalClassId,
  listClassGradeEvents,
  loadOperationalClassGradeContext,
  loadOperationalClassGradeSummary,
  type ClassGradeProfileRow,
} from './classGradeRepo.js';
import {
  GRADE_SUBMISSION_FLOW_KEY,
  gradeEventActionLabelFa,
  gradeActorRoleFa,
  gradeStatusOrNodeLabelFa,
  workflowStatusLabelFa,
} from './classGradeFlowKeys.js';
import {
  normalizeFlowOrchestratorInstant,
  normalizeInternshipInstant,
} from './internshipTehranTime.js';
import { parseClassGradeExtra } from './classGradeExtra.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type ClassGradeTimelineEvent = {
  id: string;
  action: string;
  actionFa: string;
  actorUserId: string | null;
  actorRole: string;
  actorRoleFa: string;
  fromStatus: string | null;
  toStatus: string | null;
  fromStatusLabel: string;
  toStatusLabel: string;
  comment: string;
  createdAt: string | null;
  meta?: Record<string, unknown>;
};

export type ClassGradeTimeline = {
  operationalClassId: string;
  profileId: string | null;
  flowKey: string | null;
  flowInstanceId: string | null;
  currentNode: string | null;
  status: string;
  statusLabel: string;
  source: 'db' | 'flow_internal' | 'domain_events' | 'merged';
  summary: Record<string, unknown>;
  events: ClassGradeTimelineEvent[];
};

function mapFlowActionToDomain(action: string): string {
  const a = str(action).toUpperCase().replace(/-/g, '_');
  if (a === 'START') return 'flow_started';
  if (a.includes('SUBMIT')) return 'supervisor_submitted';
  if (a === 'AUTO_ADVANCE' || a === 'ADVANCE') return 'flow_step';
  if (a === 'CANCEL') return 'rejected';
  if (a === 'SAVE_DRAFT') return 'draft_saved';
  if (a === 'APPROVE') return 'manager_approved';
  if (a === 'RETURN') return 'supervisor_returned';
  if (a === 'UNLOCK') return 'supervisor_unlocked';
  return 'flow_step';
}

function domainEventToDto(e: {
  id: string;
  action: string;
  actorUserId: string | null;
  actorRole: string;
  fromStatus: string | null;
  toStatus: string | null;
  comment: string;
  createdAt: string;
  meta?: Record<string, unknown>;
}): ClassGradeTimelineEvent {
  const meta = e.meta && typeof e.meta === 'object' ? e.meta : {};
  return {
    id: e.id,
    action: e.action,
    actionFa: gradeEventActionLabelFa(e.action, e.actorRole, meta),
    actorUserId: e.actorUserId,
    actorRole: e.actorRole,
    actorRoleFa: gradeActorRoleFa(e.actorRole),
    fromStatus: e.fromStatus,
    toStatus: e.toStatus,
    fromStatusLabel: gradeStatusOrNodeLabelFa(e.fromStatus),
    toStatusLabel: gradeStatusOrNodeLabelFa(e.toStatus),
    comment: str(e.comment),
    createdAt: normalizeInternshipInstant(e.createdAt),
    meta,
  };
}

function flowHistoryToDto(
  history: Array<Record<string, unknown>>,
  startIndex: number,
): ClassGradeTimelineEvent[] {
  return history.map((h, idx) => {
    const action = mapFlowActionToDomain(str(h.action));
    const fromNode = str(h.fromNode);
    const toNode = str(h.toNode);
    const actorRole = str(h.actorRole) || 'system';
    return {
      id: str(h.id) || `flow-${startIndex + idx}`,
      action,
      actionFa: gradeEventActionLabelFa(action, actorRole),
      actorUserId: str(h.actorId) || null,
      actorRole,
      actorRoleFa: gradeActorRoleFa(actorRole),
      fromStatus: fromNode || null,
      toStatus: toNode || null,
      fromStatusLabel: gradeStatusOrNodeLabelFa(fromNode),
      toStatusLabel: gradeStatusOrNodeLabelFa(toNode),
      comment: '',
      createdAt: normalizeFlowOrchestratorInstant(
        (h.createdAt as string | undefined) ?? (h.created_at as string | undefined),
      ),
      meta: { fromNode, toNode, flowAction: str(h.action) },
    };
  });
}

function compareEventsAsc(a: ClassGradeTimelineEvent, b: ClassGradeTimelineEvent): number {
  const ta = Date.parse(str(a.createdAt)) || 0;
  const tb = Date.parse(str(b.createdAt)) || 0;
  if (ta !== tb) return ta - tb;
  return str(a.id).localeCompare(str(b.id));
}

const BUSINESS_TIMELINE_ACTIONS = new Set([
  'draft_saved',
  'supervisor_submitted',
  'workshop_expert_submitted',
  'supervisor_unlocked',
  'workshop_unlocked',
  'supervisor_returned',
  'workshop_returned',
  'manager_approved',
  'certificate_issued',
]);

function mergeTimelineEvents(
  domain: ClassGradeTimelineEvent[],
  flow: ClassGradeTimelineEvent[],
): ClassGradeTimelineEvent[] {
  if (!flow.length) return domain;
  if (!domain.length) return flow;

  const hasBusiness = domain.some((e) => BUSINESS_TIMELINE_ACTIONS.has(str(e.action).toLowerCase()));
  if (hasBusiness) {
    return [...domain].sort(compareEventsAsc);
  }

  const domainHasStart = domain.some((e) => str(e.action).toLowerCase() === 'flow_started');
  return [
    ...domain,
    ...flow.filter((f) => !(domainHasStart && str(f.action).toLowerCase() === 'flow_started')),
  ].sort(compareEventsAsc);
}

/** @internal — برای تست واحد */
export function mergeClassGradeTimelineEventsForTest(
  domain: ClassGradeTimelineEvent[],
  flow: ClassGradeTimelineEvent[],
): ClassGradeTimelineEvent[] {
  return mergeTimelineEvents(domain, flow);
}

async function buildTimelineSummary(
  row: ClassGradeProfileRow,
  operationalClassId: string,
): Promise<Record<string, unknown>> {
  const classCtx = await loadOperationalClassGradeContext(operationalClassId);
  const classSummary = classCtx
    ? await loadOperationalClassGradeSummary(classCtx.id)
    : null;
  const extra = parseClassGradeExtra(row.extra);
  return {
    className: classSummary?.className ?? null,
    courseTitle: classSummary?.courseTitle ?? null,
    permitCode: classSummary?.permitCode ?? null,
    majorLabel: classSummary?.majorLabel ?? null,
    majorGroupLabel: classSummary?.majorGroupLabel ?? null,
    grade: classSummary?.grade ?? null,
    locationScope: classSummary?.locationScope ?? null,
    periodType: classSummary?.periodType ?? null,
    academicYear: classSummary?.academicYear ?? row.academic_year,
    studentCount: row.student_count,
    studentsCompleteCount: row.students_complete_count,
    trackingCode: row.tracking_code,
    entryPath: extra.entryPath ?? null,
    supervisorSubmitStatus: row.supervisor_submit_stored,
    workshopSubmitStatus: row.workshop_submit_stored,
    managerComment: row.manager_comment,
    managerDecidedAt: row.manager_decided_at,
    schoolOrgPath: row.school_org_path,
    supervisorName: classSummary?.supervisorName ?? null,
    workshopExpertName: classSummary?.workshopExpertName ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function resolveClassGradeTimeline(
  row: ClassGradeProfileRow,
  _req?: AuthenticatedRequest,
): Promise<ClassGradeTimeline> {
  const operationalClassId = row.operational_class_id;
  const domainRows = await listClassGradeEvents(operationalClassId);
  const domainEvents = domainRows.map((e) =>
    domainEventToDto({
      id: e.id,
      action: e.action,
      actorUserId: e.actorUserId,
      actorRole: e.actorRole,
      fromStatus: e.fromStatus,
      toStatus: e.toStatus,
      comment: e.comment,
      createdAt: e.createdAt,
      meta: e.meta,
    }),
  );

  const flowKey = str(row.flow_key) || GRADE_SUBMISSION_FLOW_KEY;
  const flowInstanceId = str(row.flow_instance_id) || null;
  const summary = await buildTimelineSummary(row, operationalClassId);
  const status = row.workflow_status;

  if (!flowInstanceId) {
    return {
      operationalClassId,
      profileId: row.id,
      flowKey,
      flowInstanceId,
      currentNode: row.current_node,
      status,
      statusLabel: workflowStatusLabelFa(status),
      source: domainEvents.length ? 'domain_events' : 'db',
      summary,
      events: domainEvents,
    };
  }

  try {
    const { ok, status: httpStatus, json } = await flowInternalFetch<{
      ok?: boolean;
      data?: {
        currentNode?: string;
        history?: Array<Record<string, unknown>>;
      };
    }>(`/instances/${encodeURIComponent(flowInstanceId)}/timeline`);
    if (ok && httpStatus === 200 && json && typeof json === 'object' && (json as { ok?: boolean }).ok) {
      const d = (json as { data?: Record<string, unknown> }).data;
      const history = d?.history;
      if (Array.isArray(history) && history.length > 0) {
        const flowEvents = flowHistoryToDto(history, domainEvents.length);
        const merged = mergeTimelineEvents(domainEvents, flowEvents);
        return {
          operationalClassId,
          profileId: row.id,
          flowKey,
          flowInstanceId,
          currentNode: str(d?.currentNode) || row.current_node,
          status,
          statusLabel: workflowStatusLabelFa(status),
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
    operationalClassId,
    profileId: row.id,
    flowKey,
    flowInstanceId,
    currentNode: row.current_node,
    status,
    statusLabel: workflowStatusLabelFa(status),
    source: domainEvents.length ? 'domain_events' : 'db',
    summary,
    events: domainEvents,
  };
}

export async function resolveClassGradeTimelineByOperationalClassId(
  operationalClassId: string,
  req?: AuthenticatedRequest,
): Promise<ClassGradeTimeline | null> {
  const row = await findClassGradeProfileByOperationalClassId(operationalClassId);
  if (!row) {
    const classCtx = await loadOperationalClassGradeContext(operationalClassId);
    if (!classCtx) return null;
    const classSummary = await loadOperationalClassGradeSummary(operationalClassId);
    if (!classSummary) return null;
    return {
      operationalClassId,
      profileId: null,
      flowKey: GRADE_SUBMISSION_FLOW_KEY,
      flowInstanceId: null,
      currentNode: null,
      status: 'not_started',
      statusLabel: workflowStatusLabelFa('not_started'),
      source: 'db',
      summary: {
        className: classSummary.className,
        studentCount: classSummary.studentCount,
        studentsCompleteCount: 0,
      },
      events: [],
    };
  }
  return resolveClassGradeTimeline(row, req);
}
