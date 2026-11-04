import { Router, type IRouter } from 'express';
import { asyncRoute, type AuthenticatedRequest } from '../middleware/auth.js';
import {
  findInternshipEligiblePrincipalRolesForPerson,
  findInternshipEligibleStudentRolesForPerson,
  resolveInternshipEffectiveSessionAccess,
} from '../lib/vocationalSchoolAccess.js';
import {
  isGeneralAdminRoleNotation,
  isInternshipRelevantRoleNotation,
} from '../lib/vocational/index.js';

const router: IRouter = Router();

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function uniqueRoles(roles: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of roles) {
    const r = str(raw);
    if (!r || seen.has(r)) continue;
    seen.add(r);
    out.push(r);
  }
  return out;
}

/**
 * GET /access/effective-session
 * نقش‌های واجد کارورزی + activeRole پیشنهادی برای سوئیچر.
 * فقط برای سشن خود کاربر (هدر Gateway)؛ بدون پارامتر personId از کلاینت.
 *
 * برای لیست admin/student: علاوه بر فیلتر هدر، همیشه نقش‌های UPRO واجد سال جاری را
 * از Base Entity می‌آورد تا سوئیچر به هدر تک‌نقشی Gateway وابسته نباشد
 * و مدرسهٔ غیرواجد (مثل Amini) در لیست نماند / هنرجو پس از strip هدر گم نشود.
 */
router.get(
  '/effective-session',
  asyncRoute(async (req: AuthenticatedRequest, res) => {
    // Gateway معمولاً همهٔ نقش‌های سشن را می‌فرستد — فقط کارورزی وارد pipeline شود.
    const before = uniqueRoles(Array.isArray(req.user?.roles) ? req.user!.roles! : []).filter(
      isInternshipRelevantRoleNotation,
    );
    const personId = str(req.user?.id ?? req.headers['x-user-id']);
    const activeHeaderRaw = str(req.user?.activeRole ?? req.headers['x-active-role']);
    const activeHeader =
      activeHeaderRaw && isInternshipRelevantRoleNotation(activeHeaderRaw) ? activeHeaderRaw : '';

    try {
      // هدف این endpoint برگرداندن لیست واجد است — denial بلوک نمی‌کند.
      // کاربر ممکن است هدر Amini (غیرواجد) داشته باشد ولی در UPRO Velayat (واجد) داشته باشد.
      const result = await resolveInternshipEffectiveSessionAccess({
        personId,
        rolesBefore: before,
        activeRoleHeader: activeHeader,
      });

      // لیست واجد از UPRO — مستقل از هدر تک‌نقشی / strip هنرجو در Gateway
      const [eligibleAdmins, eligibleStudents] = personId
        ? await Promise.all([
            findInternshipEligiblePrincipalRolesForPerson(personId),
            findInternshipEligibleStudentRolesForPerson(personId),
          ])
        : [[], []];

      const nonAdmin = result.roles.filter(
        (r) => isInternshipRelevantRoleNotation(r) && !isGeneralAdminRoleNotation(r),
      );
      const adminRoles =
        eligibleAdmins.length > 0
          ? eligibleAdmins
          : result.roles.filter(isGeneralAdminRoleNotation);
      const roles = uniqueRoles([...nonAdmin, ...adminRoles, ...eligibleStudents]).filter(
        isInternshipRelevantRoleNotation,
      );

      if (roles.length === 0) {
        res.status(403).json({
          ok: false,
          code: result.denial.code ?? 'INTERNSHIP_VOCATIONAL_SCHOOL_REQUIRED',
          message: result.denial.message ?? 'دسترسی کارورزی برای این کاربر مجاز نیست.',
        });
        return;
      }

      const activeRole =
        result.activeRole && roles.includes(result.activeRole)
          ? result.activeRole
          : activeHeader && roles.includes(activeHeader)
            ? activeHeader
            : roles[0] ?? null;

      res.setHeader('Cache-Control', 'private, no-store');
      res.json({
        ok: true,
        data: {
          roles,
          activeRole,
        },
      });
    } catch (err) {
      console.error('GET /access/effective-session:', err);
      res.status(503).json({
        ok: false,
        message: 'خطا در بررسی دسترسی کارورزی.',
      });
    }
  }),
);

export default router;
