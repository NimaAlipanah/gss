/**
 * بعد از soft-delete کلاس: سقف زنده را از نو حساب می‌کند و اگر تخصیص اداری
 * از سقف بیشتر باشد، ساعت‌ها را تناسبی کم می‌کند تا منطقه برای APPROVE بلاک نشود.
 */
import { query } from '../db/index.js';
import {
  listAdminStaffLines,
  normalizeAllocatedHours,
  replaceAdminStaffLines,
  sumAllocatedHours,
  type CourseAdminStaffRow,
} from './courseAdminStaffAssignmentsRepo.js';
import {
  appendCourseStaffAssignmentEvent,
  findProfileByCourseAndSchool,
} from './courseStaffAssignmentProfileRepo.js';
import {
  computeSchoolAdminHourCapSummary,
  normalizeAcademicYearKey,
  persistHourCapOnProfile,
  schoolAdminStaffCourseKey,
  type HourCapSummary,
} from './courseStaffHourCap.js';
import {
  canManagerEditStaffAssignmentProfile,
  isStaffAssignmentFinalLockedStatus,
} from './staffAssignmentFlowKeys.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type ScaledAdminHoursLine = {
  personnelId: string;
  personnelPosition: string;
  employeeId: string;
  allocatedHours: number;
};

/**
 * تناسبی کم کردن ساعت‌ها تا مجموع ≤ hourCapTotal (حداکثر ۲ رقم اعشار).
 * اگر سقف ≤ ۰ باشد همه خطوط حذف می‌شوند.
 */
export function scaleAdminAllocatedHoursToCap(
  lines: readonly ScaledAdminHoursLine[],
  hourCapTotal: number,
): { lines: ScaledAdminHoursLine[]; allocated: number; scaled: boolean } {
  const cap = Number(hourCapTotal);
  const safeCap = Number.isFinite(cap) ? Math.max(0, Math.round(cap * 100) / 100) : 0;
  const cleaned = lines
    .map((line) => ({
      personnelId: str(line.personnelId),
      personnelPosition: str(line.personnelPosition) || 'عامل اداری',
      employeeId: str(line.employeeId),
      allocatedHours: normalizeAllocatedHours(line.allocatedHours),
    }))
    .filter((line) => line.personnelId && line.allocatedHours > 0);

  const before = cleaned.reduce((sum, line) => sum + line.allocatedHours, 0);
  if (cleaned.length < 1) {
    return { lines: [], allocated: 0, scaled: false };
  }
  if (safeCap <= 0) {
    return { lines: [], allocated: 0, scaled: before > 0 };
  }
  if (before <= safeCap + 1e-9) {
    return { lines: cleaned, allocated: before, scaled: false };
  }

  const factor = safeCap / before;
  let scaledLines = cleaned.map((line) => ({
    ...line,
    allocatedHours: normalizeAllocatedHours(line.allocatedHours * factor),
  }));
  scaledLines = scaledLines.filter((line) => line.allocatedHours > 0);

  let allocated = scaledLines.reduce((sum, line) => sum + line.allocatedHours, 0);
  // تصحیح خطای گرد کردن — از بزرگ‌ترین خط کم کن تا ≤ cap
  let guard = 0;
  while (allocated > safeCap + 1e-9 && scaledLines.length > 0 && guard++ < 10_000) {
    scaledLines.sort((a, b) => b.allocatedHours - a.allocatedHours);
    const top = scaledLines[0]!;
    const over = Math.round((allocated - safeCap) * 100) / 100;
    const next = normalizeAllocatedHours(top.allocatedHours - Math.max(0.01, over));
    if (next <= 0) {
      scaledLines.shift();
    } else {
      top.allocatedHours = next;
    }
    allocated = scaledLines.reduce((sum, line) => sum + line.allocatedHours, 0);
  }

  return {
    lines: scaledLines,
    allocated: Math.round(allocated * 100) / 100,
    scaled: true,
  };
}

function rowsToScaledLines(rows: CourseAdminStaffRow[]): ScaledAdminHoursLine[] {
  return rows.map((row) => ({
    personnelId: str(row.personnel_id),
    personnelPosition: str(row.personnel_position) || 'عامل اداری',
    employeeId: str(row.employee_id),
    allocatedHours: Number(row.allocated_hours) || 0,
  }));
}

