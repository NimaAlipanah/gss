import { flowInternalFetch } from './hqInternshipReset.js';
import { LOCATION_REGISTRATION_FLOW_KEY } from './locationFlowKeys.js';
import {
  LOCATION_EVENT_ACTION_FA,
  listLocationRegistrationEventsResolved,
} from './locationRegistrationEventsRepo.js';
import type { LocationRegistrationRow } from './locationRegistrationsRepo.js';
import { buildLocationWorkflowSummary } from './locationWorkflowDetail.js';
import { faMonitoringFlowAction } from './monitoringFlowPresentation.js';
import {
  normalizeFlowOrchestratorInstant,
  normalizeInternshipInstant,
} from './internshipTehranTime.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type LocationTimelineEventDto = {
  id: string;
  action: string;
  actionFa: string;
  actorUserId: string | null;
  actorRole: string;
  fromStatus: string | null;
  toStatus: string | null;
  comment: string;
  createdAt: string | null;
};

function mapFlowActionToDomain(action: string): string {
  const a = str(action).toUpperCase().replace(/-/g, '_');
  if (a === 'START') return 'flow_started';
  if (a.includes('SUBMIT')) return 'submitted';
  if (a === 'AUTO_ADVANCE' || a === 'ADVANCE') return 'flow_step';
  if (a === 'CANCEL') return 'rejected';
  return 'flow_step';
}

function domainEventToDto(e: {
  id: string;
  action: string;
  actor_user_id: string | null;
  actor_role: string;
  from_status: string | null;
  to_status: string | null;
  comment: string;
  created_at: string;
}): LocationTimelineEventDto {
  return {
    id: e.id,
    action: e.action,
    actionFa: LOCATION_EVENT_ACTION_FA[e.action] || e.action,
    actorUserId: e.actor_user_id,
    actorRole: e.actor_role,
    fromStatus: e.from_status,
    toStatus: e.to_status,
    comment: str(e.comment),
    createdAt: normalizeInternshipInstant(e.created_at),
  };
}

function flowHistoryToDto(
  history: Array<Record<string, unknown>>,
  startIndex: number,
): LocationTimelineEventDto[] {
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
  domain: LocationTimelineEventDto[],
  flow: LocationTimelineEventDto[],
): LocationTimelineEventDto[] {
  if (!flow.length) return domain;
  // رویدادهای internship DB منبع حقیقت هستند — flow-runtime روی PG Asia/Tehran گاهی ۳:۳۰ عقب می‌نویسد.
  if (domain.length) return domain;
  return flow;
}

/** @internal — برای تست واحد */
export function mergeLocationTimelineEventsForTest(
  domain: LocationTimelineEventDto[],
  flow: LocationTimelineEventDto[],
): LocationTimelineEventDto[] {
  return mergeTimelineEvents(domain, flow);
}

export type LocationRegistrationTimelinePayload = {
  registrationId: string;
  flowKey: string;
  flowInstanceId: string | null;
  currentNode: string | null;
  status: string;
  source: 'flow_internal' | 'domain_events' | 'merged';
  summary: ReturnType<typeof buildLocationWorkflowSummary>;
  events: LocationTimelineEventDto[];
};

export async function resolveLocationRegistrationTimeline(
  row: LocationRegistrationRow,
): Promise<LocationRegistrationTimelinePayload> {
  const registrationId = row.id;
  const flowKey = str(row.flow_key) || LOCATION_REGISTRATION_FLOW_KEY;
  const flowInstanceId = str(row.flow_instance_id) || null;
  const summary = buildLocationWorkflowSummary(row);

  const domainRows = await listLocationRegistrationEventsResolved(row);
  const domainEvents = domainRows.map(domainEventToDto);

  if (!flowInstanceId) {
    return {
      registrationId,
      flowKey,
      flowInstanceId,
      currentNode: row.current_node,
      status: row.status,
      source: 'domain_events',
      summary,
      events: domainEvents,
    };
  }

  try {
    const { ok, status, json } = await flowInternalFetch<{
      ok?: boolean;
      data?: { history?: Array<Record<string, unknown>> };
    }>(`/instances/${encodeURIComponent(flowInstanceId)}/timeline`);
    if (ok && status === 200 && json && typeof json === 'object' && (json as { ok?: boolean }).ok) {
      const history = (json as { data?: { history?: Array<Record<string, unknown>> } }).data?.history;
      if (Array.isArray(history) && history.length > 0) {
        const flowEvents = flowHistoryToDto(history, domainEvents.length);
        const merged = mergeTimelineEvents(domainEvents, flowEvents);
        return {
          registrationId,
          flowKey,
          flowInstanceId,
          currentNode: row.current_node,
          status: row.status,
          source: domainEvents.length ? 'domain_events' : 'flow_internal',
          summary,
          events: merged.length ? merged : flowEvents,
        };
      }
    }
  } catch {
    /* fallback به رویدادهای دامنه */
  }

  return {
    registrationId,
    flowKey,
    flowInstanceId,
    currentNode: row.current_node,
    status: row.status,
    source: 'domain_events',
    summary,
    events: domainEvents,
  };
}
