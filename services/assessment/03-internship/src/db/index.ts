import { PoolClient, QueryResult, QueryResultRow } from 'pg';
import { WORKPLACE_EXPERIENCE_CONTEXT_BACKFILL_SQL } from '../lib/workplaceExperienceBackfillSql.js';
import {
  WORKPLACE_EXPERIENCE_CLASS_FK_SQL,
  WORKPLACE_EXPERIENCE_COURSE_SCHEMA_SQL,
  WORKPLACE_EXPERIENCE_LOCATION_ANCHOR_SQL,
  WORKPLACE_EXPERIENCE_WITHDRAWN_SQL,
} from '../lib/workplaceExperienceSchemaSql.js';
import { WORKPLACE_EXPERIENCE_CANCELLED_STATUS_SQL } from '../lib/workplaceExperienceCancelledStatusSql.js';
import {
  endInternshipPools,
  pool,
  query,
  readPool,
  writePool,
} from './readWritePools.js';

export {
  endInternshipPools,
  pool,
  query,
  readPool,
  writePool,
};

async function ensureEducationalClassStaffHrmColumns() {
  const { ensureEducationalClassStaffHrmColumns: ensureHrmColumns } = await import(
    './educationalClassStaffHrmEnsure.js'
  );
  await ensureHrmColumns();
}

export type InternshipQueryable = {
  query: <T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[],
  ) => Promise<QueryResult<T>>;
};

export async function withInternshipTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    try {
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackErr) {
        console.error('[internship] transaction rollback failed:', rollbackErr);
      }
      throw err;
    }
  } finally {
    client.release();
  }
}

/**
 * جداول گردش‌کار مجوز زمان‌بندی کارورزی/کارآموزی.
 * - پرونده (case) شامل چند آیتم مجوز (items JSONB) مطابق UI مدیر هنرستان.
 * - تاریخچهٔ تصمیم‌ها برای شفافیت/لاگ.
 */
export async function ensureTimingPermissionTables() {
  await query(`
    CREATE SCHEMA IF NOT EXISTS internship;

    CREATE TABLE IF NOT EXISTS internship.timing_permission_cases (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      case_title TEXT NOT NULL DEFAULT '',
      case_description TEXT NOT NULL DEFAULT '',
      manager_id TEXT NOT NULL,
      manager_name TEXT NOT NULL DEFAULT '',
      school TEXT NOT NULL DEFAULT '',
      region TEXT NOT NULL DEFAULT '',
      province TEXT NOT NULL DEFAULT '',
      academic_year TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft',
      flow_key TEXT,
      flow_instance_id TEXT,
      items JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_tpc_manager ON internship.timing_permission_cases (manager_id);
    CREATE INDEX IF NOT EXISTS idx_tpc_status ON internship.timing_permission_cases (status);
    CREATE INDEX IF NOT EXISTS idx_tpc_scope ON internship.timing_permission_cases (province, region);

    ALTER TABLE internship.timing_permission_cases
      ADD COLUMN IF NOT EXISTS school_org_path TEXT NOT NULL DEFAULT '';
    CREATE INDEX IF NOT EXISTS idx_tpc_school_org_path
      ON internship.timing_permission_cases (school_org_path);

    CREATE TABLE IF NOT EXISTS internship.timing_permission_history (
      id BIGSERIAL PRIMARY KEY,
      case_id UUID NOT NULL REFERENCES internship.timing_permission_cases(id) ON DELETE CASCADE,
      item_id TEXT,
      actor_id TEXT NOT NULL DEFAULT '',
      actor_role TEXT NOT NULL DEFAULT '',
      action TEXT NOT NULL,
      stage INT,
      comment TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_tph_case ON internship.timing_permission_history (case_id);
  `);

  // آینهٔ بیزینسیِ هر instance فلو در DB مختص internship — دقیقاً هم‌تراز با
  // student_pre_registration.parent_cases (یک ردیف به‌ازای هر instance با کلید instance_id،
  // form_data به‌عنوان آینهٔ context، ستون‌های تصمیمِ هر مرحله و tracking_code).
  await query(`
    CREATE TABLE IF NOT EXISTS internship.permit_requests (
      instance_id TEXT PRIMARY KEY,
      flow_key TEXT NOT NULL,
      flow_version INT,
      subject_type TEXT,
      subject_id TEXT,
      case_id UUID,
      item_id TEXT,
      manager_user_id TEXT,
      school TEXT NOT NULL DEFAULT '',
      region TEXT NOT NULL DEFAULT '',
      province TEXT NOT NULL DEFAULT '',
      period_type TEXT,
      location_scope TEXT,
      course_route TEXT,
      status TEXT NOT NULL DEFAULT 'IN_PROGRESS',
      current_node TEXT,
      form_data JSONB NOT NULL DEFAULT '{}'::jsonb,
      submitted_at TIMESTAMP,
      region_decision TEXT,
      region_comment TEXT,
      region_reviewer_user_id TEXT,
      region_decided_at TIMESTAMP,
      province_decision TEXT,
      province_comment TEXT,
      province_reviewer_user_id TEXT,
      province_decided_at TIMESTAMP,
      hq_decision TEXT,
      hq_comment TEXT,
      hq_reviewer_user_id TEXT,
      hq_decided_at TIMESTAMP,
      tracking_code TEXT,
      issued_at TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_pr_case ON internship.permit_requests (case_id);
    CREATE INDEX IF NOT EXISTS idx_pr_subject ON internship.permit_requests (subject_type, subject_id);
    CREATE INDEX IF NOT EXISTS idx_pr_status ON internship.permit_requests (status);
    CREATE INDEX IF NOT EXISTS idx_pr_node ON internship.permit_requests (current_node);
    CREATE INDEX IF NOT EXISTS idx_pr_scope ON internship.permit_requests (province, region);

    CREATE TABLE IF NOT EXISTS internship.permit_request_events (
      id BIGSERIAL PRIMARY KEY,
      instance_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      from_node TEXT,
      to_node TEXT,
      actor_user_id TEXT,
      actor_role TEXT,
      comment TEXT,
      meta JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_pre_instance ON internship.permit_request_events (instance_id);

    CREATE TABLE IF NOT EXISTS internship.permit_verification_logs (
      id BIGSERIAL PRIMARY KEY,
      verifier_user_id TEXT NOT NULL,
      verifier_role_scope TEXT NOT NULL DEFAULT '',
      query_type TEXT NOT NULL DEFAULT 'manual',
      permit_number TEXT,
      qr_payload TEXT,
      result_status TEXT NOT NULL,
      resolved_instance_id TEXT,
      resolved_case_id UUID,
      resolved_item_id TEXT,
      resolved_school_local_id TEXT,
      meta JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_pvl_verifier ON internship.permit_verification_logs (verifier_user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_pvl_permit ON internship.permit_verification_logs (permit_number);
  `);

  await ensureLocationRegistrationTables();
  await ensureInternshipWorkplacesTable();
  await ensureWorkplaceExperiencesTable();
  await ensureOperationalClassesTable();
  await ensureOperationalClassStudentsTable();
  await ensureWorkplaceExperienceClassForeignKey();
  await ensureStaffAssignmentTables();
  await ensureDailyReportsTables();
  await ensureCourseSurveyTables();
  await ensureRosterRemovalVoidSchema();
  await ensureClassGradeTables();
  await ensureAppConfigTable();

  const { ensureMajorInternshipCatalogTable, dropLegacySidaMajorsTable } = await import(
    '../lib/majorInternshipCatalogRepo.js'
  );
  const { ensureInternshipCourseCatalogTable } = await import('../lib/internshipCourseCatalogRepo.js');
  await ensureMajorInternshipCatalogTable();
  await ensureInternshipCourseCatalogTable();
  await dropLegacySidaMajorsTable();
}

/** نظرسنجی کیفیت دوره — responses JSONB ادغام‌شده (سؤال+گزینه+پاسخ)؛ بدون فلو */
export async function ensureCourseSurveyTables() {
  await query(`
    CREATE SCHEMA IF NOT EXISTS internship;

    CREATE TABLE IF NOT EXISTS internship.course_surveys (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      student_user_id TEXT NOT NULL,
      student_name TEXT NOT NULL DEFAULT '',
      school_org_path TEXT NOT NULL DEFAULT '',
      operational_class_id UUID NOT NULL,
      course_permission_id TEXT NOT NULL DEFAULT '',
      permission_item_id TEXT NOT NULL DEFAULT '',
      location_registration_id UUID NOT NULL,
      responses JSONB NOT NULL DEFAULT '[]'::jsonb,
      submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE internship.course_surveys
      ADD COLUMN IF NOT EXISTS responses JSONB NOT NULL DEFAULT '[]'::jsonb;

    DO $migrate$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'internship'
          AND table_name = 'course_surveys'
          AND column_name = 'content'
      ) AND EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'internship'
          AND table_name = 'course_surveys'
          AND column_name = 'answers'
      ) THEN
        UPDATE internship.course_surveys cs
        SET responses = COALESCE((
          SELECT jsonb_agg(
            jsonb_build_object(
              'key', q.elem->>'key',
              'label', q.elem->>'label',
              'options', COALESCE(q.elem->'options', '[]'::jsonb),
              'answer', COALESCE(cs.answers->>(q.elem->>'key'), '')
            )
            ORDER BY q.ord
          )
          FROM jsonb_array_elements(COALESCE(cs.content, '[]'::jsonb)) WITH ORDINALITY AS q(elem, ord)
        ), '[]'::jsonb)
        WHERE (cs.responses IS NULL OR cs.responses = '[]'::jsonb)
          AND jsonb_typeof(COALESCE(cs.content, '[]'::jsonb)) = 'array'
          AND jsonb_array_length(COALESCE(cs.content, '[]'::jsonb)) > 0;
      END IF;
    END
    $migrate$;

    ALTER TABLE internship.course_surveys DROP COLUMN IF EXISTS content;
    ALTER TABLE internship.course_surveys DROP COLUMN IF EXISTS answers;
    ALTER TABLE internship.course_surveys DROP COLUMN IF EXISTS created_at;
    ALTER TABLE internship.course_surveys DROP COLUMN IF EXISTS updated_at;

    -- یکتایی ردیف زنده: uq_course_surveys_student_permission_live در ensureRosterRemovalVoidSchema.
    -- ایندکس کامل اینجا ساخته نمی‌شود تا بوت بعدی بعد از باطل‌سازی شکست نخورد.

    CREATE INDEX IF NOT EXISTS idx_course_surveys_permission
      ON internship.course_surveys (course_permission_id);
    CREATE INDEX IF NOT EXISTS idx_course_surveys_location
      ON internship.course_surveys (location_registration_id);
    CREATE INDEX IF NOT EXISTS idx_course_surveys_school
      ON internship.course_surveys (school_org_path);
    CREATE INDEX IF NOT EXISTS idx_course_surveys_class
      ON internship.course_surveys (operational_class_id);
  `);
}

