import type { AuthenticatedRequest } from '../middleware/auth.js';
import { query, withInternshipTransaction } from '../db/index.js';
import {
  fetchOrganDetailsByPathsMap,
  fetchOrganNamesByPathsMap,
  fetchPersonByNationalCode,
  fetchStudentProfilesByPersonId,
} from './baseEntityClient.js';
import { getBaseEntityInternalClient } from './baseEntityInternalClient.js';
import {
  evaluateGuestAssignGate,
  guestAssignBlockMessage,
  type GuestAssignBlockReason,
} from './guestStudentAssignGate.js';
import { evaluateGuestEndGate } from './guestStudentEndGate.js';
import {
  assertGuestMembershipHostAccess,
  buildGuestMembershipEventActor,
  GUEST_MEMBERSHIP_NOT_FOUND_MESSAGE_FA,
  GUEST_STUDENT_LEGAL_ACK_TEXT_VERSION,
  isGuestEndConsequencesAcknowledged,
  parseGuestMembershipId,
  sanitizeGuestEndReason,
  stripGuestClientBypassFields,
} from './guestStudentMembershipAccess.js';
import {
  insertGuestMembershipEvent,
  listGuestMembershipEvents,
  type GuestStudentMembershipEventRow,
} from './guestStudentMembershipEventsRepo.js';
import {
  applyGuestStudentRemovalCascade,
  loadGuestStudentRemovalFacts,
} from './guestStudentRemoval.js';
import {
  buildGuestStudentRemovalImpact,
  GUEST_STUDENT_CONSEQUENCES_ACK_REQUIRED_FA,
  GUEST_STUDENT_FINAL_LOCK_MESSAGE_FA,
  type GuestStudentRemovalImpact,
} from './guestStudentRemovalImpact.js';
import { loadGuestStudentAddParams } from './guestStudentPolicy.js';
import {
  endGuestStudentMembership,
  findActiveGuestMembershipForStudent,
  findGuestMembershipById,
  findGuestMembershipByIdForUpdate,
  insertGuestStudentMembership,
  listActiveGuestMembershipsForHost,
  listActiveGuestMembershipsForOrigin,
  type GuestStudentMembershipRow,
} from './guestStudentMembershipsRepo.js';

export { findActiveGuestMembershipForStudent };
import {
  normalizeRegistrantGenderCode,
  normalizeTotalschoolSextypeId,
} from './locationRegistrantGender.js';
import {
  normalizeOrgPath,
  provincePathFromOrgPath,
  regionPathFromOrgPath,
} from './orgPath.js';
import { schoolStudentGenderFromOrganDetails } from './schoolOrganGender.js';
import { activeSchoolOrgPath } from './schoolRoster.js';
import {
  nationalIdFormatMessage,
  resolveNationalId10,
} from './nationalIdDigits.js';
import { parseStudentProfileMeta, resolveInternshipAcademicYearKey } from './uproProfileMeta.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type GuestStudentInquiryDto = {
  id: string;
  name: string;
  nationalId: string;
  studentCode: string;
  grade: string | number;
  major: string;
  school: string;
  province: string;
  region: string;
  originSchoolOrgPath: string;
  canAssign: boolean;
  blockReason: GuestAssignBlockReason | null;
  message: string;
};

export type GuestStudentAssignResult =
  | { ok: true; membership: GuestStudentMembershipRow; alreadyAssigned: boolean }
  | { ok: false; status: number; code: GuestAssignBlockReason | 'forbidden'; message: string };

export type GuestStudentEndResult =
  | { ok: true; membership: GuestStudentMembershipRow; impact: GuestStudentRemovalImpact }
  | { ok: false; status: number; code: string; message: string; impact?: GuestStudentRemovalImpact };

export type GuestStudentRemovalPreviewResult =
  | { ok: true; impact: GuestStudentRemovalImpact }
  | { ok: false; status: number; message: string };

function organLocalId(row: Record<string, unknown> | undefined): string {
  return str(row?.localId ?? row?.local_id);
}

async function hasLocationRegistration(studentUserId: string): Promise<boolean> {
  const r = await query<{ ok: boolean }>(
    `SELECT EXISTS (
       SELECT 1 FROM internship.location_registrations
       WHERE student_user_id = $1
         AND LOWER(BTRIM(COALESCE(status, ''))) <> 'cancelled'
     ) AS ok`,
    [studentUserId],
  );
  return r.rows[0]?.ok === true;
}

