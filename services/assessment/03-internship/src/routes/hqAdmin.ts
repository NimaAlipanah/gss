/**
 * بک‌آفیس مدیر سیستم کارورزی — تنظیمات زمان اجرا (هم‌تراز pre-reg /hq).
 */
import { Router, type IRouter, type NextFunction, type Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { requireConsentLocationTemplateWrite } from '../lib/consentLocationTemplateAccess.js';
import { requireInternshipAppManager } from '../lib/hqAccess.js';
import { assertModuleViewAccess, assertModuleWriteAccess } from '../lib/internshipModuleAccess.js';
import { query } from '../db/index.js';
import { INTERNSHIP_FLOW_KEY } from '../lib/flowRuntime.js';
import {
  INTERNSHIP_PUBLISHED_FLOW_LABELS,
  INTERNSHIP_PUBLISHED_FLOW_KEYS,
} from '../lib/internshipPublishedFlowKeys.js';
import { LOCATION_REGISTRATION_FLOW_KEY } from '../lib/locationFlowKeys.js';
import {
  INTERNSHIP_PUBLISHED_FLOWS_DOMAIN,
  INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY,
  mergeInternshipRuntimePoliciesFromDb,
  parsePoliciesDocument,
} from '../lib/internshipRuntimePolicies.js';
import { validateInternshipRuntimePoliciesDocument } from '../lib/internshipPolicyWindow.js';
import {
  INTERNSHIP_BALE_MESSAGE_TEMPLATES_CONFIG_KEY,
  INTERNSHIP_BALE_MESSAGE_TEMPLATE_LABELS,
  INTERNSHIP_BALE_MESSAGE_TEMPLATE_VARIABLES,
  mergeInternshipBaleMessageTemplatesFromDb,
} from '../lib/internshipBaleMessageTemplates.js';
import {
  INTERNSHIP_GUIDES_CONFIG_KEY,
  mergeInternshipGuidesFromDb,
  validateInternshipGuidesDocument,
} from '../lib/internshipGuides.js';
import {
  INTERNSHIP_LAUNCH_PHASES_CONFIG_KEY,
  mergeInternshipLaunchPhasesFromDb,
  validateInternshipLaunchPhasesDocument,
} from '../lib/internshipLaunchPhases.js';
import {
  INTERNSHIP_CONSENT_LOCATION_TEMPLATE_CONFIG_KEY,
  deleteConsentLocationTemplateFromDb,
  mergeConsentLocationTemplateFromDb,
  parseConsentLocationTemplatePayload,
  saveConsentLocationTemplateToDb,
} from '../lib/internshipConsentLocationTemplate.js';
import {
  DAILY_REPORTS_POLICY_CONFIG_KEY,
  mergeDailyReportsPolicyFromDb,
  validateDailyReportsPolicy,
  type DailyReportsModulePolicy,
} from '../lib/dailyReportsPolicy.js';
import {
  COURSE_SURVEY_POLICY_CONFIG_KEY,
  mergeCourseSurveyPolicyFromDb,
  validateCourseSurveyPolicy,
  type CourseSurveyModulePolicy,
} from '../lib/courseSurveyPolicy.js';
import {
  WORKPLACE_EXPERIENCES_POLICY_CONFIG_KEY,
  mergeWorkplaceExperiencesPolicyFromDb,
  validateWorkplaceExperiencesPolicy,
  type WorkplaceExperiencesModulePolicy,
} from '../lib/workplaceExperiencesPolicy.js';

import {
  HQ_RESET_CANDIDATES_PAGE_SIZE_DEFAULT,
  HQ_RESET_CANDIDATES_PAGE_SIZE_MAX,
  listHqResetCandidates,
  repairOrphanInProgressCases,
  resetPermitInstance,
  resetTimingCase,
  resetTimingCasesBulk,
} from '../lib/hqInternshipReset.js';
import {
  listHqLocationResetCandidates,
  resetLocationRegistration,
  resetLocationRegistrationsBulk,
} from '../lib/hqLocationReset.js';
import {
  listHqClassificationResetCandidates,
  resetOperationalClass,
  resetOperationalClassesBulk,
} from '../lib/hqClassificationReset.js';
import {
  listHqStaffAssignmentResetCandidates,
  resetCourseStaffProfile,
  resetCourseStaffProfilesBulk,
} from '../lib/hqStaffAssignmentReset.js';
import {
  listHqGradeCertificateResetCandidates,
  resetClassGradeProfile,
  resetClassGradeProfilesBulk,
} from '../lib/hqGradeCertificateReset.js';
import { CLASSIFICATION_FLOW_KEY } from '../lib/classificationFlowKeys.js';
import { STAFF_ASSIGNMENT_FLOW_KEY } from '../lib/staffAssignmentFlowKeys.js';
import {
  HQ_ANALYTICS_ACCESS_CONFIG_KEY,
  invalidateHqAnalyticsAccessPolicyCache,
  loadHqAnalyticsAccessPolicy,
  mergeHqAnalyticsAccessPolicy,
} from '../lib/hqAnalyticsAccessPolicy.js';

const router: IRouter = Router();

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function requireModuleWrite(moduleId: string) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    void assertModuleWriteAccess(req, moduleId)
      .then((gate) => {
        if (!gate.ok) {
          res.status(gate.status).json({ ok: false, message: gate.message });
          return;
        }
        next();
      })
      .catch(next);
  };
}

