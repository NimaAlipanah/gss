import { Router, type IRouter, type Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/auth.js';
import {
  assertModuleViewAccess,
  assertModuleWriteAccess,
  MODULE_ACCESS_READ_ONLY_MESSAGE_FA,
} from '../lib/internshipModuleAccess.js';
import {
  evaluateDailyReportCreateEligibility,
  findActiveClassMembershipForStudent,
  listClassIdsForStaffPersonnel,
  loadPermitDateWindow,
  resolveStaffAuthorRoleForClass,
  studentHasApprovedLocation,
} from '../lib/dailyReportEligibility.js';
import {
  evaluateDailyReportsAvailability,
  loadDailyReportsPolicy,
} from '../lib/dailyReportsPolicy.js';
import {
  appendDailyReportComment,
  findDailyReportByStudentDateClass,
  getDailyReportById,
  insertDailyReport,
  isDailyReportDraft,
  isDailyReportPublished,
  isUniqueViolation,
  listCommentsForReport,
  listDailyReportsForClassIds,
  listDailyReportsForOrgPathPrefix,
  listDailyReportsForSchool,
  listDailyReportsForStudent,
  summarizeDailyReports,
  updateDailyReportContent,
  type DailyReportAuthorRole,
  type DailyReportRow,
  type DailyReportStatus,
} from '../lib/dailyReportsRepo.js';
import {
  expertOrgPathFromRequest,
  isNationwideOrgScope,
  resolveExpertListOrgPathPrefix,
} from '../lib/internshipExpertTerritory.js';
import { isInternshipAppManager, isInternshipHqExpert } from '../lib/hqAccess.js';
import {
  normalizeOrgPath,
  orgPathFromRoleNotation,
  provincePathFromOrgPath,
  regionPathFromOrgPath,
} from '../lib/orgPath.js';
import { activeSchoolOrgPath, isSchoolLevelStaffSession } from '../lib/schoolRoster.js';

const router: IRouter = Router();

const TITLE_MAX = 50;
const BODY_MAX = 300;
const COMMENT_MAX = 500;

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function isStudentSession(req: AuthenticatedRequest): boolean {
  const active = str(req.user?.activeRole).toLowerCase();
  if (active.includes('student') || active.includes('roles.student')) return true;
  const roles = Array.isArray(req.user?.roles) ? req.user!.roles! : [];
  return roles.some((r) => {
    const lower = str(r).toLowerCase();
    return lower.includes('roles.student') || (lower.includes('student') && lower.includes('@'));
  });
}

function isSchoolManagerSession(req: AuthenticatedRequest): boolean {
  return req.user?.role?.level === 'school' && !isStudentSession(req) && isSchoolLevelStaffSession(req);
}

function isExpertSession(req: AuthenticatedRequest): boolean {
  const notations = [
    str(req.user?.activeRole),
    ...(Array.isArray(req.user?.roles) ? req.user!.roles! : []),
  ];
  return notations.some((n) => {
    const lower = n.toLowerCase();
    return (
      lower.includes('region-expert') ||
      lower.includes('province-expert') ||
      lower.includes('roles.hq') ||
      lower.includes('apps.internship.roles.hq') ||
      lower.includes('app-manager')
    );
  });
}

/** فقط ستاد / app-manager مجاز به دید سراسری (prefix خالی). */
function allowNationwideExpertScope(req: AuthenticatedRequest): boolean {
  if (isInternshipAppManager(req) || isInternshipHqExpert(req)) return true;
  const notations = [
    str(req.user?.activeRole),
    ...(Array.isArray(req.user?.roles) ? req.user!.roles! : []),
  ];
  return notations.some((n) => {
    const lower = n.toLowerCase();
    return (
      lower.includes('roles.hq') ||
      lower.includes('apps.internship.roles.hq') ||
      lower.includes('app-manager')
    );
  });
}

function displayName(req: AuthenticatedRequest): string {
  const u = req.user as { id?: string; name?: string; displayName?: string } | undefined;
  return str(u?.name) || str(u?.displayName) || str(u?.id) || 'کاربر';
}

function rowToDto(row: DailyReportRow, comments?: unknown[]) {
  const schoolOrgPath = row.school_org_path;
  return {
    id: row.id,
    studentId: row.student_user_id,
    studentName: row.student_name,
    schoolOrgPath,
    provincePath: provincePathFromOrgPath(schoolOrgPath) || undefined,
    regionPath: regionPathFromOrgPath(schoolOrgPath) || undefined,
    operationalClassId: row.operational_class_id,
    className: str(row.class_name),
    coursePermissionId: row.course_permission_id,
    reportDate: row.report_date,
    title: row.title,
    description: row.body,
    body: row.body,
    status: row.status,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    commentCount: Number(row.comment_count ?? 0) || 0,
    comments: comments ?? undefined,
  };
}

function commentToDto(c: {
  id: string;
  report_id: string;
  author_user_id: string;
  author_role: string;
  author_name: string;
  body: string;
  created_at: string;
}) {
  return {
    id: c.id,
    reportId: c.report_id,
    authorUserId: c.author_user_id,
    authorRole: c.author_role,
    authorName: c.author_name,
    body: c.body,
    createdAt: c.created_at,
  };
}

async function canViewReport(
  req: AuthenticatedRequest,
  row: DailyReportRow,
): Promise<boolean> {
  const userId = str(req.user?.id);
  if (!userId) return false;
  // پیش‌نویس فقط برای خود هنرجو
  if (isDailyReportDraft(row)) {
    return isStudentSession(req) && row.student_user_id === userId;
  }
  if (isStudentSession(req) && row.student_user_id === userId) return true;
  if (isSchoolManagerSession(req)) {
    const school = activeSchoolOrgPath(req);
    return Boolean(school && school === normalizeOrgPath(row.school_org_path));
  }
  const classIds = await listClassIdsForStaffPersonnel(userId);
  if (classIds.includes(str(row.operational_class_id))) return true;
  if (isExpertSession(req)) {
    const scope =
      expertOrgPathFromRequest(req) ||
      normalizeOrgPath(orgPathFromRoleNotation(str(req.user?.activeRole)));
    if (isNationwideOrgScope(scope)) {
      return allowNationwideExpertScope(req);
    }
    return normalizeOrgPath(row.school_org_path).toLowerCase().startsWith(scope.toLowerCase());
  }
  return false;
}

/** تصمیم ذخیره از action سرور — status کلاینت trust نمی‌شود */
function resolveCreateDecision(body: Record<string, unknown>): DailyReportStatus {
  const action = str(body.action || body.decision || body.saveMode).toUpperCase();
  if (action === 'SAVE' || action === 'DRAFT' || action === 'SAVE_DRAFT') return 'draft';
  if (action === 'SUBMIT' || action === 'PUBLISH' || action === 'FINAL') return 'published';
  // پیش‌فرض امن: اگر صریحاً draft خواسته نشده، published (سازگاری با کلاینت قدیمی)
  return 'published';
}

function validateReportFields(input: {
  title: string;
  description: string;
  asDraft: boolean;
}): { ok: true } | { ok: false; message: string } {
  const { title, description, asDraft } = input;
  if (title.length > TITLE_MAX) {
    return { ok: false, message: `عنوان حداکثر ${TITLE_MAX} کاراکتر است.` };
  }
  if (description.length > BODY_MAX) {
    return { ok: false, message: `شرح حداکثر ${BODY_MAX} کاراکتر است.` };
  }
  if (asDraft) {
    if (!title && !description) {
      return { ok: false, message: 'برای پیش‌نویس حداقل عنوان یا شرح را وارد کنید.' };
    }
    return { ok: true };
  }
  if (!title) return { ok: false, message: 'عنوان الزامی است.' };
  if (!description) return { ok: false, message: 'شرح الزامی است.' };
  return { ok: true };
}

async function resolveCommentAuthorRole(
  req: AuthenticatedRequest,
  row: DailyReportRow,
): Promise<DailyReportAuthorRole | null> {
  if (isStudentSession(req)) return null;
  if (isSchoolManagerSession(req)) {
    const school = activeSchoolOrgPath(req);
    if (school && school === normalizeOrgPath(row.school_org_path)) return 'school_manager';
  }
  const staffRole = await resolveStaffAuthorRoleForClass(str(req.user?.id), row.operational_class_id);
  return staffRole;
}

router.get(
  '/access',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    if (!isStudentSession(req)) {
      return res.status(403).json({ ok: false, message: 'فقط هنرجو می‌تواند وضعیت دسترسی ثبت گزارش را ببیند.' });
    }
    const studentUserId = str(req.user?.id);
    const policy = await loadDailyReportsPolicy();
    const policyGate = evaluateDailyReportsAvailability(policy);
    const membership = await findActiveClassMembershipForStudent(studentUserId);
    const window = membership ? await loadPermitDateWindow(membership.coursePermissionId) : null;
    const reportDateQ = str(req.query.reportDate);

    const membershipDto = membership
      ? {
          operationalClassId: membership.operationalClassId,
          className: membership.className,
          coursePermissionId: membership.coursePermissionId,
        }
      : null;

    if (reportDateQ) {
      const eligibility = await evaluateDailyReportCreateEligibility({
        studentUserId,
        reportDate: reportDateQ,
      });
      if (!policyGate.ok) {
        return res.json({
          ok: true,
          data: {
            allowed: false,
            reason: policyGate.message,
            membership: membershipDto,
            window,
            policy: { availability: policy.availability },
          },
        });
      }
      return res.json({
        ok: true,
        data: {
          allowed: eligibility.ok,
          reason: eligibility.ok ? '' : eligibility.message,
          membership: membershipDto,
          window: eligibility.ok ? eligibility.window : window,
          policy: { availability: policy.availability },
        },
      });
    }

    if (!policyGate.ok) {
      return res.json({
        ok: true,
        data: {
          allowed: false,
          reason: policyGate.message,
          membership: membershipDto,
          window,
          policy: { availability: policy.availability },
        },
      });
    }

    const hasLocation = await studentHasApprovedLocation(studentUserId);
    if (!hasLocation) {
      return res.json({
        ok: true,
        data: {
          allowed: false,
          reason: 'تا پیش از تأیید محل کارورزی امکان ثبت گزارش روزانه وجود ندارد.',
          membership: membershipDto,
          window,
          policy: { availability: policy.availability },
        },
      });
    }
    if (!membership) {
      return res.json({
        ok: true,
        data: {
          allowed: false,
          reason: 'هنرجو باید در یک کلاس عملیاتی تکمیل‌شده کلاس‌بندی شده باشد.',
          membership: null,
          window: null,
          policy: { availability: policy.availability },
        },
      });
    }
    if (!window) {
      return res.json({
        ok: true,
        data: {
          allowed: false,
          reason: 'بازهٔ زمانی مجوز دوره برای این کلاس در دسترس نیست.',
          membership: membershipDto,
          window: null,
          policy: { availability: policy.availability },
        },
      });
    }

    return res.json({
      ok: true,
      data: {
        allowed: true,
        reason: '',
        membership: membershipDto,
        window,
        policy: { availability: policy.availability },
      },
    });
  }),
);