async function hasActiveClassMembership(studentUserId: string): Promise<boolean> {
  const r = await query<{ ok: boolean }>(
    `SELECT EXISTS (
       SELECT 1 FROM internship.operational_class_students
       WHERE student_user_id = $1 AND status = 'active'
     ) AS ok`,
    [studentUserId],
  );
  return r.rows[0]?.ok === true;
}

async function resolveStudentGender(nationalId: string): Promise<'male' | 'female' | null> {
  try {
    const row = await getBaseEntityInternalClient().lookupTotalschoolStudentByNationalCode({
      nationalcode: nationalId,
      fields: ['nationalcode', 'sextype_id'],
    });
    return normalizeTotalschoolSextypeId(row?.sextype_id) || normalizeRegistrantGenderCode(row?.sextype_id);
  } catch {
    return null;
  }
}

async function resolveOrganLabelBundle(
  req: AuthenticatedRequest,
  schoolOrgPath: string,
): Promise<{ school: string; province: string; region: string }> {
  const path = normalizeOrgPath(schoolOrgPath);
  const provincePath = provincePathFromOrgPath(path) || '';
  const regionPath = regionPathFromOrgPath(path) || '';
  const namePaths = [path, regionPath, provincePath].filter(Boolean);
  const names = await fetchOrganNamesByPathsMap(req, namePaths);
  return {
    school: str(names[path]),
    province: provincePath ? str(names[provincePath]) : '',
    region: regionPath ? str(names[regionPath]) : '',
  };
}

async function buildGateContext(
  req: AuthenticatedRequest,
  nationalIdInput: unknown,
): Promise<
  | {
      ok: true;
      nationalId: string;
      personId: string;
      displayName: string;
      grade: string | number;
      major: string;
      originPath: string;
      originLabels: { school: string; province: string; region: string };
      originLocalId: string;
      hostPath: string;
      hostLabels: { school: string; province: string; region: string };
      hostLocalId: string;
      academicYear: string;
      territoryPolicy: Awaited<ReturnType<typeof loadGuestStudentAddParams>>;
      inquirySnapshotAt: string;
      gate: ReturnType<typeof evaluateGuestAssignGate>;
    }
  | { ok: false; status: number; code: GuestAssignBlockReason; message: string }