/** دفتر گزارشات روزانه هنرجو — بدون فلو؛ کامنت‌های append-only */
export async function ensureDailyReportsTables() {
  await query(`
    CREATE SCHEMA IF NOT EXISTS internship;

    CREATE TABLE IF NOT EXISTS internship.daily_reports (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      student_user_id TEXT NOT NULL,
      student_name TEXT NOT NULL DEFAULT '',
      school_org_path TEXT NOT NULL DEFAULT '',
      operational_class_id UUID NOT NULL,
      course_permission_id TEXT NOT NULL DEFAULT '',
      report_date TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'published',
      created_by TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    -- یکتایی ردیف زنده: uq_daily_reports_student_date_class_live در ensureRosterRemovalVoidSchema.
    -- ایندکس کامل اینجا ساخته نمی‌شود تا بوت بعدی بعد از باطل‌سازی شکست نخورد.

    CREATE INDEX IF NOT EXISTS idx_daily_reports_student
      ON internship.daily_reports (student_user_id);
    CREATE INDEX IF NOT EXISTS idx_daily_reports_school
      ON internship.daily_reports (school_org_path);
    CREATE INDEX IF NOT EXISTS idx_daily_reports_class
      ON internship.daily_reports (operational_class_id);
    CREATE INDEX IF NOT EXISTS idx_daily_reports_date
      ON internship.daily_reports (report_date);

    CREATE TABLE IF NOT EXISTS internship.daily_report_comments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      report_id UUID NOT NULL REFERENCES internship.daily_reports(id) ON DELETE CASCADE,
      author_user_id TEXT NOT NULL,
      author_role TEXT NOT NULL,
      author_name TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_daily_report_comments_report
      ON internship.daily_report_comments (report_id, created_at ASC);
  `);
}

/** ثبت نمره شایستگی — یک پروفایل per operational class + نمرات هنرجو */
export async function ensureClassGradeTables() {
  await query(`
    CREATE TABLE IF NOT EXISTS internship.class_grade_profiles (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      operational_class_id UUID NOT NULL UNIQUE REFERENCES internship.operational_classes(id) ON DELETE CASCADE,
      school_org_path TEXT NOT NULL DEFAULT '',
      course_permission_id TEXT NOT NULL DEFAULT '',
      academic_year TEXT NOT NULL DEFAULT '',
      workflow_status TEXT NOT NULL DEFAULT 'not_started',
      manager_decision TEXT NOT NULL DEFAULT 'none',
      manager_comment TEXT NOT NULL DEFAULT '',
      manager_user_id TEXT,
      manager_decided_at TIMESTAMPTZ,
      student_count SMALLINT NOT NULL DEFAULT 0,
      students_complete_count SMALLINT NOT NULL DEFAULT 0,
      flow_key TEXT,
      flow_instance_id TEXT,
      current_node TEXT,
      flow_business_state TEXT,
      tracking_code TEXT,
      extra JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE internship.class_grade_profiles ADD COLUMN IF NOT EXISTS extra JSONB NOT NULL DEFAULT '{}'::jsonb;
    ALTER TABLE internship.class_grade_profiles ADD COLUMN IF NOT EXISTS student_count SMALLINT NOT NULL DEFAULT 0;
    ALTER TABLE internship.class_grade_profiles ADD COLUMN IF NOT EXISTS students_complete_count SMALLINT NOT NULL DEFAULT 0;
    ALTER TABLE internship.class_grade_profiles ADD COLUMN IF NOT EXISTS tracking_code TEXT;
    ALTER TABLE internship.class_grade_profiles ADD COLUMN IF NOT EXISTS course_permission_id TEXT NOT NULL DEFAULT '';
    ALTER TABLE internship.class_grade_profiles ADD COLUMN IF NOT EXISTS academic_year TEXT NOT NULL DEFAULT '';
    ALTER TABLE internship.class_grade_profiles ADD COLUMN IF NOT EXISTS manager_decision TEXT NOT NULL DEFAULT 'none';
    ALTER TABLE internship.class_grade_profiles ADD COLUMN IF NOT EXISTS manager_user_id TEXT;

    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'internship' AND table_name = 'class_grade_profiles'
          AND column_name = 'supervisor_submit_stored'
      ) THEN
        ALTER TABLE internship.class_grade_profiles
          ADD COLUMN supervisor_submit_stored TEXT
          GENERATED ALWAYS AS (extra #>> '{roles,supervisor,submit}') STORED;
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'internship' AND table_name = 'class_grade_profiles'
          AND column_name = 'workshop_submit_stored'
      ) THEN
        ALTER TABLE internship.class_grade_profiles
          ADD COLUMN workshop_submit_stored TEXT
          GENERATED ALWAYS AS (extra #>> '{roles,workshop,submit}') STORED;
      END IF;
    END $$;

    CREATE INDEX IF NOT EXISTS idx_cgp_school
      ON internship.class_grade_profiles (school_org_path);
    CREATE INDEX IF NOT EXISTS idx_cgp_workflow
      ON internship.class_grade_profiles (workflow_status);
    CREATE INDEX IF NOT EXISTS idx_cgp_class
      ON internship.class_grade_profiles (operational_class_id);
    CREATE INDEX IF NOT EXISTS idx_cgp_flow
      ON internship.class_grade_profiles (flow_instance_id)
      WHERE flow_instance_id IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_cgp_course
      ON internship.class_grade_profiles (course_permission_id, workflow_status);
    CREATE INDEX IF NOT EXISTS idx_cgp_supervisor_submit
      ON internship.class_grade_profiles (supervisor_submit_stored)
      WHERE supervisor_submit_stored = 'submitted';
    CREATE INDEX IF NOT EXISTS idx_cgp_manager_decision_pending
      ON internship.class_grade_profiles (manager_decision)
      WHERE workflow_status = 'pending_manager_review';

    CREATE TABLE IF NOT EXISTS internship.class_grade_finalized_snapshots (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      profile_id UUID NOT NULL REFERENCES internship.class_grade_profiles(id) ON DELETE CASCADE,
      operational_class_id UUID NOT NULL REFERENCES internship.operational_classes(id) ON DELETE CASCADE,
      version INT NOT NULL,
      approved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      approved_by_user_id TEXT NOT NULL DEFAULT '',
      school_org_path TEXT NOT NULL DEFAULT '',
      course_permission_id TEXT NOT NULL DEFAULT '',
      grades JSONB NOT NULL DEFAULT '[]'::jsonb,
      summary JSONB NOT NULL DEFAULT '{}'::jsonb,
      meta JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (profile_id, version)
    );

    CREATE INDEX IF NOT EXISTS idx_cgfs_profile_version
      ON internship.class_grade_finalized_snapshots (profile_id, version DESC);
    CREATE INDEX IF NOT EXISTS idx_cgfs_school_approved
      ON internship.class_grade_finalized_snapshots (school_org_path, approved_at DESC);
    ALTER TABLE internship.class_grade_finalized_snapshots
      ADD COLUMN IF NOT EXISTS school_local_id TEXT NOT NULL DEFAULT '';
    COMMENT ON COLUMN internship.class_grade_finalized_snapshots.school_local_id IS
      'کد مدرسه میزبان کلاس در لحظه تأیید مدیر';

    CREATE TABLE IF NOT EXISTS internship.class_student_grades (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      profile_id UUID NOT NULL REFERENCES internship.class_grade_profiles(id) ON DELETE CASCADE,
      operational_class_id UUID NOT NULL REFERENCES internship.operational_classes(id) ON DELETE CASCADE,
      student_user_id TEXT NOT NULL,
      student_name TEXT NOT NULL DEFAULT '',
      supervisor_tech SMALLINT,
      supervisor_report SMALLINT,
      supervisor_attendance SMALLINT,
      workshop_tech SMALLINT,
      workshop_attendance SMALLINT,
      competency_attained BOOLEAN,
      supervisor_score NUMERIC(5,2),
      workshop_score NUMERIC(5,2),
      continuous_score NUMERIC(5,2),
      final_score NUMERIC(5,2),
      pass_status TEXT,
      target_synced_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (profile_id, student_user_id)
    );
    ALTER TABLE internship.class_student_grades
      ADD COLUMN IF NOT EXISTS student_national_id TEXT NOT NULL DEFAULT '';
    ALTER TABLE internship.class_student_grades
      ADD COLUMN IF NOT EXISTS sida_school_local_id TEXT NOT NULL DEFAULT '';
    COMMENT ON COLUMN internship.class_student_grades.student_national_id IS
      'کد ملی ایرانی یا شناسه یکتای اتباع برای ارسال به سیدا (StudentId)';
    COMMENT ON COLUMN internship.class_student_grades.sida_school_local_id IS
      'SchoolId سیدا: عادی کد کلاس؛ مهمان کد مبدأ';
    ALTER TABLE internship.class_grade_profiles
      ADD COLUMN IF NOT EXISTS sida_export_status TEXT NOT NULL DEFAULT 'none';
    ALTER TABLE internship.class_grade_profiles
      ADD COLUMN IF NOT EXISTS sida_sent_at TIMESTAMPTZ;
    ALTER TABLE internship.class_student_grades
      ADD COLUMN IF NOT EXISTS sida_sent_at TIMESTAMPTZ;
    ALTER TABLE internship.class_student_grades
      ADD COLUMN IF NOT EXISTS sida_last_error TEXT NOT NULL DEFAULT '';
    ALTER TABLE internship.class_student_grades
      ADD COLUMN IF NOT EXISTS sida_response JSONB;

    CREATE INDEX IF NOT EXISTS idx_csg_profile
      ON internship.class_student_grades (profile_id);
    CREATE INDEX IF NOT EXISTS idx_csg_class_student
      ON internship.class_student_grades (operational_class_id, student_user_id);
    CREATE INDEX IF NOT EXISTS idx_csg_pass
      ON internship.class_student_grades (operational_class_id, pass_status);
    CREATE INDEX IF NOT EXISTS idx_csg_target
      ON internship.class_student_grades (target_synced_at)
      WHERE target_synced_at IS NOT NULL;

    CREATE TABLE IF NOT EXISTS internship.class_grade_events (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      profile_id UUID NOT NULL REFERENCES internship.class_grade_profiles(id) ON DELETE CASCADE,
      operational_class_id UUID NOT NULL REFERENCES internship.operational_classes(id) ON DELETE CASCADE,
      action TEXT NOT NULL,
      actor_user_id TEXT,
      actor_role TEXT NOT NULL DEFAULT '',
      from_status TEXT,
      to_status TEXT,
      comment TEXT NOT NULL DEFAULT '',
      meta JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_cge_profile
      ON internship.class_grade_events (profile_id, created_at DESC);
  `);

  await ensureStudentCertificateTables();
}

