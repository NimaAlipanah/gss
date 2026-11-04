import type { AuthenticatedRequest } from '../middleware/auth.js';
import type { PoolClient } from 'pg';
import { query } from '../db/index.js';
import {
  listAdminStaffLines,
  normalizeAllocatedHours,
  sumAllocatedHours,
  type AdminStaffLineInput,
  type CourseAdminStaffRow,
} from './courseAdminStaffAssignmentsRepo.js';
import {
  academicYearsMatch,
  computeCourseHourCapSummary,
  isSchoolAdminStaffScope,
  loadStaffHourCapParams,
  parseSchoolAdminStaffAcademicYear,
} from './courseStaffHourCap.js';
import { listAdministrativePersonnel, activeSchoolOrgPath } from './schoolRoster.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

type StaffAssignReqCache = {
  supervisorsReady?: Record<string, true>;
  hourCap?: Record<string, Awaited<ReturnType<typeof computeCourseHourCapSummary>>>;
};

function staffAssignCache(req: AuthenticatedRequest): StaffAssignReqCache {
  const anyReq = req as AuthenticatedRequest & { __staffAssignCache?: StaffAssignReqCache };
  if (!anyReq.__staffAssignCache) anyReq.__staffAssignCache = {};
  return anyReq.__staffAssignCache;
}

export async function assertAllSupervisorsReadyCached(
  req: AuthenticatedRequest,
  coursePermissionId: string,
  schoolOrgPath: string,
): Promise<void> {
  const key = `${str(coursePermissionId)}|${str(schoolOrgPath)}`;
  const cache = staffAssignCache(req);
  if (!cache.supervisorsReady) cache.supervisorsReady = {};
  if (cache.supervisorsReady[key]) return;
  await assertAllSupervisorsReady(coursePermissionId, schoolOrgPath);
  cache.supervisorsReady[key] = true;
}

export async function computeCourseHourCapSummaryCached(
  req: AuthenticatedRequest,
  coursePermissionId: string,
  schoolOrgPath: string,
): Promise<Awaited<ReturnType<typeof computeCourseHourCapSummary>>> {
  const key = `${str(coursePermissionId)}|${str(schoolOrgPath)}`;
  const cache = staffAssignCache(req);
  if (!cache.hourCap) cache.hourCap = {};
  if (cache.hourCap[key]) return cache.hourCap[key];
  const summary = await computeCourseHourCapSummary(coursePermissionId, schoolOrgPath);
  cache.hourCap[key] = summary;
  return summary;
}

async function countClassifiedForScope(
  coursePermissionId: string,
  schoolOrgPath: string,
  readyOnly: boolean,
): Promise<number> {
  const school = str(schoolOrgPath);
  const ay = parseSchoolAdminStaffAcademicYear(coursePermissionId);
  if (isSchoolAdminStaffScope(coursePermissionId)) {
    if (!ay) return 0;
    const r = await query<{
      academic_year: string;
      class_staff_status: string;
      classification_complete: boolean;
    }>(
      `SELECT academic_year, class_staff_status, classification_complete
       FROM internship.operational_classes
       WHERE school_org_path = $1
         AND classification_complete = true
         AND status NOT IN ('archived', 'deleted')`,
      [school],
    );
    return r.rows.filter((row) => {
      if (!academicYearsMatch(row.academic_year, ay)) return false;
      if (!readyOnly) return true;
      const st = str(row.class_staff_status);
      return st === 'supervisor_assigned' || st === 'complete';
    }).length;
  }

  const r = readyOnly
    ? await query<{ c: number }>(
        `SELECT COUNT(*)::int AS c
         FROM internship.operational_classes
         WHERE course_permission_id = $1
           AND school_org_path = $2
           AND classification_complete = true
           AND status NOT IN ('archived', 'deleted')
           AND class_staff_status NOT IN ('supervisor_assigned', 'complete')`,
        [str(coursePermissionId), school],
      )
    : await query<{ c: number }>(
        `SELECT COUNT(*)::int AS c
         FROM internship.operational_classes
         WHERE course_permission_id = $1
           AND school_org_path = $2
           AND classification_complete = true
           AND status NOT IN ('archived', 'deleted')`,
        [str(coursePermissionId), school],
      );
  if (readyOnly) return r.rows[0]?.c ?? 0;
  return r.rows[0]?.c ?? 0;
}