> {
  const nationalId = resolveNationalId10(nationalIdInput);
  if (!nationalId) {
    return {
      ok: false,
      status: 400,
      code: 'invalid_national_id',
      message: nationalIdFormatMessage(nationalIdInput),
    };
  }

  const hostPath = normalizeOrgPath(activeSchoolOrgPath(req));
  if (!hostPath) {
    return {
      ok: false,
      status: 400,
      code: 'host_path_required',
      message: guestAssignBlockMessage('host_path_required'),
    };
  }

  const person = await fetchPersonByNationalCode(req, nationalId);
  const personId = str(person?.randId);
  if (!personId) {
    return {
      ok: false,
      status: 404,
      code: 'person_not_found',
      message: guestAssignBlockMessage('person_not_found'),
    };
  }

  const academicYear = resolveInternshipAcademicYearKey();
  let enrollment: Awaited<
    ReturnType<ReturnType<typeof getBaseEntityInternalClient>['resolveStudentEnrollment']>
  >;
  try {
    enrollment = await getBaseEntityInternalClient().resolveStudentEnrollment({
      personId,
      academicYear,
      includeDetails: true,
    });
  } catch (err) {
    console.error('[guest-student] resolveStudentEnrollment details failed, using profile fallback:', err);
    try {
      enrollment = await getBaseEntityInternalClient().resolveStudentEnrollment({
        personId,
        academicYear,
        includeDetails: false,
      });
    } catch (fallbackErr) {
      console.error('[guest-student] resolveStudentEnrollment failed:', fallbackErr);
      return {
        ok: false,
        status: 503,
        code: 'not_internship_student',
        message: 'استعلام ثبت‌نام هنرجو موقتاً در دسترس نیست.',
      };
    }
    const profiles = await fetchStudentProfilesByPersonId(req, personId);
    const parsed = profiles
      .map((row) => {
        const meta =
          row.meta && typeof row.meta === 'object' && !Array.isArray(row.meta) ? row.meta : null;
        const path = normalizeOrgPath(Array.isArray(row.orPath) ? row.orPath[0] : '');
        return { path, parsed: parseStudentProfileMeta(meta, academicYear) };
      })
      .find((row) => row.parsed.grade != null);
    if (parsed) {
      enrollment = {
        ...enrollment,
        schoolOrgPath: enrollment.schoolOrgPath || parsed.path || null,
        enrollment: {
          academicYear,
          grade: parsed.parsed.grade,
          major: parsed.parsed.majorCode || null,
          stage: parsed.parsed.stage,
          term: null,
          status: 1,
        },
      };
    }
  }

  if (!enrollment.isStudent) {
    // نقش roles.student برای سال جاری ندارد → دانش‌آموز نیست
    return {
      ok: false,
      status: 400,
      code: 'not_student',
      message: guestAssignBlockMessage('not_student'),
    };
  }
  if (!enrollment.schoolOrgPath) {
    return {
      ok: false,
      status: 400,
      code: 'not_internship_student',
      message: guestAssignBlockMessage('not_internship_student'),
    };
  }

  const originPath = normalizeOrgPath(enrollment.schoolOrgPath);
  const grade =
    enrollment.enrollment?.grade != null && Number.isFinite(Number(enrollment.enrollment.grade))
      ? Number(enrollment.enrollment.grade)
      : '';
  const major = str(enrollment.enrollment?.major);

  const [activeGuest, hasLocation, hasClass, studentGender, organDetails, originLabels, hostLabels] =
    await Promise.all([
      findActiveGuestMembershipForStudent(personId, academicYear),
      hasLocationRegistration(personId),
      hasActiveClassMembership(personId),
      resolveStudentGender(nationalId),
      fetchOrganDetailsByPathsMap(req, [hostPath, originPath]),
      resolveOrganLabelBundle(req, originPath),
      resolveOrganLabelBundle(req, hostPath),
    ]);

  const hostOrgan = organDetails[hostPath] || organDetails[normalizeOrgPath(hostPath)];
  const originOrgan = organDetails[originPath] || organDetails[normalizeOrgPath(originPath)];
  const hostSchoolGender = schoolStudentGenderFromOrganDetails(hostOrgan);
  const territoryPolicy = await loadGuestStudentAddParams();

  const gate = evaluateGuestAssignGate({
    nationalId,
    personId,
    originSchoolOrgPath: originPath,
    hostSchoolOrgPath: hostPath,
    grade,
    activeGuestHostPath: activeGuest ? activeGuest.host_school_org_path : null,
    hasLocationRegistration: hasLocation,
    hasActiveClassMembership: hasClass,
    studentGender,
    hostSchoolGender,
    territoryPolicy: {
      geographicScope: territoryPolicy.geographicScope,
      originExport: territoryPolicy.originExport,
      hostImport: territoryPolicy.hostImport,
    },
  });

  return {
    ok: true,
    nationalId,
    personId,
    displayName: str(person?.displayName) || personId,
    grade: grade || '-',
    major: major || '-',
    originPath,
    originLabels,
    originLocalId: organLocalId(originOrgan),
    hostPath,
    hostLabels,
    hostLocalId: organLocalId(hostOrgan),
    academicYear,
    territoryPolicy,
    inquirySnapshotAt: new Date().toISOString(),
    gate,
  };
}

export async function inquireGuestStudentByNationalId(
  req: AuthenticatedRequest,
  nationalIdInput: unknown,
): Promise<{ status: number; data?: GuestStudentInquiryDto; message?: string }> {
  const ctx = await buildGateContext(req, nationalIdInput);
  if (!ctx.ok) {
    return { status: ctx.status, message: ctx.message };
  }

  const canAssign = ctx.gate.ok;
  const blockReason = ctx.gate.ok ? null : ctx.gate.reason;
  const message = ctx.gate.ok
    ? 'هنرجو یافت شد؛ امکان افزودن به‌عنوان مهمان وجود دارد.'
    : ctx.gate.message;

  const data: GuestStudentInquiryDto = {
    id: ctx.personId,
    name: ctx.displayName,
    nationalId: ctx.nationalId,
    studentCode: ctx.nationalId.slice(-8),
    grade: ctx.grade,
    major: ctx.major,
    school: ctx.originLabels.school || '-',
    province: ctx.originLabels.province || '-',
    region: ctx.originLabels.region || '-',
    originSchoolOrgPath: ctx.originPath,
    canAssign,
    blockReason,
    message,
  };

  return { status: 200, data };
}