/** گواهینامه — ۲ جدول: student_internship_certificates + certificate_verification_logs؛ audit در class_grade_events */
export async function ensureStudentCertificateTables() {
  await query(`
    CREATE TABLE IF NOT EXISTS internship.student_internship_certificates (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      student_user_id TEXT NOT NULL,
      operational_class_id UUID NOT NULL
        REFERENCES internship.operational_classes(id) ON DELETE CASCADE,
      profile_id UUID NOT NULL
        REFERENCES internship.class_grade_profiles(id) ON DELETE CASCADE,
      snapshot_version INT NOT NULL DEFAULT 1,
      certificate_number TEXT NOT NULL,
      issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      issued_by_user_id TEXT NOT NULL DEFAULT '',
      school_org_path TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'issued',
      meta JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (profile_id, student_user_id),
      UNIQUE (certificate_number)
    );

    CREATE INDEX IF NOT EXISTS idx_sic_student
      ON internship.student_internship_certificates (student_user_id);
    CREATE INDEX IF NOT EXISTS idx_sic_class
      ON internship.student_internship_certificates (operational_class_id);
    CREATE INDEX IF NOT EXISTS idx_sic_school
      ON internship.student_internship_certificates (school_org_path, issued_at DESC);
    CREATE INDEX IF NOT EXISTS idx_sic_number
      ON internship.student_internship_certificates (certificate_number);

    CREATE TABLE IF NOT EXISTS internship.certificate_verification_logs (
      id BIGSERIAL PRIMARY KEY,
      verifier_user_id TEXT NOT NULL,
      verifier_role_scope TEXT NOT NULL DEFAULT '',
      query_type TEXT NOT NULL DEFAULT 'manual',
      certificate_number TEXT,
      qr_payload TEXT,
      result_status TEXT NOT NULL,
      resolved_certificate_id UUID,
      resolved_student_user_id TEXT,
      resolved_operational_class_id UUID,
      meta JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_cvl_verifier
      ON internship.certificate_verification_logs (verifier_user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_cvl_number
      ON internship.certificate_verification_logs (certificate_number);
  `);

  // audit صدور گواهی → class_grade_events (certificate_issued)
  await query(`DROP TABLE IF EXISTS internship.student_certificate_events`);
}