/** خواندن تنظیمات ادمین — فقط hq_runtime (یا app-manager)؛ کارشناس‌ها از access-effective استفاده کنند */
function requireModuleView(moduleId: string) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    void assertModuleViewAccess(req, moduleId)
      .then((gate) => {
        if (!gate.ok) {
          res.status(gate.status).json({ ok: false, message: gate.message });
          return;
        }
        next();
      })
      .catch(next);
  };
}

router.get('/reset/candidates', requireInternshipAppManager, async (req, res) => {
  try {
    const academicYearId = str(req.query.academicYearId);
    const provincePath = str(req.query.provincePath);
    const regionPath = str(req.query.regionPath);
    const schoolCode = str(req.query.schoolCode);
    const kindRaw = str(req.query.kind) || 'permits';
    const kind = kindRaw === 'cases' ? 'cases' : 'permits';
    const limit = Math.min(
      HQ_RESET_CANDIDATES_PAGE_SIZE_MAX,
      Math.max(
        1,
        parseInt(str(req.query.limit) || String(HQ_RESET_CANDIDATES_PAGE_SIZE_DEFAULT), 10) ||
          HQ_RESET_CANDIDATES_PAGE_SIZE_DEFAULT,
      ),
    );
    const offset = Math.max(0, parseInt(str(req.query.offset) || '0', 10) || 0);

    const data = await listHqResetCandidates(req as AuthenticatedRequest, {
      academicYearId,
      provincePath,
      regionPath,
      schoolCode,
      kind,
      limit,
      offset,
    });
    res.json({ ok: true, data });
  } catch (e) {
    console.error('GET /hq/reset/candidates:', e);
    res.status(500).json({ ok: false, message: e instanceof Error ? e.message : 'خطا در فهرست' });
  }
});

router.post('/reset/repair-orphans', requireModuleWrite('hq_internship_reset'), async (_req, res) => {
  try {
    const data = await repairOrphanInProgressCases();
    res.json({ ok: true, data });
  } catch (e) {
    console.error('POST /hq/reset/repair-orphans:', e);
    res.status(500).json({ ok: false, message: e instanceof Error ? e.message : 'خطا در تعمیر پرونده‌ها' });
  }
});

router.post('/reset/cases-bulk', requireModuleWrite('hq_internship_reset'), async (req, res) => {
  try {
    const raw = req.body?.caseIds;
    const caseIds = Array.isArray(raw) ? raw.map((v) => str(v)).filter(Boolean) : [];
    const data = await resetTimingCasesBulk(caseIds);
    res.json({ ok: true, data });
  } catch (e) {
    console.error('POST /hq/reset/cases-bulk:', e);
    const msg = e instanceof Error ? e.message : 'خطا در ریست گروهی پرونده‌ها';
    res.status(500).json({ ok: false, message: msg });
  }
});

router.post('/reset/permit-instance', requireModuleWrite('hq_internship_reset'), async (req, res) => {
  try {
    const instanceId = str(req.body?.instanceId);
    if (!instanceId) {
      res.status(400).json({ ok: false, message: 'instanceId الزامی است' });
      return;
    }
    await resetPermitInstance(instanceId);
    res.json({ ok: true, data: { instanceId } });
  } catch (e) {
    console.error('POST /hq/reset/permit-instance:', e);
    const msg = e instanceof Error ? e.message : 'خطا در ریست مجوز';
    const status = msg.includes('یافت نشد') ? 404 : msg.includes('فلو') ? 502 : 500;
    res.status(status).json({ ok: false, message: msg });
  }
});

router.post('/reset/case', requireModuleWrite('hq_internship_reset'), async (req, res) => {
  try {
    const caseId = str(req.body?.caseId);
    if (!caseId) {
      res.status(400).json({ ok: false, message: 'caseId الزامی است' });
      return;
    }
    const data = await resetTimingCase(caseId);
    res.json({ ok: true, data: { caseId, ...data } });
  } catch (e) {
    console.error('POST /hq/reset/case:', e);
    const msg = e instanceof Error ? e.message : 'خطا در ریست پرونده';
    const status = msg.includes('یافت نشد') ? 404 : msg.includes('فلو') ? 502 : 500;
    res.status(status).json({ ok: false, message: msg });
  }
});