export async function assignGuestStudentByNationalId(
  req: AuthenticatedRequest,
  nationalIdInput: unknown,
): Promise<GuestStudentAssignResult> {
  const ctx = await buildGateContext(req, nationalIdInput);
  if (!ctx.ok) {
    return { ok: false, status: ctx.status, code: ctx.code, message: ctx.message };
  }

  if (!ctx.gate.ok) {
    const status =
      ctx.gate.reason === 'already_guest_this_host' ||
      ctx.gate.reason === 'already_guest_other_host' ||
      ctx.gate.reason === 'has_location_registration' ||
      ctx.gate.reason === 'has_active_class'
        ? 409
        : 400;
    return { ok: false, status, code: ctx.gate.reason, message: ctx.gate.message };
  }

  try {
    const actor = buildGuestMembershipEventActor(req);
    const acknowledgedAt = new Date().toISOString();
    const meta = {
      grade: ctx.grade,
      major: ctx.major,
      majorCode: ctx.major === '-' ? '' : ctx.major,
      displayName: ctx.displayName,
      studentCode: ctx.nationalId.slice(-8),
      academicYear: ctx.academicYear,
      inquirySnapshotAt: ctx.inquirySnapshotAt,
      inquirySource: 'base_entity_enrollment',
      originSchoolLocalId: ctx.originLocalId,
      hostSchoolLocalId: ctx.hostLocalId,
      originRegionPath: regionPathFromOrgPath(ctx.originPath) || '',
      originProvincePath: provincePathFromOrgPath(ctx.originPath) || '',
      hostRegionPath: regionPathFromOrgPath(ctx.hostPath) || '',
      hostProvincePath: provincePathFromOrgPath(ctx.hostPath) || '',
      assignedByActiveRole: actor.activeRole,
      assignedByOrgPath: actor.orgPath,
      legalProcessAcknowledgedAt: acknowledgedAt,
      legalProcessAcknowledgedByUserId: actor.userId,
      legalTextVersion: GUEST_STUDENT_LEGAL_ACK_TEXT_VERSION,
      territoryPolicySnapshot: {
        enabled: ctx.territoryPolicy.enabled === true,
        geographicScope: ctx.territoryPolicy.geographicScope,
        originExport: ctx.territoryPolicy.originExport,
        hostImport: ctx.territoryPolicy.hostImport,
      },
    };

    const membership = await withInternshipTransaction(async (client) => {
      const row = await insertGuestStudentMembership(
        {
          studentUserId: ctx.personId,
          nationalId: ctx.nationalId,
          academicYear: ctx.academicYear,
          originSchoolOrgPath: ctx.originPath,
          originSchoolName: ctx.originLabels.school,
          originProvinceName: ctx.originLabels.province,
          originRegionName: ctx.originLabels.region,
          hostSchoolOrgPath: ctx.hostPath,
          hostSchoolName: ctx.hostLabels.school,
          hostProvinceName: ctx.hostLabels.province,
          hostRegionName: ctx.hostLabels.region,
          assignedByUserId: actor.userId,
          meta,
        },
        client,
      );
      await insertGuestMembershipEvent(
        {
          membership: row,
          action: 'assigned',
          statusBefore: null,
          statusAfter: 'active',
          actor,
          source: 'manager_ui',
          meta: {
            legalTextVersion: GUEST_STUDENT_LEGAL_ACK_TEXT_VERSION,
            geographicScope: ctx.territoryPolicy.geographicScope,
          },
        },
        client,
      );
      return row;
    });
    return { ok: true, membership, alreadyAssigned: false };
  } catch (err) {
    const code = err && typeof err === 'object' && 'code' in err ? String((err as { code?: string }).code) : '';
    if (code === '23505') {
      const existing = await findActiveGuestMembershipForStudent(ctx.personId);
      if (existing && normalizeOrgPath(existing.host_school_org_path) === ctx.hostPath) {
        return {
          ok: false,
          status: 409,
          code: 'already_guest_this_host',
          message: guestAssignBlockMessage('already_guest_this_host'),
        };
      }
      return {
        ok: false,
        status: 409,
        code: 'already_guest_other_host',
        message: guestAssignBlockMessage('already_guest_other_host'),
      };
    }
    console.error('[guest-student] insert failed:', err);
    return {
      ok: false,
      status: 500,
      code: 'forbidden',
      message: 'ثبت هنرجوی مهمان ناموفق بود.',
    };
  }
}