/** ثبت محل کارورزی/کارآموزی هنرجو — یک ردیف به ازای هر هنرجو (آینهٔ بیزینس + flow mirror) */
export async function ensureLocationRegistrationTables() {
  await query(`
    CREATE TABLE IF NOT EXISTS internship.location_registrations (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      student_user_id TEXT NOT NULL UNIQUE,
      student_name TEXT NOT NULL DEFAULT '',
      school_org_path TEXT NOT NULL DEFAULT '',
      school TEXT NOT NULL DEFAULT '',
      province TEXT NOT NULL DEFAULT '',
      region TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft',
      org_name TEXT NOT NULL DEFAULT '',
      org_type TEXT NOT NULL DEFAULT '',
      assigned_by_manager BOOLEAN NOT NULL DEFAULT false,
      manager_decision_by TEXT,
      manager_decision_at TIMESTAMP,
      manager_decision_note TEXT NOT NULL DEFAULT '',
      correction_note TEXT NOT NULL DEFAULT '',
      rejection_note TEXT NOT NULL DEFAULT '',
      form_data JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);

  await query(`
    ALTER TABLE internship.location_registrations ADD COLUMN IF NOT EXISTS flow_key TEXT;
    ALTER TABLE internship.location_registrations ADD COLUMN IF NOT EXISTS flow_instance_id TEXT;
    ALTER TABLE internship.location_registrations ADD COLUMN IF NOT EXISTS current_node TEXT;
    ALTER TABLE internship.location_registrations ADD COLUMN IF NOT EXISTS tracking_code TEXT;
  `);

  await query(`
    CREATE INDEX IF NOT EXISTS idx_lr_school_path ON internship.location_registrations (school_org_path);
    CREATE INDEX IF NOT EXISTS idx_lr_status ON internship.location_registrations (status);
    CREATE INDEX IF NOT EXISTS idx_lr_status_updated_at ON internship.location_registrations (status, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_lr_analytics_cohort_updated
      ON internship.location_registrations (updated_at DESC, created_at DESC)
      WHERE LOWER(BTRIM(status)) <> 'draft'
        AND BTRIM(COALESCE(school_org_path, '')) <> ''
        AND BTRIM(COALESCE(school_org_path, '')) <> 'نامشخص';
    CREATE INDEX IF NOT EXISTS idx_lr_student ON internship.location_registrations (student_user_id);
    CREATE INDEX IF NOT EXISTS idx_lr_flow_instance ON internship.location_registrations (flow_instance_id);

    CREATE TABLE IF NOT EXISTS internship.location_registration_events (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      registration_id UUID NOT NULL REFERENCES internship.location_registrations(id) ON DELETE CASCADE,
      action TEXT NOT NULL,
      actor_user_id TEXT,
      actor_role TEXT NOT NULL DEFAULT '',
      from_status TEXT,
      to_status TEXT,
      comment TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_lre_registration ON internship.location_registration_events (registration_id, created_at);

    ALTER TABLE internship.location_registration_events
      ADD COLUMN IF NOT EXISTS meta JSONB NOT NULL DEFAULT '{}'::jsonb;

    CREATE TABLE IF NOT EXISTS internship.finalized_internship_locations (
      registration_id UUID PRIMARY KEY REFERENCES internship.location_registrations(id) ON DELETE CASCADE,
      flow_instance_id TEXT,
      student_user_id TEXT NOT NULL,
      school_org_path TEXT NOT NULL DEFAULT '',
      academic_year TEXT NOT NULL DEFAULT '',
      location_scope TEXT NOT NULL DEFAULT '',
      approval_code TEXT NOT NULL DEFAULT '',
      channel TEXT NOT NULL DEFAULT 'STUDENT_SELF',
      meta JSONB NOT NULL DEFAULT '{}'::jsonb,
      finalized_at TIMESTAMP NOT NULL DEFAULT NOW(),
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_fil_school_path ON internship.finalized_internship_locations (school_org_path);
    CREATE INDEX IF NOT EXISTS idx_fil_student ON internship.finalized_internship_locations (student_user_id);
    CREATE INDEX IF NOT EXISTS idx_fil_approval_code ON internship.finalized_internship_locations (approval_code);

    CREATE TABLE IF NOT EXISTS internship.location_verification_logs (
      id BIGSERIAL PRIMARY KEY,
      verifier_user_id TEXT NOT NULL,
      verifier_role_scope TEXT NOT NULL DEFAULT '',
      query_type TEXT NOT NULL DEFAULT 'manual',
      approval_code TEXT,
      qr_payload TEXT,
      result_status TEXT NOT NULL,
      resolved_registration_id UUID,
      resolved_school_local_id TEXT,
      meta JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_lvl_verifier ON internship.location_verification_logs (verifier_user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_lvl_approval_code ON internship.location_verification_logs (approval_code);
  `);

  await ensureLocationRegistrationEventsMetaColumn();

  await query(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_lr_flow_instance_unique
      ON internship.location_registrations (flow_instance_id)
      WHERE flow_instance_id IS NOT NULL AND flow_instance_id <> '';
  `);

  await ensureRosterRemovalVoidSchema();
}

/** باطل‌سازی نرم حذف مهمان/نیروی دستی — ردیف و لاگ می‌ماند. */
export async function ensureRosterRemovalVoidSchema(): Promise<void> {
  await query(`
    DO $lr$
    BEGIN
      IF to_regclass('internship.location_registrations') IS NULL THEN
        RETURN;
      END IF;
      ALTER TABLE internship.location_registrations
        DROP CONSTRAINT IF EXISTS location_registrations_student_user_id_key;
      DROP INDEX IF EXISTS internship.location_registrations_student_user_id_key;
      CREATE UNIQUE INDEX IF NOT EXISTS uq_lr_student_current
        ON internship.location_registrations (student_user_id)
        WHERE LOWER(BTRIM(COALESCE(status, ''))) <> 'cancelled';
    END
    $lr$;
  `);

  await query(`
    DO $cs$
    BEGIN
      IF to_regclass('internship.course_surveys') IS NULL THEN
        RETURN;
      END IF;
      ALTER TABLE internship.course_surveys
        ADD COLUMN IF NOT EXISTS voided_at TIMESTAMPTZ;
      ALTER TABLE internship.course_surveys
        ADD COLUMN IF NOT EXISTS voided_by_user_id TEXT NOT NULL DEFAULT '';
      ALTER TABLE internship.course_surveys
        ADD COLUMN IF NOT EXISTS void_reason TEXT NOT NULL DEFAULT '';
      DROP INDEX IF EXISTS internship.idx_course_surveys_student_permission;
      CREATE UNIQUE INDEX IF NOT EXISTS uq_course_surveys_student_permission_live
        ON internship.course_surveys (student_user_id, course_permission_id)
        WHERE voided_at IS NULL;
    END
    $cs$;
  `);

  await query(`
    DO $dr$
    BEGIN
      IF to_regclass('internship.daily_reports') IS NULL THEN
        RETURN;
      END IF;
      DROP INDEX IF EXISTS internship.idx_daily_reports_student_date_class;
      CREATE UNIQUE INDEX IF NOT EXISTS uq_daily_reports_student_date_class_live
        ON internship.daily_reports (student_user_id, report_date, operational_class_id)
        WHERE LOWER(BTRIM(status)) <> 'voided';
    END
    $dr$;
  `);

  await query(`
    DO $we_class$
    BEGIN
      IF to_regclass('internship.workplace_experiences') IS NULL THEN
        RETURN;
      END IF;
      ALTER TABLE internship.workplace_experiences
        ADD COLUMN IF NOT EXISTS operational_class_id UUID;
    END
    $we_class$;
  `);
}

/** meta روی events برای ممیزی ویرایش پس از تأیید (before/after) — بدون جدول snapshots */
export async function ensureLocationRegistrationEventsMetaColumn(): Promise<void> {
  await query(`
    ALTER TABLE internship.location_registration_events
      ADD COLUMN IF NOT EXISTS meta JSONB NOT NULL DEFAULT '{}'::jsonb
  `);
  // جدول snapshots محل دیگر استفاده نمی‌شود (اضافه کاری نسبت به events+meta)
  await query(`DROP TABLE IF EXISTS internship.location_registration_finalized_snapshots`);
}

/** بانک محل کارورزی — persist از تأیید مدیر (UI بانک فاز بعد) */
export async function ensureInternshipWorkplacesTable() {
  await query(`
    CREATE TABLE IF NOT EXISTS internship.internship_workplaces (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      school_org_path TEXT NOT NULL DEFAULT '',
      name TEXT NOT NULL DEFAULT '',
      org_type TEXT NOT NULL DEFAULT 'private',
      activity_field TEXT NOT NULL DEFAULT '',
      province TEXT NOT NULL DEFAULT '',
      region TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      org_identifier TEXT NOT NULL DEFAULT '',
      map_link TEXT NOT NULL DEFAULT '',
      map_lat TEXT NOT NULL DEFAULT '',
      map_lng TEXT NOT NULL DEFAULT '',
      supervisor_first_name TEXT NOT NULL DEFAULT '',
      supervisor_last_name TEXT NOT NULL DEFAULT '',
      supervisor_national_id TEXT NOT NULL DEFAULT '',
      supervisor_phone TEXT NOT NULL DEFAULT '',
      supervisor_role TEXT NOT NULL DEFAULT '',
      majors JSONB NOT NULL DEFAULT '[]'::jsonb,
      capacity_total INT,
      capacity_remaining INT,
      visibility_scope_type TEXT NOT NULL DEFAULT 'school_only',
      visibility_scope_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
      status TEXT NOT NULL DEFAULT 'active',
      source_registration_id UUID REFERENCES internship.location_registrations(id) ON DELETE SET NULL,
      created_by TEXT NOT NULL DEFAULT '',
      meta JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_iw_school_path ON internship.internship_workplaces (school_org_path);
    CREATE INDEX IF NOT EXISTS idx_iw_status ON internship.internship_workplaces (status);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_iw_source_registration
      ON internship.internship_workplaces (source_registration_id)
      WHERE source_registration_id IS NOT NULL;
  `);
}

/** تجربیات هنرجو — created_at/updated_at هنرجو؛ reviewed_at آخرین اقدام مدیر */
export async function ensureWorkplaceExperiencesTable() {
  await query(`
    CREATE TABLE IF NOT EXISTS internship.workplace_experiences (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      workplace_id UUID NOT NULL REFERENCES internship.internship_workplaces(id) ON DELETE CASCADE,
      student_user_id TEXT NOT NULL,
      student_name TEXT NOT NULL DEFAULT '',
      school_org_path TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL DEFAULT '',
      rating INT,
      status TEXT NOT NULL DEFAULT 'draft',
      reviewer_user_id TEXT NOT NULL DEFAULT '',
      reviewed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT workplace_experiences_status_chk
        CHECK (status IN ('draft', 'pending_review', 'approved', 'rejected')),
      CONSTRAINT workplace_experiences_rating_chk
        CHECK (rating IS NULL OR (rating >= 1 AND rating <= 5))
    );
  `);

  await query(`
    ALTER TABLE internship.workplace_experiences
      ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;
  `);

  await query(`
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'internship'
          AND table_name = 'workplace_experiences'
          AND column_name = 'submitted_at'
      ) THEN
        UPDATE internship.workplace_experiences
        SET reviewed_at = COALESCE(reviewed_at, updated_at)
        WHERE status IN ('approved', 'rejected')
          AND reviewed_at IS NULL;

        UPDATE internship.workplace_experiences
        SET updated_at = COALESCE(submitted_at, created_at)
        WHERE status IN ('pending_review', 'approved', 'rejected')
          AND submitted_at IS NOT NULL;

        ALTER TABLE internship.workplace_experiences DROP COLUMN submitted_at;
      END IF;
    END $$;
  `);

  await query(`
    ALTER TABLE internship.workplace_experiences DROP COLUMN IF EXISTS review_note;
    ALTER TABLE internship.workplace_experiences DROP COLUMN IF EXISTS meta;
    ALTER TABLE internship.workplace_experiences DROP COLUMN IF EXISTS reviewer_name;
    ALTER TABLE internship.workplace_experiences DROP COLUMN IF EXISTS reviewer_role_scope;
  `);

  await query(`DROP INDEX IF EXISTS internship.idx_we_pending_submitted;`);

  await query(`
    CREATE INDEX IF NOT EXISTS idx_we_workplace_status
      ON internship.workplace_experiences (workplace_id, status);
    CREATE INDEX IF NOT EXISTS idx_we_school_status
      ON internship.workplace_experiences (school_org_path, status);
    CREATE INDEX IF NOT EXISTS idx_we_student
      ON internship.workplace_experiences (student_user_id);
    CREATE INDEX IF NOT EXISTS idx_we_pending
      ON internship.workplace_experiences (status, updated_at DESC)
      WHERE status = 'pending_review';
    CREATE UNIQUE INDEX IF NOT EXISTS uq_we_student_workplace_active
      ON internship.workplace_experiences (student_user_id, workplace_id)
      WHERE status IN ('draft', 'pending_review', 'approved');
    CREATE INDEX IF NOT EXISTS idx_we_student_workplace_status
      ON internship.workplace_experiences (student_user_id, workplace_id, status);
    CREATE INDEX IF NOT EXISTS idx_we_workplace_approved
      ON internship.workplace_experiences (workplace_id, reviewed_at DESC NULLS LAST, created_at DESC)
      WHERE status = 'approved';
    CREATE INDEX IF NOT EXISTS idx_we_pending_queue
      ON internship.workplace_experiences (updated_at ASC NULLS LAST, created_at ASC)
      WHERE status = 'pending_review';
  `);

  await query(WORKPLACE_EXPERIENCE_COURSE_SCHEMA_SQL);
  await query(WORKPLACE_EXPERIENCE_CANCELLED_STATUS_SQL);
  await query(WORKPLACE_EXPERIENCE_CONTEXT_BACKFILL_SQL);
  await query(WORKPLACE_EXPERIENCE_LOCATION_ANCHOR_SQL);
  await query(WORKPLACE_EXPERIENCE_WITHDRAWN_SQL);
}

/** بعد از ساخته شدن جدول کلاس؛ حذف کلاس تجربه را حذف نمی‌کند. */
export async function ensureWorkplaceExperienceClassForeignKey() {
  await query(WORKPLACE_EXPERIENCE_CLASS_FK_SQL);
}

/** کلاس‌های عملیاتی (کلاس‌بندی + تخصیص نیرو) */
export async function ensureOperationalClassesTable() {
  await query(`
    CREATE TABLE IF NOT EXISTS internship.operational_classes (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      school_org_path TEXT NOT NULL DEFAULT '',
      school TEXT NOT NULL DEFAULT '',
      province TEXT NOT NULL DEFAULT '',
      region TEXT NOT NULL DEFAULT '',
      created_by TEXT NOT NULL DEFAULT '',
      class_name TEXT NOT NULL DEFAULT '',
      major TEXT NOT NULL DEFAULT '',
      major_group TEXT NOT NULL DEFAULT '',
      grade TEXT NOT NULL DEFAULT '',
      max_students INT NOT NULL DEFAULT 30,
      course_permission_id TEXT NOT NULL DEFAULT '',
      timing_permission_id TEXT NOT NULL DEFAULT '',
      permission_item_id TEXT NOT NULL DEFAULT '',
      academic_year TEXT NOT NULL DEFAULT '',
      period_type TEXT NOT NULL DEFAULT '',
      location_scope TEXT NOT NULL DEFAULT 'inside_school',
      status TEXT NOT NULL DEFAULT 'active',
      classification_complete BOOLEAN NOT NULL DEFAULT false,
      class_staff_status TEXT NOT NULL DEFAULT 'pending',
      supervisor_id TEXT,
      supervisor_assigned_at TIMESTAMP,
      extra JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_oc_school_path ON internship.operational_classes (school_org_path);
    CREATE INDEX IF NOT EXISTS idx_oc_course_perm ON internship.operational_classes (course_permission_id);
  `);

  await query(`
    ALTER TABLE internship.operational_classes ADD COLUMN IF NOT EXISTS class_staff_status TEXT NOT NULL DEFAULT 'pending';
    ALTER TABLE internship.operational_classes ADD COLUMN IF NOT EXISTS supervisor_assigned_at TIMESTAMP;
  `);

  await query(`
    CREATE INDEX IF NOT EXISTS idx_oc_class_staff_status ON internship.operational_classes (class_staff_status);
  `);

  // مهاجرت یک‌باره از میراث (اگر ستون‌ها هنوز باشند)
  await query(`
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'internship' AND table_name = 'operational_classes'
          AND column_name = 'staff_assignment_status'
      ) THEN
        UPDATE internship.operational_classes oc
        SET class_staff_status = CASE
              WHEN oc.supervisor_id IS NOT NULL AND BTRIM(oc.supervisor_id) <> '' THEN 'supervisor_assigned'
              WHEN oc.staff_assignment_status IN ('class_staff_assigned', 'supervisor_assigned') THEN 'supervisor_assigned'
              WHEN oc.staff_assignment_status IN ('complete') THEN 'complete'
              ELSE COALESCE(NULLIF(BTRIM(oc.class_staff_status), ''), 'pending')
            END
        WHERE oc.class_staff_status IS NULL
           OR BTRIM(oc.class_staff_status) = ''
           OR oc.class_staff_status = 'pending';
      END IF;
    END $$;
  `);

  await query(`
    ALTER TABLE internship.operational_classes ADD COLUMN IF NOT EXISTS flow_key TEXT;
    ALTER TABLE internship.operational_classes ADD COLUMN IF NOT EXISTS flow_instance_id TEXT;
    ALTER TABLE internship.operational_classes ADD COLUMN IF NOT EXISTS current_node TEXT;
    ALTER TABLE internship.operational_classes ADD COLUMN IF NOT EXISTS tracking_code TEXT;
    ALTER TABLE internship.operational_classes ADD COLUMN IF NOT EXISTS form_data JSONB NOT NULL DEFAULT '{}'::jsonb;
    ALTER TABLE internship.operational_classes ADD COLUMN IF NOT EXISTS flow_business_state TEXT;
    ALTER TABLE internship.operational_classes ADD COLUMN IF NOT EXISTS workshop_expert_id TEXT;
    ALTER TABLE internship.operational_classes ADD COLUMN IF NOT EXISTS school_local_id TEXT NOT NULL DEFAULT '';
    CREATE INDEX IF NOT EXISTS idx_oc_school_local_id
      ON internship.operational_classes (school_local_id)
      WHERE BTRIM(school_local_id) <> '';
    COMMENT ON COLUMN internship.operational_classes.school_local_id IS
      'کد واحد سازمانی مدرسه در لحظه ذخیره، کنار school_org_path';
  `);

  await ensureEducationalClassStaffHrmColumns();

  await query(`
    CREATE INDEX IF NOT EXISTS idx_oc_flow_instance ON internship.operational_classes (flow_instance_id);

    CREATE TABLE IF NOT EXISTS internship.operational_class_events (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      operational_class_id UUID NOT NULL REFERENCES internship.operational_classes(id) ON DELETE CASCADE,
      action TEXT NOT NULL,
      actor_user_id TEXT,
      actor_role TEXT NOT NULL DEFAULT '',
      from_status TEXT,
      to_status TEXT,
      comment TEXT NOT NULL DEFAULT '',
      meta JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_oce_class ON internship.operational_class_events (operational_class_id, created_at);

    CREATE INDEX IF NOT EXISTS idx_oc_school_course
      ON internship.operational_classes (school_org_path, course_permission_id);
  `);

  // ستون‌های میراث F07 / تکراری — دیگر ذخیره نمی‌شوند
  await query(`
    ALTER TABLE internship.operational_classes DROP COLUMN IF EXISTS staff_assignment_status;
    ALTER TABLE internship.operational_classes DROP COLUMN IF EXISTS staff_assignment_draft;
    ALTER TABLE internship.operational_classes DROP COLUMN IF EXISTS class_staff_draft;
    ALTER TABLE internship.operational_classes DROP COLUMN IF EXISTS staff_assigned_at;
    ALTER TABLE internship.operational_classes DROP COLUMN IF EXISTS course_id;
    ALTER TABLE internship.operational_classes DROP COLUMN IF EXISTS class_type;
  `);
}

/**
 * عضویت هنرجو در کلاس عملیاتی (F06) — SoT به‌جای student_ids JSONB.
 * school/province/region روی operational_classes cache نمایش می‌مانند.
 */
export async function ensureOperationalClassStudentsTable() {
  await query(`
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
  `);

  const col = await query<{ exists: boolean }>(
    `SELECT EXISTS (
       SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'internship'
         AND table_name = 'operational_classes'
         AND column_name = 'student_ids'
     ) AS exists`,
  );
  if (col.rows[0]?.exists) {
    await query(`
      INSERT INTO internship.operational_class_students (
        operational_class_id, student_user_id, status, assigned_by, assigned_at
      )
      SELECT
        oc.id,
        BTRIM(sid.student_user_id),
        CASE WHEN oc.status IN ('archived', 'deleted') THEN 'inactive' ELSE 'active' END,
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
    `);
  }

  await query(`
    WITH ranked AS (
      SELECT
        s.id,
        ROW_NUMBER() OVER (
          PARTITION BY s.student_user_id
          ORDER BY
            CASE WHEN oc.status IN ('archived', 'deleted') THEN 1 ELSE 0 END ASC,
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
  `);

  await query(`
    UPDATE internship.operational_class_students s
    SET status = 'inactive', updated_at = NOW()
    FROM internship.operational_classes oc
    WHERE s.operational_class_id = oc.id
      AND oc.status IN ('archived', 'deleted')
      AND s.status = 'active';
  `);

  await query(`
    CREATE UNIQUE INDEX IF NOT EXISTS uq_ocs_student_active
      ON internship.operational_class_students (student_user_id)
      WHERE status = 'active';
  `);

  if (col.rows[0]?.exists) {
    await query(`
      ALTER TABLE internship.operational_classes DROP COLUMN IF EXISTS student_ids;
    `);
  }
}

/** اسنپ‌شات نسخه‌دار تأیید منطقه — قابل فراخوانی lazy وقتی bootstrap اسکیما skip شده باشد */
export async function ensureCourseStaffApprovedSnapshotsTable(): Promise<void> {
  await query(`
    CREATE TABLE IF NOT EXISTS internship.course_staff_approved_snapshots (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      profile_id UUID NOT NULL REFERENCES internship.course_staff_assignment_profiles(id) ON DELETE CASCADE,
      version INT NOT NULL,
      approved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      approved_by_user_id TEXT NOT NULL DEFAULT '',
      school_org_path TEXT NOT NULL DEFAULT '',
      course_permission_id TEXT NOT NULL DEFAULT '',
      lines JSONB NOT NULL DEFAULT '[]'::jsonb,
      hour_cap JSONB NOT NULL DEFAULT '{}'::jsonb,
      summary JSONB NOT NULL DEFAULT '{}'::jsonb,
      meta JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (profile_id, version)
    );

    CREATE INDEX IF NOT EXISTS idx_csas_profile_version
      ON internship.course_staff_approved_snapshots (profile_id, version DESC);
    CREATE INDEX IF NOT EXISTS idx_csas_school_approved
      ON internship.course_staff_approved_snapshots (school_org_path, approved_at DESC);
    ALTER TABLE internship.course_staff_approved_snapshots
      ADD COLUMN IF NOT EXISTS school_local_id TEXT NOT NULL DEFAULT '';
    ALTER TABLE internship.course_staff_approved_snapshots
      ADD COLUMN IF NOT EXISTS main_unit_local_id TEXT NOT NULL DEFAULT '';
    COMMENT ON COLUMN internship.course_staff_approved_snapshots.school_local_id IS
      'کپی school_local_id پرونده در لحظه تأیید منطقه';
    COMMENT ON COLUMN internship.course_staff_approved_snapshots.main_unit_local_id IS
      'کپی main_unit_local_id پرونده در لحظه تأیید منطقه';
  `);

  await query(`
    COMMENT ON TABLE internship.course_staff_approved_snapshots IS
      'اسنپ‌شات نسخه‌دار تأیید منطقه برای تخصیص ساعت — فقط INSERT؛ نسخهٔ قبلی پاک نمی‌شود';
  `);
}

/** تخصیص نیرو — جداول نرمال per کلاس / per دوره */
export async function ensureStaffAssignmentTables() {
  await query(`
    CREATE TABLE IF NOT EXISTS internship.class_staff_assignments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      operational_class_id UUID NOT NULL REFERENCES internship.operational_classes(id) ON DELETE CASCADE,
      school_org_path TEXT NOT NULL DEFAULT '',
      course_permission_id TEXT NOT NULL DEFAULT '',
      personnel_id TEXT NOT NULL,
      workflow_role TEXT NOT NULL,
      personnel_position TEXT NOT NULL DEFAULT '',
      guest_flag BOOLEAN NOT NULL DEFAULT false,
      status TEXT NOT NULL DEFAULT 'active',
      classification_slot_active BOOLEAN NOT NULL DEFAULT true,
      replaced_by TEXT NOT NULL DEFAULT '',
      replaced_at TIMESTAMP,
      extra JSONB NOT NULL DEFAULT '{}'::jsonb,
      assigned_by TEXT NOT NULL DEFAULT '',
      assigned_at TIMESTAMP NOT NULL DEFAULT NOW(),
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
      UNIQUE (operational_class_id, personnel_id, workflow_role)
    );

    CREATE INDEX IF NOT EXISTS idx_csa_class ON internship.class_staff_assignments (operational_class_id);
    CREATE INDEX IF NOT EXISTS idx_csa_course ON internship.class_staff_assignments (course_permission_id);
    CREATE INDEX IF NOT EXISTS idx_csa_personnel ON internship.class_staff_assignments (school_org_path, course_permission_id, personnel_id);
    CREATE INDEX IF NOT EXISTS idx_csa_class_role_status
      ON internship.class_staff_assignments (operational_class_id, workflow_role, status);
  `);

  await query(`
    ALTER TABLE internship.class_staff_assignments
      ADD COLUMN IF NOT EXISTS classification_slot_active BOOLEAN NOT NULL DEFAULT true;
    ALTER TABLE internship.class_staff_assignments
      ADD COLUMN IF NOT EXISTS replaced_by TEXT NOT NULL DEFAULT '';
    ALTER TABLE internship.class_staff_assignments
      ADD COLUMN IF NOT EXISTS replaced_at TIMESTAMP;
  `);

  await query(`
    UPDATE internship.class_staff_assignments
    SET classification_slot_active = (status = 'active')
    WHERE classification_slot_active IS DISTINCT FROM (status = 'active');
  `);

  // Deduplicate active rows per (class, role) before unique index
  await query(`
    WITH ranked AS (
      SELECT
        id,
        ROW_NUMBER() OVER (
          PARTITION BY operational_class_id, workflow_role
          ORDER BY assigned_at DESC NULLS LAST, updated_at DESC NULLS LAST, id
        ) AS rn
      FROM internship.class_staff_assignments
      WHERE status = 'active'
    )
    UPDATE internship.class_staff_assignments csa
    SET
      status = 'replaced',
      classification_slot_active = false,
      updated_at = NOW()
    FROM ranked r
    WHERE csa.id = r.id
      AND r.rn > 1;
  `);

  await query(`
    UPDATE internship.class_staff_assignments
    SET status = 'replaced', classification_slot_active = false, updated_at = NOW()
    WHERE status IS NULL
       OR BTRIM(status) = ''
       OR lower(status) NOT IN ('active', 'replaced', 'cleared');
  `);

  await query(`
    UPDATE internship.class_staff_assignments
    SET status = lower(status)
    WHERE status IS DISTINCT FROM lower(status);
  `);

  await query(`
    UPDATE internship.class_staff_assignments
    SET workflow_role = upper(BTRIM(workflow_role))
    WHERE workflow_role IS DISTINCT FROM upper(BTRIM(workflow_role));
  `);

  await query(`
    UPDATE internship.class_staff_assignments
    SET status = 'replaced', classification_slot_active = false, updated_at = NOW()
    WHERE workflow_role NOT IN ('INTERNAL_MENTOR', 'WORKSHOP_EXPERT');
  `);

  await query(`
    DO $$
    BEGIN
      ALTER TABLE internship.class_staff_assignments
        ADD CONSTRAINT chk_csa_status
        CHECK (status IN ('active', 'replaced', 'cleared'));
    EXCEPTION
      WHEN duplicate_object THEN NULL;
    END $$;
  `);

  await query(`
    DO $$
    BEGIN
      ALTER TABLE internship.class_staff_assignments
        ADD CONSTRAINT chk_csa_workflow_role
        CHECK (workflow_role IN ('INTERNAL_MENTOR', 'WORKSHOP_EXPERT'));
    EXCEPTION
      WHEN duplicate_object THEN NULL;
    END $$;
  `);

  await query(`
    CREATE UNIQUE INDEX IF NOT EXISTS uq_csa_personnel_active_classification_slot
      ON internship.class_staff_assignments (personnel_id)
      WHERE status = 'active' AND classification_slot_active = true;
  `);

  await query(`
    CREATE UNIQUE INDEX IF NOT EXISTS uq_csa_one_active_role_per_class
      ON internship.class_staff_assignments (operational_class_id, workflow_role)
      WHERE status = 'active';
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS internship.class_staff_assignment_events (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      assignment_id UUID REFERENCES internship.class_staff_assignments(id) ON DELETE SET NULL,
      operational_class_id UUID NOT NULL REFERENCES internship.operational_classes(id) ON DELETE CASCADE,
      action TEXT NOT NULL,
      workflow_role TEXT NOT NULL DEFAULT '',
      personnel_id TEXT NOT NULL DEFAULT '',
      previous_personnel_id TEXT NOT NULL DEFAULT '',
      actor_user_id TEXT NOT NULL DEFAULT '',
      comment TEXT NOT NULL DEFAULT '',
      meta JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_csa_evt_class
      ON internship.class_staff_assignment_events (operational_class_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_csa_evt_assignment
      ON internship.class_staff_assignment_events (assignment_id, created_at);
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS internship.course_workshop_supervisor_assignments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      course_permission_id TEXT NOT NULL,
      school_org_path TEXT NOT NULL DEFAULT '',
      major_group TEXT NOT NULL,
      personnel_id TEXT NOT NULL,
      personnel_position TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      assigned_by TEXT NOT NULL DEFAULT '',
      assigned_at TIMESTAMP NOT NULL DEFAULT NOW(),
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
      UNIQUE (course_permission_id, school_org_path, major_group)
    );

    CREATE INDEX IF NOT EXISTS idx_cwsa_course ON internship.course_workshop_supervisor_assignments (course_permission_id, school_org_path);

    CREATE TABLE IF NOT EXISTS internship.course_admin_staff_assignments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      course_permission_id TEXT NOT NULL,
      school_org_path TEXT NOT NULL DEFAULT '',
      personnel_id TEXT NOT NULL,
      personnel_position TEXT NOT NULL DEFAULT '',
      allocated_hours NUMERIC(10, 2) NOT NULL DEFAULT 0,
      workflow_role TEXT NOT NULL DEFAULT 'ADMINISTRATIVE_AGENT',
      status TEXT NOT NULL DEFAULT 'active',
      assigned_by TEXT NOT NULL DEFAULT '',
      assigned_at TIMESTAMP NOT NULL DEFAULT NOW(),
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
      UNIQUE (course_permission_id, school_org_path, personnel_id)
    );

    CREATE INDEX IF NOT EXISTS idx_casa_course ON internship.course_admin_staff_assignments (course_permission_id, school_org_path);

    CREATE TABLE IF NOT EXISTS internship.course_staff_assignment_profiles (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      course_permission_id TEXT NOT NULL,
      school_org_path TEXT NOT NULL DEFAULT '',
      school TEXT NOT NULL DEFAULT '',
      province TEXT NOT NULL DEFAULT '',
      region TEXT NOT NULL DEFAULT '',
      academic_year TEXT NOT NULL DEFAULT '',
      timing_permission_id TEXT NOT NULL DEFAULT '',
      workflow_status TEXT NOT NULL DEFAULT 'not_started',
      flow_key TEXT,
      flow_instance_id TEXT,
      current_node TEXT,
      flow_business_state TEXT,
      tracking_code TEXT,
      form_data JSONB NOT NULL DEFAULT '{}'::jsonb,
      hour_cap_inside NUMERIC(12, 2) NOT NULL DEFAULT 0,
      hour_cap_outside NUMERIC(12, 2) NOT NULL DEFAULT 0,
      hour_cap_total NUMERIC(12, 2) NOT NULL DEFAULT 0,
      hour_cap_allocated NUMERIC(12, 2) NOT NULL DEFAULT 0,
      hour_cap_formula_version TEXT NOT NULL DEFAULT 'inside_x0.9_outside_x1.15',
      individual_hour_cap NUMERIC(10, 2) NOT NULL DEFAULT 146,
      region_status TEXT NOT NULL DEFAULT 'none',
      region_decision TEXT,
      region_comment TEXT NOT NULL DEFAULT '',
      region_reviewer_user_id TEXT,
      region_decided_at TIMESTAMP,
      hrm_status TEXT NOT NULL DEFAULT 'draft',
      hrm_rejection_reason TEXT NOT NULL DEFAULT '',
      hrm_submitted_at TIMESTAMP,
      hrm_submitted_by TEXT,
      hrm_responded_at TIMESTAMP,
      extra JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
      UNIQUE (course_permission_id, school_org_path)
    );

    CREATE INDEX IF NOT EXISTS idx_csap_school_path ON internship.course_staff_assignment_profiles (school_org_path);
    CREATE INDEX IF NOT EXISTS idx_csap_workflow_status ON internship.course_staff_assignment_profiles (workflow_status);
    CREATE INDEX IF NOT EXISTS idx_csap_flow_instance ON internship.course_staff_assignment_profiles (flow_instance_id);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_csap_tracking_code_unique
      ON internship.course_staff_assignment_profiles (tracking_code)
      WHERE tracking_code IS NOT NULL AND BTRIM(tracking_code) <> '';

    CREATE TABLE IF NOT EXISTS internship.course_staff_assignment_events (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      profile_id UUID NOT NULL REFERENCES internship.course_staff_assignment_profiles(id) ON DELETE CASCADE,
      action TEXT NOT NULL,
      actor_user_id TEXT,
      actor_role TEXT NOT NULL DEFAULT '',
      from_status TEXT,
      to_status TEXT,
      comment TEXT NOT NULL DEFAULT '',
      meta JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_csae_profile ON internship.course_staff_assignment_events (profile_id, created_at);
  `);

  await ensureCourseStaffApprovedSnapshotsTable();

  // Drop legacy HRM outbox — F07 locks at region_approved without HRM send
  await query(`DROP TABLE IF EXISTS internship.course_staff_hrm_submissions`);

  // Harden F07 admin lines: profile_id FK, CHECKs, report indexes
  await query(`
    ALTER TABLE internship.course_admin_staff_assignments
      ADD COLUMN IF NOT EXISTS profile_id UUID
      REFERENCES internship.course_staff_assignment_profiles(id) ON DELETE SET NULL;
  `);

  await query(`
    ALTER TABLE internship.course_admin_staff_assignments
      ADD COLUMN IF NOT EXISTS employee_id TEXT NOT NULL DEFAULT '';
  `);

  await query(`
    COMMENT ON COLUMN internship.course_admin_staff_assignments.employee_id IS
      'کد پرسنلی HRM (empt1_employees_id) در زمان تخصیص — برای تطبیق بین‌سامانه‌ای';
  `);

  await query(`
    ALTER TABLE internship.course_admin_staff_assignments
      ADD COLUMN IF NOT EXISTS personnel_source TEXT NOT NULL DEFAULT 'hrm_eblagh';
    ALTER TABLE internship.course_admin_staff_assignments
      ADD COLUMN IF NOT EXISTS has_hrm_eblagh BOOLEAN NOT NULL DEFAULT TRUE;
    ALTER TABLE internship.course_admin_staff_assignments
      ADD COLUMN IF NOT EXISTS meta JSONB NOT NULL DEFAULT '{}'::jsonb;
    ALTER TABLE internship.course_staff_assignment_profiles
      ADD COLUMN IF NOT EXISTS school_ownership TEXT NOT NULL DEFAULT '';
    ALTER TABLE internship.course_staff_assignment_profiles
      ADD COLUMN IF NOT EXISTS organizationtype_id INTEGER;
    ALTER TABLE internship.course_staff_assignment_profiles
      ADD COLUMN IF NOT EXISTS school_local_id TEXT NOT NULL DEFAULT '';
    ALTER TABLE internship.course_staff_assignment_profiles
      ADD COLUMN IF NOT EXISTS main_unit_local_id TEXT NOT NULL DEFAULT '';
    CREATE INDEX IF NOT EXISTS idx_csap_school_local_id
      ON internship.course_staff_assignment_profiles (school_local_id)
      WHERE BTRIM(school_local_id) <> '';
  `);

  await query(`
    COMMENT ON COLUMN internship.course_admin_staff_assignments.personnel_source IS
      'منبع عامل در لحظهٔ ذخیره: hrm_eblagh یا school_personnel_view — از سرور، نه از کلاینت';
    COMMENT ON COLUMN internship.course_admin_staff_assignments.has_hrm_eblagh IS
      'آیا این نفر در لحظهٔ تخصیص ابلاغ HRM داشته است';
    COMMENT ON COLUMN internship.course_admin_staff_assignments.meta IS
      'عکس HRM/view و نوع مدرسه در لحظهٔ تخصیص';
    COMMENT ON COLUMN internship.course_staff_assignment_profiles.school_ownership IS
      'government یا non_government از sida2.organizationtype_id در لحظهٔ ذخیره';
    COMMENT ON COLUMN internship.course_staff_assignment_profiles.organizationtype_id IS
      'کد نوع سازمان سیدا در لحظهٔ ذخیره';
    COMMENT ON COLUMN internship.course_staff_assignment_profiles.school_local_id IS
      'کد مدرسه پرونده تخصیص ساعت در لحظه ذخیره مدیر';
    COMMENT ON COLUMN internship.course_staff_assignment_profiles.main_unit_local_id IS
      'MainUnitCode همان مدرسه؛ ضمیمه = مدرسه اصلی، مستقل = برابر school_local_id';
  `);

  await query(`
    UPDATE internship.course_admin_staff_assignments casa
    SET profile_id = p.id, updated_at = NOW()
    FROM internship.course_staff_assignment_profiles p
    WHERE casa.profile_id IS NULL
      AND p.course_permission_id = casa.course_permission_id
      AND p.school_org_path = casa.school_org_path;
  `);

  await query(`
    UPDATE internship.course_admin_staff_assignments
    SET status = 'removed', updated_at = NOW()
    WHERE status IS NULL
       OR BTRIM(status) = ''
       OR lower(status) NOT IN ('active', 'removed');
  `);

  await query(`
    UPDATE internship.course_admin_staff_assignments
    SET status = lower(status)
    WHERE status IS DISTINCT FROM lower(status);
  `);

  await query(`
    UPDATE internship.course_admin_staff_assignments
    SET status = 'removed', updated_at = NOW()
    WHERE status = 'active'
      AND (allocated_hours IS NULL OR allocated_hours <= 0);
  `);

  await query(`
    DO $$
    BEGIN
      ALTER TABLE internship.course_admin_staff_assignments
        ADD CONSTRAINT chk_casa_status
        CHECK (status IN ('active', 'removed'));
    EXCEPTION
      WHEN duplicate_object THEN NULL;
    END $$;
  `);

  await query(`
    DO $$
    BEGIN
      ALTER TABLE internship.course_admin_staff_assignments
        ADD CONSTRAINT chk_casa_active_hours
        CHECK (status <> 'active' OR allocated_hours > 0);
    EXCEPTION
      WHEN duplicate_object THEN NULL;
    END $$;
  `);

  await query(`
    CREATE INDEX IF NOT EXISTS idx_casa_profile
      ON internship.course_admin_staff_assignments (profile_id);
    CREATE INDEX IF NOT EXISTS idx_casa_personnel
      ON internship.course_admin_staff_assignments (personnel_id);
    CREATE INDEX IF NOT EXISTS idx_casa_school_status
      ON internship.course_admin_staff_assignments (school_org_path, status);
    CREATE INDEX IF NOT EXISTS idx_csap_school_year
      ON internship.course_staff_assignment_profiles (school_org_path, academic_year);
  `);

  await query(`
    COMMENT ON COLUMN internship.course_staff_assignment_profiles.hrm_status IS
      'DEPRECATED — unused after region_approved finalize; prefer workflow_status / region_*';
    COMMENT ON COLUMN internship.course_staff_assignment_profiles.hrm_rejection_reason IS
      'DEPRECATED — legacy HRM path';
    COMMENT ON COLUMN internship.course_staff_assignment_profiles.hrm_submitted_at IS
      'DEPRECATED — legacy HRM path';
    COMMENT ON COLUMN internship.course_staff_assignment_profiles.hrm_submitted_by IS
      'DEPRECATED — legacy HRM path';
    COMMENT ON COLUMN internship.course_staff_assignment_profiles.hrm_responded_at IS
      'DEPRECATED — legacy HRM path';
    COMMENT ON COLUMN internship.course_admin_staff_assignments.profile_id IS
      'FK to course_staff_assignment_profiles — preferred join for approved-hours export';
  `);

  // بک‌فیل کد پیگیری برای پروفایل‌های بدون کد (هم‌سبک CLS-… کلاس‌بندی)
  const { currentShamsiYear } = await import('../lib/shamsiCalendar.js');
  const year = String(currentShamsiYear());
  await query(
    `UPDATE internship.course_staff_assignment_profiles
     SET tracking_code = 'STA-' || $1 || '-' || UPPER(SUBSTRING(REPLACE(id::text, '-', ''), 1, 8)),
         updated_at = NOW()
     WHERE tracking_code IS NULL OR BTRIM(tracking_code) = ''`,
    [year],
  );
  await ensureGuestTeacherMembershipsTable();
  await ensureManagerGrantedCadreMembershipsTable();
  await ensureGuestStudentMembershipsTable();
  await ensureEducationalClassStaffHrmColumns();
}

/**
 * DDL (ALTER/DROP INDEX/COMMENT) قفل AccessExclusive می‌گیرد؛ اجرای هم‌زمان در هر درخواست باعث deadlock می‌شود.
 * پس هر ensure فقط یک بار در هر پروسه اجرا می‌شود (و در صورت خطا دوباره قابل تلاش است).
 */
function onceUntilSuccess(fn: () => Promise<void>): () => Promise<void> {
  let pending: Promise<void> | null = null;
  return () => {
    if (!pending) {
      pending = fn().catch((err) => {
        pending = null;
        throw err;
      });
    }
    return pending;
  };
}

/** عضویت هنرآموز/استادکار مهمان — additive؛ بدون دست‌زدن به جداول کلاس‌بندی */
export const ensureGuestTeacherMembershipsTable = onceUntilSuccess(createGuestTeacherMembershipsTable);

async function createGuestTeacherMembershipsTable(): Promise<void> {
  await query(`
    CREATE TABLE IF NOT EXISTS internship.guest_teacher_memberships (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      personnel_user_id TEXT NOT NULL,
      national_id TEXT NOT NULL DEFAULT '',
      academic_year TEXT NOT NULL,
      educational_role TEXT NOT NULL,
      origin_school_org_path TEXT NOT NULL,
      origin_school_name TEXT NOT NULL DEFAULT '',
      origin_province_name TEXT NOT NULL DEFAULT '',
      origin_region_name TEXT NOT NULL DEFAULT '',
      host_school_org_path TEXT NOT NULL,
      host_school_name TEXT NOT NULL DEFAULT '',
      host_province_name TEXT NOT NULL DEFAULT '',
      host_region_name TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      assigned_by_user_id TEXT NOT NULL DEFAULT '',
      assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      ended_at TIMESTAMPTZ,
      ended_by_user_id TEXT,
      meta JSONB NOT NULL DEFAULT '{}'::jsonb,
      history JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT chk_gtm_status CHECK (status IN ('active', 'ended')),
      CONSTRAINT chk_gtm_role CHECK (educational_role IN ('supervisor', 'workshop_expert')),
      CONSTRAINT chk_gtm_paths_differ CHECK (origin_school_org_path <> host_school_org_path)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_gtm_personnel_year_active
      ON internship.guest_teacher_memberships (personnel_user_id, academic_year)
      WHERE status = 'active';
    CREATE INDEX IF NOT EXISTS idx_gtm_host_year_status
      ON internship.guest_teacher_memberships (host_school_org_path, academic_year, status);
    CREATE INDEX IF NOT EXISTS idx_gtm_personnel_year
      ON internship.guest_teacher_memberships (personnel_user_id, academic_year);
    CREATE INDEX IF NOT EXISTS idx_gtm_national_year
      ON internship.guest_teacher_memberships (national_id, academic_year);
    ALTER TABLE internship.guest_teacher_memberships
      ADD COLUMN IF NOT EXISTS history JSONB NOT NULL DEFAULT '[]'::jsonb;
    COMMENT ON COLUMN internship.guest_teacher_memberships.history IS
      'سوابق همین ردیف هنرآموز مهمان: کی، کجا، چه کسی، چه اقدامی. حذف بعدی به انتها اضافه می‌شود.';
    ALTER TABLE internship.guest_teacher_memberships
      ADD COLUMN IF NOT EXISTS origin_school_local_id TEXT NOT NULL DEFAULT '';
    ALTER TABLE internship.guest_teacher_memberships
      ADD COLUMN IF NOT EXISTS host_school_local_id TEXT NOT NULL DEFAULT '';
    COMMENT ON COLUMN internship.guest_teacher_memberships.origin_school_local_id IS
      'کد مدرسه مبدأ هنرآموز مهمان در لحظه ثبت';
    COMMENT ON COLUMN internship.guest_teacher_memberships.host_school_local_id IS
      'کد مدرسه میزبان هنرآموز مهمان در لحظه ثبت';
  `);
  await ensureHrRosterEventsTable();
}

/** افزودن دستی نیروی انسانی — شخص در پایگاه اشخاص و HRM هست؛ additive */
export const ensureManagerGrantedCadreMembershipsTable = onceUntilSuccess(
  createManagerGrantedCadreMembershipsTable,
);

async function createManagerGrantedCadreMembershipsTable(): Promise<void> {
  await query(`
    CREATE TABLE IF NOT EXISTS internship.manager_granted_cadre_memberships (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      personnel_user_id TEXT NOT NULL,
      national_id TEXT NOT NULL DEFAULT '',
      display_name TEXT NOT NULL DEFAULT '',
      academic_year TEXT NOT NULL,
      cadre_kind TEXT NOT NULL,
      educational_role TEXT,
      position_code TEXT NOT NULL DEFAULT '',
      position_label TEXT NOT NULL DEFAULT '',
      host_school_org_path TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      assigned_by_user_id TEXT NOT NULL DEFAULT '',
      assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      acknowledged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      ended_at TIMESTAMPTZ,
      ended_by_user_id TEXT,
      meta JSONB NOT NULL DEFAULT '{}'::jsonb,
      history JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT chk_mgcm_status CHECK (status IN ('active', 'ended')),
      CONSTRAINT chk_mgcm_kind CHECK (cadre_kind IN ('educational', 'administrative')),
      CONSTRAINT chk_mgcm_kind_role CHECK (
        (cadre_kind = 'educational' AND educational_role IN ('supervisor', 'workshop_expert'))
        OR (cadre_kind = 'administrative' AND educational_role IS NULL)
      )
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_mgcm_personnel_year_host_active
      ON internship.manager_granted_cadre_memberships (personnel_user_id, academic_year, host_school_org_path)
      WHERE status = 'active';
    DROP INDEX IF EXISTS internship.uq_mgcm_personnel_year_active;
    CREATE INDEX IF NOT EXISTS idx_mgcm_host_year_status
      ON internship.manager_granted_cadre_memberships (host_school_org_path, academic_year, status);
    CREATE INDEX IF NOT EXISTS idx_mgcm_national_year
      ON internship.manager_granted_cadre_memberships (national_id, academic_year);
    ALTER TABLE internship.manager_granted_cadre_memberships
      ADD COLUMN IF NOT EXISTS position_code TEXT NOT NULL DEFAULT '';
    ALTER TABLE internship.manager_granted_cadre_memberships
      ADD COLUMN IF NOT EXISTS history JSONB NOT NULL DEFAULT '[]'::jsonb;
    COMMENT ON TABLE internship.manager_granted_cadre_memberships IS
      'افزودن دستی نیروی انسانی هنرستان. شخص باید در پایگاه اشخاص و ابلاغ HRM باشد، ولی در فهرست این هنرستان دیده نمی‌شود. این ردیف ابلاغ، نقش ورود و دستمزد جدید نمی‌سازد.';
    COMMENT ON COLUMN internship.manager_granted_cadre_memberships.position_code IS
      'پستی که مدیر برای نمایش در فهرست همین هنرستان انتخاب کرده است. ابلاغ HRM را عوض نمی‌کند.';
    COMMENT ON COLUMN internship.manager_granted_cadre_memberships.history IS
      'سوابق همین ردیف: کی، کجا، چه کسی، چه اقدامی. افزودن و حذف از فهرست به انتها اضافه می‌شود و جایگزین سابقهٔ قبلی نمی‌شود.';
  `);
  await ensureHrRosterEventsTable();
}

/**
 * سوابق نیروی انسانی — فقط افزودنی (append-only).
 * چه کسی، کجا، چه زمانی، چه اقدامی روی چه کسی انجام داد. ویرایش و حذف ردیف در خود دیتابیس مسدود است.
 */
let hrRosterEventsEnsured: Promise<void> | null = null;

export function ensureHrRosterEventsTable(): Promise<void> {
  if (!hrRosterEventsEnsured) {
    hrRosterEventsEnsured = createHrRosterEventsTable().catch((err) => {
      hrRosterEventsEnsured = null;
      throw err;
    });
  }
  return hrRosterEventsEnsured;
}

async function createHrRosterEventsTable(): Promise<void> {
  await query(`
    CREATE TABLE IF NOT EXISTS internship.hr_roster_events (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      domain TEXT NOT NULL,
      event_type TEXT NOT NULL,
      outcome TEXT NOT NULL,
      reason_code TEXT NOT NULL DEFAULT '',
      message_fa TEXT NOT NULL DEFAULT '',
      subject_personnel_id TEXT NOT NULL DEFAULT '',
      subject_national_id TEXT NOT NULL DEFAULT '',
      subject_display_name TEXT NOT NULL DEFAULT '',
      cadre_kind TEXT NOT NULL DEFAULT '',
      position_code TEXT NOT NULL DEFAULT '',
      position_label TEXT NOT NULL DEFAULT '',
      school_org_path TEXT NOT NULL DEFAULT '',
      school_name TEXT NOT NULL DEFAULT '',
      region_path TEXT NOT NULL DEFAULT '',
      region_name TEXT NOT NULL DEFAULT '',
      province_path TEXT NOT NULL DEFAULT '',
      province_name TEXT NOT NULL DEFAULT '',
      academic_year TEXT NOT NULL DEFAULT '',
      membership_id UUID,
      actor_user_id TEXT NOT NULL DEFAULT '',
      actor_active_role TEXT NOT NULL DEFAULT '',
      actor_branch TEXT NOT NULL DEFAULT '',
      actor_org_path TEXT NOT NULL DEFAULT '',
      client_ip TEXT NOT NULL DEFAULT '',
      forwarded_for TEXT NOT NULL DEFAULT '',
      user_agent TEXT NOT NULL DEFAULT '',
      request_id TEXT NOT NULL DEFAULT '',
      http_method TEXT NOT NULL DEFAULT '',
      http_path TEXT NOT NULL DEFAULT '',
      payload JSONB NOT NULL DEFAULT '{}'::jsonb,
      CONSTRAINT chk_hre_outcome CHECK (outcome IN ('success', 'rejected', 'info'))
    );
    CREATE INDEX IF NOT EXISTS idx_hre_school_time
      ON internship.hr_roster_events (school_org_path, occurred_at DESC);
    CREATE INDEX IF NOT EXISTS idx_hre_subject_time
      ON internship.hr_roster_events (subject_personnel_id, occurred_at DESC);
    CREATE INDEX IF NOT EXISTS idx_hre_national
      ON internship.hr_roster_events (subject_national_id);
    CREATE INDEX IF NOT EXISTS idx_hre_type_time
      ON internship.hr_roster_events (event_type, occurred_at DESC);
    CREATE INDEX IF NOT EXISTS idx_hre_actor_time
      ON internship.hr_roster_events (actor_user_id, occurred_at DESC);
    CREATE INDEX IF NOT EXISTS idx_hre_membership
      ON internship.hr_roster_events (membership_id) WHERE membership_id IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_hre_domain_time
      ON internship.hr_roster_events (domain, occurred_at DESC);
    CREATE OR REPLACE FUNCTION internship.hr_roster_events_block_mutation()
      RETURNS trigger LANGUAGE plpgsql AS $fn$
    BEGIN
      RAISE EXCEPTION 'internship.hr_roster_events is append-only';
    END;
    $fn$;
    DO $do$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgname = 'trg_hre_block_update_delete'
          AND tgrelid = 'internship.hr_roster_events'::regclass
      ) THEN
        CREATE TRIGGER trg_hre_block_update_delete
          BEFORE UPDATE OR DELETE ON internship.hr_roster_events
          FOR EACH ROW EXECUTE FUNCTION internship.hr_roster_events_block_mutation();
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgname = 'trg_hre_block_truncate'
          AND tgrelid = 'internship.hr_roster_events'::regclass
      ) THEN
        CREATE TRIGGER trg_hre_block_truncate
          BEFORE TRUNCATE ON internship.hr_roster_events
          FOR EACH STATEMENT EXECUTE FUNCTION internship.hr_roster_events_block_mutation();
      END IF;
    END
    $do$;
    COMMENT ON TABLE internship.hr_roster_events IS
      'سوابق نیروی انسانی هنرستان (افزودن دستی و هنرآموز مهمان): چه کسی، کجا، چه زمانی، چه اقدامی. فقط افزودنی است؛ ویرایش و حذف مسدود است.';
  `);
}

/** تنظیمات بک‌آفیس ستاد (سیاست زمان اجرا، راهنما، پیام بله/شاد، فاز لانچ) */
export async function ensureAppConfigTable() {
  await query(`
    CREATE TABLE IF NOT EXISTS internship.app_config (
      config_key TEXT PRIMARY KEY,
      config_data JSONB NOT NULL DEFAULT '{}'::jsonb,
      description TEXT NOT NULL DEFAULT '',
      is_active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);
}

/** عضویت هنرجوی مهمان — additive؛ بدون دست‌زدن به جداول داغ ثبت محل/کلاس */
export async function ensureGuestStudentMembershipsTable(): Promise<void> {
  await query(`
    CREATE TABLE IF NOT EXISTS internship.guest_student_memberships (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      student_user_id TEXT NOT NULL,
      national_id TEXT NOT NULL DEFAULT '',
      academic_year TEXT NOT NULL,
      origin_school_org_path TEXT NOT NULL,
      origin_school_name TEXT NOT NULL DEFAULT '',
      origin_province_name TEXT NOT NULL DEFAULT '',
      origin_region_name TEXT NOT NULL DEFAULT '',
      host_school_org_path TEXT NOT NULL,
      host_school_name TEXT NOT NULL DEFAULT '',
      host_province_name TEXT NOT NULL DEFAULT '',
      host_region_name TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      assigned_by_user_id TEXT NOT NULL DEFAULT '',
      assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      ended_at TIMESTAMPTZ,
      ended_by_user_id TEXT,
      meta JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT chk_gsm_status CHECK (status IN ('active', 'ended')),
      CONSTRAINT chk_gsm_paths_differ CHECK (origin_school_org_path <> host_school_org_path)
    );

    CREATE UNIQUE INDEX IF NOT EXISTS uq_gsm_student_year_active
      ON internship.guest_student_memberships (student_user_id, academic_year)
      WHERE status = 'active';

    CREATE INDEX IF NOT EXISTS idx_gsm_host_year_status
      ON internship.guest_student_memberships (host_school_org_path, academic_year, status);

    CREATE INDEX IF NOT EXISTS idx_gsm_student_year
      ON internship.guest_student_memberships (student_user_id, academic_year);

      CREATE INDEX IF NOT EXISTS idx_gsm_national_year
        ON internship.guest_student_memberships (national_id, academic_year);
    `);

    await query(`
      ALTER TABLE internship.guest_student_memberships
        ADD COLUMN IF NOT EXISTS end_reason TEXT;
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS internship.guest_student_membership_events (
        id BIGSERIAL PRIMARY KEY,
        membership_id UUID NOT NULL
          REFERENCES internship.guest_student_memberships (id) ON DELETE RESTRICT,
        student_user_id TEXT NOT NULL,
        national_id TEXT NOT NULL DEFAULT '',
        academic_year TEXT NOT NULL,
        action TEXT NOT NULL,
        status_before TEXT,
        status_after TEXT,
        actor_user_id TEXT NOT NULL DEFAULT '',
        actor_display_name TEXT NOT NULL DEFAULT '',
        actor_active_role TEXT NOT NULL DEFAULT '',
        actor_org_path TEXT NOT NULL DEFAULT '',
        host_school_org_path TEXT NOT NULL DEFAULT '',
        origin_school_org_path TEXT NOT NULL DEFAULT '',
        source TEXT NOT NULL DEFAULT 'api',
        reason TEXT,
        ip TEXT,
        user_agent TEXT,
        request_id TEXT,
        changes JSONB NOT NULL DEFAULT '{}'::jsonb,
        meta JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT chk_gsme_action CHECK (action IN ('assigned', 'removed', 'meta_updated', 'reactivated', 'backfill')),
        CONSTRAINT chk_gsme_source CHECK (source IN ('manager_ui', 'hq_ui', 'api', 'system', 'backfill'))
      );

      CREATE INDEX IF NOT EXISTS idx_gsme_membership
        ON internship.guest_student_membership_events (membership_id, created_at);
      CREATE INDEX IF NOT EXISTS idx_gsme_student_year
        ON internship.guest_student_membership_events (student_user_id, academic_year, created_at);
      CREATE INDEX IF NOT EXISTS idx_gsme_host_action_time
        ON internship.guest_student_membership_events (host_school_org_path, action, created_at);
      CREATE INDEX IF NOT EXISTS idx_gsme_actor_time
        ON internship.guest_student_membership_events (actor_user_id, created_at);
    `);

    await query(`
      INSERT INTO internship.guest_student_membership_events (
        membership_id, student_user_id, national_id, academic_year,
        action, status_after, actor_user_id,
        host_school_org_path, origin_school_org_path, source, created_at
      )
      SELECT
        m.id, m.student_user_id, m.national_id, m.academic_year,
        'assigned', 'active', m.assigned_by_user_id,
        m.host_school_org_path, m.origin_school_org_path, 'backfill', m.assigned_at
      FROM internship.guest_student_memberships m
      WHERE NOT EXISTS (
        SELECT 1 FROM internship.guest_student_membership_events e
        WHERE e.membership_id = m.id AND e.action IN ('assigned', 'backfill')
      );
    `);
  }