router.get(
  '/mine',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    if (!isStudentSession(req)) {
      return res.status(403).json({ ok: false, message: 'فقط هنرجو به لیست گزارش‌های خود دسترسی دارد.' });
    }
    const rows = await listDailyReportsForStudent(str(req.user?.id));
    return res.json({ ok: true, data: rows.map((r) => rowToDto(r)) });
  }),
);

router.get(
  '/analytics/summary',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const viewGate = await assertModuleViewAccess(req, 'hq_reports');
    const regionGate = await assertModuleViewAccess(req, 'region_reports');
    const provinceGate = await assertModuleViewAccess(req, 'province_reports');
    if (!viewGate.ok && !regionGate.ok && !provinceGate.ok && !isExpertSession(req)) {
      return res.status(403).json({ ok: false, message: 'دسترسی به آمار گزارشات ندارید.' });
    }
    const scope = expertOrgPathFromRequest(req);
    const scoped = resolveExpertListOrgPathPrefix({
      allowNationwide: allowNationwideExpertScope(req),
      scopeRaw: scope,
    });
    if (!scoped.ok) {
      return res.status(scoped.status).json({ ok: false, message: scoped.message });
    }
    const data = await summarizeDailyReports({
      schoolOrgPathPrefix: scoped.prefix || undefined,
    });
    return res.json({ ok: true, data });
  }),
);