function publicGuestEventDto(row: GuestStudentMembershipEventRow) {
  return {
    id: String(row.id),
    action: row.action,
    at: row.created_at,
    actorUserId: row.actor_user_id,
    actorActiveRole: row.actor_active_role,
    actorOrgPath: row.actor_org_path,
    source: row.source,
    reason: row.reason,
    statusBefore: row.status_before,
    statusAfter: row.status_after,
  };
}

export async function listGuestStudentEventsForHost(
  req: AuthenticatedRequest,
  membershipIdInput: unknown,
): Promise<
  | { ok: true; events: ReturnType<typeof publicGuestEventDto>[] }
  | { ok: false; status: number; message: string }
> {
  const membershipId = parseGuestMembershipId(membershipIdInput);
  if (!membershipId) {
    return { ok: false, status: 400, message: GUEST_MEMBERSHIP_NOT_FOUND_MESSAGE_FA };
  }
  const membership = await findGuestMembershipById(membershipId);
  if (!membership) {
    return { ok: false, status: 404, message: GUEST_MEMBERSHIP_NOT_FOUND_MESSAGE_FA };
  }
  const access = assertGuestMembershipHostAccess(
    activeSchoolOrgPath(req),
    membership.host_school_org_path,
  );
  if (!access.ok) {
    return { ok: false, status: 404, message: GUEST_MEMBERSHIP_NOT_FOUND_MESSAGE_FA };
  }
  const events = await listGuestMembershipEvents(membershipId);
  return { ok: true, events: events.map(publicGuestEventDto) };
}

export async function previewGuestStudentRemovalForHost(
  req: AuthenticatedRequest,
  membershipIdInput: unknown,
): Promise<GuestStudentRemovalPreviewResult> {
  const membershipId = parseGuestMembershipId(membershipIdInput);
  if (!membershipId) {
    return { ok: false, status: 400, message: GUEST_MEMBERSHIP_NOT_FOUND_MESSAGE_FA };
  }
  try {
    return await withInternshipTransaction(async (client) => {
      const membership = await findGuestMembershipById(membershipId, client);
      if (!membership) {
        return { ok: false as const, status: 404, message: GUEST_MEMBERSHIP_NOT_FOUND_MESSAGE_FA };
      }
      const access = assertGuestMembershipHostAccess(
        activeSchoolOrgPath(req),
        membership.host_school_org_path,
      );
      if (!access.ok) {
        return { ok: false as const, status: 404, message: GUEST_MEMBERSHIP_NOT_FOUND_MESSAGE_FA };
      }
      const facts = await loadGuestStudentRemovalFacts({
        studentUserId: membership.student_user_id,
        hostSchoolOrgPath: membership.host_school_org_path,
        academicYear: membership.academic_year,
      }, client);
      facts.membershipStatus = membership.status;
      const identityGate = evaluateGuestEndGate({
        membershipStatus: membership.status,
        actorOrgPath: activeSchoolOrgPath(req),
        hostSchoolOrgPath: membership.host_school_org_path,
        hasFinalGradeOrCertificate: false,
      });
      if (!identityGate.ok && identityGate.reason !== 'already_ended') {
        return { ok: false as const, status: identityGate.status, message: identityGate.message };
      }
      const impact = buildGuestStudentRemovalImpact(facts);
      if (membership.status !== 'active') {
        return {
          ok: true as const,
          impact: {
            ...impact,
            canRemove: false,
            needsAck: false,
            blockReason: 'already_ended',
            message: 'این هنرجوی مهمان قبلاً از فهرست هنرستان میزبان حذف شده است.',
          },
        };
      }
      return { ok: true as const, impact };
    });
  } catch (err) {
    console.error('[guest-student] removal preview failed:', err);
    return { ok: false, status: 500, message: 'بارگذاری عواقب حذف ناموفق بود.' };
  }
}