export async function assertHasClassifiedClass(
  coursePermissionId: string,
  schoolOrgPath: string,
): Promise<void> {
  if (isSchoolAdminStaffScope(coursePermissionId)) {
    const n = await countClassifiedForScope(coursePermissionId, schoolOrgPath, false);
    if (n < 1) {
      throw new Error('حداقل یک کلاس کلاس‌بندی‌شده برای این دوره تحصیلی لازم است.');
    }
    return;
  }
  const r = await query<{ c: number }>(
    `SELECT COUNT(*)::int AS c
     FROM internship.operational_classes
     WHERE course_permission_id = $1
       AND school_org_path = $2
       AND classification_complete = true
       AND status NOT IN ('archived', 'deleted')`,
    [str(coursePermissionId), str(schoolOrgPath)],
  );
  if ((r.rows[0]?.c ?? 0) < 1) {
    throw new Error('حداقل یک کلاس با کلاس‌بندی تکمیل‌شده برای این دوره لازم است.');
  }
}

export async function assertAllSupervisorsReady(
  coursePermissionId: string,
  schoolOrgPath: string,
): Promise<void> {
  if (isSchoolAdminStaffScope(coursePermissionId)) {
    const ay = parseSchoolAdminStaffAcademicYear(coursePermissionId);
    if (!ay) throw new Error('دوره تحصیلی نامعتبر است.');
    const r = await query<{
      academic_year: string;
      class_staff_status: string;
      classification_complete: boolean;
    }>(
      `SELECT academic_year, class_staff_status, classification_complete
       FROM internship.operational_classes
       WHERE school_org_path = $1
         AND classification_complete = true
         AND status NOT IN ('archived', 'deleted')`,
      [str(schoolOrgPath)],
    );
    const missing = r.rows.filter((row) => {
      if (!academicYearsMatch(row.academic_year, ay)) return false;
      const st = str(row.class_staff_status);
      return st !== 'supervisor_assigned' && st !== 'complete';
    }).length;
    if (missing > 0) {
      throw new Error(
        'همه کلاس‌های کلاس‌بندی‌شده این دوره تحصیلی باید مربی ناظر داشته باشند.',
      );
    }
    return;
  }

  const r = await query<{ c: number }>(
    `SELECT COUNT(*)::int AS c
     FROM internship.operational_classes
     WHERE course_permission_id = $1
       AND school_org_path = $2
       AND classification_complete = true
       AND status NOT IN ('archived', 'deleted')
       AND class_staff_status NOT IN ('supervisor_assigned', 'complete')`,
    [str(coursePermissionId), str(schoolOrgPath)],
  );
  if ((r.rows[0]?.c ?? 0) > 0) {
    throw new Error(
      'همه کلاس‌های این دوره باید در فرآیند کلاس‌بندی مربی ناظر داشته باشند.',
    );
  }
}

async function assertAdministrativePersonnelIds(
  req: AuthenticatedRequest,
  personnelIds: string[],
): Promise<void> {
  // فقط اسکوپ UPRO مدرسه — بدون lookup سنگین HRM (برای submit کافی است)
  const roster = await listAdministrativePersonnel(req);
  const allowedSet = new Set(roster.map((row) => str(row.id)).filter(Boolean));
  for (const id of personnelIds) {
    if (!allowedSet.has(id)) {
      throw new Error('عوامل اداری باید از پرسنل اداری هنرستان انتخاب شوند.');
    }
  }
}

