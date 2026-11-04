-- Drop deprecated F07 HRM outbox — region_approved is the lock; no HRM send path.
-- Idempotent.
--   psql $INTERNSHIP_DATABASE_URL -f databases/internship-drop-course-staff-hrm-submissions.sql

DROP TABLE IF EXISTS internship.course_staff_hrm_submissions;