export async function endGuestStudentMembershipById(
  req: AuthenticatedRequest,
  membershipIdInput: unknown,
  body: unknown,
): Promise<GuestStudentEndResult> {
  const membershipId = parseGuestMembershipId(membershipIdInput);
  if (!membershipId) {
    return { ok: false, status: 400, code: 'invalid_id', message: GUEST_MEMBERSHIP_NOT_FOUND_MESSAGE_FA };
  }

  stripGuestClientBypassFields(body);
  const reasonParsed = sanitizeGuestEndReason(body);
  if (!reasonParsed.ok) {
    return { ok: false, status: 400, code: 'reason_required', message: reasonParsed.message };
  }

  const actor = buildGuestMembershipEventActor(req);
  const actorPath = activeSchoolOrgPath(req);

  try {
    const ended = await withInternshipTransaction(async (client) => {
      const membership = await findGuestMembershipByIdForUpdate(membershipId, client);
      if (!membership) return { kind: 'missing' as const };
      const access = assertGuestMembershipHostAccess(actorPath, membership.host_school_org_path);
      if (!access.ok) return { kind: 'forbidden' as const };
      const facts = await loadGuestStudentRemovalFacts({
        studentUserId: membership.student_user_id,
        hostSchoolOrgPath: membership.host_school_org_path,
        academicYear: membership.academic_year,
      }, client);
      facts.membershipStatus = membership.status;
      const impact = buildGuestStudentRemovalImpact(facts);
      const gate = evaluateGuestEndGate({
        membershipStatus: membership.status,
        actorOrgPath: actorPath,
        hostSchoolOrgPath: membership.host_school_org_path,
        hasFinalGradeOrCertificate: !impact.canRemove,
      });
      if (!gate.ok) {
        return {
          kind: 'blocked' as const,
          status: gate.status,
          code: gate.reason,
          message: gate.message,
          impact,
        };
      }
      if (!isGuestEndConsequencesAcknowledged(body)) {
        return {
          kind: 'blocked' as const,
          status: 400,
          code: 'consequences_ack_required',
          message: GUEST_STUDENT_CONSEQUENCES_ACK_REQUIRED_FA,
          impact,
        };
      }
      const cascade = await applyGuestStudentRemovalCascade(client, {
        studentUserId: membership.student_user_id,
        hostSchoolOrgPath: membership.host_school_org_path,
        academicYear: membership.academic_year,
        actorUserId: actor.userId,
        reason: reasonParsed.reason,
      });
      const row = await endGuestStudentMembership(
        {
          membershipId: membership.id,
          endedByUserId: actor.userId,
          endReason: reasonParsed.reason,
        },
        client,
      );
      if (!row) {
        return {
          kind: 'blocked' as const,
          status: 409,
          code: 'already_ended',
          message: 'این هنرجوی مهمان قبلاً از فهرست هنرستان میزبان حذف شده است.',
          impact,
        };
      }
      await insertGuestMembershipEvent(
        {
          membership: row,
          action: 'removed',
          statusBefore: 'active',
          statusAfter: 'ended',
          actor,
          source: 'manager_ui',
          reason: reasonParsed.reason,
          changes: {
            status: { from: 'active', to: 'ended' },
            cascade,
          },
        },
        client,
      );
      return { kind: 'ok' as const, membership: row, impact };
    });

    if (ended.kind === 'missing' || ended.kind === 'forbidden') {
      return { ok: false, status: 404, code: 'not_found', message: GUEST_MEMBERSHIP_NOT_FOUND_MESSAGE_FA };
    }
    if (ended.kind === 'blocked') {
      return {
        ok: false,
        status: ended.status,
        code: ended.code,
        message: ended.message,
        impact: ended.impact,
      };
    }
    return { ok: true, membership: ended.membership, impact: ended.impact };
  } catch (err) {
    if (err instanceof Error && err.message === 'GUEST_STUDENT_REMOVAL_LOCKED') {
      return {
        ok: false,
        status: 409,
        code: 'has_final_grade_or_certificate',
        message: GUEST_STUDENT_FINAL_LOCK_MESSAGE_FA,
      };
    }
    console.error('[guest-student] end failed:', err);
    return {
      ok: false,
      status: 500,
      code: 'forbidden',
      message: 'حذف هنرجوی مهمان از فهرست ناموفق بود.',
    };
  }
}

