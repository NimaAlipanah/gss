import type { LocationRegistrationEventsData } from '../api/internship';
import type { LocationWorkflowDetail } from './internshipLocationMonitoringApprovalModel';

export type LocationWorkflowPresentation = LocationRegistrationEventsData & {
  source?: 'flow_internal' | 'domain_events' | 'merged';
};

export function locationWorkflowToDetail(
  data: LocationWorkflowPresentation | null | undefined,
): LocationWorkflowDetail | null {
  if (!data) return null;
  return {
    registrationId: data.registrationId,
    flowKey: data.flowKey,
    status: data.status,
    summary: data.summary,
    events: (data.events || []).map((e) => ({
      id: e.id,
      action: e.action,
      actionFa: e.actionFa,
      actorUserId: e.actorUserId,
      actorRole: e.actorRole,
      fromStatus: e.fromStatus,
      toStatus: e.toStatus,
      comment: e.comment,
      createdAt: e.createdAt,
    })),
  };
}

export function parseLocationWorkflowFromDataset(raw: string | undefined | null): LocationWorkflowPresentation | null {
  const text = String(raw || '').trim();
  if (!text) return null;
  try {
    const parsed = JSON.parse(text) as LocationWorkflowPresentation;
    if (!parsed || typeof parsed !== 'object' || !parsed.registrationId) return null;
    return parsed;
  } catch {
    return null;
  }
}
