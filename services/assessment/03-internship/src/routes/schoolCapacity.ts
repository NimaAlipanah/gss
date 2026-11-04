import { Router, type IRouter } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/auth.js';
import { resolveSchoolLocalIdForUser } from '../lib/baseEntityClient.js';
import {
  getSidaCapacityMode,
  schoolCapacityDevFallbackEnabled,
} from '../integrations/meduSida/config.js';
import {
  academicYearLabelToTimeYearTypeId,
  buildDevSidaSchoolCapacityFallback,
  filterMajorsByGradeToPermitGrades,
  resolveSchoolCapacityForPeriod,
  SIDA_PERMIT_TIME_DORE_TYPE_IDS,
  SIDA_SCHOOL_SERVICE_CONNECTION_ERROR_FA,
  type MajorsByGrade,
  type SchoolCapacitySource,
  type SidaSchoolCapacityRow,
} from '../integrations/meduSida/schoolCapacity.js';
import {
  collectMajorIdsFromMajorsByGrade,
  enrichMajorsByGradeWithCatalog,
  getMajorLabelsByIds,
} from '../lib/majorInternshipCatalogRepo.js';
import { isSchoolOrgPath } from '../lib/orgPath.js';

const router: IRouter = Router();

function str(v: unknown): string {
  return String(v ?? '').trim();
}

/**
 * GET /school-capacity?periodType=during_year&academicYear=1404-1405
 * SchoolId از local_id مدرسهٔ نقش فعال (base-entity) — مشابه پیش‌ثبت‌نام.
 * periodType فقط برای فرم مجوز است؛ ظرفیت سیدا اجتماع ضمن‌سال (1) و تابستان (2) است.
 */
router.get(
  '/',
  asyncRoute(async (req: AuthenticatedRequest, res) => {
    const resolved = await resolveSchoolLocalIdForUser(req);
    if (!resolved?.orgPath) {
      res.status(400).json({
        ok: false,
        message: 'مسیر سازمانی نقش فعال یافت نشد.',
      });
      return;
    }
    if (!isSchoolOrgPath(resolved.orgPath)) {
      res.status(400).json({
        ok: false,
        message:
          'برای بارگذاری رشته‌های مدرسه باید در سوییچر نقش، مدرسهٔ خود (مثلاً شهیدباهنر۱) را انتخاب کنید — نه نقش ستاد یا استان.',
        orgPath: resolved.orgPath,
        activeRole: str(req.user?.activeRole),
      });
      return;
    }
    if (!resolved.schoolLocalId) {
      res.status(400).json({
        ok: false,
        message: 'کد مدرسه (local_id) در base-entity برای این واحد یافت نشد.',
        orgPath: resolved.orgPath,
      });
      return;
    }

    const schoolIdNum = parseInt(resolved.schoolLocalId, 10);
    if (!Number.isFinite(schoolIdNum) || schoolIdNum <= 0) {
      res.status(400).json({ ok: false, message: 'کد مدرسه نامعتبر است' });
      return;
    }

    const periodType = str(req.query.periodType) || 'during_year';
    const academicYear =
      str(req.query.academicYear) || str(process.env.INTERNSHIP_ACADEMIC_YEAR) || '1404-1405';
    const timeYearTypeId = academicYearLabelToTimeYearTypeId(academicYear);
    const timeDoreTypeIds = [...SIDA_PERMIT_TIME_DORE_TYPE_IDS];

    try {
      let rows: SidaSchoolCapacityRow[] = [];
      let majorsByGrade: MajorsByGrade = {};
      let capacitySource: SchoolCapacitySource = 'sida';
      let resolvedTimeDoreTypeId = timeDoreTypeIds[0]!;
      let resolvedTimeDoreTypeIds = timeDoreTypeIds;

      if (getSidaCapacityMode() === 'mock') {
        const fb = buildDevSidaSchoolCapacityFallback(schoolIdNum);
        rows = fb.rows;
        majorsByGrade = fb.majorsByGrade;
        capacitySource = fb.source;
      } else {
        try {
          const live = await resolveSchoolCapacityForPeriod({
            schoolId: schoolIdNum,
            timeYearTypeId,
          });
          rows = live.rows;
          majorsByGrade = live.majorsByGrade;
          capacitySource = live.capacitySource;
          resolvedTimeDoreTypeId = live.timeDoreTypeId;
          resolvedTimeDoreTypeIds = live.timeDoreTypeIds;
        } catch (sidaErr) {
          if (!schoolCapacityDevFallbackEnabled()) throw sidaErr;
          console.warn(
            'GET /school-capacity: Sida unavailable, using sample Sida dev fallback:',
            sidaErr instanceof Error ? sidaErr.message : sidaErr,
          );
          const fb = buildDevSidaSchoolCapacityFallback(schoolIdNum);
          rows = fb.rows;
          majorsByGrade = fb.majorsByGrade;
          capacitySource = fb.source;
        }
      }
      const majorIds = collectMajorIdsFromMajorsByGrade(majorsByGrade);
      const majorLabels = await getMajorLabelsByIds(majorIds);
      const enriched = await enrichMajorsByGradeWithCatalog(majorsByGrade, majorLabels);
      const first = rows[0];
      res.json({
        ok: true,
        data: {
          schoolId: resolved.schoolLocalId,
          orgPath: resolved.orgPath,
          timeYearTypeId,
          timeDoreTypeId: resolvedTimeDoreTypeId,
          timeDoreTypeIds: resolvedTimeDoreTypeIds,
          periodType,
          academicYear,
          capacitySource,
          majorsByGrade: enriched.majorsByGrade,
          vocationalTreeByGrade: enriched.vocationalTreeByGrade,
          catalogByMajorId: enriched.catalogByMajorId,
          majorLabels,
          schoolTitle: first?.schoolTitle ?? null,
          stageTypeTitle: first?.stageTypeTitle ?? null,
          timeDoreTypeTitle: first?.timeDoreTypeTitle ?? null,
        },
      });
    } catch (e) {
      console.error('GET /school-capacity:', e);
      res.status(502).json({
        ok: false,
        message: SIDA_SCHOOL_SERVICE_CONNECTION_ERROR_FA,
      });
    }
  }),
);

export default router;
