/** عبارات SQL گزارش تحلیلی ثبت محل کارورزی — از location_registrations */

export const SQL_LR_SCHOOL_KEY = `COALESCE(NULLIF(BTRIM(lr.school_org_path), ''), 'نامشخص')`;

export const SQL_LR_PROVINCE_PATH = `COALESCE(
  (regexp_match(${SQL_LR_SCHOOL_KEY}, '^((?:IR2O2)(?:O[a-z0-9]+){1})'))[1],
  'نامشخص'
)`;

export const SQL_LR_REGION_PATH = `COALESCE(
  (regexp_match(${SQL_LR_SCHOOL_KEY}, '^((?:IR2O2)(?:O[a-z0-9]+){2})'))[1],
  (regexp_match(${SQL_LR_SCHOOL_KEY}, '^((?:IR2O2)(?:O[a-z0-9]+){1})'))[1],
  'نامشخص'
)`;

export const SQL_LR_GRADE_BUCKET = `(
  CASE
    WHEN BTRIM(lr.form_data->>'grade') IN ('10', '11', '12') THEN BTRIM(lr.form_data->>'grade')
    WHEN BTRIM(lr.form_data->>'grade') IN ('ده', 'دهم') THEN '10'
    WHEN BTRIM(lr.form_data->>'grade') IN ('یازده', 'یازدهم') THEN '11'
    WHEN BTRIM(lr.form_data->>'grade') IN ('دوازده', 'دوازدهم') THEN '12'
    ELSE 'OTHER'
  END
)`;

export const SQL_LR_ACADEMIC_YEAR_KEY = `COALESCE(
  NULLIF(BTRIM(lr.form_data->>'academicYear'), ''),
  'نامشخص'
)`;

/** fallback از مجوز صادرشده/در جریان همان مدرسه + رشته + پایه */
export const SQL_LR_PERMIT_HINT_LATERAL = `
LEFT JOIN LATERAL (
  SELECT
    COALESCE(NULLIF(BTRIM(pr.period_type), ''), NULLIF(BTRIM(pr.form_data->>'periodType'), '')) AS hint_period,
    COALESCE(NULLIF(BTRIM(pr.location_scope), ''), NULLIF(BTRIM(pr.form_data->>'locationScope'), '')) AS hint_location,
    NULLIF(BTRIM(COALESCE(pr.form_data->>'studentGender', pr.form_data->>'gender', '')), '') AS hint_gender
  FROM internship.permit_requests pr
  WHERE BTRIM(COALESCE(pr.form_data->>'schoolOrgPath', '')) = BTRIM(lr.school_org_path)
    AND BTRIM(COALESCE(pr.form_data->>'major', '')) = BTRIM(COALESCE(lr.form_data->>'major', ''))
    AND BTRIM(COALESCE(pr.form_data->>'grade', '')) = (${SQL_LR_GRADE_BUCKET})
  ORDER BY
    CASE
      WHEN pr.tracking_code IS NOT NULL OR pr.issued_at IS NOT NULL THEN 0
      WHEN pr.submitted_at IS NOT NULL THEN 1
      ELSE 2
    END,
    pr.updated_at DESC NULLS LAST
  LIMIT 1
) permit_hint ON TRUE`;

/** fallback دوم — آیتم پروندهٔ زمان‌بندی مجوز همان مدرسه */
export const SQL_LR_TIMING_HINT_LATERAL = `
LEFT JOIN LATERAL (
  SELECT
    NULLIF(BTRIM(elem->>'periodType'), '') AS hint_period,
    NULLIF(BTRIM(elem->>'locationScope'), '') AS hint_location,
    NULLIF(BTRIM(COALESCE(elem->>'studentGender', elem->>'gender', '')), '') AS hint_gender
  FROM internship.timing_permission_cases tpc
  CROSS JOIN LATERAL jsonb_array_elements(
    CASE WHEN jsonb_typeof(tpc.items) = 'array' THEN tpc.items ELSE '[]'::jsonb END
  ) AS elem
  WHERE BTRIM(COALESCE(elem->>'major', '')) = BTRIM(COALESCE(lr.form_data->>'major', ''))
    AND BTRIM(COALESCE(elem->>'grade', '')) = (${SQL_LR_GRADE_BUCKET})
    AND (
      (BTRIM(COALESCE(tpc.school, '')) <> '' AND BTRIM(COALESCE(tpc.school, '')) = BTRIM(COALESCE(lr.school, '')))
      OR (
        BTRIM(COALESCE(tpc.province, '')) = BTRIM(COALESCE(lr.province, ''))
        AND BTRIM(COALESCE(tpc.region, '')) = BTRIM(COALESCE(lr.region, ''))
      )
    )
  ORDER BY tpc.updated_at DESC
  LIMIT 1
) timing_hint ON TRUE`;

