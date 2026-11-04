/**
 * متای امن برای رویدادهای ویزارد — بدون payload حجیم.
 */
function str(v: unknown): string {
  return String(v ?? '').trim();
}

function pickStudentCount(fd: Record<string, unknown>): number | undefined {
  if (Array.isArray(fd.studentIds)) return fd.studentIds.length;
  if (Array.isArray(fd.selectedStudentIds)) return fd.selectedStudentIds.length;
  return undefined;
}

function pickAdminStaffCount(fd: Record<string, unknown>): number | undefined {
  const table = fd.adminStaffTable ?? fd.adminStaffLines ?? fd.lines;
  if (!Array.isArray(table)) return undefined;
  return table.filter(
    (row) =>
      row &&
      typeof row === 'object' &&
      (row as { selected?: boolean }).selected !== false,
  ).length;
}

export function buildWizardEventMeta(input: {
  wizardStep?: number;
  currentNode?: string | null;
  flowInstanceId?: string | null;
  formData?: Record<string, unknown>;
  saveMode?: string;
  flowKey?: string;
}): Record<string, unknown> {
  const fd = input.formData && typeof input.formData === 'object' ? input.formData : {};
  const formSnapshot: Record<string, unknown> = {};

  const coursePermissionId = str(fd.coursePermissionId) || str(fd.approvedCoursePermissionId);
  if (coursePermissionId) formSnapshot.coursePermissionId = coursePermissionId;

  const className = str(fd.className);
  if (className) formSnapshot.className = className;

  const studentCount = pickStudentCount(fd);
  if (studentCount != null) formSnapshot.studentCount = studentCount;

  const internalMentorId = str(fd.internalMentorId) || str(fd.supervisorId);
  if (internalMentorId) formSnapshot.internalMentorId = internalMentorId;

  const adminStaffCount = pickAdminStaffCount(fd);
  if (adminStaffCount != null) formSnapshot.adminStaffCount = adminStaffCount;

  if (fd.hourCapTotal != null) formSnapshot.hourCapTotal = fd.hourCapTotal;
  if (fd.hourCapAllocated != null) formSnapshot.hourCapAllocated = fd.hourCapAllocated;
  if (fd.totalHourCap != null) formSnapshot.totalHourCap = fd.totalHourCap;
  if (fd.allocatedHours != null) formSnapshot.allocatedHours = fd.allocatedHours;

  return {
    wizardStep: input.wizardStep,
    currentNode: input.currentNode ?? null,
    flowInstanceId: input.flowInstanceId ?? null,
    saveMode: input.saveMode ?? null,
    flowKey: input.flowKey ?? null,
    recordedAt: new Date().toISOString(),
    formSnapshot,
  };
}
