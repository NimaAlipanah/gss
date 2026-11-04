import type { AuthenticatedRequest } from '../middleware/auth.js';
import { query } from '../db/index.js';
import { userCanViewInternshipMonitoring, buildLocationMonitoringScope } from './internshipMonitoringScope.js';
import { normalizeOrgPath, orgPathFromRoleNotation, orgPathWithinScope } from './orgPath.js';
import type { LocationRegistrationRow } from './locationRegistrationsRepo.js';
import {
  resolveLocationRegistrationTimeline,
  type LocationRegistrationTimelinePayload,
} from './locationWorkflowTimeline.js';
import { LOCATION_MONITORING_VISIBLE_SQL } from './locationMonitoringVisibility.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function activeOrgPath(req: AuthenticatedRequest): string {
  const fromRole = req.user?.role?.orgPath;
  if (Array.isArray(fromRole) && fromRole[0]) return normalizeOrgPath(fromRole[0]);
  return normalizeOrgPath(orgPathFromRoleNotation(str(req.user?.activeRole)));
}

function isStudentSession(req: AuthenticatedRequest): boolean {
  const active = str(req.user?.activeRole).toLowerCase();
  return active.includes('student') || active.includes('roles.student');
}

function isSchoolManagerSession(req: AuthenticatedRequest): boolean {
  return req.user?.role?.level === 'school' && !isStudentSession(req);
}

export type LocationWorkflowPresentationDto = {
  registrationId: string;
  flowKey: string;
  flowInstanceId: string | null;
  currentNode: string | null;
  status: string;
  source: 'flow_internal' | 'domain_events' | 'merged';
  summary: LocationRegistrationTimelinePayload['summary'];
  events: LocationRegistrationTimelinePayload['events'];
};

export type LocationWorkflowAccessContext = {
  userId: string;
  isOwner: boolean;
  isSchoolManager: boolean;
  isMonitoringStaff: boolean;
  schoolPath: string;
  rowSchoolOrgPath: string;
};

export function buildLocationWorkflowAccessContext(
  req: AuthenticatedRequest,
  row: LocationRegistrationRow,
): LocationWorkflowAccessContext {
  const userId = str(req.user?.id);
  return {
    userId,
    isOwner: row.student_user_id === userId,
    isSchoolManager: isSchoolManagerSession(req),
    isMonitoringStaff: userCanViewInternshipMonitoring(req),
    schoolPath: activeOrgPath(req),
    rowSchoolOrgPath: str(row.school_org_path),
  };
}

export function evaluateLocationWorkflowViewAccess(
  ctx: LocationWorkflowAccessContext,
): { ok: true } | { ok: false; status: number; message: string } {
  if (!ctx.isOwner && !ctx.isSchoolManager && !ctx.isMonitoringStaff) {
    return { ok: false, status: 403, message: 'دسترسی به گردش کار این درخواست مجاز نیست.' };
  }
  if (ctx.isSchoolManager && !ctx.isOwner) {
    if (!orgPathWithinScope(ctx.rowSchoolOrgPath, ctx.schoolPath)) {
      return { ok: false, status: 403, message: 'این درخواست در حوزه مدرسه شما نیست.' };
    }
  }
  return { ok: true };
}

export async function assertLocationWorkflowViewAccess(
  req: AuthenticatedRequest,
  row: LocationRegistrationRow,
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const ctx = buildLocationWorkflowAccessContext(req, row);
  const base = evaluateLocationWorkflowViewAccess(ctx);
  if (!base.ok) return base;

  if (ctx.isMonitoringStaff && !ctx.isOwner && !ctx.isSchoolManager) {
    const scope = buildLocationMonitoringScope(req, {});
    if (!scope.ok) {
      return { ok: false, status: scope.status, message: scope.message };
    }
    const check = await query<{ c: number }>(
      `SELECT COUNT(*)::int AS c FROM internship.location_registrations lr
       WHERE lr.id = $${scope.params.length + 1}
         AND ${LOCATION_MONITORING_VISIBLE_SQL}
         ${scope.extraWhereSql}`,
      [...scope.params, row.id],
    );
    if ((check.rows[0]?.c ?? 0) === 0) {
      return { ok: false, status: 403, message: 'این درخواست در محدوده دسترسی رصد شما نیست.' };
    }
  }

  return { ok: true };
}

export function mapLocationWorkflowPresentation(
  timeline: LocationRegistrationTimelinePayload,
): LocationWorkflowPresentationDto {
  return {
    registrationId: timeline.registrationId,
    flowKey: timeline.flowKey,
    flowInstanceId: timeline.flowInstanceId,
    currentNode: timeline.currentNode,
    status: timeline.status,
    source: timeline.source,
    summary: timeline.summary,
    events: timeline.events,
  };
}

export async function buildLocationWorkflowForViewer(
  req: AuthenticatedRequest,
  row: LocationRegistrationRow,
): Promise<LocationWorkflowPresentationDto | null> {
  const gate = await assertLocationWorkflowViewAccess(req, row);
  if (!gate.ok) return null;
  const timeline = await resolveLocationRegistrationTimeline(row);
  return mapLocationWorkflowPresentation(timeline);
}

export async function attachWorkflowToPrototype(
  req: AuthenticatedRequest,
  row: LocationRegistrationRow,
  prototype: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const workflow = await buildLocationWorkflowForViewer(req, row);
  if (!workflow) return prototype;
  return { ...prototype, workflow };
}