router.get(
  '/',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    if (isStudentSession(req)) {
      return res.status(403).json({ ok: false, message: 'هنرجو باید از /mine استفاده کند.' });
    }

    if (isSchoolManagerSession(req)) {
      const school = activeSchoolOrgPath(req);
      if (!school) {
        return res.status(403).json({ ok: false, message: 'مسیر مدرسه مشخص نیست.' });
      }
      const rows = await listDailyReportsForSchool(school);
      return res.json({ ok: true, data: rows.map((r) => rowToDto(r)) });
    }

    const classIds = await listClassIdsForStaffPersonnel(str(req.user?.id));
    if (classIds.length) {
      const rows = await listDailyReportsForClassIds(classIds);
      return res.json({ ok: true, data: rows.map((r) => rowToDto(r)) });
    }

    if (isExpertSession(req)) {
      const hqGate = await assertModuleViewAccess(req, 'hq_reports');
      const provinceGate = await assertModuleViewAccess(req, 'province_reports');
      const regionGate = await assertModuleViewAccess(req, 'region_reports');
      if (!hqGate.ok && !provinceGate.ok && !regionGate.ok) {
        return res.status(403).json({
          ok: false,
          message: hqGate.message || provinceGate.message || regionGate.message,
        });
      }
      const scoped = resolveExpertListOrgPathPrefix({
        allowNationwide: allowNationwideExpertScope(req),
        scopeRaw: expertOrgPathFromRequest(req),
      });
      if (!scoped.ok) {
        return res.status(scoped.status).json({ ok: false, message: scoped.message });
      }
      const rows = await listDailyReportsForOrgPathPrefix(scoped.prefix);
      return res.json({ ok: true, data: rows.map((r) => rowToDto(r)) });
    }

    return res.json({ ok: true, data: [] });
  }),
);

