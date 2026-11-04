-- Gateway: اطمینان از دسترسی هنرجو به API کارورزی (شامل POST location-registrations)
-- اجرا روی SSO/IAM:
--   psql -h HOST -U USER -d sso -f databases/sso-patch-internship-student-location-registration-access.sql
--
-- علامت: 403 «شما دسترسی به این مسیر را ندارید» روی POST /api/v1/internship/location-registrations

WITH internship_student_roles AS (
  SELECT unnest(ARRAY['roles.student', 'roles.admin', 'admin']::text[]) AS val
),
insert_base AS (
  INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
  SELECT
    '/api/v1/internship',
    '*',
    (SELECT jsonb_agg(val ORDER BY val) FROM internship_student_roles),
    false,
    NOW(),
    NOW()
  WHERE NOT EXISTS (
    SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/internship' AND method = '*'
  )
  RETURNING 1
)
UPDATE api_access_rules r
SET allowed_roles = merged.roles,
    updated_at = NOW()
FROM (
  SELECT jsonb_agg(val ORDER BY val) AS roles
  FROM (
    SELECT DISTINCT val
    FROM (
      SELECT jsonb_array_elements_text(r2.allowed_roles) AS val
      FROM api_access_rules r2
      WHERE r2.path_prefix = '/api/v1/internship' AND r2.method = '*'
      UNION ALL
      SELECT val FROM internship_student_roles
    ) combined
  ) distinct_vals
) merged
WHERE r.path_prefix = '/api/v1/internship' AND r.method = '*';