function patchFormDataAdminHours(
  formData: Record<string, unknown> | null | undefined,
  lines: ScaledAdminHoursLine[],
  summary: HourCapSummary,
  allocated: number,
): Record<string, unknown> {
  const fd =
    formData && typeof formData === 'object' ? { ...formData } : ({} as Record<string, unknown>);
  const patchTable = (key: 'adminStaffTable' | 'adminStaffLines' | 'lines') => {
    const raw = fd[key];
    if (!Array.isArray(raw)) return;
    const byId = new Map(lines.map((line) => [line.personnelId, line]));
    fd[key] = raw
      .map((row) => {
        if (!row || typeof row !== 'object') return null;
        const r = row as Record<string, unknown>;
        const pid = str(r.personnelId || r.personnel_id);
        const next = byId.get(pid);
        if (!next) return null;
        return {
          ...r,
          personnelId: next.personnelId,
          allocatedHours: next.allocatedHours,
          allocated_hours: next.allocatedHours,
        };
      })
      .filter(Boolean);
  };
  patchTable('adminStaffTable');
  patchTable('adminStaffLines');
  patchTable('lines');
  if (!Array.isArray(fd.adminStaffTable)) {
    fd.adminStaffTable = lines.map((line) => ({
      personnelId: line.personnelId,
      personnelPosition: line.personnelPosition,
      employeeId: line.employeeId,
      allocatedHours: line.allocatedHours,
      selected: true,
    }));
  }
  fd.hourCapInside = summary.hourCapInside;
  fd.hourCapOutside = summary.hourCapOutside;
  fd.hourCapTotal = summary.hourCapTotal;
  fd.hourCapAllocated = allocated;
  fd.individualHourCap = summary.individualHourCap;
  return fd;
}

export type StaffAssignmentHoursReconcileResult = {
  profileId: string;
  previousAllocated: number;
  newAllocated: number;
  hourCapTotal: number;
  scaled: boolean;
  workflowStatus: string;
};

/**
 * برای پروفایل F07 همان مدرسه+سال (اگر قفل نهایی نباشد):
 * - سقف زنده را persist می‌کند
 * - در صورت نیاز ساعت تخصیص‌ها را تناسبی کم می‌کند
 */
export async function reconcileStaffAssignmentHoursAfterClassSoftDelete(input: {
  schoolOrgPath: string;
  academicYear: string;
  actorUserId: string;
}): Promise<StaffAssignmentHoursReconcileResult | null> {
  const schoolOrgPath = str(input.schoolOrgPath);
  const academicYear = normalizeAcademicYearKey(input.academicYear);
  const actorUserId = str(input.actorUserId) || 'system';
  if (!schoolOrgPath || !academicYear) return null;

  const coursePermissionId = schoolAdminStaffCourseKey(academicYear);
  const profile = await findProfileByCourseAndSchool(coursePermissionId, schoolOrgPath);
  if (!profile) return null;
  // قفل نهایی را دست نزن؛ فقط پروفایل‌های قابل‌ویرایش مدیر (شامل pending منطقه)
  if (
    isStaffAssignmentFinalLockedStatus(profile.workflow_status) ||
    !canManagerEditStaffAssignmentProfile(profile)
  ) {
    return null;
  }

  const summary = await computeSchoolAdminHourCapSummary(schoolOrgPath, academicYear);
  const existingLines = await listAdminStaffLines(coursePermissionId, schoolOrgPath);
  const previousAllocated = sumAllocatedHours(existingLines);
  const scaled = scaleAdminAllocatedHoursToCap(rowsToScaledLines(existingLines), summary.hourCapTotal);

  if (scaled.scaled) {
    await replaceAdminStaffLines({
      coursePermissionId,
      schoolOrgPath,
      profileId: profile.id,
      assignedBy: actorUserId,
      lines: scaled.lines.map((line) => ({
        personnelId: line.personnelId,
        personnelPosition: line.personnelPosition,
        employeeId: line.employeeId,
        allocatedHours: line.allocatedHours,
        selected: true,
      })),
    });
  }

  const allocated = scaled.allocated;
  await persistHourCapOnProfile(profile.id, { ...summary, hourCapAllocated: allocated });

  const mergedForm = patchFormDataAdminHours(
    profile.form_data,
    scaled.lines,
    summary,
    allocated,
  );
  await query(
    `UPDATE internship.course_staff_assignment_profiles
     SET form_data = $2::jsonb, updated_at = NOW()
     WHERE id = $1`,
    [profile.id, JSON.stringify(mergedForm)],
  );

  await appendCourseStaffAssignmentEvent({
    profileId: profile.id,
    action: scaled.scaled ? 'admin_hours_scaled_after_class_delete' : 'hour_cap_refreshed_after_class_delete',
    actorUserId,
    actorRole: 'manager',
    fromStatus: profile.workflow_status,
    toStatus: profile.workflow_status,
    comment: scaled.scaled
      ? `پس از حذف کلاس، ساعت تخصیص از ${previousAllocated} به ${allocated} (سقف ${summary.hourCapTotal}) تعدیل شد.`
      : `پس از حذف کلاس، سقف ساعت به ${summary.hourCapTotal} به‌روز شد.`,
    meta: {
      previousAllocated,
      newAllocated: allocated,
      hourCapTotal: summary.hourCapTotal,
      scaled: scaled.scaled,
      academicYear,
    },
  });

  return {
    profileId: profile.id,
    previousAllocated,
    newAllocated: allocated,
    hourCapTotal: summary.hourCapTotal,
    scaled: scaled.scaled,
    workflowStatus: profile.workflow_status,
  };
}