router.get('/reset/location-candidates', requireInternshipAppManager, async (req, res) => {
  try {
    const provincePath = str(req.query.provincePath);
    const regionPath = str(req.query.regionPath);
    const schoolCode = str(req.query.schoolCode);
    const studentQuery = str(req.query.studentQuery || req.query.q);
    const limit = Math.min(
      HQ_RESET_CANDIDATES_PAGE_SIZE_MAX,
      Math.max(
        1,
        parseInt(str(req.query.limit) || String(HQ_RESET_CANDIDATES_PAGE_SIZE_DEFAULT), 10) ||
          HQ_RESET_CANDIDATES_PAGE_SIZE_DEFAULT,
      ),
    );
    const offset = Math.max(0, parseInt(str(req.query.offset) || '0', 10) || 0);
    const data = await listHqLocationResetCandidates({
      provincePath,
      regionPath,
      schoolCode,
      studentQuery,
      limit,
      offset,
    });
    res.json({ ok: true, data });
  } catch (e) {
    console.error('GET /hq/reset/location-candidates:', e);
    res.status(500).json({ ok: false, message: e instanceof Error ? e.message : 'خطا در فهرست ثبت محل' });
  }
});

router.post('/reset/location-registration', requireModuleWrite('hq_internship_reset'), async (req, res) => {
  try {
    const registrationId = str(req.body?.registrationId);
    if (!registrationId) {
      res.status(400).json({ ok: false, message: 'registrationId الزامی است' });
      return;
    }
    const data = await resetLocationRegistration(registrationId);
    res.json({ ok: true, data });
  } catch (e) {
    console.error('POST /hq/reset/location-registration:', e);
    const msg = e instanceof Error ? e.message : 'خطا در ریست ثبت محل';
    const status = msg.includes('یافت نشد') ? 404 : msg.includes('فلو') ? 502 : 500;
    res.status(status).json({ ok: false, message: msg });
  }
});

router.post('/reset/location-registrations-bulk', requireModuleWrite('hq_internship_reset'), async (req, res) => {
  try {
    const raw = req.body?.registrationIds;
    const registrationIds = Array.isArray(raw) ? raw.map((v) => str(v)).filter(Boolean) : [];
    const data = await resetLocationRegistrationsBulk(registrationIds);
    res.json({ ok: true, data });
  } catch (e) {
    console.error('POST /hq/reset/location-registrations-bulk:', e);
    const msg = e instanceof Error ? e.message : 'خطا در ریست گروهی ثبت محل';
    res.status(500).json({ ok: false, message: msg });
  }
});

router.get('/reset/classification-candidates', requireInternshipAppManager, async (req, res) => {
  try {
    const provincePath = str(req.query.provincePath);
    const regionPath = str(req.query.regionPath);
    const schoolCode = str(req.query.schoolCode);
    const classQuery = str(req.query.classQuery || req.query.q);
    const limit = Math.min(
      HQ_RESET_CANDIDATES_PAGE_SIZE_MAX,
      Math.max(
        1,
        parseInt(str(req.query.limit) || String(HQ_RESET_CANDIDATES_PAGE_SIZE_DEFAULT), 10) ||
          HQ_RESET_CANDIDATES_PAGE_SIZE_DEFAULT,
      ),
    );
    const offset = Math.max(0, parseInt(str(req.query.offset) || '0', 10) || 0);
    const data = await listHqClassificationResetCandidates({
      provincePath,
      regionPath,
      schoolCode,
      classQuery,
      limit,
      offset,
    });
    res.json({ ok: true, data });
  } catch (e) {
    console.error('GET /hq/reset/classification-candidates:', e);
    res.status(500).json({ ok: false, message: e instanceof Error ? e.message : 'خطا در فهرست کلاس‌بندی' });
  }
});

router.post('/reset/operational-class', requireModuleWrite('hq_internship_reset'), async (req, res) => {
  try {
    const operationalClassId = str(req.body?.operationalClassId);
    if (!operationalClassId) {
      res.status(400).json({ ok: false, message: 'operationalClassId الزامی است' });
      return;
    }
    const data = await resetOperationalClass(operationalClassId);
    res.json({ ok: true, data });
  } catch (e) {
    console.error('POST /hq/reset/operational-class:', e);
    const msg = e instanceof Error ? e.message : 'خطا در ریست کلاس';
    const status = msg.includes('یافت نشد') ? 404 : msg.includes('فلو') ? 502 : 500;
    res.status(status).json({ ok: false, message: msg });
  }
});