/**
 * سقف فردی چندمدرسه‌ای: جمع ساعت تخصیص‌یافتهٔ همان فرد در همه مدارس (همان سال)
 * نباید از individualCap بیشتر شود — مستقل از سمت و مستقل از ساعت ابلاغ HRM.
 */
export async function assertCrossSchoolPersonnelHourCap(input: {
  schoolOrgPath: string;
  personnelId: string;
  hoursHere: number;
  academicYear: string;
}): Promise<void> {
  const school = str(input.schoolOrgPath);
  const personnelId = str(input.personnelId);
  const hoursHere = Number(input.hoursHere) || 0;
  const ay = str(input.academicYear);
  if (!personnelId || hoursHere <= 0) return;

  const other = await query<{
    school_org_path: string;
    course_permission_id: string;
    allocated_hours: string;
  }>(
    `SELECT school_org_path, course_permission_id, allocated_hours::text AS allocated_hours
     FROM internship.course_admin_staff_assignments
     WHERE personnel_id = $1
       AND status = 'active'
       AND school_org_path <> $2`,
    [personnelId, school],
  );

  let otherHours = 0;
  for (const row of other.rows) {
    const otherAy = parseSchoolAdminStaffAcademicYear(row.course_permission_id);
    if (ay && otherAy && !academicYearsMatch(ay, otherAy)) continue;
    otherHours += Number(row.allocated_hours) || 0;
  }

  const caps = await loadStaffHourCapParams();
  const personalMax = caps.individualCap;
  const total = hoursHere + otherHours;
  if (total > personalMax + 1e-6) {
    throw new Error(
      `سقف ساعت تخصیصی فرد رعایت نشده است. مجموع ساعت این فرد در همه مدارس (${total}) از سقف مجاز (${personalMax}) بیشتر است.`,
    );
  }
}

/** @deprecated نام قدیمی — به assertCrossSchoolPersonnelHourCap منتقل شد */
export async function assertDualSchoolManagerHours(input: {
  schoolOrgPath: string;
  personnelId: string;
  hoursHere: number;
  thisSchoolCapTotal: number;
  academicYear: string;
}): Promise<void> {
  await assertCrossSchoolPersonnelHourCap({
    schoolOrgPath: input.schoolOrgPath,
    personnelId: input.personnelId,
    hoursHere: input.hoursHere,
    academicYear: input.academicYear,
  });
}