router.post(
  '/',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    if (!isStudentSession(req)) {
      return res.status(403).json({ ok: false, message: 'فقط هنرجو می‌تواند گزارش روزانه ثبت کند.' });
    }
    const writeGate = await assertModuleWriteAccess(req, 'daily_reports', MODULE_ACCESS_READ_ONLY_MESSAGE_FA);
    if (!writeGate.ok) {
      return res.status(writeGate.status).json({ ok: false, message: writeGate.message });
    }

    const policy = await loadDailyReportsPolicy();
    const policyGate = evaluateDailyReportsAvailability(policy);
    if (!policyGate.ok) {
      return res.status(409).json({ ok: false, message: policyGate.message });
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const decision = resolveCreateDecision(body);
    const asDraft = decision === 'draft';
    const title = str(body.title);
    const description = str(body.description ?? body.body);
    const fields = validateReportFields({ title, description, asDraft });
    if (!fields.ok) return res.status(400).json({ ok: false, message: fields.message });

    const eligibility = await evaluateDailyReportCreateEligibility({
      studentUserId: str(req.user?.id),
      reportDate: body.reportDate,
    });
    if (!eligibility.ok) {
      const status = eligibility.code === 'invalid_date' ? 400 : 409;
      return res.status(status).json({ ok: false, message: eligibility.message, code: eligibility.code });
    }

    const existing = await findDailyReportByStudentDateClass({
      studentUserId: str(req.user?.id),
      reportDate: eligibility.reportDate,
      operationalClassId: eligibility.membership.operationalClassId,
    });

    if (existing) {
      if (isDailyReportPublished(existing)) {
        return res.status(409).json({
          ok: false,
          message: 'برای این تاریخ و کلاس قبلاً گزارش نهایی ثبت شده است.',
        });
      }
      // به‌روزرسانی پیش‌نویس موجود (مالک = خود هنرجو)
      if (existing.student_user_id !== str(req.user?.id)) {
        return res.status(403).json({ ok: false, message: 'دسترسی مجاز نیست.' });
      }
      const updated = await updateDailyReportContent({
        id: existing.id,
        title,
        body: description,
        reportDate: eligibility.reportDate,
        status: decision,
        coursePermissionId: eligibility.membership.coursePermissionId,
      });
      return res.status(200).json({ ok: true, data: rowToDto(updated!) });
    }

    try {
      const row = await insertDailyReport({
        studentUserId: str(req.user?.id),
        studentName: str(body.studentName) || displayName(req),
        schoolOrgPath: eligibility.membership.schoolOrgPath,
        operationalClassId: eligibility.membership.operationalClassId,
        coursePermissionId: eligibility.membership.coursePermissionId,
        reportDate: eligibility.reportDate,
        title,
        body: description,
        status: decision,
        createdBy: str(req.user?.id),
      });
      return res.status(201).json({ ok: true, data: rowToDto(row) });
    } catch (e) {
      if (isUniqueViolation(e)) {
        return res.status(409).json({
          ok: false,
          message: 'برای این تاریخ و کلاس قبلاً گزارش ثبت شده است.',
        });
      }
      throw e;
    }
  }),
);