router.post('/reset/operational-classes-bulk', requireModuleWrite('hq_internship_reset'), async (req, res) => {
  try {
    const raw = req.body?.operationalClassIds;
    const operationalClassIds = Array.isArray(raw) ? raw.map((v) => str(v)).filter(Boolean) : [];
    const data = await resetOperationalClassesBulk(operationalClassIds);
    res.json({ ok: true, data });
  } catch (e) {
    console.error('POST /hq/reset/operational-classes-bulk:', e);
    const msg = e instanceof Error ? e.message : 'خطا در ریست گروهی کلاس‌بندی';
    res.status(500).json({ ok: false, message: msg });
  }
});

router.get('/reset/staff-assignment-candidates', requireInternshipAppManager, async (req, res) => {
  try {
    const provincePath = str(req.query.provincePath);
    const regionPath = str(req.query.regionPath);
    const schoolCode = str(req.query.schoolCode);
    const academicYear = str(req.query.academicYear);
    const workflowStatus = str(req.query.workflowStatus);
    const limit = Math.min(
      HQ_RESET_CANDIDATES_PAGE_SIZE_MAX,
      Math.max(
        1,
        parseInt(str(req.query.limit) || String(HQ_RESET_CANDIDATES_PAGE_SIZE_DEFAULT), 10) ||
          HQ_RESET_CANDIDATES_PAGE_SIZE_DEFAULT,
      ),
    );
    const offset = Math.max(0, parseInt(str(req.query.offset) || '0', 10) || 0);
    const { consolidateLegacyAdminStaffProfiles } = await import('../lib/adminStaffProfileConsolidation.js');
    await consolidateLegacyAdminStaffProfiles({ limitSchools: 200 });
    const data = await listHqStaffAssignmentResetCandidates({
      provincePath,
      regionPath,
      schoolCode,
      academicYear,
      workflowStatus,
      limit,
      offset,
    });
    res.json({ ok: true, data });
  } catch (e) {
    console.error('GET /hq/reset/staff-assignment-candidates:', e);
    res.status(500).json({
      ok: false,
      message: e instanceof Error ? e.message : 'خطا در فهرست تخصیص نیروی اداری',
    });
  }
});

router.post('/reset/course-staff-profile', requireModuleWrite('hq_internship_reset'), async (req, res) => {
  try {
    const profileId = str(req.body?.profileId || req.body?.courseStaffProfileId);
    if (!profileId) {
      res.status(400).json({ ok: false, message: 'profileId الزامی است' });
      return;
    }
    const data = await resetCourseStaffProfile(profileId, {
      actorUserId: (req as AuthenticatedRequest).user?.id ?? null,
    });
    res.json({ ok: true, data });
  } catch (e) {
    console.error('POST /hq/reset/course-staff-profile:', e);
    const msg = e instanceof Error ? e.message : 'خطا در ریست پروفایل تخصیص نیرو';
    const status = msg.includes('یافت نشد') ? 404 : msg.includes('فلو') ? 502 : 500;
    res.status(status).json({ ok: false, message: msg });
  }
});

router.post('/reset/course-staff-profiles-bulk', requireModuleWrite('hq_internship_reset'), async (req, res) => {
  try {
    const raw = req.body?.profileIds || req.body?.courseStaffProfileIds;
    const profileIds = Array.isArray(raw) ? raw.map((v) => str(v)).filter(Boolean) : [];
    const data = await resetCourseStaffProfilesBulk(profileIds, {
      actorUserId: (req as AuthenticatedRequest).user?.id ?? null,
    });
    res.json({ ok: true, data });
  } catch (e) {
    console.error('POST /hq/reset/course-staff-profiles-bulk:', e);
    const msg = e instanceof Error ? e.message : 'خطا در ریست گروهی تخصیص نیروی اداری';
    res.status(500).json({ ok: false, message: msg });
  }
});

router.get('/reset/grade-certificate-candidates', requireInternshipAppManager, async (req, res) => {
  try {
    const provincePath = str(req.query.provincePath);
    const regionPath = str(req.query.regionPath);
    const schoolCode = str(req.query.schoolCode);
    const classQuery = str(req.query.classQuery || req.query.q);
    const academicYear = str(req.query.academicYear);
    const workflowStatus = str(req.query.workflowStatus);
    const limit = Math.min(
      HQ_RESET_CANDIDATES_PAGE_SIZE_MAX,
      Math.max(
        1,
        parseInt(str(req.query.limit) || String(HQ_RESET_CANDIDATES_PAGE_SIZE_DEFAULT), 10) ||
          HQ_RESET_CANDIDATES_PAGE_SIZE_DEFAULT,
      ),
    );
    const offset = Math.max(0, parseInt(str(req.query.offset) || '0', 10) || 0);
    const data = await listHqGradeCertificateResetCandidates({
      provincePath,
      regionPath,
      schoolCode,
      classQuery,
      academicYear,
      workflowStatus,
      limit,
      offset,
    });
    res.json({ ok: true, data });
  } catch (e) {
    console.error('GET /hq/reset/grade-certificate-candidates:', e);
    res.status(500).json({
      ok: false,
      message: e instanceof Error ? e.message : 'خطا در فهرست ثبت نمره و گواهینامه',
    });
  }
});

