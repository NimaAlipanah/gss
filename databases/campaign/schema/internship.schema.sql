-- Structure only (no data). Generated from catalogs for the campaign bootcamp setup.
SET check_function_bodies = false;
SET client_min_messages = warning;
SELECT pg_catalog.set_config('search_path', '', false);

CREATE SCHEMA IF NOT EXISTS internship;

CREATE SEQUENCE IF NOT EXISTS internship.certificate_verification_logs_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS internship.guest_student_membership_events_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS internship.location_verification_logs_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS internship.permit_request_events_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS internship.permit_verification_logs_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS internship.timing_permission_history_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;

CREATE OR REPLACE FUNCTION internship.hr_roster_events_block_mutation()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  RAISE EXCEPTION 'internship.hr_roster_events is append-only';
END;
$function$;

CREATE TABLE internship.app_config (
  config_key text NOT NULL,
  config_data jsonb DEFAULT '{}'::jsonb NOT NULL,
  description text DEFAULT ''::text NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.certificate_verification_logs (
  id bigint DEFAULT nextval('internship.certificate_verification_logs_id_seq'::regclass) NOT NULL,
  verifier_user_id text NOT NULL,
  verifier_role_scope text DEFAULT ''::text NOT NULL,
  query_type text DEFAULT 'manual'::text NOT NULL,
  certificate_number text,
  qr_payload text,
  result_status text NOT NULL,
  resolved_certificate_id uuid,
  resolved_student_user_id text,
  resolved_operational_class_id uuid,
  meta jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.class_grade_events (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  profile_id uuid NOT NULL,
  operational_class_id uuid NOT NULL,
  action text NOT NULL,
  actor_user_id text,
  actor_role text DEFAULT ''::text NOT NULL,
  from_status text,
  to_status text,
  comment text DEFAULT ''::text NOT NULL,
  meta jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.class_grade_finalized_snapshots (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  profile_id uuid NOT NULL,
  operational_class_id uuid NOT NULL,
  version integer NOT NULL,
  approved_at timestamp with time zone DEFAULT now() NOT NULL,
  approved_by_user_id text DEFAULT ''::text NOT NULL,
  school_org_path text DEFAULT ''::text NOT NULL,
  school_local_id text DEFAULT ''::text NOT NULL,
  course_permission_id text DEFAULT ''::text NOT NULL,
  grades jsonb DEFAULT '[]'::jsonb NOT NULL,
  summary jsonb DEFAULT '{}'::jsonb NOT NULL,
  meta jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.class_grade_profiles (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  operational_class_id uuid NOT NULL,
  school_org_path text DEFAULT ''::text NOT NULL,
  course_permission_id text DEFAULT ''::text NOT NULL,
  academic_year text DEFAULT ''::text NOT NULL,
  workflow_status text DEFAULT 'not_started'::text NOT NULL,
  manager_decision text DEFAULT 'none'::text NOT NULL,
  manager_comment text DEFAULT ''::text NOT NULL,
  manager_user_id text,
  manager_decided_at timestamp with time zone,
  student_count smallint DEFAULT 0 NOT NULL,
  students_complete_count smallint DEFAULT 0 NOT NULL,
  flow_key text,
  flow_instance_id text,
  current_node text,
  flow_business_state text,
  tracking_code text,
  sida_export_status text DEFAULT 'none'::text NOT NULL,
  sida_sent_at timestamp with time zone,
  extra jsonb DEFAULT '{}'::jsonb NOT NULL,
  supervisor_submit_stored text GENERATED ALWAYS AS ((extra #>> '{roles,supervisor,submit}'::text[])) STORED,
  workshop_submit_stored text GENERATED ALWAYS AS ((extra #>> '{roles,workshop,submit}'::text[])) STORED,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.class_staff_assignment_events (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  assignment_id uuid,
  operational_class_id uuid NOT NULL,
  action text NOT NULL,
  workflow_role text DEFAULT ''::text NOT NULL,
  personnel_id text DEFAULT ''::text NOT NULL,
  previous_personnel_id text DEFAULT ''::text NOT NULL,
  actor_user_id text DEFAULT ''::text NOT NULL,
  comment text DEFAULT ''::text NOT NULL,
  meta jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.class_staff_assignments (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  operational_class_id uuid NOT NULL,
  school_org_path text DEFAULT ''::text NOT NULL,
  course_permission_id text DEFAULT ''::text NOT NULL,
  personnel_id text NOT NULL,
  workflow_role text NOT NULL,
  personnel_position text DEFAULT ''::text NOT NULL,
  guest_flag boolean DEFAULT false NOT NULL,
  status text DEFAULT 'active'::text NOT NULL,
  classification_slot_active boolean DEFAULT true NOT NULL,
  replaced_by text DEFAULT ''::text NOT NULL,
  replaced_at timestamp without time zone,
  extra jsonb DEFAULT '{}'::jsonb NOT NULL,
  assigned_by text DEFAULT ''::text NOT NULL,
  assigned_at timestamp without time zone DEFAULT now() NOT NULL,
  employee_id text DEFAULT ''::text NOT NULL,
  org_position_code text DEFAULT ''::text NOT NULL,
  first_name text DEFAULT ''::text NOT NULL,
  last_name text DEFAULT ''::text NOT NULL,
  has_hrm_eblagh boolean DEFAULT false NOT NULL,
  personnel_source text DEFAULT ''::text NOT NULL,
  staff_origin_kind text DEFAULT ''::text NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.class_student_grades (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  profile_id uuid NOT NULL,
  operational_class_id uuid NOT NULL,
  student_user_id text NOT NULL,
  student_name text DEFAULT ''::text NOT NULL,
  supervisor_tech smallint,
  supervisor_report smallint,
  supervisor_attendance smallint,
  workshop_tech smallint,
  workshop_attendance smallint,
  competency_attained boolean,
  supervisor_score numeric(5,2),
  workshop_score numeric(5,2),
  continuous_score numeric(5,2),
  final_score numeric(5,2),
  pass_status text,
  target_synced_at timestamp with time zone,
  student_national_id text DEFAULT ''::text NOT NULL,
  sida_school_local_id text DEFAULT ''::text NOT NULL,
  sida_sent_at timestamp with time zone,
  sida_last_error text DEFAULT ''::text NOT NULL,
  sida_response jsonb,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.course_admin_staff_assignments (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  profile_id uuid,
  course_permission_id text NOT NULL,
  school_org_path text DEFAULT ''::text NOT NULL,
  personnel_id text NOT NULL,
  personnel_position text DEFAULT ''::text NOT NULL,
  allocated_hours numeric(10,2) DEFAULT 0 NOT NULL,
  workflow_role text DEFAULT 'ADMINISTRATIVE_AGENT'::text NOT NULL,
  status text DEFAULT 'active'::text NOT NULL,
  assigned_by text DEFAULT ''::text NOT NULL,
  assigned_at timestamp without time zone DEFAULT now() NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL,
  employee_id text DEFAULT ''::text NOT NULL,
  personnel_source text DEFAULT 'hrm_eblagh'::text NOT NULL,
  has_hrm_eblagh boolean DEFAULT true NOT NULL,
  meta jsonb DEFAULT '{}'::jsonb NOT NULL
);

CREATE TABLE internship.course_staff_approved_snapshots (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  profile_id uuid NOT NULL,
  version integer NOT NULL,
  approved_at timestamp with time zone DEFAULT now() NOT NULL,
  approved_by_user_id text DEFAULT ''::text NOT NULL,
  school_org_path text DEFAULT ''::text NOT NULL,
  school_local_id text DEFAULT ''::text NOT NULL,
  main_unit_local_id text DEFAULT ''::text NOT NULL,
  course_permission_id text DEFAULT ''::text NOT NULL,
  lines jsonb DEFAULT '[]'::jsonb NOT NULL,
  hour_cap jsonb DEFAULT '{}'::jsonb NOT NULL,
  summary jsonb DEFAULT '{}'::jsonb NOT NULL,
  meta jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.course_staff_assignment_events (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  profile_id uuid NOT NULL,
  action text NOT NULL,
  actor_user_id text,
  actor_role text DEFAULT ''::text NOT NULL,
  from_status text,
  to_status text,
  comment text DEFAULT ''::text NOT NULL,
  meta jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.course_staff_assignment_profiles (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  course_permission_id text NOT NULL,
  school_org_path text DEFAULT ''::text NOT NULL,
  school_local_id text DEFAULT ''::text NOT NULL,
  main_unit_local_id text DEFAULT ''::text NOT NULL,
  school text DEFAULT ''::text NOT NULL,
  province text DEFAULT ''::text NOT NULL,
  region text DEFAULT ''::text NOT NULL,
  academic_year text DEFAULT ''::text NOT NULL,
  timing_permission_id text DEFAULT ''::text NOT NULL,
  workflow_status text DEFAULT 'not_started'::text NOT NULL,
  flow_key text,
  flow_instance_id text,
  current_node text,
  flow_business_state text,
  tracking_code text,
  form_data jsonb DEFAULT '{}'::jsonb NOT NULL,
  hour_cap_inside numeric(12,2) DEFAULT 0 NOT NULL,
  hour_cap_outside numeric(12,2) DEFAULT 0 NOT NULL,
  hour_cap_total numeric(12,2) DEFAULT 0 NOT NULL,
  hour_cap_allocated numeric(12,2) DEFAULT 0 NOT NULL,
  hour_cap_formula_version text DEFAULT 'inside_x0.9_outside_x1.15'::text NOT NULL,
  individual_hour_cap numeric(10,2) DEFAULT 146 NOT NULL,
  region_status text DEFAULT 'none'::text NOT NULL,
  region_decision text,
  region_comment text DEFAULT ''::text NOT NULL,
  region_reviewer_user_id text,
  region_decided_at timestamp without time zone,
  hrm_status text DEFAULT 'draft'::text NOT NULL,
  hrm_rejection_reason text DEFAULT ''::text NOT NULL,
  hrm_submitted_at timestamp without time zone,
  hrm_submitted_by text,
  hrm_responded_at timestamp without time zone,
  extra jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL,
  school_ownership text DEFAULT ''::text NOT NULL,
  organizationtype_id integer
);

CREATE TABLE internship.course_surveys (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  student_user_id text NOT NULL,
  student_name text DEFAULT ''::text NOT NULL,
  school_org_path text DEFAULT ''::text NOT NULL,
  operational_class_id uuid NOT NULL,
  course_permission_id text DEFAULT ''::text NOT NULL,
  permission_item_id text DEFAULT ''::text NOT NULL,
  location_registration_id uuid NOT NULL,
  responses jsonb DEFAULT '[]'::jsonb NOT NULL,
  submitted_at timestamp with time zone DEFAULT now() NOT NULL,
  voided_at timestamp with time zone,
  voided_by_user_id text DEFAULT ''::text NOT NULL,
  void_reason text DEFAULT ''::text NOT NULL
);

CREATE TABLE internship.course_workshop_supervisor_assignments (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  course_permission_id text NOT NULL,
  school_org_path text DEFAULT ''::text NOT NULL,
  major_group text NOT NULL,
  personnel_id text NOT NULL,
  personnel_position text DEFAULT ''::text NOT NULL,
  status text DEFAULT 'active'::text NOT NULL,
  assigned_by text DEFAULT ''::text NOT NULL,
  assigned_at timestamp without time zone DEFAULT now() NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.daily_report_comments (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  report_id uuid NOT NULL,
  author_user_id text NOT NULL,
  author_role text NOT NULL,
  author_name text DEFAULT ''::text NOT NULL,
  body text DEFAULT ''::text NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.daily_reports (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  student_user_id text NOT NULL,
  student_name text DEFAULT ''::text NOT NULL,
  school_org_path text DEFAULT ''::text NOT NULL,
  operational_class_id uuid NOT NULL,
  course_permission_id text DEFAULT ''::text NOT NULL,
  report_date text NOT NULL,
  title text DEFAULT ''::text NOT NULL,
  body text DEFAULT ''::text NOT NULL,
  status text DEFAULT 'published'::text NOT NULL,
  created_by text DEFAULT ''::text NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.finalized_internship_locations (
  registration_id uuid NOT NULL,
  flow_instance_id text,
  student_user_id text NOT NULL,
  school_org_path text DEFAULT ''::text NOT NULL,
  academic_year text DEFAULT ''::text NOT NULL,
  location_scope text DEFAULT ''::text NOT NULL,
  approval_code text DEFAULT ''::text NOT NULL,
  channel text DEFAULT 'STUDENT_SELF'::text NOT NULL,
  meta jsonb DEFAULT '{}'::jsonb NOT NULL,
  finalized_at timestamp without time zone DEFAULT now() NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.guest_student_membership_events (
  id bigint DEFAULT nextval('internship.guest_student_membership_events_id_seq'::regclass) NOT NULL,
  membership_id uuid NOT NULL,
  student_user_id text NOT NULL,
  national_id text DEFAULT ''::text NOT NULL,
  academic_year text NOT NULL,
  action text NOT NULL,
  status_before text,
  status_after text,
  actor_user_id text DEFAULT ''::text NOT NULL,
  actor_display_name text DEFAULT ''::text NOT NULL,
  actor_active_role text DEFAULT ''::text NOT NULL,
  actor_org_path text DEFAULT ''::text NOT NULL,
  host_school_org_path text DEFAULT ''::text NOT NULL,
  origin_school_org_path text DEFAULT ''::text NOT NULL,
  source text DEFAULT 'api'::text NOT NULL,
  reason text,
  ip text,
  user_agent text,
  request_id text,
  changes jsonb DEFAULT '{}'::jsonb NOT NULL,
  meta jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.guest_student_memberships (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  student_user_id text NOT NULL,
  national_id text DEFAULT ''::text NOT NULL,
  academic_year text NOT NULL,
  origin_school_org_path text NOT NULL,
  origin_school_name text DEFAULT ''::text NOT NULL,
  origin_province_name text DEFAULT ''::text NOT NULL,
  origin_region_name text DEFAULT ''::text NOT NULL,
  host_school_org_path text NOT NULL,
  host_school_name text DEFAULT ''::text NOT NULL,
  host_province_name text DEFAULT ''::text NOT NULL,
  host_region_name text DEFAULT ''::text NOT NULL,
  status text DEFAULT 'active'::text NOT NULL,
  assigned_by_user_id text DEFAULT ''::text NOT NULL,
  assigned_at timestamp with time zone DEFAULT now() NOT NULL,
  ended_at timestamp with time zone,
  ended_by_user_id text,
  end_reason text,
  meta jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.guest_teacher_memberships (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  personnel_user_id text NOT NULL,
  national_id text DEFAULT ''::text NOT NULL,
  academic_year text NOT NULL,
  educational_role text NOT NULL,
  origin_school_org_path text NOT NULL,
  origin_school_name text DEFAULT ''::text NOT NULL,
  origin_province_name text DEFAULT ''::text NOT NULL,
  origin_region_name text DEFAULT ''::text NOT NULL,
  host_school_org_path text NOT NULL,
  host_school_name text DEFAULT ''::text NOT NULL,
  host_province_name text DEFAULT ''::text NOT NULL,
  host_region_name text DEFAULT ''::text NOT NULL,
  status text DEFAULT 'active'::text NOT NULL,
  assigned_by_user_id text DEFAULT ''::text NOT NULL,
  assigned_at timestamp with time zone DEFAULT now() NOT NULL,
  ended_at timestamp with time zone,
  ended_by_user_id text,
  meta jsonb DEFAULT '{}'::jsonb NOT NULL,
  history jsonb DEFAULT '[]'::jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  origin_school_local_id text DEFAULT ''::text NOT NULL,
  host_school_local_id text DEFAULT ''::text NOT NULL
);

CREATE TABLE internship.hr_roster_events (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  occurred_at timestamp with time zone DEFAULT now() NOT NULL,
  domain text NOT NULL,
  event_type text NOT NULL,
  outcome text NOT NULL,
  reason_code text DEFAULT ''::text NOT NULL,
  message_fa text DEFAULT ''::text NOT NULL,
  subject_personnel_id text DEFAULT ''::text NOT NULL,
  subject_national_id text DEFAULT ''::text NOT NULL,
  subject_display_name text DEFAULT ''::text NOT NULL,
  cadre_kind text DEFAULT ''::text NOT NULL,
  position_code text DEFAULT ''::text NOT NULL,
  position_label text DEFAULT ''::text NOT NULL,
  school_org_path text DEFAULT ''::text NOT NULL,
  school_name text DEFAULT ''::text NOT NULL,
  region_path text DEFAULT ''::text NOT NULL,
  region_name text DEFAULT ''::text NOT NULL,
  province_path text DEFAULT ''::text NOT NULL,
  province_name text DEFAULT ''::text NOT NULL,
  academic_year text DEFAULT ''::text NOT NULL,
  membership_id uuid,
  actor_user_id text DEFAULT ''::text NOT NULL,
  actor_active_role text DEFAULT ''::text NOT NULL,
  actor_branch text DEFAULT ''::text NOT NULL,
  actor_org_path text DEFAULT ''::text NOT NULL,
  client_ip text DEFAULT ''::text NOT NULL,
  forwarded_for text DEFAULT ''::text NOT NULL,
  user_agent text DEFAULT ''::text NOT NULL,
  request_id text DEFAULT ''::text NOT NULL,
  http_method text DEFAULT ''::text NOT NULL,
  http_path text DEFAULT ''::text NOT NULL,
  payload jsonb DEFAULT '{}'::jsonb NOT NULL
);

CREATE TABLE internship.internship_course_catalog (
  sida_major_id text NOT NULL,
  sida_course_id text NOT NULL,
  branch_label text DEFAULT ''::text NOT NULL,
  occupational_field text DEFAULT ''::text NOT NULL,
  professional_group text DEFAULT ''::text NOT NULL,
  major_title text DEFAULT ''::text NOT NULL,
  course_title text DEFAULT ''::text NOT NULL,
  internship_hours integer DEFAULT 0 NOT NULL,
  teaching_major_title text DEFAULT ''::text NOT NULL,
  sort_order integer DEFAULT 0 NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.internship_workplaces (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  school_org_path text DEFAULT ''::text NOT NULL,
  name text DEFAULT ''::text NOT NULL,
  org_type text DEFAULT 'private'::text NOT NULL,
  activity_field text DEFAULT ''::text NOT NULL,
  province text DEFAULT ''::text NOT NULL,
  region text DEFAULT ''::text NOT NULL,
  address text DEFAULT ''::text NOT NULL,
  phone text DEFAULT ''::text NOT NULL,
  org_identifier text DEFAULT ''::text NOT NULL,
  map_link text DEFAULT ''::text NOT NULL,
  map_lat text DEFAULT ''::text NOT NULL,
  map_lng text DEFAULT ''::text NOT NULL,
  supervisor_first_name text DEFAULT ''::text NOT NULL,
  supervisor_last_name text DEFAULT ''::text NOT NULL,
  supervisor_national_id text DEFAULT ''::text NOT NULL,
  supervisor_phone text DEFAULT ''::text NOT NULL,
  supervisor_role text DEFAULT ''::text NOT NULL,
  majors jsonb DEFAULT '[]'::jsonb NOT NULL,
  capacity_total integer,
  capacity_remaining integer,
  visibility_scope_type text DEFAULT 'school_only'::text NOT NULL,
  visibility_scope_ids jsonb DEFAULT '[]'::jsonb NOT NULL,
  status text DEFAULT 'active'::text NOT NULL,
  source_registration_id uuid,
  created_by text DEFAULT ''::text NOT NULL,
  meta jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.location_registration_events (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  registration_id uuid NOT NULL,
  action text NOT NULL,
  actor_user_id text,
  actor_role text DEFAULT ''::text NOT NULL,
  from_status text,
  to_status text,
  comment text DEFAULT ''::text NOT NULL,
  meta jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.location_registrations (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  student_user_id text NOT NULL,
  student_name text DEFAULT ''::text NOT NULL,
  school_org_path text DEFAULT ''::text NOT NULL,
  school text DEFAULT ''::text NOT NULL,
  province text DEFAULT ''::text NOT NULL,
  region text DEFAULT ''::text NOT NULL,
  status text DEFAULT 'draft'::text NOT NULL,
  org_name text DEFAULT ''::text NOT NULL,
  org_type text DEFAULT ''::text NOT NULL,
  assigned_by_manager boolean DEFAULT false NOT NULL,
  manager_decision_by text,
  manager_decision_at timestamp without time zone,
  manager_decision_note text DEFAULT ''::text NOT NULL,
  correction_note text DEFAULT ''::text NOT NULL,
  rejection_note text DEFAULT ''::text NOT NULL,
  form_data jsonb DEFAULT '{}'::jsonb NOT NULL,
  flow_key text,
  flow_instance_id text,
  current_node text,
  tracking_code text,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.location_verification_logs (
  id bigint DEFAULT nextval('internship.location_verification_logs_id_seq'::regclass) NOT NULL,
  verifier_user_id text NOT NULL,
  verifier_role_scope text DEFAULT ''::text NOT NULL,
  query_type text DEFAULT 'manual'::text NOT NULL,
  approval_code text,
  qr_payload text,
  result_status text NOT NULL,
  resolved_registration_id uuid,
  resolved_school_local_id text,
  meta jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.major_internship_catalog (
  sida_major_id text NOT NULL,
  professional_group_key text NOT NULL,
  professional_group_label text DEFAULT ''::text NOT NULL,
  occupational_field_key text NOT NULL,
  occupational_field_label text DEFAULT ''::text NOT NULL,
  major_title text DEFAULT ''::text NOT NULL,
  internship_hours integer NOT NULL,
  sort_order integer DEFAULT 0 NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.manager_granted_cadre_memberships (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  personnel_user_id text NOT NULL,
  national_id text DEFAULT ''::text NOT NULL,
  display_name text DEFAULT ''::text NOT NULL,
  academic_year text NOT NULL,
  cadre_kind text NOT NULL,
  educational_role text,
  position_code text DEFAULT ''::text NOT NULL,
  position_label text DEFAULT ''::text NOT NULL,
  host_school_org_path text NOT NULL,
  status text DEFAULT 'active'::text NOT NULL,
  assigned_by_user_id text DEFAULT ''::text NOT NULL,
  assigned_at timestamp with time zone DEFAULT now() NOT NULL,
  acknowledged_at timestamp with time zone DEFAULT now() NOT NULL,
  ended_at timestamp with time zone,
  ended_by_user_id text,
  meta jsonb DEFAULT '{}'::jsonb NOT NULL,
  history jsonb DEFAULT '[]'::jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.operational_class_events (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  operational_class_id uuid NOT NULL,
  action text NOT NULL,
  actor_user_id text,
  actor_role text DEFAULT ''::text NOT NULL,
  from_status text,
  to_status text,
  comment text DEFAULT ''::text NOT NULL,
  meta jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.operational_class_students (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  operational_class_id uuid NOT NULL,
  student_user_id text NOT NULL,
  status text DEFAULT 'active'::text NOT NULL,
  assigned_by text DEFAULT ''::text NOT NULL,
  assigned_at timestamp with time zone DEFAULT now() NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.operational_classes (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  school_org_path text DEFAULT ''::text NOT NULL,
  school_local_id text DEFAULT ''::text NOT NULL,
  school text DEFAULT ''::text NOT NULL,
  province text DEFAULT ''::text NOT NULL,
  region text DEFAULT ''::text NOT NULL,
  created_by text DEFAULT ''::text NOT NULL,
  class_name text DEFAULT ''::text NOT NULL,
  major text DEFAULT ''::text NOT NULL,
  major_group text DEFAULT ''::text NOT NULL,
  grade text DEFAULT ''::text NOT NULL,
  max_students integer DEFAULT 30 NOT NULL,
  course_permission_id text DEFAULT ''::text NOT NULL,
  timing_permission_id text DEFAULT ''::text NOT NULL,
  permission_item_id text DEFAULT ''::text NOT NULL,
  academic_year text DEFAULT ''::text NOT NULL,
  period_type text DEFAULT ''::text NOT NULL,
  location_scope text DEFAULT 'inside_school'::text NOT NULL,
  status text DEFAULT 'active'::text NOT NULL,
  classification_complete boolean DEFAULT false NOT NULL,
  class_staff_status text DEFAULT 'pending'::text NOT NULL,
  supervisor_id text,
  supervisor_assigned_at timestamp without time zone,
  extra jsonb DEFAULT '{}'::jsonb NOT NULL,
  school_ownership text DEFAULT ''::text NOT NULL,
  organizationtype_id integer,
  school_gender text DEFAULT ''::text NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL,
  flow_key text,
  flow_instance_id text,
  current_node text,
  tracking_code text,
  form_data jsonb DEFAULT '{}'::jsonb NOT NULL,
  flow_business_state text,
  workshop_expert_id text
);

CREATE TABLE internship.permit_request_events (
  id bigint DEFAULT nextval('internship.permit_request_events_id_seq'::regclass) NOT NULL,
  instance_id text NOT NULL,
  event_type text NOT NULL,
  from_node text,
  to_node text,
  actor_user_id text,
  actor_role text,
  comment text,
  meta jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.permit_requests (
  instance_id text NOT NULL,
  flow_key text NOT NULL,
  flow_version integer,
  subject_type text,
  subject_id text,
  case_id uuid,
  item_id text,
  manager_user_id text,
  school text DEFAULT ''::text NOT NULL,
  region text DEFAULT ''::text NOT NULL,
  province text DEFAULT ''::text NOT NULL,
  period_type text,
  location_scope text,
  course_route text,
  status text DEFAULT 'IN_PROGRESS'::text NOT NULL,
  current_node text,
  form_data jsonb DEFAULT '{}'::jsonb NOT NULL,
  submitted_at timestamp without time zone,
  region_decision text,
  region_comment text,
  region_reviewer_user_id text,
  region_decided_at timestamp without time zone,
  province_decision text,
  province_comment text,
  province_reviewer_user_id text,
  province_decided_at timestamp without time zone,
  hq_decision text,
  hq_comment text,
  hq_reviewer_user_id text,
  hq_decided_at timestamp without time zone,
  tracking_code text,
  issued_at timestamp without time zone,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.permit_verification_logs (
  id bigint DEFAULT nextval('internship.permit_verification_logs_id_seq'::regclass) NOT NULL,
  verifier_user_id text NOT NULL,
  verifier_role_scope text DEFAULT ''::text NOT NULL,
  query_type text DEFAULT 'manual'::text NOT NULL,
  permit_number text,
  qr_payload text,
  result_status text NOT NULL,
  resolved_instance_id text,
  resolved_case_id uuid,
  resolved_item_id text,
  resolved_school_local_id text,
  meta jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.student_internship_certificates (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  student_user_id text NOT NULL,
  operational_class_id uuid NOT NULL,
  profile_id uuid NOT NULL,
  snapshot_version integer DEFAULT 1 NOT NULL,
  certificate_number text NOT NULL,
  issued_at timestamp with time zone DEFAULT now() NOT NULL,
  issued_by_user_id text DEFAULT ''::text NOT NULL,
  school_org_path text DEFAULT ''::text NOT NULL,
  status text DEFAULT 'issued'::text NOT NULL,
  meta jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.timing_permission_cases (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  case_title text DEFAULT ''::text NOT NULL,
  case_description text DEFAULT ''::text NOT NULL,
  manager_id text NOT NULL,
  manager_name text DEFAULT ''::text NOT NULL,
  school text DEFAULT ''::text NOT NULL,
  region text DEFAULT ''::text NOT NULL,
  province text DEFAULT ''::text NOT NULL,
  academic_year text DEFAULT ''::text NOT NULL,
  status text DEFAULT 'draft'::text NOT NULL,
  flow_key text,
  flow_instance_id text,
  items jsonb DEFAULT '[]'::jsonb NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL,
  school_org_path text DEFAULT ''::text NOT NULL
);

CREATE TABLE internship.timing_permission_history (
  id bigint DEFAULT nextval('internship.timing_permission_history_id_seq'::regclass) NOT NULL,
  case_id uuid NOT NULL,
  item_id text,
  actor_id text DEFAULT ''::text NOT NULL,
  actor_role text DEFAULT ''::text NOT NULL,
  action text NOT NULL,
  stage integer,
  comment text DEFAULT ''::text NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL
);

CREATE TABLE internship.workplace_experiences (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  workplace_id uuid,
  student_user_id text NOT NULL,
  student_name text DEFAULT ''::text NOT NULL,
  school_org_path text DEFAULT ''::text NOT NULL,
  body text DEFAULT ''::text NOT NULL,
  rating integer,
  status text DEFAULT 'draft'::text NOT NULL,
  reviewer_user_id text DEFAULT ''::text NOT NULL,
  reviewed_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  operational_class_id uuid,
  rating_subject text DEFAULT 'workplace'::text NOT NULL,
  location_scope text,
  location_registration_id uuid,
  course_permission_id text DEFAULT ''::text NOT NULL,
  context_snapshot jsonb,
  withdrawn_at timestamp with time zone,
  manager_seen_at timestamp with time zone
);

ALTER SEQUENCE internship.certificate_verification_logs_id_seq OWNED BY internship.certificate_verification_logs.id;
ALTER SEQUENCE internship.guest_student_membership_events_id_seq OWNED BY internship.guest_student_membership_events.id;
ALTER SEQUENCE internship.location_verification_logs_id_seq OWNED BY internship.location_verification_logs.id;
ALTER SEQUENCE internship.permit_request_events_id_seq OWNED BY internship.permit_request_events.id;
ALTER SEQUENCE internship.permit_verification_logs_id_seq OWNED BY internship.permit_verification_logs.id;
ALTER SEQUENCE internship.timing_permission_history_id_seq OWNED BY internship.timing_permission_history.id;

ALTER TABLE internship.app_config ADD CONSTRAINT app_config_pkey PRIMARY KEY (config_key);
ALTER TABLE internship.certificate_verification_logs ADD CONSTRAINT certificate_verification_logs_pkey PRIMARY KEY (id);
ALTER TABLE internship.class_grade_events ADD CONSTRAINT class_grade_events_pkey PRIMARY KEY (id);
ALTER TABLE internship.class_grade_finalized_snapshots ADD CONSTRAINT class_grade_finalized_snapshots_pkey PRIMARY KEY (id);
ALTER TABLE internship.class_grade_finalized_snapshots ADD CONSTRAINT class_grade_finalized_snapshots_profile_id_version_key UNIQUE (profile_id, version);
ALTER TABLE internship.class_grade_profiles ADD CONSTRAINT class_grade_profiles_operational_class_id_key UNIQUE (operational_class_id);
ALTER TABLE internship.class_grade_profiles ADD CONSTRAINT class_grade_profiles_pkey PRIMARY KEY (id);
ALTER TABLE internship.class_staff_assignment_events ADD CONSTRAINT class_staff_assignment_events_pkey PRIMARY KEY (id);
ALTER TABLE internship.class_staff_assignments ADD CONSTRAINT chk_csa_personnel_source CHECK (personnel_source = ANY (ARRAY[''::text, 'hrm_eblagh'::text, 'school_personnel_view'::text]));
ALTER TABLE internship.class_staff_assignments ADD CONSTRAINT chk_csa_staff_origin_kind CHECK (staff_origin_kind = ANY (ARRAY[''::text, 'guest_teacher'::text, 'manual_roster'::text, 'government_hrm'::text, 'nongov_hrm'::text, 'nongov_view'::text]));
ALTER TABLE internship.class_staff_assignments ADD CONSTRAINT chk_csa_status CHECK (status = ANY (ARRAY['active'::text, 'replaced'::text, 'cleared'::text]));
ALTER TABLE internship.class_staff_assignments ADD CONSTRAINT chk_csa_workflow_role CHECK (workflow_role = ANY (ARRAY['INTERNAL_MENTOR'::text, 'WORKSHOP_EXPERT'::text]));
ALTER TABLE internship.class_staff_assignments ADD CONSTRAINT class_staff_assignments_operational_class_id_personnel_id_w_key UNIQUE (operational_class_id, personnel_id, workflow_role);
ALTER TABLE internship.class_staff_assignments ADD CONSTRAINT class_staff_assignments_pkey PRIMARY KEY (id);
ALTER TABLE internship.class_student_grades ADD CONSTRAINT class_student_grades_pkey PRIMARY KEY (id);
ALTER TABLE internship.class_student_grades ADD CONSTRAINT class_student_grades_profile_id_student_user_id_key UNIQUE (profile_id, student_user_id);
ALTER TABLE internship.course_admin_staff_assignments ADD CONSTRAINT chk_casa_active_hours CHECK (status <> 'active'::text OR allocated_hours > 0::numeric);
ALTER TABLE internship.course_admin_staff_assignments ADD CONSTRAINT chk_casa_status CHECK (status = ANY (ARRAY['active'::text, 'removed'::text]));
ALTER TABLE internship.course_admin_staff_assignments ADD CONSTRAINT course_admin_staff_assignment_course_permission_id_school_o_key UNIQUE (course_permission_id, school_org_path, personnel_id);
ALTER TABLE internship.course_admin_staff_assignments ADD CONSTRAINT course_admin_staff_assignments_pkey PRIMARY KEY (id);
ALTER TABLE internship.course_staff_approved_snapshots ADD CONSTRAINT course_staff_approved_snapshots_pkey PRIMARY KEY (id);
ALTER TABLE internship.course_staff_approved_snapshots ADD CONSTRAINT course_staff_approved_snapshots_profile_id_version_key UNIQUE (profile_id, version);
ALTER TABLE internship.course_staff_assignment_events ADD CONSTRAINT course_staff_assignment_events_pkey PRIMARY KEY (id);
ALTER TABLE internship.course_staff_assignment_profiles ADD CONSTRAINT course_staff_assignment_profi_course_permission_id_school_o_key UNIQUE (course_permission_id, school_org_path);
ALTER TABLE internship.course_staff_assignment_profiles ADD CONSTRAINT course_staff_assignment_profiles_pkey PRIMARY KEY (id);
ALTER TABLE internship.course_surveys ADD CONSTRAINT course_surveys_pkey PRIMARY KEY (id);
ALTER TABLE internship.course_workshop_supervisor_assignments ADD CONSTRAINT course_workshop_supervisor_as_course_permission_id_school_o_key UNIQUE (course_permission_id, school_org_path, major_group);
ALTER TABLE internship.course_workshop_supervisor_assignments ADD CONSTRAINT course_workshop_supervisor_assignments_pkey PRIMARY KEY (id);
ALTER TABLE internship.daily_report_comments ADD CONSTRAINT daily_report_comments_pkey PRIMARY KEY (id);
ALTER TABLE internship.daily_reports ADD CONSTRAINT daily_reports_pkey PRIMARY KEY (id);
ALTER TABLE internship.finalized_internship_locations ADD CONSTRAINT finalized_internship_locations_pkey PRIMARY KEY (registration_id);
ALTER TABLE internship.guest_student_membership_events ADD CONSTRAINT chk_gsme_action CHECK (action = ANY (ARRAY['assigned'::text, 'removed'::text, 'meta_updated'::text, 'reactivated'::text, 'backfill'::text]));
ALTER TABLE internship.guest_student_membership_events ADD CONSTRAINT chk_gsme_source CHECK (source = ANY (ARRAY['manager_ui'::text, 'hq_ui'::text, 'api'::text, 'system'::text, 'backfill'::text]));
ALTER TABLE internship.guest_student_membership_events ADD CONSTRAINT guest_student_membership_events_pkey PRIMARY KEY (id);
ALTER TABLE internship.guest_student_memberships ADD CONSTRAINT chk_gsm_paths_differ CHECK (origin_school_org_path <> host_school_org_path);
ALTER TABLE internship.guest_student_memberships ADD CONSTRAINT chk_gsm_status CHECK (status = ANY (ARRAY['active'::text, 'ended'::text]));
ALTER TABLE internship.guest_student_memberships ADD CONSTRAINT guest_student_memberships_pkey PRIMARY KEY (id);
ALTER TABLE internship.guest_teacher_memberships ADD CONSTRAINT chk_gtm_paths_differ CHECK (origin_school_org_path <> host_school_org_path);
ALTER TABLE internship.guest_teacher_memberships ADD CONSTRAINT chk_gtm_role CHECK (educational_role = ANY (ARRAY['supervisor'::text, 'workshop_expert'::text]));
ALTER TABLE internship.guest_teacher_memberships ADD CONSTRAINT chk_gtm_status CHECK (status = ANY (ARRAY['active'::text, 'ended'::text]));
ALTER TABLE internship.guest_teacher_memberships ADD CONSTRAINT guest_teacher_memberships_pkey PRIMARY KEY (id);
ALTER TABLE internship.hr_roster_events ADD CONSTRAINT chk_hre_outcome CHECK (outcome = ANY (ARRAY['success'::text, 'rejected'::text, 'info'::text]));
ALTER TABLE internship.hr_roster_events ADD CONSTRAINT hr_roster_events_pkey PRIMARY KEY (id);
ALTER TABLE internship.internship_course_catalog ADD CONSTRAINT internship_course_catalog_pkey PRIMARY KEY (sida_major_id);
ALTER TABLE internship.internship_workplaces ADD CONSTRAINT internship_workplaces_pkey PRIMARY KEY (id);
ALTER TABLE internship.location_registration_events ADD CONSTRAINT location_registration_events_pkey PRIMARY KEY (id);
ALTER TABLE internship.location_registrations ADD CONSTRAINT location_registrations_pkey PRIMARY KEY (id);
ALTER TABLE internship.location_verification_logs ADD CONSTRAINT location_verification_logs_pkey PRIMARY KEY (id);
ALTER TABLE internship.major_internship_catalog ADD CONSTRAINT major_internship_catalog_pkey PRIMARY KEY (sida_major_id);
ALTER TABLE internship.manager_granted_cadre_memberships ADD CONSTRAINT chk_mgcm_kind CHECK (cadre_kind = ANY (ARRAY['educational'::text, 'administrative'::text]));
ALTER TABLE internship.manager_granted_cadre_memberships ADD CONSTRAINT chk_mgcm_kind_role CHECK (cadre_kind = 'educational'::text AND (educational_role = ANY (ARRAY['supervisor'::text, 'workshop_expert'::text])) OR cadre_kind = 'administrative'::text AND educational_role IS NULL);
ALTER TABLE internship.manager_granted_cadre_memberships ADD CONSTRAINT chk_mgcm_status CHECK (status = ANY (ARRAY['active'::text, 'ended'::text]));
ALTER TABLE internship.manager_granted_cadre_memberships ADD CONSTRAINT manager_granted_cadre_memberships_pkey PRIMARY KEY (id);
ALTER TABLE internship.operational_class_events ADD CONSTRAINT operational_class_events_pkey PRIMARY KEY (id);
ALTER TABLE internship.operational_class_students ADD CONSTRAINT operational_class_students_operational_class_id_student_use_key UNIQUE (operational_class_id, student_user_id);
ALTER TABLE internship.operational_class_students ADD CONSTRAINT operational_class_students_pkey PRIMARY KEY (id);
ALTER TABLE internship.operational_classes ADD CONSTRAINT chk_oc_school_gender CHECK (school_gender = ANY (ARRAY[''::text, 'male'::text, 'female'::text, 'both'::text]));
ALTER TABLE internship.operational_classes ADD CONSTRAINT chk_oc_school_ownership CHECK (school_ownership = ANY (ARRAY[''::text, 'government'::text, 'non_government'::text]));
ALTER TABLE internship.operational_classes ADD CONSTRAINT operational_classes_pkey PRIMARY KEY (id);
ALTER TABLE internship.permit_request_events ADD CONSTRAINT permit_request_events_pkey PRIMARY KEY (id);
ALTER TABLE internship.permit_requests ADD CONSTRAINT permit_requests_pkey PRIMARY KEY (instance_id);
ALTER TABLE internship.permit_verification_logs ADD CONSTRAINT permit_verification_logs_pkey PRIMARY KEY (id);
ALTER TABLE internship.student_internship_certificates ADD CONSTRAINT student_internship_certificates_certificate_number_key UNIQUE (certificate_number);
ALTER TABLE internship.student_internship_certificates ADD CONSTRAINT student_internship_certificates_pkey PRIMARY KEY (id);
ALTER TABLE internship.student_internship_certificates ADD CONSTRAINT student_internship_certificates_profile_id_student_user_id_key UNIQUE (profile_id, student_user_id);
ALTER TABLE internship.timing_permission_cases ADD CONSTRAINT timing_permission_cases_pkey PRIMARY KEY (id);
ALTER TABLE internship.timing_permission_history ADD CONSTRAINT timing_permission_history_pkey PRIMARY KEY (id);
ALTER TABLE internship.workplace_experiences ADD CONSTRAINT workplace_experiences_location_scope_chk CHECK (location_scope IS NULL OR (location_scope = ANY (ARRAY['inside_school'::text, 'outside_school'::text])));
ALTER TABLE internship.workplace_experiences ADD CONSTRAINT workplace_experiences_pkey PRIMARY KEY (id);
ALTER TABLE internship.workplace_experiences ADD CONSTRAINT workplace_experiences_rating_chk CHECK (rating IS NULL OR rating >= 1 AND rating <= 5);
ALTER TABLE internship.workplace_experiences ADD CONSTRAINT workplace_experiences_rating_subject_chk CHECK (rating_subject = ANY (ARRAY['workplace'::text, 'course'::text]));
ALTER TABLE internship.workplace_experiences ADD CONSTRAINT workplace_experiences_status_chk CHECK (status = ANY (ARRAY['draft'::text, 'pending_review'::text, 'submitted'::text, 'approved'::text, 'rejected'::text, 'withdrawn'::text, 'cancelled'::text]));
ALTER TABLE internship.workplace_experiences ADD CONSTRAINT workplace_experiences_subject_target_chk CHECK (rating_subject = 'workplace'::text OR workplace_id IS NULL);

CREATE INDEX idx_casa_course ON internship.course_admin_staff_assignments USING btree (course_permission_id, school_org_path);
CREATE INDEX idx_casa_personnel ON internship.course_admin_staff_assignments USING btree (personnel_id);
CREATE INDEX idx_casa_profile ON internship.course_admin_staff_assignments USING btree (profile_id);
CREATE INDEX idx_casa_school_status ON internship.course_admin_staff_assignments USING btree (school_org_path, status);
CREATE INDEX idx_cge_profile ON internship.class_grade_events USING btree (profile_id, created_at DESC);
CREATE INDEX idx_cgfs_profile_version ON internship.class_grade_finalized_snapshots USING btree (profile_id, version DESC);
CREATE INDEX idx_cgfs_school_approved ON internship.class_grade_finalized_snapshots USING btree (school_org_path, approved_at DESC);
CREATE INDEX idx_cgp_class ON internship.class_grade_profiles USING btree (operational_class_id);
CREATE INDEX idx_cgp_course ON internship.class_grade_profiles USING btree (course_permission_id, workflow_status);
CREATE INDEX idx_cgp_flow ON internship.class_grade_profiles USING btree (flow_instance_id) WHERE (flow_instance_id IS NOT NULL);
CREATE INDEX idx_cgp_manager_decision_pending ON internship.class_grade_profiles USING btree (manager_decision) WHERE (workflow_status = 'pending_manager_review'::text);
CREATE INDEX idx_cgp_school ON internship.class_grade_profiles USING btree (school_org_path);
CREATE INDEX idx_cgp_supervisor_submit ON internship.class_grade_profiles USING btree (supervisor_submit_stored) WHERE (supervisor_submit_stored = 'submitted'::text);
CREATE INDEX idx_cgp_workflow ON internship.class_grade_profiles USING btree (workflow_status);
CREATE INDEX idx_course_surveys_class ON internship.course_surveys USING btree (operational_class_id);
CREATE INDEX idx_course_surveys_location ON internship.course_surveys USING btree (location_registration_id);
CREATE INDEX idx_course_surveys_permission ON internship.course_surveys USING btree (course_permission_id);
CREATE INDEX idx_course_surveys_school ON internship.course_surveys USING btree (school_org_path);
CREATE INDEX idx_csa_class ON internship.class_staff_assignments USING btree (operational_class_id);
CREATE INDEX idx_csa_class_role_status ON internship.class_staff_assignments USING btree (operational_class_id, workflow_role, status);
CREATE INDEX idx_csa_course ON internship.class_staff_assignments USING btree (course_permission_id);
CREATE INDEX idx_csa_employee_id ON internship.class_staff_assignments USING btree (employee_id) WHERE (btrim(employee_id) <> ''::text);
CREATE INDEX idx_csa_evt_assignment ON internship.class_staff_assignment_events USING btree (assignment_id, created_at);
CREATE INDEX idx_csa_evt_class ON internship.class_staff_assignment_events USING btree (operational_class_id, created_at);
CREATE INDEX idx_csa_personnel ON internship.class_staff_assignments USING btree (school_org_path, course_permission_id, personnel_id);
CREATE INDEX idx_csa_staff_origin_kind ON internship.class_staff_assignments USING btree (staff_origin_kind) WHERE (btrim(staff_origin_kind) <> ''::text);
CREATE INDEX idx_csae_profile ON internship.course_staff_assignment_events USING btree (profile_id, created_at);
CREATE INDEX idx_csap_flow_instance ON internship.course_staff_assignment_profiles USING btree (flow_instance_id);
CREATE INDEX idx_csap_school_local_id ON internship.course_staff_assignment_profiles USING btree (school_local_id) WHERE (btrim(school_local_id) <> ''::text);
CREATE INDEX idx_csap_school_path ON internship.course_staff_assignment_profiles USING btree (school_org_path);
CREATE INDEX idx_csap_school_year ON internship.course_staff_assignment_profiles USING btree (school_org_path, academic_year);
CREATE INDEX idx_csap_workflow_status ON internship.course_staff_assignment_profiles USING btree (workflow_status);
CREATE INDEX idx_csas_profile_version ON internship.course_staff_approved_snapshots USING btree (profile_id, version DESC);
CREATE INDEX idx_csas_school_approved ON internship.course_staff_approved_snapshots USING btree (school_org_path, approved_at DESC);
CREATE INDEX idx_csg_class_student ON internship.class_student_grades USING btree (operational_class_id, student_user_id);
CREATE INDEX idx_csg_pass ON internship.class_student_grades USING btree (operational_class_id, pass_status);
CREATE INDEX idx_csg_profile ON internship.class_student_grades USING btree (profile_id);
CREATE INDEX idx_csg_target ON internship.class_student_grades USING btree (target_synced_at) WHERE (target_synced_at IS NOT NULL);
CREATE INDEX idx_cvl_number ON internship.certificate_verification_logs USING btree (certificate_number);
CREATE INDEX idx_cvl_verifier ON internship.certificate_verification_logs USING btree (verifier_user_id, created_at DESC);
CREATE INDEX idx_cwsa_course ON internship.course_workshop_supervisor_assignments USING btree (course_permission_id, school_org_path);
CREATE INDEX idx_daily_report_comments_report ON internship.daily_report_comments USING btree (report_id, created_at);
CREATE INDEX idx_daily_reports_class ON internship.daily_reports USING btree (operational_class_id);
CREATE INDEX idx_daily_reports_date ON internship.daily_reports USING btree (report_date);
CREATE INDEX idx_daily_reports_school ON internship.daily_reports USING btree (school_org_path);
CREATE INDEX idx_daily_reports_student ON internship.daily_reports USING btree (student_user_id);
CREATE INDEX idx_fil_approval_code ON internship.finalized_internship_locations USING btree (approval_code);
CREATE INDEX idx_fil_school_path ON internship.finalized_internship_locations USING btree (school_org_path);
CREATE INDEX idx_fil_student ON internship.finalized_internship_locations USING btree (student_user_id);
CREATE INDEX idx_gsm_host_year_status ON internship.guest_student_memberships USING btree (host_school_org_path, academic_year, status);
CREATE INDEX idx_gsm_national_year ON internship.guest_student_memberships USING btree (national_id, academic_year);
CREATE INDEX idx_gsm_student_year ON internship.guest_student_memberships USING btree (student_user_id, academic_year);
CREATE INDEX idx_gsme_actor_time ON internship.guest_student_membership_events USING btree (actor_user_id, created_at);
CREATE INDEX idx_gsme_host_action_time ON internship.guest_student_membership_events USING btree (host_school_org_path, action, created_at);
CREATE INDEX idx_gsme_membership ON internship.guest_student_membership_events USING btree (membership_id, created_at);
CREATE INDEX idx_gsme_student_year ON internship.guest_student_membership_events USING btree (student_user_id, academic_year, created_at);
CREATE INDEX idx_gtm_host_year_status ON internship.guest_teacher_memberships USING btree (host_school_org_path, academic_year, status);
CREATE INDEX idx_gtm_national_year ON internship.guest_teacher_memberships USING btree (national_id, academic_year);
CREATE INDEX idx_gtm_personnel_year ON internship.guest_teacher_memberships USING btree (personnel_user_id, academic_year);
CREATE INDEX idx_hre_actor_time ON internship.hr_roster_events USING btree (actor_user_id, occurred_at DESC);
CREATE INDEX idx_hre_domain_time ON internship.hr_roster_events USING btree (domain, occurred_at DESC);
CREATE INDEX idx_hre_membership ON internship.hr_roster_events USING btree (membership_id) WHERE (membership_id IS NOT NULL);
CREATE INDEX idx_hre_national ON internship.hr_roster_events USING btree (subject_national_id);
CREATE INDEX idx_hre_school_time ON internship.hr_roster_events USING btree (school_org_path, occurred_at DESC);
CREATE INDEX idx_hre_subject_time ON internship.hr_roster_events USING btree (subject_personnel_id, occurred_at DESC);
CREATE INDEX idx_hre_type_time ON internship.hr_roster_events USING btree (event_type, occurred_at DESC);
CREATE INDEX idx_icc_course_id ON internship.internship_course_catalog USING btree (sida_course_id);
CREATE INDEX idx_iw_school_path ON internship.internship_workplaces USING btree (school_org_path);
CREATE INDEX idx_iw_status ON internship.internship_workplaces USING btree (status);
CREATE INDEX idx_lr_analytics_cohort_updated ON internship.location_registrations USING btree (updated_at DESC, created_at DESC) WHERE ((lower(btrim(status)) <> 'draft'::text) AND (btrim(COALESCE(school_org_path, ''::text)) <> ''::text) AND (btrim(COALESCE(school_org_path, ''::text)) <> 'نامشخص'::text));
CREATE INDEX idx_lr_flow_instance ON internship.location_registrations USING btree (flow_instance_id);
CREATE INDEX idx_lr_school_path ON internship.location_registrations USING btree (school_org_path);
CREATE INDEX idx_lr_status ON internship.location_registrations USING btree (status);
CREATE INDEX idx_lr_status_updated_at ON internship.location_registrations USING btree (status, updated_at DESC);
CREATE INDEX idx_lr_student ON internship.location_registrations USING btree (student_user_id);
CREATE INDEX idx_lre_registration ON internship.location_registration_events USING btree (registration_id, created_at);
CREATE INDEX idx_lvl_approval_code ON internship.location_verification_logs USING btree (approval_code);
CREATE INDEX idx_lvl_verifier ON internship.location_verification_logs USING btree (verifier_user_id, created_at DESC);
CREATE INDEX idx_mgcm_host_year_status ON internship.manager_granted_cadre_memberships USING btree (host_school_org_path, academic_year, status);
CREATE INDEX idx_mgcm_national_year ON internship.manager_granted_cadre_memberships USING btree (national_id, academic_year);
CREATE INDEX idx_mic_field_key ON internship.major_internship_catalog USING btree (occupational_field_key);
CREATE INDEX idx_mic_group_field ON internship.major_internship_catalog USING btree (professional_group_key, occupational_field_key);
CREATE INDEX idx_mic_group_key ON internship.major_internship_catalog USING btree (professional_group_key);
CREATE INDEX idx_oc_class_staff_status ON internship.operational_classes USING btree (class_staff_status);
CREATE INDEX idx_oc_course_perm ON internship.operational_classes USING btree (course_permission_id);
CREATE INDEX idx_oc_flow_instance ON internship.operational_classes USING btree (flow_instance_id);
CREATE INDEX idx_oc_school_course ON internship.operational_classes USING btree (school_org_path, course_permission_id);
CREATE INDEX idx_oc_school_local_id ON internship.operational_classes USING btree (school_local_id) WHERE (btrim(school_local_id) <> ''::text);
CREATE INDEX idx_oc_school_path ON internship.operational_classes USING btree (school_org_path);
CREATE INDEX idx_oce_class ON internship.operational_class_events USING btree (operational_class_id, created_at);
CREATE INDEX idx_ocs_class ON internship.operational_class_students USING btree (operational_class_id);
CREATE INDEX idx_ocs_student ON internship.operational_class_students USING btree (student_user_id);
CREATE INDEX idx_pr_case ON internship.permit_requests USING btree (case_id);
CREATE INDEX idx_pr_node ON internship.permit_requests USING btree (current_node);
CREATE INDEX idx_pr_scope ON internship.permit_requests USING btree (province, region);
CREATE INDEX idx_pr_status ON internship.permit_requests USING btree (status);
CREATE INDEX idx_pr_subject ON internship.permit_requests USING btree (subject_type, subject_id);
CREATE INDEX idx_pre_instance ON internship.permit_request_events USING btree (instance_id);
CREATE INDEX idx_pvl_permit ON internship.permit_verification_logs USING btree (permit_number);
CREATE INDEX idx_pvl_verifier ON internship.permit_verification_logs USING btree (verifier_user_id, created_at DESC);
CREATE INDEX idx_sic_class ON internship.student_internship_certificates USING btree (operational_class_id);
CREATE INDEX idx_sic_number ON internship.student_internship_certificates USING btree (certificate_number);
CREATE INDEX idx_sic_school ON internship.student_internship_certificates USING btree (school_org_path, issued_at DESC);
CREATE INDEX idx_sic_student ON internship.student_internship_certificates USING btree (student_user_id);
CREATE INDEX idx_tpc_manager ON internship.timing_permission_cases USING btree (manager_id);
CREATE INDEX idx_tpc_school_org_path ON internship.timing_permission_cases USING btree (school_org_path);
CREATE INDEX idx_tpc_scope ON internship.timing_permission_cases USING btree (province, region);
CREATE INDEX idx_tpc_status ON internship.timing_permission_cases USING btree (status);
CREATE INDEX idx_tph_case ON internship.timing_permission_history USING btree (case_id);
CREATE INDEX idx_we_approved_workplace_rating ON internship.workplace_experiences USING btree (workplace_id) WHERE ((status = 'approved'::text) AND (rating_subject = 'workplace'::text) AND (rating IS NOT NULL));
CREATE INDEX idx_we_context_missing ON internship.workplace_experiences USING btree (id) WHERE ((context_snapshot IS NULL) AND (workplace_id IS NOT NULL));
CREATE INDEX idx_we_location_registration ON internship.workplace_experiences USING btree (location_registration_id) WHERE (location_registration_id IS NOT NULL);
CREATE INDEX idx_we_pending ON internship.workplace_experiences USING btree (status, updated_at DESC) WHERE (status = 'pending_review'::text);
CREATE INDEX idx_we_pending_queue ON internship.workplace_experiences USING btree (updated_at, created_at) WHERE (status = 'pending_review'::text);
CREATE INDEX idx_we_review_recent ON internship.workplace_experiences USING btree (school_org_path, updated_at DESC) WHERE (status = ANY (ARRAY['pending_review'::text, 'submitted'::text, 'approved'::text, 'rejected'::text]));
CREATE INDEX idx_we_school_status ON internship.workplace_experiences USING btree (school_org_path, status);
CREATE INDEX idx_we_student ON internship.workplace_experiences USING btree (student_user_id);
CREATE INDEX idx_we_student_workplace_status ON internship.workplace_experiences USING btree (student_user_id, workplace_id, status);
CREATE INDEX idx_we_workplace_approved ON internship.workplace_experiences USING btree (workplace_id, reviewed_at DESC NULLS LAST, created_at DESC) WHERE (status = 'approved'::text);
CREATE INDEX idx_we_workplace_status ON internship.workplace_experiences USING btree (workplace_id, status);
CREATE UNIQUE INDEX idx_csap_tracking_code_unique ON internship.course_staff_assignment_profiles USING btree (tracking_code) WHERE ((tracking_code IS NOT NULL) AND (btrim(tracking_code) <> ''::text));
CREATE UNIQUE INDEX idx_iw_source_registration ON internship.internship_workplaces USING btree (source_registration_id) WHERE (source_registration_id IS NOT NULL);
CREATE UNIQUE INDEX idx_lr_flow_instance_unique ON internship.location_registrations USING btree (flow_instance_id) WHERE ((flow_instance_id IS NOT NULL) AND (flow_instance_id <> ''::text));
CREATE UNIQUE INDEX uq_course_surveys_student_permission_live ON internship.course_surveys USING btree (student_user_id, course_permission_id) WHERE (voided_at IS NULL);
CREATE UNIQUE INDEX uq_csa_one_active_role_per_class ON internship.class_staff_assignments USING btree (operational_class_id, workflow_role) WHERE (status = 'active'::text);
CREATE UNIQUE INDEX uq_csa_personnel_active_classification_slot ON internship.class_staff_assignments USING btree (personnel_id) WHERE ((status = 'active'::text) AND (classification_slot_active = true));
CREATE UNIQUE INDEX uq_daily_reports_student_date_class_live ON internship.daily_reports USING btree (student_user_id, report_date, operational_class_id) WHERE (lower(btrim(status)) <> 'voided'::text);
CREATE UNIQUE INDEX uq_gsm_student_year_active ON internship.guest_student_memberships USING btree (student_user_id, academic_year) WHERE (status = 'active'::text);
CREATE UNIQUE INDEX uq_gtm_personnel_year_active ON internship.guest_teacher_memberships USING btree (personnel_user_id, academic_year) WHERE (status = 'active'::text);
CREATE UNIQUE INDEX uq_lr_student_current ON internship.location_registrations USING btree (student_user_id) WHERE (lower(btrim(COALESCE(status, ''::text))) <> 'cancelled'::text);
CREATE UNIQUE INDEX uq_mgcm_personnel_year_host_active ON internship.manager_granted_cadre_memberships USING btree (personnel_user_id, academic_year, host_school_org_path) WHERE (status = 'active'::text);
CREATE UNIQUE INDEX uq_ocs_student_active ON internship.operational_class_students USING btree (student_user_id) WHERE (status = 'active'::text);
CREATE UNIQUE INDEX uq_we_student_course_location_active ON internship.workplace_experiences USING btree (student_user_id, location_registration_id) WHERE ((rating_subject = 'course'::text) AND (status = ANY (ARRAY['draft'::text, 'submitted'::text])) AND (location_registration_id IS NOT NULL));
CREATE UNIQUE INDEX uq_we_student_workplace_active ON internship.workplace_experiences USING btree (student_user_id, workplace_id) WHERE (status = ANY (ARRAY['draft'::text, 'pending_review'::text, 'approved'::text]));
CREATE UNIQUE INDEX uq_we_student_workplace_location_active ON internship.workplace_experiences USING btree (student_user_id, location_registration_id) WHERE ((rating_subject = 'workplace'::text) AND (status = ANY (ARRAY['draft'::text, 'pending_review'::text, 'approved'::text])) AND (location_registration_id IS NOT NULL));

ALTER TABLE internship.class_grade_events ADD CONSTRAINT class_grade_events_operational_class_id_fkey FOREIGN KEY (operational_class_id) REFERENCES internship.operational_classes(id) ON DELETE CASCADE;
ALTER TABLE internship.class_grade_events ADD CONSTRAINT class_grade_events_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES internship.class_grade_profiles(id) ON DELETE CASCADE;
ALTER TABLE internship.class_grade_finalized_snapshots ADD CONSTRAINT class_grade_finalized_snapshots_operational_class_id_fkey FOREIGN KEY (operational_class_id) REFERENCES internship.operational_classes(id) ON DELETE CASCADE;
ALTER TABLE internship.class_grade_finalized_snapshots ADD CONSTRAINT class_grade_finalized_snapshots_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES internship.class_grade_profiles(id) ON DELETE CASCADE;
ALTER TABLE internship.class_grade_profiles ADD CONSTRAINT class_grade_profiles_operational_class_id_fkey FOREIGN KEY (operational_class_id) REFERENCES internship.operational_classes(id) ON DELETE CASCADE;
ALTER TABLE internship.class_staff_assignment_events ADD CONSTRAINT class_staff_assignment_events_assignment_id_fkey FOREIGN KEY (assignment_id) REFERENCES internship.class_staff_assignments(id) ON DELETE SET NULL;
ALTER TABLE internship.class_staff_assignment_events ADD CONSTRAINT class_staff_assignment_events_operational_class_id_fkey FOREIGN KEY (operational_class_id) REFERENCES internship.operational_classes(id) ON DELETE CASCADE;
ALTER TABLE internship.class_staff_assignments ADD CONSTRAINT class_staff_assignments_operational_class_id_fkey FOREIGN KEY (operational_class_id) REFERENCES internship.operational_classes(id) ON DELETE CASCADE;
ALTER TABLE internship.class_student_grades ADD CONSTRAINT class_student_grades_operational_class_id_fkey FOREIGN KEY (operational_class_id) REFERENCES internship.operational_classes(id) ON DELETE CASCADE;
ALTER TABLE internship.class_student_grades ADD CONSTRAINT class_student_grades_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES internship.class_grade_profiles(id) ON DELETE CASCADE;
ALTER TABLE internship.course_admin_staff_assignments ADD CONSTRAINT course_admin_staff_assignments_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES internship.course_staff_assignment_profiles(id) ON DELETE SET NULL;
ALTER TABLE internship.course_staff_approved_snapshots ADD CONSTRAINT course_staff_approved_snapshots_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES internship.course_staff_assignment_profiles(id) ON DELETE CASCADE;
ALTER TABLE internship.course_staff_assignment_events ADD CONSTRAINT course_staff_assignment_events_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES internship.course_staff_assignment_profiles(id) ON DELETE CASCADE;
ALTER TABLE internship.daily_report_comments ADD CONSTRAINT daily_report_comments_report_id_fkey FOREIGN KEY (report_id) REFERENCES internship.daily_reports(id) ON DELETE CASCADE;
ALTER TABLE internship.finalized_internship_locations ADD CONSTRAINT finalized_internship_locations_registration_id_fkey FOREIGN KEY (registration_id) REFERENCES internship.location_registrations(id) ON DELETE CASCADE;
ALTER TABLE internship.guest_student_membership_events ADD CONSTRAINT guest_student_membership_events_membership_id_fkey FOREIGN KEY (membership_id) REFERENCES internship.guest_student_memberships(id) ON DELETE RESTRICT;
ALTER TABLE internship.internship_workplaces ADD CONSTRAINT internship_workplaces_source_registration_id_fkey FOREIGN KEY (source_registration_id) REFERENCES internship.location_registrations(id) ON DELETE SET NULL;
ALTER TABLE internship.location_registration_events ADD CONSTRAINT location_registration_events_registration_id_fkey FOREIGN KEY (registration_id) REFERENCES internship.location_registrations(id) ON DELETE CASCADE;
ALTER TABLE internship.operational_class_events ADD CONSTRAINT operational_class_events_operational_class_id_fkey FOREIGN KEY (operational_class_id) REFERENCES internship.operational_classes(id) ON DELETE CASCADE;
ALTER TABLE internship.operational_class_students ADD CONSTRAINT operational_class_students_operational_class_id_fkey FOREIGN KEY (operational_class_id) REFERENCES internship.operational_classes(id) ON DELETE CASCADE;
ALTER TABLE internship.student_internship_certificates ADD CONSTRAINT student_internship_certificates_operational_class_id_fkey FOREIGN KEY (operational_class_id) REFERENCES internship.operational_classes(id) ON DELETE CASCADE;
ALTER TABLE internship.student_internship_certificates ADD CONSTRAINT student_internship_certificates_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES internship.class_grade_profiles(id) ON DELETE CASCADE;
ALTER TABLE internship.timing_permission_history ADD CONSTRAINT timing_permission_history_case_id_fkey FOREIGN KEY (case_id) REFERENCES internship.timing_permission_cases(id) ON DELETE CASCADE;
ALTER TABLE internship.workplace_experiences ADD CONSTRAINT workplace_experiences_class_fk FOREIGN KEY (operational_class_id) REFERENCES internship.operational_classes(id) ON DELETE SET NULL;
ALTER TABLE internship.workplace_experiences ADD CONSTRAINT workplace_experiences_location_fk FOREIGN KEY (location_registration_id) REFERENCES internship.location_registrations(id) ON DELETE SET NULL;
ALTER TABLE internship.workplace_experiences ADD CONSTRAINT workplace_experiences_workplace_id_fkey FOREIGN KEY (workplace_id) REFERENCES internship.internship_workplaces(id) ON DELETE CASCADE;

CREATE TRIGGER trg_hre_block_truncate BEFORE TRUNCATE ON internship.hr_roster_events FOR EACH STATEMENT EXECUTE FUNCTION internship.hr_roster_events_block_mutation();
CREATE TRIGGER trg_hre_block_update_delete BEFORE DELETE OR UPDATE ON internship.hr_roster_events FOR EACH ROW EXECUTE FUNCTION internship.hr_roster_events_block_mutation();

SELECT pg_catalog.set_config('search_path', 'public', false);