router.put(
  '/:id',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    if (!isStudentSession(req)) {
      return res.status(403).json({ ok: false, message: 'فقط هنرجو می‌تواند گزارش خود را ویرایش کند.' });
    }
    const writeGate = await assertModuleWriteAccess(req, 'daily_reports', MODULE_ACCESS_READ_ONLY_MESSAGE_FA);
    if (!writeGate.ok) {
      return res.status(writeGate.status).json({ ok: false, message: writeGate.message });
    }

    const id = str(req.params.id);
    if (!isUuid(id)) return res.status(400).json({ ok: false, message: 'شناسه نامعتبر است.' });

    const existing = await getDailyReportById(id);
    if (!existing) return res.status(404).json({ ok: false, message: 'گزارش یافت نشد.' });
    if (existing.student_user_id !== str(req.user?.id)) {
      return res.status(403).json({ ok: false, message: 'دسترسی به این گزارش مجاز نیست.' });
    }
    if (!isDailyReportDraft(existing)) {
      return res.status(409).json({ ok: false, message: 'گزارش نهایی قابل ویرایش نیست.' });
    }

    const policy = await loadDailyReportsPolicy();
    const policyGate = evaluateDailyReportsAvailability(policy);
    if (!policyGate.ok) {
      return res.status(409).json({ ok: false, message: policyGate.message });
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const decision = resolveCreateDecision(body);
    const asDraft = decision === 'draft';
    const title = str(body.title);
    const description = str(body.description ?? body.body);
    const fields = validateReportFields({ title, description, asDraft });
    if (!fields.ok) return res.status(400).json({ ok: false, message: fields.message });

    const eligibility = await evaluateDailyReportCreateEligibility({
      studentUserId: str(req.user?.id),
      reportDate: body.reportDate ?? existing.report_date,
    });
    if (!eligibility.ok) {
      const status = eligibility.code === 'invalid_date' ? 400 : 409;
      return res.status(status).json({ ok: false, message: eligibility.message, code: eligibility.code });
    }

    // اگر تاریخ عوض شد و ردیف دیگری برای آن تاریخ هست
    if (eligibility.reportDate !== existing.report_date) {
      const clash = await findDailyReportByStudentDateClass({
        studentUserId: str(req.user?.id),
        reportDate: eligibility.reportDate,
        operationalClassId: eligibility.membership.operationalClassId,
      });
      if (clash && clash.id !== existing.id) {
        return res.status(409).json({
          ok: false,
          message: 'برای این تاریخ و کلاس قبلاً گزارش ثبت شده است.',
        });
      }
    }

    try {
      const updated = await updateDailyReportContent({
        id: existing.id,
        title,
        body: description,
        reportDate: eligibility.reportDate,
        status: decision,
        coursePermissionId: eligibility.membership.coursePermissionId,
      });
      return res.json({ ok: true, data: rowToDto(updated!) });
    } catch (e) {
      if (isUniqueViolation(e)) {
        return res.status(409).json({
          ok: false,
          message: 'برای این تاریخ و کلاس قبلاً گزارش ثبت شده است.',
        });
      }
      throw e;
    }
  }),
);