/** اگر هنرجو مهمان فعال است، مسیر هنرستان میزبان را برمی‌گرداند. */
export async function resolveGuestHostPlacement(studentUserId: string): Promise<{
  hostSchoolOrgPath: string;
  hostSchoolName: string;
  hostProvinceName: string;
  hostRegionName: string;
} | null> {
  const membership = await findActiveGuestMembershipForStudent(studentUserId);
  if (!membership) return null;
  const host = normalizeOrgPath(membership.host_school_org_path);
  if (!host) return null;
  return {
    hostSchoolOrgPath: host,
    hostSchoolName: str(membership.host_school_name),
    hostProvinceName: str(membership.host_province_name),
    hostRegionName: str(membership.host_region_name),
  };
}

export const GUEST_ORIGIN_LOCKED_MESSAGE_FA =
  'این هنرجو برای کارورزی مهمان هنرستان دیگری است. ثبت و ویرایش محل فقط با مدیر هنرستان میزبان انجام می‌شود.';

/** مدیر هنرستان مبدأ حق mutation کارورزی هنرجوی مهمانِ فعال را ندارد. */
export async function assertGuestInternshipActor(
  actorSchoolOrgPath: string,
  studentUserId: string,
): Promise<{ ok: true; hostSchoolOrgPath: string | null } | { ok: false; status: number; message: string }> {
  const actor = normalizeOrgPath(actorSchoolOrgPath);
  const membership = await findActiveGuestMembershipForStudent(studentUserId);
  if (!membership) return { ok: true, hostSchoolOrgPath: null };
  const host = normalizeOrgPath(membership.host_school_org_path);
  const origin = normalizeOrgPath(membership.origin_school_org_path);
  if (actor && host && actor === host) return { ok: true, hostSchoolOrgPath: host };
  if (actor && origin && actor === origin) {
    return { ok: false, status: 403, message: GUEST_ORIGIN_LOCKED_MESSAGE_FA };
  }
  return { ok: true, hostSchoolOrgPath: host || null };
}

export function guestMembershipRosterFlags(
  membership: GuestStudentMembershipRow,
  mode: 'host' | 'origin',
): Record<string, unknown> {
  const shared = {
    internshipGuestActive: mode === 'host',
    internshipGuestExported: mode === 'origin',
    internshipGuestLocked: mode === 'origin',
    internshipHostSchool: membership.host_school_name || '',
    internshipHostProvince: membership.host_province_name || '',
    internshipHostRegion: membership.host_region_name || '',
    internshipGuestOriginSchool: membership.origin_school_name || '',
    internshipGuestOriginProvince: membership.origin_province_name || '',
    internshipGuestOriginRegion: membership.origin_region_name || '',
  };
  return shared;
}

export async function listHostedGuestStudentsAsRoster(
  _req: AuthenticatedRequest | null | undefined,
  hostSchoolOrgPath?: string,
): Promise<Record<string, unknown>[]> {
  const hostPath = normalizeOrgPath(
    hostSchoolOrgPath || (_req ? activeSchoolOrgPath(_req) : ''),
  );
  if (!hostPath) return [];
  const rows = await listActiveGuestMembershipsForHost(hostPath);
  if (!rows.length) return [];

  return rows.map((row) => {
    const meta = row.meta && typeof row.meta === 'object' ? row.meta : {};
    const name = str(meta.displayName) || str(row.student_user_id);
    const grade = meta.grade != null ? meta.grade : null;
    const major = str(meta.major);
    return {
      id: row.student_user_id,
      role: 'student',
      name,
      nationalId: row.national_id,
      natCode: row.national_id,
      studentCode: row.national_id ? row.national_id.slice(-8) : row.student_user_id.slice(-8),
      school: row.origin_school_name || '-',
      province: row.origin_province_name || '-',
      region: row.origin_region_name || '-',
      path: hostPath,
      grade,
      major,
      majorCode: major,
      course: 'during_year',
      hasInternshipCourseSelection: true,
      internshipGuestActive: true,
      internshipHostSchool: row.host_school_name || '',
      internshipHostProvince: row.host_province_name || '',
      internshipHostRegion: row.host_region_name || '',
      internshipGuestOriginSchool: row.origin_school_name || '',
      internshipGuestOriginProvince: row.origin_province_name || '',
      internshipGuestOriginRegion: row.origin_region_name || '',
      internshipGuestAssignedBy: row.assigned_by_user_id,
      internshipGuestAssignedAt: row.assigned_at,
      internshipGuestMembershipId: row.id,
    };
  });
}