router.post('/reset/class-grade-profile', requireModuleWrite('hq_internship_reset'), async (req, res) => {
  try {
    const profileId = str(req.body?.profileId || req.body?.classGradeProfileId);
    if (!profileId) {
      res.status(400).json({ ok: false, message: 'profileId الزامی است' });
      return;
    }
    const data = await resetClassGradeProfile(profileId, {
      actorUserId: (req as AuthenticatedRequest).user?.id ?? null,
    });
    res.json({ ok: true, data });
  } catch (e) {
    console.error('POST /hq/reset/class-grade-profile:', e);
    const msg = e instanceof Error ? e.message : 'خطا در ریست پروفایل ثبت نمره';
    const status = msg.includes('یافت نشد') ? 404 : msg.includes('فلو') ? 502 : 500;
    res.status(status).json({ ok: false, message: msg });
  }
});

router.post('/reset/class-grade-profiles-bulk', requireModuleWrite('hq_internship_reset'), async (req, res) => {
  try {
    const raw = req.body?.profileIds || req.body?.classGradeProfileIds;
    const profileIds = Array.isArray(raw) ? raw.map((v) => str(v)).filter(Boolean) : [];
    const data = await resetClassGradeProfilesBulk(profileIds, {
      actorUserId: (req as AuthenticatedRequest).user?.id ?? null,
    });
    res.json({ ok: true, data });
  } catch (e) {
    console.error('POST /hq/reset/class-grade-profiles-bulk:', e);
    const msg = e instanceof Error ? e.message : 'خطا در ریست گروهی ثبت نمره و گواهینامه';
    res.status(500).json({ ok: false, message: msg });
  }
});

const FLOW_RUNTIME_BASE = (process.env.FLOW_RUNTIME_URL || 'http://localhost:4021').replace(/\/+$/, '');

async function upsertAppConfig(key: string, data: unknown, description: string): Promise<void> {
  await query(
    `INSERT INTO internship.app_config (config_key, config_data, description, is_active)
     VALUES ($1, $2::jsonb, $3, true)
     ON CONFLICT (config_key)
     DO UPDATE SET config_data = EXCLUDED.config_data, updated_at = NOW(), is_active = true`,
    [key, JSON.stringify(data), description],
  );
}

router.get('/runtime-policies', async (_req, res) => {
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY],
    );
    const data = mergeInternshipRuntimePoliciesFromDb(r.rows[0]?.config_data);
    res.json({ ok: true, data, serverNowIso: new Date().toISOString() });
  } catch (e) {
    console.error('GET /hq/runtime-policies:', e);
    res.status(500).json({ ok: false, message: 'خطا در خواندن سیاست‌های زمان اجرا' });
  }
});

router.put('/runtime-policies', requireModuleWrite('hq_runtime'), async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = parsePoliciesDocument(req.body);
    if (!parsed) {
      res.status(400).json({ ok: false, message: 'بدنهٔ نامعتبر؛ شیء policies الزامی است.' });
      return;
    }
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY],
    );
    const merged = mergeInternshipRuntimePoliciesFromDb(
      { ...mergeInternshipRuntimePoliciesFromDb(r.rows[0]?.config_data), ...parsed },
    );
    validateInternshipRuntimePoliciesDocument(merged);
    await upsertAppConfig(
      INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY,
      merged,
      'سیاست‌های زمان اجرای کارورزی: بازه، کارتابل تایید',
    );
    res.json({ ok: true, data: merged, serverNowIso: new Date().toISOString() });
  } catch (e) {
    console.error('PUT /hq/runtime-policies:', e);
    res.status(400).json({ ok: false, message: e instanceof Error ? e.message : 'خطا در ذخیره' });
  }
});

router.get('/analytics-access-policy', requireModuleView('hq_runtime'), async (_req, res) => {
  try {
    const data = await loadHqAnalyticsAccessPolicy();
    res.json({ ok: true, data });
  } catch (e) {
    console.error('GET /hq/analytics-access-policy:', e);
    res.status(500).json({ ok: false, message: 'خطا در خواندن دسترسی گزارش‌های تحلیلی' });
  }
});