router.get(
  '/:id',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const id = str(req.params.id);
    if (!isUuid(id)) return res.status(400).json({ ok: false, message: 'شناسه نامعتبر است.' });
    const row = await getDailyReportById(id);
    if (!row) return res.status(404).json({ ok: false, message: 'گزارش یافت نشد.' });
    if (!(await canViewReport(req, row))) {
      return res.status(403).json({ ok: false, message: 'دسترسی به این گزارش مجاز نیست.' });
    }
    const comments = isDailyReportPublished(row) ? await listCommentsForReport(id) : [];
    return res.json({
      ok: true,
      data: rowToDto(
        row,
        comments.map(commentToDto),
      ),
    });
  }),
);

router.post(
  '/:id/comments',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const id = str(req.params.id);
    if (!isUuid(id)) return res.status(400).json({ ok: false, message: 'شناسه نامعتبر است.' });
    if (isStudentSession(req)) {
      return res.status(403).json({ ok: false, message: 'هنرجو نمی‌تواند روی گزارش کامنت بگذارد.' });
    }

    const writeGate = await assertModuleWriteAccess(req, 'reports_review', MODULE_ACCESS_READ_ONLY_MESSAGE_FA);
    const row = await getDailyReportById(id);
    if (!row) return res.status(404).json({ ok: false, message: 'گزارش یافت نشد.' });
    if (isDailyReportDraft(row)) {
      return res.status(404).json({ ok: false, message: 'گزارش یافت نشد.' });
    }
    if (!isDailyReportPublished(row)) {
      return res.status(409).json({ ok: false, message: 'فقط روی گزارش نهایی می‌توان کامنت گذاشت.' });
    }

    const authorRole = await resolveCommentAuthorRole(req, row);
    if (!authorRole) {
      return res.status(403).json({
        ok: false,
        message: writeGate.ok ? 'اجازهٔ کامنت برای این گزارش را ندارید.' : writeGate.message,
      });
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const text = str(body.body ?? body.comment ?? body.text);
    if (!text) return res.status(400).json({ ok: false, message: 'متن کامنت الزامی است.' });
    if (text.length > COMMENT_MAX) {
      return res.status(400).json({ ok: false, message: `کامنت حداکثر ${COMMENT_MAX} کاراکتر است.` });
    }

    const comment = await appendDailyReportComment({
      reportId: id,
      authorUserId: str(req.user?.id),
      authorRole,
      authorName: displayName(req),
      body: text,
    });
    return res.status(201).json({ ok: true, data: commentToDto(comment) });
  }),
);

export default router;