export async function prepareAdminStaffLinesForPersist(
  req: AuthenticatedRequest,
  coursePermissionId: string,
  schoolOrgPath: string,
  lines: AdminStaffLineInput[],
  options?: { requireAtLeastOne?: boolean },
): Promise<AdminStaffLineInput[]> {
  const selected = lines.filter((line) => line.selected !== false && str(line.personnelId));
  if (options?.requireAtLeastOne && !selected.length) {
    throw new Error('انتخاب حداقل یک عامل اداری الزامی است.');
  }
  if (!selected.length) return [];

  await assertAdministrativePersonnelIds(
    req,
    selected.map((line) => str(line.personnelId)),
  );

  const summary = await computeCourseHourCapSummaryCached(req, coursePermissionId, schoolOrgPath);
  let allocated = 0;
  for (const line of selected) {
    const hours = normalizeAllocatedHours(line.allocatedHours);
    if (hours <= 0) {
      throw new Error('ساعت تخصیصی هر عامل اداری باید بزرگ‌تر از صفر باشد.');
    }
    if (hours > summary.individualHourCap) {
      throw new Error(
        `حداکثر ساعت قابل تخصیص برای هر نفر ${summary.individualHourCap} ساعت است.`,
      );
    }
    allocated += hours;
  }
  if (allocated > summary.hourCapTotal) {
    throw new Error(
      `مجموع ساعت‌های تخصیص‌یافته (${allocated}) از سقف کل دوره (${summary.hourCapTotal}) بیشتر است.`,
    );
  }

  for (const line of selected) {
    await assertCrossSchoolPersonnelHourCap({
      schoolOrgPath,
      personnelId: str(line.personnelId),
      hoursHere: normalizeAllocatedHours(line.allocatedHours),
      academicYear: summary.academicYear,
    });
  }

  const rosterByPersonnel = new Map<
    string,
    {
      employeeId: string;
      personnelPosition: string;
      personnelSource: 'hrm_eblagh' | 'school_personnel_view';
      hasHrmEblagh: boolean;
      sourceMeta: Record<string, unknown>;
    }
  >();
  try {
    const { listAdministrativePersonnelFromHrm } = await import('./hrmAdministrativePersonnel.js');
    const roster = await listAdministrativePersonnelFromHrm(req, schoolOrgPath);
    for (const person of roster) {
      const pid = str(person.personnelId || person.id);
      if (!pid) continue;
      const source = str(person.source) === 'school_personnel_view' ? 'school_personnel_view' : 'hrm_eblagh';
      const meta =
        person.sourceMeta && typeof person.sourceMeta === 'object' && !Array.isArray(person.sourceMeta)
          ? (person.sourceMeta as Record<string, unknown>)
          : {};
      rosterByPersonnel.set(pid, {
        employeeId: str(person.employeeId),
        personnelPosition: str(person.personnelPosition) || 'ADMINISTRATIVE',
        personnelSource: source,
        hasHrmEblagh: person.hasHrmEblagh === true || (person.hasHrmEblagh == null && source === 'hrm_eblagh'),
        sourceMeta: meta,
      });
    }
  } catch (err) {
    console.warn('[prepareAdminStaffLinesForPersist] cadre roster failed', err);
    throw new Error('فهرست عوامل اداری مدرسه در دسترس نیست؛ ذخیره انجام نشد.');
  }

  return selected.map((line) => {
    const pid = str(line.personnelId);
    const fromRoster = rosterByPersonnel.get(pid);
    if (!fromRoster) {
      throw new Error('عوامل اداری باید از پرسنل اداری هنرستان انتخاب شوند.');
    }
    return {
      personnelId: pid,
      personnelPosition: fromRoster.personnelPosition,
      employeeId: fromRoster.employeeId,
      allocatedHours: line.allocatedHours,
      selected: line.selected,
      personnelSource: fromRoster.personnelSource,
      hasHrmEblagh: fromRoster.hasHrmEblagh,
      sourceMeta: fromRoster.sourceMeta,
    };
  });
}

export async function validateAdminStaffLines(
  req: AuthenticatedRequest,
  coursePermissionId: string,
  schoolOrgPath: string,
  lines: AdminStaffLineInput[],
  options?: {
    requireAtLeastOne?: boolean;
    profileId?: string | null;
    client?: PoolClient;
  },
): Promise<CourseAdminStaffRow[]> {
  const linesToPersist = await prepareAdminStaffLinesForPersist(
    req,
    coursePermissionId,
    schoolOrgPath,
    lines,
    { requireAtLeastOne: options?.requireAtLeastOne },
  );
  if (!linesToPersist.length) return [];

  const { replaceAdminStaffLines } = await import('./courseAdminStaffAssignmentsRepo.js');
  return replaceAdminStaffLines({
    coursePermissionId,
    schoolOrgPath,
    lines: linesToPersist,
    assignedBy: str(req.user?.id),
    profileId: options?.profileId,
    client: options?.client,
  });
}

/**
 * Fail-closed: خطوط تخصیص اداری را با سقف زنده (کلاس‌های غیر deleted) و مربی ناظر چک می‌کند.
 * برای submit به منطقه و برای APPROVE نهایی منطقه — تا soft-delete بعد از ارسال سقف را دور نزند.
 */