export const SQL_LR_FROM_WITH_HINTS = `internship.location_registrations lr
${SQL_LR_PERMIT_HINT_LATERAL}
${SQL_LR_TIMING_HINT_LATERAL}`;

/** گزارش تحلیلی — فقط form_data؛ بدون LATERAL به permit/timing (کارایی) */
export const SQL_LR_ANALYTICS_FROM = `internship.location_registrations lr`;

export const SQL_LR_PERIOD_TYPE_RAW_FORM = `BTRIM(COALESCE(
  NULLIF(lr.form_data->>'periodType', ''),
  ''
))`;

export const SQL_LR_LOCATION_SCOPE_RAW_FORM = `BTRIM(COALESCE(
  NULLIF(lr.form_data->>'locationScope', ''),
  NULLIF(lr.form_data->>'internshipLocationScope', ''),
  ''
))`;

export const SQL_LR_PERIOD_TYPE_BUCKET_FORM = `(
  CASE
    WHEN ${SQL_LR_PERIOD_TYPE_RAW_FORM} = 'summer' THEN 'SUMMER'
    WHEN ${SQL_LR_PERIOD_TYPE_RAW_FORM} = 'during_year' THEN 'DURING_YEAR'
    ELSE 'UNKNOWN'
  END
)`;

export const SQL_LR_LOCATION_SCOPE_BUCKET_FORM = `(
  CASE
    WHEN ${SQL_LR_LOCATION_SCOPE_RAW_FORM} = 'inside_school' THEN 'INSIDE'
    WHEN ${SQL_LR_LOCATION_SCOPE_RAW_FORM} = 'outside_school' THEN 'OUTSIDE'
    ELSE 'UNKNOWN'
  END
)`;

export const SQL_LR_PERIOD_TYPE_RAW = `BTRIM(COALESCE(
  NULLIF(lr.form_data->>'periodType', ''),
  NULLIF(permit_hint.hint_period, ''),
  NULLIF(timing_hint.hint_period, ''),
  ''
))`;

export const SQL_LR_LOCATION_SCOPE_RAW = `BTRIM(COALESCE(
  NULLIF(lr.form_data->>'locationScope', ''),
  NULLIF(lr.form_data->>'internshipLocationScope', ''),
  NULLIF(permit_hint.hint_location, ''),
  NULLIF(timing_hint.hint_location, ''),
  ''
))`;

export const SQL_LR_REGISTRANT_GENDER_RAW = `BTRIM(COALESCE(
  NULLIF(lr.form_data->>'registrantGender', ''),
  NULLIF(lr.form_data->>'gender', ''),
  CASE
    WHEN LOWER(BTRIM(COALESCE(lr.form_data->>'schoolGenderInferred', ''))) IN ('true', '1', 'yes')
      THEN NULL
    ELSE NULLIF(lr.form_data->>'studentGender', '')
  END,
  ''
))`;

/** @deprecated فقط برای تست سازگاری — آمار از SQL_LR_REGISTRANT_GENDER_RAW استفاده می‌کند */
export const SQL_LR_GENDER_RAW = `BTRIM(COALESCE(
  NULLIF(lr.form_data->>'studentGender', ''),
  NULLIF(lr.form_data->>'gender', ''),
  NULLIF(permit_hint.hint_gender, ''),
  NULLIF(timing_hint.hint_gender, ''),
  NULLIF(school_gender_map.gender_code, ''),
  ''
))`;

