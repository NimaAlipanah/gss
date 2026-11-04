import { parseTtlSeconds } from './cache.js';

/** ظرفیت/رشته سیدا — پیش‌فرض ۱۰ دقیقه */
export function ttlSidaSchoolCapacitySeconds(): number {
  return parseTtlSeconds(process.env.HTTP_CACHE_TTL_SIDA_CAPACITY_SEC, 600);
}

/** گزارش تحلیلی HQ — پیش‌فرض ۴۵ ثانیه (عمداً کوتاه؛ سرعت از کوئری سبک می‌آید نه TTL بلند) */
export function ttlHqInternshipAnalyticsSeconds(): number {
  return parseTtlSeconds(
    process.env.HQ_INTERNSHIP_ANALYTICS_CACHE_TTL_SEC ||
      process.env.HQ_INTERNSHIP_REPORT_CACHE_TTL_SEC,
    45,
  );
}

/** خلاصه رصد HQ — پیش‌فرض ۴۵ ثانیه */
export function ttlInternshipMonitoringSummarySeconds(): number {
  return parseTtlSeconds(process.env.INTERNSHIP_MONITORING_CACHE_TTL_SEC, 45);
}

/** lookup base-entity (موبایل، نام واحد، …) */
export function ttlBePersonContactsSeconds(): number {
  return parseTtlSeconds(process.env.HTTP_CACHE_TTL_BE_PERSON_CONTACTS_SEC, 600);
}

export function ttlBePersonBriefsSeconds(): number {
  return parseTtlSeconds(process.env.HTTP_CACHE_TTL_BE_PERSON_BRIEFS_SEC, 900);
}

export function ttlBeOrganPathsSeconds(): number {
  return parseTtlSeconds(process.env.HTTP_CACHE_TTL_BE_ORGAN_PATHS_SEC, 1800);
}

export function ttlBeExpertLookupSeconds(): number {
  return parseTtlSeconds(process.env.HTTP_CACHE_TTL_BE_EXPERT_LOOKUP_SEC, 300);
}

/** vocational-check — پیش‌فرض ۵ دقیقه */
export function ttlVocationalPathSeconds(): number {
  return parseTtlSeconds(process.env.HTTP_CACHE_TTL_VOCATIONAL_PATH_SEC, 300);
}

/** eligible-students کلاس‌بندی — پیش‌فرض ۶۰ ثانیه */
export function ttlClassificationEligibleStudentsSeconds(): number {
  return parseTtlSeconds(process.env.CLASSIFICATION_ELIGIBLE_STUDENTS_CACHE_TTL_SEC, 60);
}
