/**
 * کش محلی صندوق خروجی — مکمل scope=kartabl-outbox برای نمایش فوری پس از ثبت تصمیم.
 */
import type { TimingPermissionCase } from '../api/internship';
import type { ReviewDecisionAction } from '../utils/internshipReviewFormPresentation';

type OutboxEntry = {
  requestId: string;
  entityId: string;
  action: ReviewDecisionAction;
  actedAt: number;
  timingPermission: Record<string, unknown>;
};

type TimingOutboxByUser = Record<string, Record<string, OutboxEntry>>;

const LS_KEY = 'internship_timing_outbox_v1';

function actorCacheKeys(user: Record<string, unknown> | null | undefined): string[] {
  const actorPath = String(
    user?.path || user?._orgPath || user?.orgPath || user?.regionPath || user?.provincePath || '',
  ).trim();
  const actorRole = String(user?.role || '').trim();
  if (!actorRole && !actorPath) return [];
  return [`sig:${actorRole}|${actorPath}`];
}

function readStore(): {
  user: Record<string, unknown> | null;
  uiState: Record<string, unknown>;
  byUser: TimingOutboxByUser;
} {
  const w = window as unknown as {
    __INTERNSHIP__?: { Store?: { get?: () => Record<string, unknown>; update?: (fn: () => Record<string, unknown>) => void; persist?: (model: string, action: string, data: unknown) => void } };
  };
  const state = w.__INTERNSHIP__?.Store?.get?.() || {};
  const uiState = (state.uiState as Record<string, unknown>) || {};
  const byUser = (uiState.timingOutboxByUser as TimingOutboxByUser) || {};
  return { user: (state.currentUser as Record<string, unknown>) || null, uiState, byUser };
}

function persistOutbox(byUser: TimingOutboxByUser, uiState: Record<string, unknown>): void {
  const w = window as unknown as {
    __INTERNSHIP__?: { Store?: { update?: (fn: () => Record<string, unknown>) => void; persist?: (model: string, action: string, data: unknown) => void } };
  };
  const nextUiState = { ...uiState, timingOutboxByUser: byUser };
  w.__INTERNSHIP__?.Store?.update?.(() => ({ uiState: nextUiState }));
  w.__INTERNSHIP__?.Store?.persist?.('uiState', 'update', nextUiState);
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(byUser));
  } catch {
    /* ignore */
  }
}

/** نگاشت پاسخ API به شکل snapshot مورد انتظار legacy */
export function apiCaseToOutboxSnapshot(row: TimingPermissionCase): Record<string, unknown> {
  const items = Array.isArray(row.items) ? row.items : [];
  const first = items[0];
  return {
    id: row.id,
    caseTitle: row.case_title,
    caseDescription: row.case_description,
    managerId: row.manager_id,
    managerName: row.manager_name,
    school: row.school,
    region: row.region,
    province: row.province,
    schoolOrgPath: row.school_org_path || '',
    academicYear: row.academic_year,
    status: row.status,
    periodType: first?.periodType || '',
    locationScope: first?.locationScope || '',
    major: first?.major || '',
    grade: first?.grade || '',
    courseHours: first?.courseHours ?? null,
    items: items.map((it) => ({
      ...it,
      workflow: {
        state: it.state,
        currentStage: it.currentStage,
        ...(typeof it.workflow === 'object' && it.workflow ? it.workflow : {}),
      },
    })),
    updatedAt: row.updated_at,
  };
}

export function rememberTimingOutboxEntry(
  caseId: string,
  userId: string,
  caseRow: TimingPermissionCase,
  action: ReviewDecisionAction,
): void {
  if (typeof window === 'undefined' || !caseId || !userId) return;
  const { user, uiState, byUser } = readStore();
  const requestId = `ar_${caseId}`;
  const keys = actorCacheKeys(user);
  if (!keys.length) return;
  const entry: OutboxEntry = {
    requestId,
    entityId: String(caseId),
    action,
    actedAt: Date.now(),
    timingPermission: apiCaseToOutboxSnapshot(caseRow),
  };
  const nextByUser: TimingOutboxByUser = { ...byUser };
  keys.forEach((k) => {
    const current = nextByUser[k] || {};
    nextByUser[k] = { ...current, [requestId]: entry };
  });
  persistOutbox(nextByUser, uiState);
}

/** فراخوانی refresh مدل‌های legacy پس از تصمیم */
export function refreshLegacyTimingPermissionModels(force = true): Promise<unknown> {
  const w = window as unknown as {
    refreshTimingPermissionModels?: (opts?: { force?: boolean }) => Promise<unknown>;
  };
  if (typeof w.refreshTimingPermissionModels === 'function') {
    return w.refreshTimingPermissionModels({ force });
  }
  return Promise.resolve(null);
}
