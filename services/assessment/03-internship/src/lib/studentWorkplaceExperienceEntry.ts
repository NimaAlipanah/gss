/**
 * ورود هنرجو به ثبت تجربه — بلافاصله بعد از تأیید محل کارورزی.
 * داخل هنرستان: تجربهٔ دوره. خارج از هنرستان: صف انتشار مدیر (با یا بدون مرکز در بانک).
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { resolveGuestHostPlacement } from './guestStudentService.js';
import { normalizeOrgPath } from './orgPath.js';
import { activeSchoolOrgPath } from './schoolRoster.js';
import {
  activeStatusesForKind,
  evaluateLocationExperienceEligibility,
} from './workplaceExperienceEligibility.js';
import { findActiveLocationExperience } from './workplaceExperiencesRepo.js';
import {
  evaluateWorkplaceExperiencesAvailability,
  loadWorkplaceExperiencesPolicy,
} from './workplaceExperiencesPolicy.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type StudentActiveExperiencePreview = {
  id: string;
  status: string;
  body: string;
  rating: number | null;
};

export type StudentWorkplaceExperienceEntry = {
  show: boolean;
  mode: 'workplace' | 'course' | null;
  blockedMessage: string;
  workplaceId: string | null;
  workplaceName: string | null;
  locationOrgName: string | null;
  locationRegistrationId: string | null;
  activeExperience: StudentActiveExperiencePreview | null;
};

export const EMPTY_STUDENT_EXPERIENCE_ENTRY: StudentWorkplaceExperienceEntry = {
  show: false,
  mode: null,
  blockedMessage: '',
  workplaceId: null,
  workplaceName: null,
  locationOrgName: null,
  locationRegistrationId: null,
  activeExperience: null,
};

/** مدرسهٔ نشست + هنرستان میزبان برای هنرجوی مهمان (محل او زیر میزبان ثبت می‌شود). */
export function mergeStudentExperienceSchoolPaths(
  sessionSchoolOrgPath: string,
  guestHostSchoolOrgPath: string | null | undefined,
): string[] {
  const out = new Set<string>();
  const session = normalizeOrgPath(sessionSchoolOrgPath);
  if (session) out.add(session);
  const host = normalizeOrgPath(str(guestHostSchoolOrgPath));
  if (host) out.add(host);
  return [...out];
}

export async function resolveStudentExperienceSchoolPaths(
  req: AuthenticatedRequest,
  studentUserId: string,
): Promise<string[]> {
  let host: string | null = null;
  try {
    host = (await resolveGuestHostPlacement(studentUserId))?.hostSchoolOrgPath ?? null;
  } catch (err) {
    console.error('[internship] guest host lookup for experience failed:', err);
  }
  return mergeStudentExperienceSchoolPaths(activeSchoolOrgPath(req), host);
}

export async function resolveStudentWorkplaceExperienceEntry(
  req: AuthenticatedRequest,
  studentUserId: string,
): Promise<StudentWorkplaceExperienceEntry> {
  const uid = str(studentUserId);
  if (!uid) return EMPTY_STUDENT_EXPERIENCE_ENTRY;

  const [policy, allowedSchoolPaths] = await Promise.all([
    loadWorkplaceExperiencesPolicy(),
    resolveStudentExperienceSchoolPaths(req, uid),
  ]);
  const eligibility = await evaluateLocationExperienceEligibility({
    studentUserId: uid,
    allowedSchoolPaths,
    policy,
  });
  const target = eligibility.target;
  if (!target) {
    return { ...EMPTY_STUDENT_EXPERIENCE_ENTRY, blockedMessage: eligibility.ok ? '' : eligibility.message };
  }

  const active = await findActiveLocationExperience({
    studentUserId: uid,
    locationRegistrationId: target.locationRegistrationId,
    ratingSubject: target.kind,
    activeStatuses: activeStatusesForKind(target.kind),
  });
  const base: StudentWorkplaceExperienceEntry = {
    show: false,
    mode: target.kind,
    blockedMessage: '',
    workplaceId: target.workplace?.id ?? null,
    workplaceName: target.workplace?.name ?? null,
    locationOrgName: target.locationOrgName || target.workplace?.name || null,
    locationRegistrationId: target.locationRegistrationId,
    activeExperience: active
      ? { id: active.id, status: active.status, body: active.body, rating: active.rating }
      : null,
  };

  const avail = evaluateWorkplaceExperiencesAvailability(policy);
  if (!avail.ok) return { ...base, blockedMessage: avail.message };
  if (!eligibility.ok) return { ...base, blockedMessage: eligibility.message };
  return { ...base, show: true };
}
