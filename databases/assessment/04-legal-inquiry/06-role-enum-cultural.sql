-- مهاجرت enum: Role بدون TEACHER/PUBLIC؛ ApplicantType.PUBLIC → CULTURAL.
-- اجرا روی DB محصول LIMS (schema=lims):
--   psql -d campaign_lims -f databases/assessment/04-legal-inquiry/06-role-enum-cultural.sql

BEGIN;

ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'CULTURAL';
ALTER TYPE "ApplicantType" ADD VALUE IF NOT EXISTS 'CULTURAL';

COMMIT;

BEGIN;

UPDATE users SET role = 'CULTURAL' WHERE role::text IN ('TEACHER', 'PUBLIC');
UPDATE inquiries SET "applicantType" = 'CULTURAL' WHERE "applicantType"::text = 'PUBLIC';
UPDATE users SET username = 'cultural' WHERE id = 'user_teacher' AND username = 'teacher';
UPDATE inquiries SET "rejectedByRole" = 'CULTURAL' WHERE "rejectedByRole"::text IN ('TEACHER', 'PUBLIC');

CREATE TYPE "Role_new" AS ENUM ('ADMIN', 'DIRECTOR_GENERAL', 'LEGAL_EXPERT', 'STUDENT', 'CULTURAL', 'AUDITOR');

ALTER TABLE users ALTER COLUMN role DROP DEFAULT;
ALTER TABLE users
  ALTER COLUMN role TYPE "Role_new" USING (role::text::"Role_new");
ALTER TABLE inquiries
  ALTER COLUMN "rejectedByRole" TYPE "Role_new" USING (
    CASE WHEN "rejectedByRole" IS NULL THEN NULL ELSE "rejectedByRole"::text::"Role_new" END
  );

DROP TYPE "Role";
ALTER TYPE "Role_new" RENAME TO "Role";

CREATE TYPE "ApplicantType_new" AS ENUM ('TEACHER', 'STUDENT', 'CULTURAL', 'HEIR', 'STAFF');
ALTER TABLE inquiries ALTER COLUMN "applicantType" TYPE "ApplicantType_new"
  USING (
    CASE "applicantType"::text
      WHEN 'PUBLIC' THEN 'CULTURAL'
      ELSE "applicantType"::text
    END::"ApplicantType_new"
  );
DROP TYPE "ApplicantType";
ALTER TYPE "ApplicantType_new" RENAME TO "ApplicantType";

COMMIT;