export const SQL_LR_LOCATION_SCOPE_BUCKET = `(
  CASE
    WHEN ${SQL_LR_LOCATION_SCOPE_RAW} = 'inside_school' THEN 'INSIDE'
    WHEN ${SQL_LR_LOCATION_SCOPE_RAW} = 'outside_school' THEN 'OUTSIDE'
    ELSE 'UNKNOWN'
  END
)`;

export const SQL_LR_ORG_TYPE_BUCKET = `(
  CASE
    WHEN BTRIM(COALESCE(lr.org_type, lr.form_data->>'orgType', '')) IN ('private', 'PRIVATE') THEN 'private'
    WHEN BTRIM(COALESCE(lr.org_type, lr.form_data->>'orgType', '')) IN ('public', 'governmental', 'PUBLIC', 'GOVERNMENTAL') THEN 'governmental'
    ELSE 'UNKNOWN'
  END
)`;

export const SQL_LR_PERIOD_TYPE_BUCKET = `(
  CASE
    WHEN ${SQL_LR_PERIOD_TYPE_RAW} = 'summer' THEN 'SUMMER'
    WHEN ${SQL_LR_PERIOD_TYPE_RAW} = 'during_year' THEN 'DURING_YEAR'
    ELSE 'UNKNOWN'
  END
)`;

export const SQL_LR_GENDER_BUCKET = `(
  CASE
    WHEN ${SQL_LR_REGISTRANT_GENDER_RAW} IN ('male', 'MALE', '1', 'boy', 'BOY', 'M', 'پسر', 'پسرانه') THEN 'MALE'
    WHEN ${SQL_LR_REGISTRANT_GENDER_RAW} IN ('female', 'FEMALE', '2', 'girl', 'GIRL', 'F', 'دختر', 'دخترانه') THEN 'FEMALE'
    WHEN ${SQL_LR_REGISTRANT_GENDER_RAW} IN ('both', 'BOTH', 'mixed', 'MIXED', 'all', 'ALL', 'مختلط') THEN 'BOTH'
    ELSE 'UNKNOWN'
  END
)`;

export const SQL_LR_MAJOR_KEY = `COALESCE(NULLIF(BTRIM(lr.form_data->>'major'), ''), 'UNKNOWN')`;

export const SQL_LR_ACTIVITY_FIELD_KEY = `COALESCE(
  NULLIF(BTRIM(lr.form_data->>'activityField'), ''),
  'نامشخص'
)`;

/** مسیر تأیید مدیر — placementMode/decisionMode/workplaceLocationScope */
export const SQL_LR_APPROVAL_PATH_BUCKET = `(
  CASE
    WHEN BTRIM(COALESCE(lr.form_data->>'placementMode', lr.form_data->>'decisionMode', '')) = 'inside_school_classify' THEN 'INSIDE'
    WHEN BTRIM(COALESCE(lr.form_data->>'placementMode', lr.form_data->>'decisionMode', '')) = 'standard' THEN 'OUTSIDE'
    WHEN BTRIM(COALESCE(lr.form_data->>'workplaceLocationScope', '')) = 'inside_school' THEN 'INSIDE'
    WHEN BTRIM(COALESCE(lr.form_data->>'workplaceLocationScope', '')) = 'outside_school' THEN 'OUTSIDE'
    ELSE 'UNKNOWN'
  END
)`;

export const SQL_LR_IS_APPROVED = `(LOWER(BTRIM(lr.status)) = 'approved')`;
export const SQL_LR_IS_REJECTED = `(LOWER(BTRIM(lr.status)) = 'rejected')`;
export const SQL_LR_IS_RETURNED = `(LOWER(BTRIM(lr.status)) = 'returned')`;
export const SQL_LR_IS_SUBMITTED_PENDING = `(LOWER(BTRIM(lr.status)) = 'submitted')`;
export const SQL_LR_IS_MANAGER_ASSIGNED = `(lr.assigned_by_manager IS TRUE)`;

/** فقط درخواست‌های غیرپیش‌نویس با مدرسهٔ شناخته‌شده */
export const LR_ANALYTICS_COHORT_BASE = `(
  LOWER(BTRIM(lr.status)) <> 'draft'
  AND ${SQL_LR_SCHOOL_KEY} <> 'نامشخص'
)`;
