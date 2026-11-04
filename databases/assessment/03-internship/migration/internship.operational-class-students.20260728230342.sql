-- Idempotent: عضویت هنرجو در کلاس عملیاتی (F06) — جایگزین student_ids JSONB به‌عنوان منبع حقیقت

CREATE TABLE IF NOT EXISTS internship.operational_class_students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  operational_class_id UUID NOT NULL
    REFERENCES internship.operational_classes(id) ON DELETE CASCADE,
  student_user_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  assigned_by TEXT NOT NULL DEFAULT '',
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (operational_class_id, student_user_id)
);

CREATE INDEX IF NOT EXISTS idx_ocs_class
  ON internship.operational_class_students (operational_class_id);

CREATE INDEX IF NOT EXISTS idx_ocs_student
  ON internship.operational_class_students (student_user_id);

-- Backfill فقط وقتی ستون legacy هنوز هست
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'internship'
      AND table_name = 'operational_classes'
      AND column_name = 'student_ids'
  ) THEN
    INSERT INTO internship.operational_class_students (
      operational_class_id, student_user_id, status, assigned_by, assigned_at
    )
    SELECT
      oc.id,
      BTRIM(sid.student_user_id),
      CASE WHEN oc.status = 'archived' THEN 'inactive' ELSE 'active' END,
      COALESCE(NULLIF(BTRIM(oc.created_by), ''), ''),
      COALESCE(oc.updated_at, oc.created_at, NOW())
    FROM internship.operational_classes oc
    CROSS JOIN LATERAL jsonb_array_elements_text(COALESCE(oc.student_ids, '[]'::jsonb)) AS sid(student_user_id)
    WHERE BTRIM(sid.student_user_id) <> ''
      AND NOT EXISTS (
        SELECT 1
        FROM internship.operational_class_students s
        WHERE s.operational_class_id = oc.id
          AND s.student_user_id = BTRIM(sid.student_user_id)
      );
  END IF;
END $$;

-- اگر هنرجو در چند کلاس active باشد، فقط جدیدترین کلاس غیرarchived را active نگه دار
WITH ranked AS (
  SELECT
    s.id,
    ROW_NUMBER() OVER (
      PARTITION BY s.student_user_id
      ORDER BY
        CASE WHEN oc.status = 'archived' THEN 1 ELSE 0 END ASC,
        oc.updated_at DESC NULLS LAST,
        s.assigned_at DESC NULLS LAST,
        s.id DESC
    ) AS rn
  FROM internship.operational_class_students s
  INNER JOIN internship.operational_classes oc ON oc.id = s.operational_class_id
  WHERE s.status = 'active'
)
UPDATE internship.operational_class_students s
SET status = 'inactive', updated_at = NOW()
FROM ranked r
WHERE s.id = r.id AND r.rn > 1;

-- کلاس‌های archived → عضویت inactive (آزاد کردن UNIQUE سراسری)
UPDATE internship.operational_class_students s
SET status = 'inactive', updated_at = NOW()
FROM internship.operational_classes oc
WHERE s.operational_class_id = oc.id
  AND oc.status = 'archived'
  AND s.status = 'active';

CREATE UNIQUE INDEX IF NOT EXISTS uq_ocs_student_active
  ON internship.operational_class_students (student_user_id)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_oc_school_course
  ON internship.operational_classes (school_org_path, course_permission_id);

ALTER TABLE internship.operational_classes DROP COLUMN IF EXISTS student_ids;
ALTER TABLE internship.operational_classes DROP COLUMN IF EXISTS staff_assignment_status;
ALTER TABLE internship.operational_classes DROP COLUMN IF EXISTS staff_assignment_draft;
ALTER TABLE internship.operational_classes DROP COLUMN IF EXISTS class_staff_draft;
ALTER TABLE internship.operational_classes DROP COLUMN IF EXISTS staff_assigned_at;
ALTER TABLE internship.operational_classes DROP COLUMN IF EXISTS course_id;
ALTER TABLE internship.operational_classes DROP COLUMN IF EXISTS class_type;