export async function assertAdminStaffLinesReadyForRegionFinalize(
  coursePermissionId: string,
  schoolOrgPath: string,
  options?: { lines?: CourseAdminStaffRow[] },
): Promise<{
  adminLines: CourseAdminStaffRow[];
  allocated: number;
  summary: Awaited<ReturnType<typeof computeCourseHourCapSummary>>;
}> {
  await assertAllSupervisorsReady(coursePermissionId, schoolOrgPath);
  const adminLines =
    options?.lines ?? (await listAdminStaffLines(coursePermissionId, schoolOrgPath));
  if (!adminLines.length) {
    throw new Error('هیچ عامل اداری با ساعت تخصیص‌یافته برای ثبت نهایی وجود ندارد.');
  }
  const summary = await computeCourseHourCapSummary(coursePermissionId, schoolOrgPath);
  const allocated = sumAllocatedHours(adminLines);
  if (allocated > summary.hourCapTotal) {
    throw new Error(
      `مجموع ساعت‌های تخصیص‌یافته (${allocated}) از سقف مجاز دوره (${summary.hourCapTotal}) بیشتر است. در صورت حذف کلاس، تخصیص را اصلاح و دوباره ارسال کنید.`,
    );
  }
  for (const line of adminLines) {
    const hours = Number(line.allocated_hours) || 0;
    if (hours > summary.individualHourCap) {
      throw new Error(
        `حداکثر ساعت قابل تخصیص برای هر نفر ${summary.individualHourCap} ساعت است.`,
      );
    }
    await assertCrossSchoolPersonnelHourCap({
      schoolOrgPath,
      personnelId: str(line.personnel_id),
      hoursHere: hours,
      academicYear: summary.academicYear,
    });
  }
  return { adminLines, allocated, summary };
}

export async function assertReadyForRegionSubmit(
  req: AuthenticatedRequest,
  coursePermissionId: string,
  schoolOrgPath: string,
): Promise<{ adminLines: CourseAdminStaffRow[]; allocated: number }> {
  await assertAllSupervisorsReadyCached(req, coursePermissionId, schoolOrgPath);
  const adminLines = await listAdminStaffLines(coursePermissionId, schoolOrgPath);
  if (!adminLines.length) {
    throw new Error('انتخاب حداقل یک عامل اداری الزامی است.');
  }
  const summary = await computeCourseHourCapSummaryCached(req, coursePermissionId, schoolOrgPath);
  const allocated = sumAllocatedHours(adminLines);
  if (allocated > summary.hourCapTotal) {
    throw new Error('مجموع ساعت‌های تخصیص‌یافته از سقف مجاز بیشتر است.');
  }
  for (const line of adminLines) {
    const hours = Number(line.allocated_hours) || 0;
    if (hours > summary.individualHourCap) {
      throw new Error(
        `حداکثر ساعت قابل تخصیص برای هر نفر ${summary.individualHourCap} ساعت است.`,
      );
    }
    await assertCrossSchoolPersonnelHourCap({
      schoolOrgPath,
      personnelId: str(line.personnel_id),
      hoursHere: hours,
      academicYear: summary.academicYear,
    });
  }
  return { adminLines, allocated };
}

/** هنرآموز/استادکار/دبیر در لیست عوامل اداری مجاز نیست — gate از همان roster HRM استفاده می‌کند. */
export async function assertNoSupervisorAsAdminStaff(
  req: AuthenticatedRequest,
  personnelIds: string[],
): Promise<void> {
  if (!personnelIds.length) return;
  const { listAdministrativePersonnelFromHrm } = await import('./hrmAdministrativePersonnel.js');
  const schoolOrgPath = activeSchoolOrgPath(req);
  const roster = await listAdministrativePersonnelFromHrm(req, schoolOrgPath || undefined);
  const allowed = new Set(roster.map((row) => str(row.personnelId || row.id)).filter(Boolean));
  for (const id of personnelIds) {
    if (!allowed.has(str(id))) {
      throw new Error('عوامل اداری باید از پرسنل اداری هنرستان با ابلاغ HRM معتبر انتخاب شوند.');
    }
  }
}
