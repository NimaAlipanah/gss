-- کاتالوگ کد درس کارآموزی/کارورزی (نگاشت رشته → درس) — seed جداگانه
CREATE SCHEMA IF NOT EXISTS internship;

CREATE TABLE IF NOT EXISTS internship.internship_course_catalog (
  sida_major_id TEXT PRIMARY KEY,
  sida_course_id TEXT NOT NULL,
  branch_label TEXT NOT NULL DEFAULT '',
  occupational_field TEXT NOT NULL DEFAULT '',
  professional_group TEXT NOT NULL DEFAULT '',
  major_title TEXT NOT NULL DEFAULT '',
  course_title TEXT NOT NULL DEFAULT '',
  internship_hours INT NOT NULL DEFAULT 0,
  teaching_major_title TEXT NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_icc_course_id ON internship.internship_course_catalog (sida_course_id);