router.put('/analytics-access-policy', requireModuleWrite('hq_runtime'), async (req: AuthenticatedRequest, res) => {
  try {
    const raw = req.body?.data ?? req.body;
    const merged = mergeHqAnalyticsAccessPolicy(raw);
    invalidateHqAnalyticsAccessPolicyCache();
    await upsertAppConfig(
      HQ_ANALYTICS_ACCESS_CONFIG_KEY,
      merged,
      'دسترسی گزارش‌های تحلیلی: باز/بسته و عمق قلمرو برای کارشناس منطقه، استان و ستاد',
    );
    invalidateHqAnalyticsAccessPolicyCache();
    res.json({ ok: true, data: merged });
  } catch (e) {
    console.error('PUT /hq/analytics-access-policy:', e);
    res.status(400).json({ ok: false, message: e instanceof Error ? e.message : 'خطا در ذخیره دسترسی گزارش' });
  }
});

router.get('/daily-reports-policy', async (_req, res) => {
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [DAILY_REPORTS_POLICY_CONFIG_KEY],
    );
    const data = mergeDailyReportsPolicyFromDb(r.rows[0]?.config_data);
    res.json({ ok: true, data, serverNowIso: new Date().toISOString() });
  } catch (e) {
    console.error('GET /hq/daily-reports-policy:', e);
    res.status(500).json({ ok: false, message: 'خطا در خواندن سیاست دفتر گزارشات' });
  }
});

router.put('/daily-reports-policy', requireModuleWrite('hq_runtime'), async (req: AuthenticatedRequest, res) => {
  try {
    const raw = req.body?.data ?? req.body;
    const merged = mergeDailyReportsPolicyFromDb(raw);
    validateDailyReportsPolicy(merged);
    await upsertAppConfig(
      DAILY_REPORTS_POLICY_CONFIG_KEY,
      merged as DailyReportsModulePolicy,
      'سیاست ماژولی دفتر گزارشات روزانه (بدون فلو)',
    );
    res.json({ ok: true, data: merged, serverNowIso: new Date().toISOString() });
  } catch (e) {
    console.error('PUT /hq/daily-reports-policy:', e);
    res.status(400).json({ ok: false, message: e instanceof Error ? e.message : 'خطا در ذخیره' });
  }
});

router.get('/course-survey-policy', async (_req, res) => {
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [COURSE_SURVEY_POLICY_CONFIG_KEY],
    );
    const data = mergeCourseSurveyPolicyFromDb(r.rows[0]?.config_data);
    res.json({ ok: true, data, serverNowIso: new Date().toISOString() });
  } catch (e) {
    console.error('GET /hq/course-survey-policy:', e);
    res.status(500).json({ ok: false, message: 'خطا در خواندن سیاست نظرسنجی' });
  }
});

router.put('/course-survey-policy', requireModuleWrite('hq_runtime'), async (req: AuthenticatedRequest, res) => {
  try {
    const raw = req.body?.data ?? req.body;
    const merged = mergeCourseSurveyPolicyFromDb(raw);
    validateCourseSurveyPolicy(merged);
    await upsertAppConfig(
      COURSE_SURVEY_POLICY_CONFIG_KEY,
      merged as CourseSurveyModulePolicy,
      'سیاست ماژولی نظرسنجی کیفیت دوره (بدون فلو)',
    );
    res.json({ ok: true, data: merged, serverNowIso: new Date().toISOString() });
  } catch (e) {
    console.error('PUT /hq/course-survey-policy:', e);
    res.status(400).json({ ok: false, message: e instanceof Error ? e.message : 'خطا در ذخیره' });
  }
});

router.get('/workplace-experiences-policy', async (_req, res) => {
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [WORKPLACE_EXPERIENCES_POLICY_CONFIG_KEY],
    );
    const data = mergeWorkplaceExperiencesPolicyFromDb(r.rows[0]?.config_data);
    res.json({ ok: true, data, serverNowIso: new Date().toISOString() });
  } catch (e) {
    console.error('GET /hq/workplace-experiences-policy:', e);
    res.status(500).json({ ok: false, message: 'خطا در خواندن سیاست تجربیات مراکز' });
  }
});

router.put(
  '/workplace-experiences-policy',
  requireModuleWrite('hq_runtime'),
  async (req: AuthenticatedRequest, res) => {
    try {
      const raw = req.body?.data ?? req.body;
      const merged = mergeWorkplaceExperiencesPolicyFromDb(raw);
      validateWorkplaceExperiencesPolicy(merged);
      await upsertAppConfig(
        WORKPLACE_EXPERIENCES_POLICY_CONFIG_KEY,
        merged as WorkplaceExperiencesModulePolicy,
        'سیاست ماژولی تجربیات بانک مراکز (بدون فلو)',
      );
      res.json({ ok: true, data: merged, serverNowIso: new Date().toISOString() });
    } catch (e) {
      console.error('PUT /hq/workplace-experiences-policy:', e);
      res.status(400).json({ ok: false, message: e instanceof Error ? e.message : 'خطا در ذخیره' });
    }
  },
);

router.get('/launch-phases', async (_req, res) => {
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [INTERNSHIP_LAUNCH_PHASES_CONFIG_KEY],
    );
    const data = mergeInternshipLaunchPhasesFromDb(r.rows[0]?.config_data);
    res.json({ ok: true, data });
  } catch (e) {
    console.error('GET /hq/launch-phases:', e);
    res.status(500).json({ ok: false, message: 'خطا در خواندن فاز لانچ' });
  }
});

router.put('/launch-phases', requireModuleWrite('hq_runtime'), async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = mergeInternshipLaunchPhasesFromDb(req.body?.data ?? req.body);
    validateInternshipLaunchPhasesDocument(parsed);
    await upsertAppConfig(
      INTERNSHIP_LAUNCH_PHASES_CONFIG_KEY,
      parsed,
      'فازبندی لانچ تدریجی سامانه کارورزی',
    );
    res.json({ ok: true, data: parsed });
  } catch (e) {
    console.error('PUT /hq/launch-phases:', e);
    res.status(400).json({ ok: false, message: e instanceof Error ? e.message : 'خطا در ذخیره فاز لانچ' });
  }
});

router.get('/guides', async (_req, res) => {
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [INTERNSHIP_GUIDES_CONFIG_KEY],
    );
    const data = mergeInternshipGuidesFromDb(r.rows[0]?.config_data);
    res.json({ ok: true, data });
  } catch (e) {
    console.error('GET /hq/guides:', e);
    res.status(500).json({ ok: false, message: 'خطا در خواندن راهنماها' });
  }
});

router.put('/guides', requireModuleWrite('hq_runtime'), async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = mergeInternshipGuidesFromDb(req.body?.guides ? req.body : req.body?.data ?? req.body);
    validateInternshipGuidesDocument(parsed);
    await upsertAppConfig(INTERNSHIP_GUIDES_CONFIG_KEY, parsed, 'راهنماهای داینامیک کارورزی');
    res.json({ ok: true, data: parsed });
  } catch (e) {
    console.error('PUT /hq/guides:', e);
    res.status(400).json({ ok: false, message: e instanceof Error ? e.message : 'خطا در ذخیره راهنماها' });
  }
});

router.get('/bale-message-templates', requireInternshipAppManager, async (_req, res) => {
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [INTERNSHIP_BALE_MESSAGE_TEMPLATES_CONFIG_KEY],
    );
    const data = mergeInternshipBaleMessageTemplatesFromDb(r.rows[0]?.config_data);
    res.json({
      ok: true,
      data: {
        ...data,
        labels: INTERNSHIP_BALE_MESSAGE_TEMPLATE_LABELS,
        variables: INTERNSHIP_BALE_MESSAGE_TEMPLATE_VARIABLES,
        shaadNoteFa: 'پیام‌های شاد (Shaad) از همین قالب‌ها استفاده می‌کنند؛ ارسال واقعی با env سرویس کنترل می‌شود.',
      },
    });
  } catch (e) {
    console.error('GET /hq/bale-message-templates:', e);
    res.status(500).json({ ok: false, message: 'خطا در خواندن قالب پیام‌ها' });
  }
});

router.put('/bale-message-templates', requireModuleWrite('hq_runtime'), async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = mergeInternshipBaleMessageTemplatesFromDb(req.body?.data ?? req.body);
    await upsertAppConfig(
      INTERNSHIP_BALE_MESSAGE_TEMPLATES_CONFIG_KEY,
      parsed,
      'قالب پیام‌های بله/شاد کارورزی',
    );
    res.json({
      ok: true,
      data: {
        ...parsed,
        labels: INTERNSHIP_BALE_MESSAGE_TEMPLATE_LABELS,
        variables: INTERNSHIP_BALE_MESSAGE_TEMPLATE_VARIABLES,
      },
    });
  } catch (e) {
    console.error('PUT /hq/bale-message-templates:', e);
    res.status(500).json({ ok: false, message: e instanceof Error ? e.message : 'خطا در ذخیره قالب پیام‌ها' });
  }
});

router.get('/consent-location-template', async (_req, res) => {
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [INTERNSHIP_CONSENT_LOCATION_TEMPLATE_CONFIG_KEY],
    );
    const data = mergeConsentLocationTemplateFromDb(r.rows[0]?.config_data);
    res.json({ ok: true, data });
  } catch (e) {
    console.error('GET /hq/consent-location-template:', e);
    res.status(500).json({ ok: false, message: 'خطا در خواندن فرم مرجع رضایت‌نامه' });
  }
});

router.put('/consent-location-template', requireConsentLocationTemplateWrite, async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = parseConsentLocationTemplatePayload(req.body?.data ?? req.body, req.user?.id);
    if (!parsed) {
      res.status(400).json({ ok: false, message: 'اطلاعات فرم مرجع نامعتبر است.' });
      return;
    }
    await saveConsentLocationTemplateToDb(parsed);
    res.json({ ok: true, data: parsed });
  } catch (e) {
    console.error('PUT /hq/consent-location-template:', e);
    res.status(400).json({ ok: false, message: e instanceof Error ? e.message : 'خطا در ذخیره فرم مرجع' });
  }
});

router.delete('/consent-location-template', requireConsentLocationTemplateWrite, async (_req, res) => {
  try {
    await deleteConsentLocationTemplateFromDb();
    res.json({ ok: true, data: null });
  } catch (e) {
    console.error('DELETE /hq/consent-location-template:', e);
    res.status(500).json({ ok: false, message: e instanceof Error ? e.message : 'خطا در حذف فرم مرجع' });
  }
});

/** فلوهای منتشرشده در دامنه internship — برای UI بک‌آفیس */
router.get('/published-flows', requireInternshipAppManager, async (_req, res) => {
  try {
    const q = new URLSearchParams({
      status: 'PUBLISHED',
      domain: INTERNSHIP_PUBLISHED_FLOWS_DOMAIN,
      limit: '50',
    });
    const url = `${FLOW_RUNTIME_BASE}/api/v1/flow-runtime/api/flowspecs?${q.toString()}`;
    const fr = await fetch(url, { headers: { Accept: 'application/json' } });
    const json = (await fr.json().catch(() => ({}))) as {
      data?: Array<{ key?: string; name?: string; spec?: unknown }>;
      items?: Array<{ key?: string; name?: string; spec?: unknown }>;
    };
    const rows = Array.isArray(json.data) ? json.data : Array.isArray(json.items) ? json.items : [];
    const flows = rows
      .map((f) => ({
        key: String(f.key || '').trim(),
        name: String(f.name || f.key || '').trim(),
        spec: f.spec ?? null,
      }))
      .filter((f) => f.key);
    if (!flows.some((f) => f.key === INTERNSHIP_FLOW_KEY)) {
      flows.unshift({
        key: INTERNSHIP_FLOW_KEY,
        name: INTERNSHIP_PUBLISHED_FLOW_LABELS[INTERNSHIP_FLOW_KEY] || 'فرآیند کسب مجوز زمان‌بندی',
        spec: null,
      });
    }
    if (!flows.some((f) => f.key === LOCATION_REGISTRATION_FLOW_KEY)) {
      flows.push({
        key: LOCATION_REGISTRATION_FLOW_KEY,
        name: INTERNSHIP_PUBLISHED_FLOW_LABELS[LOCATION_REGISTRATION_FLOW_KEY] || 'ثبت محل کارورزی',
        spec: null,
      });
    }
    if (!flows.some((f) => f.key === CLASSIFICATION_FLOW_KEY)) {
      flows.push({
        key: CLASSIFICATION_FLOW_KEY,
        name: INTERNSHIP_PUBLISHED_FLOW_LABELS[CLASSIFICATION_FLOW_KEY] || 'کلاس‌بندی',
        spec: null,
      });
    }
    if (!flows.some((f) => f.key === STAFF_ASSIGNMENT_FLOW_KEY)) {
      flows.push({
        key: STAFF_ASSIGNMENT_FLOW_KEY,
        name: INTERNSHIP_PUBLISHED_FLOW_LABELS[STAFF_ASSIGNMENT_FLOW_KEY] || 'تخصیص نیروی اداری',
        spec: null,
      });
    }
    res.json({ ok: true, data: flows, domain: INTERNSHIP_PUBLISHED_FLOWS_DOMAIN });
  } catch (e) {
    console.error('GET /hq/published-flows:', e);
    res.status(500).json({
      ok: false,
      message: 'خطا در خواندن فلوها از flow-runtime',
      data: INTERNSHIP_PUBLISHED_FLOW_KEYS.map((key) => ({
        key,
        name: INTERNSHIP_PUBLISHED_FLOW_LABELS[key] || key,
        spec: null,
      })),
    });
  }
});

export default router;
