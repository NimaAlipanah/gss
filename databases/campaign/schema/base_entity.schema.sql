-- Structure only (no data). Generated from catalogs for the campaign bootcamp setup.
SET check_function_bodies = false;
SET client_min_messages = warning;
SELECT pg_catalog.set_config('search_path', '', false);

CREATE SCHEMA IF NOT EXISTS dic;
CREATE SCHEMA IF NOT EXISTS entity;
CREATE SCHEMA IF NOT EXISTS hrm;
CREATE SCHEMA IF NOT EXISTS orpro;
CREATE SCHEMA IF NOT EXISTS totalschool_dbo;
CREATE SCHEMA IF NOT EXISTS upro;

CREATE SEQUENCE IF NOT EXISTS dic.coding_sheet_row_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 2147483647 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS entity.general_packs_row_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS entity.ir_organ_class_row_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS entity.ir_organs_financial_row_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS entity.ir_organs_row_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS entity.ir_roles_row_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS entity.ir_roles_row_id_seq1 AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS entity.packs_config_row_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS entity.packs_row_id_seq1 AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS entity.persons_addresses_row_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS entity.persons_contacts_row_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS entity.persons_family_row_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS entity.persons_homo_row_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS entity.persons_profession_row_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS entity.persons_row_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS entity.units_branch_row_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS entity.units_row_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS hrm.bkfv14_eblaghformoalemnemone_row_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS hrm.empv48_employeeorgposition_row_id_seq1 AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS orpro.organ_app_profiles_row_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.backup_logs_row_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.medu_courses_row_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.uptodate_logs_row_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.user_groups_row_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS upro.person_organ_profiles_base_row_id_seq AS bigint START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1;

CREATE OR REPLACE FUNCTION entity.validate_permission_route()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$ BEGIN
    IF NEW.is_route = TRUE THEN
        IF NEW.route IS NULL OR NEW.route = '' THEN
            RAISE EXCEPTION 'Route cannot be empty when is_route is true.';
        END IF;
        ELSE
            NEW.route := NULL;
    END IF;
    RETURN NEW;
END;
 $function$;

CREATE OR REPLACE FUNCTION public.base36_to_int(base36 text)
 RETURNS integer
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
        DECLARE
            chars varchar := '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
            ret int := 0;
            val int := 0;
            i int;
        BEGIN
            -- Convert input to uppercase for case-insensitive matching
            base36 := upper(base36);

            -- Loop through each character in the base36 string
            FOR i IN 1..length(base36) LOOP
                val := strpos(chars, substring(base36 from length(base36)+1 - i for 1)) - 1;

                -- Check for invalid characters
                IF val < 0 THEN
                RAISE EXCEPTION 'Invalid character in base36 string';
                END IF;

                -- Add the character's value to the result, considering its position
                ret := ret + val * power(36, i - 1);
            END LOOP;

            RETURN ret;
        END;
        
$function$;

CREATE OR REPLACE FUNCTION public.get_path_level(organ_path text)
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
BEGIN
    RETURN (SELECT COUNT(*) FROM regexp_matches(organ_path, '[A-Z]+[0-9a-z]+', 'g'));
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_table_column_type_ii(col information_schema.columns)
 RETURNS text
 LANGUAGE plpgsql
AS $function$
                                BEGIN
                                    IF col.data_type != 'ARRAY' THEN
                                        RETURN col.data_type;
                                    ELSE
                                        CASE col.udt_name
                                            -- WHEN '_text' THEN RETURN 'text[]';
                                            WHEN '_int4' THEN RETURN 'int[]';
                                            WHEN '_int2' THEN RETURN 'smallint[]';
                                            -- Add more cases as needed for other array types
                                            ELSE RETURN REPLACE(col.udt_name, '_', '') || '[]';  -- Default to the original data type for unknown array types
                                        END CASE;
                                    END IF;
                                END;
                                $function$;

CREATE OR REPLACE FUNCTION public.path_get_level(path text)
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
DECLARE
    level integer;
BEGIN
    -- Check if the path is NULL
    IF path IS NULL THEN
        RETURN NULL;
    END IF;

    -- Using a regular expression to extract parts
    level := (SELECT COUNT(*) FROM regexp_matches(path, '[A-Z]+[0-9a-z]+', 'g'));

    RETURN level;
END;
$function$;

CREATE OR REPLACE FUNCTION public.path_get_top_parent(path text, index integer)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
DECLARE
    part text;
    parts text[] := '{}';
    parts_length integer;
BEGIN
    IF path IS NULL THEN
        RETURN NULL;
    END IF;

    -- Using a loop to concatenate matched parts
    FOR part IN SELECT unnest(regexp_matches(path, '[A-Z]+[0-9a-z]+', 'g')) LOOP
        parts := array_append(parts, part);
    END LOOP;

    parts_length := array_length(parts, 1);  -- Get the length of the array

    -- Check if the index is within bounds
    IF index > 0 AND index < parts_length THEN
        -- Concatenate the parts up to the specified index
        RETURN array_to_string(parts[1:parts_length-index], '');
    ELSE
        RETURN parts[1];
    END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.rand_id(seperator character DEFAULT '.'::bpchar, randlength integer DEFAULT 3, bais bigint DEFAULT 0)
 RETURNS text
 LANGUAGE plpgsql
AS $function$
DECLARE
    num bigint := FLOOR(EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'))*100000) + bais;
    base36 text := '0123456789abcdefghijklmnopqrstuvwxyz';
    random_part TEXT := substr(md5(random()::text || clock_timestamp()::text), 1, randlength);
    result text := '';
    quotient integer;
BEGIN
WHILE num > 0 LOOP
    quotient := num % 36;
    result := substr(base36, quotient + 1, 1) || result;
    num := num / 36;
END LOOP;
RETURN lower(result || seperator || random_part);
END;
$function$;

CREATE OR REPLACE PROCEDURE public.sync_upro_person_organ_profiles(IN connection_string text)
 LANGUAGE plpgsql
AS $procedure$
DECLARE
    query_result text;
BEGIN

    CALL sync_upro_person_organ_profiles_school_personel(connection_string);
    RAISE NOTICE 'upro.person_organ_profiles school personel is sync.';

    CALL sync_upro_person_organ_profiles_school_students(connection_string);
    RAISE NOTICE 'upro.person_organ_profiles school students is sync.';

    INSERT INTO uptodate_logs(branch) VALUES ('upro_person_organ_profiles');
    RAISE NOTICE 'ALL IS DONE.';

END
$procedure$;

CREATE OR REPLACE FUNCTION public.update_up_time()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    NEW.up = now();
    NEW.rev_seq = NEW.rev_seq + 1;
    RETURN NEW;
END;
$function$;

CREATE TABLE dic.coding_sheet (
  row_id integer DEFAULT nextval('dic.coding_sheet_row_id_seq'::regclass) NOT NULL,
  rand_id character varying(64),
  cr timestamp with time zone DEFAULT now() NOT NULL,
  rev_seq smallint DEFAULT 1 NOT NULL,
  up timestamp with time zone DEFAULT now() NOT NULL,
  entity character varying(128),
  scope character varying(128),
  prop_measure_level character varying(32),
  prop_name character varying(128),
  prop_title character varying(256),
  prop_value_code character varying(32),
  prop_value_title character varying(256),
  prop_value_freq bigint
);

CREATE TABLE entity.general_packs (
  row_id bigint DEFAULT nextval('entity.general_packs_row_id_seq'::regclass) NOT NULL,
  rand_id text,
  cr timestamp with time zone DEFAULT now() NOT NULL,
  up timestamp with time zone DEFAULT now() NOT NULL,
  pr_row_id bigint,
  pr_rand_id text,
  status smallint DEFAULT 1,
  meta jsonb,
  path text[],
  units jsonb DEFAULT '[]'::jsonb NOT NULL,
  settings jsonb DEFAULT '{}'::jsonb NOT NULL
);

CREATE TABLE entity.ir_organ_class (
  row_id bigint DEFAULT nextval('entity.ir_organ_class_row_id_seq'::regclass) NOT NULL,
  rand_id text,
  cr timestamp with time zone DEFAULT now(),
  rev_seq smallint DEFAULT 1,
  up timestamp with time zone DEFAULT now(),
  status smallint DEFAULT 1,
  name text,
  path text[],
  or_rand_id text,
  or_path text[],
  meta jsonb
);

CREATE TABLE entity.ir_organs (
  row_id bigint DEFAULT nextval('entity.ir_organs_row_id_seq'::regclass) NOT NULL,
  rand_id text NOT NULL,
  cr timestamp with time zone DEFAULT now() NOT NULL,
  rev_seq smallint DEFAULT 1 NOT NULL,
  up timestamp with time zone DEFAULT now() NOT NULL,
  status smallint DEFAULT 1 NOT NULL,
  name text,
  path text[],
  meta jsonb,
  sida jsonb,
  local_id text,
  hrm jsonb,
  sida2 jsonb
);

CREATE TABLE entity.ir_organs_financial (
  row_id bigint DEFAULT nextval('entity.ir_organs_financial_row_id_seq'::regclass) NOT NULL,
  rand_id text NOT NULL,
  cr timestamp with time zone DEFAULT now() NOT NULL,
  rev_seq smallint DEFAULT 1 NOT NULL,
  up timestamp with time zone DEFAULT now() NOT NULL,
  status smallint DEFAULT 1 NOT NULL,
  path text[],
  key text,
  value text
);

CREATE TABLE entity.ir_roles (
  rand_id text NOT NULL,
  cr timestamp with time zone DEFAULT now() NOT NULL,
  rev_seq smallint DEFAULT 1 NOT NULL,
  up timestamp with time zone DEFAULT now() NOT NULL,
  status smallint DEFAULT 1 NOT NULL,
  start_date date,
  end_date date,
  name text NOT NULL,
  title text,
  path text[],
  branch text,
  meta jsonb,
  scope text NOT NULL,
  row_id bigint DEFAULT nextval('entity.ir_roles_row_id_seq1'::regclass) NOT NULL
);

CREATE TABLE entity.packs (
  row_id bigint DEFAULT nextval('entity.packs_row_id_seq1'::regclass) NOT NULL,
  rand_id text,
  cr timestamp with time zone DEFAULT now() NOT NULL,
  up timestamp with time zone DEFAULT now() NOT NULL,
  rev_seq smallint DEFAULT 1 NOT NULL,
  pr_row_id bigint,
  pr_rand_id text,
  status smallint DEFAULT 1,
  meta jsonb,
  path text[],
  units jsonb DEFAULT '[]'::jsonb NOT NULL,
  settings jsonb DEFAULT '{}'::jsonb NOT NULL,
  ac jsonb
);

CREATE TABLE entity.packs_config (
  row_id bigint DEFAULT nextval('entity.packs_config_row_id_seq'::regclass) NOT NULL,
  rand_id text,
  pack text[],
  config jsonb,
  status smallint DEFAULT 1,
  start_date timestamp with time zone DEFAULT now() NOT NULL,
  end_date timestamp with time zone,
  cr timestamp with time zone DEFAULT now() NOT NULL,
  up timestamp with time zone DEFAULT now() NOT NULL,
  rev_seq smallint DEFAULT 1,
  report jsonb DEFAULT '{}'::jsonb,
  cartable jsonb DEFAULT '{}'::jsonb
);

CREATE TABLE entity.personerfan (
  natcode text,
  local_id text,
  rand_id text,
  or_rand_id text,
  or_path text[]
);

CREATE TABLE entity.persons (
  row_id bigint DEFAULT nextval('entity.persons_row_id_seq'::regclass) NOT NULL,
  rand_id text,
  cr timestamp with time zone DEFAULT now() NOT NULL,
  rev_seq smallint DEFAULT 1 NOT NULL,
  up timestamp with time zone DEFAULT now() NOT NULL,
  natname character varying(24),
  natcode text NOT NULL,
  fname text,
  lname text,
  father_name text,
  source text,
  alt_rand_id character varying(64),
  status smallint DEFAULT 1 NOT NULL
);

CREATE TABLE entity.persons_addresses (
  row_id bigint DEFAULT nextval('entity.persons_addresses_row_id_seq'::regclass) NOT NULL,
  pr_rand_id text NOT NULL,
  rev_seq smallint DEFAULT 1 NOT NULL,
  status smallint DEFAULT 1 NOT NULL,
  cr timestamp with time zone DEFAULT now(),
  up timestamp with time zone DEFAULT now() NOT NULL,
  type text NOT NULL,
  address text NOT NULL,
  postcode text NOT NULL,
  phone_number text,
  isverif boolean
);

CREATE TABLE entity.persons_contacts (
  row_id bigint DEFAULT nextval('entity.persons_contacts_row_id_seq'::regclass) NOT NULL,
  rand_id text NOT NULL,
  rev_seq smallint DEFAULT 1 NOT NULL,
  up timestamp with time zone DEFAULT now() NOT NULL,
  type text NOT NULL,
  value text NOT NULL,
  isverif boolean,
  status smallint DEFAULT 1 NOT NULL,
  pr_rand_id text,
  cr timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE entity.persons_family (
  row_id bigint DEFAULT nextval('entity.persons_family_row_id_seq'::regclass) NOT NULL,
  rand_id text,
  rev_seq smallint DEFAULT 1,
  cr timestamp with time zone DEFAULT now(),
  up timestamp with time zone DEFAULT now(),
  family_rand_id text,
  relationship text,
  meta jsonb,
  status smallint DEFAULT 1 NOT NULL
);

CREATE TABLE entity.persons_homo (
  row_id bigint DEFAULT nextval('entity.persons_homo_row_id_seq'::regclass) NOT NULL,
  rand_id text NOT NULL,
  rev_seq smallint DEFAULT 1 NOT NULL,
  up timestamp with time zone DEFAULT now() NOT NULL,
  gender character varying(1),
  birth_date date,
  birth_meta jsonb,
  status smallint DEFAULT 1 NOT NULL,
  cr timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE entity.persons_profession (
  row_id bigint DEFAULT nextval('entity.persons_profession_row_id_seq'::regclass) NOT NULL,
  rand_id text NOT NULL,
  rev_seq smallint DEFAULT 1 NOT NULL,
  up timestamp with time zone DEFAULT now() NOT NULL,
  meta jsonb,
  status smallint DEFAULT 1 NOT NULL,
  cr timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE entity.units (
  row_id bigint DEFAULT nextval('entity.units_row_id_seq'::regclass) NOT NULL,
  rand_id text,
  cr timestamp with time zone DEFAULT now() NOT NULL,
  up timestamp with time zone DEFAULT now() NOT NULL,
  pr_row_id bigint,
  pr_rand_id text,
  status smallint DEFAULT 1 NOT NULL,
  content jsonb DEFAULT '{}'::jsonb,
  meta jsonb,
  path text[],
  version text DEFAULT public.rand_id(),
  rev_seq smallint DEFAULT 1 NOT NULL
);

CREATE TABLE entity.units_branch (
  row_id bigint DEFAULT nextval('entity.units_branch_row_id_seq'::regclass) NOT NULL,
  rand_id text,
  nu_rand_id text,
  cr timestamp with time zone DEFAULT now() NOT NULL,
  up timestamp with time zone DEFAULT now() NOT NULL,
  pr_rand_id text,
  status smallint DEFAULT 1 NOT NULL,
  content jsonb,
  meta jsonb,
  version text,
  rev_seq smallint DEFAULT 1 NOT NULL
);

CREATE TABLE hrm.bkfv14_eblaghformoalemnemone (
  row_id bigint DEFAULT nextval('hrm.bkfv14_eblaghformoalemnemone_row_id_seq'::regclass) NOT NULL,
  empt1_employees_id text,
  empt1_employees_name text,
  empt1_employees_lastname text,
  empt1_employees_nationalid text,
  orgt1_orgunits_code text,
  orgt1_orgunits_desc text,
  bkft3_teachinghourtype_pkey text,
  bkft3_teachinghourtype_description text,
  bkft2_significationdetail_hours text,
  orgt3_orgposition_desc text,
  orgt3_orgposition_code text,
  orgt1_orgunits_code_main text,
  orgt1_orgunits_desc_main text,
  bkft2_significationdetail_salarycondition text,
  pr_rand_id text,
  or_path text,
  or_main_path text,
  regioncode text,
  orgt46_unitattribute_code text,
  orgt46_unitattribute_desc text,
  schoolgendercode text,
  schoolgendervalue text,
  pubt7_educationalperiod_code text,
  pubt7_educationalperiod_desc text,
  bkft86_supervisor_pkey text,
  meta jsonb,
  orgt39_runtypeeduunit_pkey text
);

CREATE TABLE hrm.empv48_employeeorgposition (
  row_id bigint DEFAULT nextval('hrm.empv48_employeeorgposition_row_id_seq1'::regclass) NOT NULL,
  "EMPT1_Employees_ID" text,
  "EMPT1_Employees_Name" text,
  "EMPT1_Employees_LastName" text,
  "EMPT1_Employees_NationalID" text,
  "ORGT3_OrgPosition_Code" bigint,
  "ORGT3_OrgPosition_Desc" text,
  "ORGT21_JobFields_Code" bigint,
  "ORGT21_JobFields_Desc" text,
  "ORGT21_JobFields_IsEducational" text,
  "UnitNotes" text,
  "UnitDesc" text,
  "ORGT1_OrgUnits_LevelNo" bigint,
  "ORGT21_JobFields_PKey" bigint,
  "SchoolNotes" text,
  "SchoolDesc" text,
  "ORGT42_OrgChartStructure_Desc" text,
  "ORGT42_OrgChartStructure_Pkey" text,
  "ORGT18_OrgType_Code" bigint,
  "ORGT18_OrgType_Desc" text,
  "EMPT1_Employees_BirthDate" text,
  "EMPT1_Employees_FatherName" text,
  "EMPT1_Employees_BirthCertificateSeri" text,
  "EMPT1_Employees_BirthCertificateRadif" text,
  "EMPT1_Employees_BirthCertificateSerial" text,
  "EMPT1_Employees_Sabtahval" text,
  "PUBT1_GeographicAreas_BirthPlace" text,
  "PUBT1_GeographicAreas_IssuePlace" text,
  "ORGT23_OrgStructureType_Code" text
);

CREATE TABLE orpro.organ_app_profiles (
  row_id bigint DEFAULT nextval('orpro.organ_app_profiles_row_id_seq'::regclass) NOT NULL,
  cr timestamp with time zone DEFAULT now(),
  rev_seq smallint DEFAULT 1,
  up timestamp with time zone DEFAULT now(),
  app_name text NOT NULL,
  service text[] NOT NULL,
  or_rand_id text NOT NULL,
  or_path text[] NOT NULL,
  meta jsonb,
  status smallint DEFAULT 1 NOT NULL
);

CREATE TABLE public.backup_logs (
  row_id bigint DEFAULT nextval('public.backup_logs_row_id_seq'::regclass) NOT NULL,
  cr timestamp with time zone DEFAULT now() NOT NULL,
  host text,
  user_name text,
  db_name text,
  schema_name text,
  table_name text,
  params jsonb
);

CREATE TABLE public.medu_courses (
  row_id bigint DEFAULT nextval('public.medu_courses_row_id_seq'::regclass) NOT NULL,
  cr timestamp with time zone DEFAULT now(),
  rev_seq smallint DEFAULT 1,
  up timestamp with time zone DEFAULT now(),
  id bigint,
  stagetype_id bigint,
  stage_title text,
  major_id bigint,
  major_title text,
  gradetype_id bigint,
  grade_title text,
  course_id bigint,
  course_title text,
  coursetype_id bigint
);

CREATE TABLE public.uptodate_logs (
  row_id bigint DEFAULT nextval('public.uptodate_logs_row_id_seq'::regclass) NOT NULL,
  cr timestamp with time zone DEFAULT now() NOT NULL,
  branch text
);

CREATE TABLE public.user_groups (
  row_id bigint DEFAULT nextval('public.user_groups_row_id_seq'::regclass) NOT NULL,
  rand_id text,
  cr timestamp with time zone DEFAULT now(),
  rev_seq smallint DEFAULT 1,
  up timestamp with time zone DEFAULT now(),
  status smallint DEFAULT 1,
  name text,
  path text[],
  stack text[],
  meta jsonb
);

CREATE TABLE totalschool_dbo.students (
  id text NOT NULL,
  danastudentcode text,
  nationalcode text NOT NULL,
  firstname text,
  lastname text,
  fathername text,
  idno text,
  issueplace text,
  sabtplacecode text,
  birthdate text,
  birthplace text,
  sextype_id text,
  serialid text,
  seritype_id text,
  radifid text,
  entrancetimeyeartype_id text,
  state_id text,
  region_id text,
  school_id text,
  stagetype_id text,
  gradetype_id text,
  major_id text,
  classroom_id text,
  timeyeartype_id text,
  timedoretype_id text,
  studenttype_id text,
  studentstatetype_id text,
  jaheshirahnamaee text,
  nationalitytype_id text,
  religiontype_id text,
  mazhabtype_id text,
  familystatetype_id text,
  fathermadraktype_id text,
  fatherjobtype_id text,
  mothermadraktype_id text,
  motherjobtype_id text,
  bodystatetype_id text,
  lefthand text,
  seektype_id text,
  soldierstatetype_id text,
  marriagestatetype_id text,
  housestatetype_id text,
  homeaddress text,
  homepostalcode text,
  hometelephone text,
  fathermobilenumber text,
  mothermobilenumber text,
  studentmobilenumber text,
  studentemailaddress text,
  mothername text,
  motherlastname text,
  fathernationalcode text,
  mothernationalcode text,
  othernationalcode text,
  fatheremailaddress text,
  motheremailaddress text,
  recordrowversion text,
  sarparast text,
  fatheridno text,
  fatherissueplace text,
  fatherbirthdate text,
  motherbirthdate text,
  otherbirthdate text,
  studentmobilegoverment text,
  fatherworkaddress text,
  motherworkaddress text,
  fatherinsurancenumber text,
  motherinsurancenumber text
);

CREATE TABLE upro.person_organ_profiles (
  row_id bigint DEFAULT nextval('upro.person_organ_profiles_base_row_id_seq'::regclass) NOT NULL,
  pr_rand_id text,
  or_rand_id text,
  or_path text[],
  status smallint DEFAULT 1,
  start_date date,
  end_date date,
  part_key character varying(24),
  cr timestamp with time zone DEFAULT now() NOT NULL,
  rev_seq smallint DEFAULT 1 NOT NULL,
  up timestamp with time zone DEFAULT now() NOT NULL,
  up_by character varying(64) DEFAULT 'no'::character varying NOT NULL,
  up_ip character varying(16) DEFAULT 'no'::character varying NOT NULL,
  branch text NOT NULL,
  meta jsonb
);

CREATE TABLE upro.person_organ_profiles_base (
  row_id bigint DEFAULT nextval('upro.person_organ_profiles_base_row_id_seq'::regclass) NOT NULL,
  pr_rand_id text,
  or_rand_id text,
  or_path text[],
  status smallint DEFAULT 1,
  start_date date,
  end_date date,
  part_key character varying(24)
);

CREATE TABLE upro.person_organ_profiles_part (
  row_id bigint DEFAULT nextval('upro.person_organ_profiles_base_row_id_seq'::regclass) NOT NULL,
  pr_rand_id text,
  or_rand_id text,
  or_path text[],
  status smallint DEFAULT 1,
  start_date date,
  end_date date,
  part_key character varying(24),
  cr timestamp with time zone DEFAULT now() NOT NULL,
  rev_seq smallint DEFAULT 1 NOT NULL,
  up timestamp with time zone DEFAULT now() NOT NULL,
  branch text NOT NULL,
  meta jsonb
);

CREATE TABLE upro.person_organ_profiles_part1 (
  row_id bigint DEFAULT nextval('upro.person_organ_profiles_base_row_id_seq'::regclass) NOT NULL,
  pr_rand_id text,
  or_rand_id text,
  or_path text[],
  status smallint DEFAULT 1,
  start_date date,
  end_date date,
  part_key character varying(24),
  cr timestamp with time zone DEFAULT now() NOT NULL,
  rev_seq smallint DEFAULT 1 NOT NULL,
  up timestamp with time zone DEFAULT now() NOT NULL,
  branch text NOT NULL,
  meta jsonb
);

ALTER SEQUENCE entity.ir_organs_financial_row_id_seq OWNED BY entity.ir_organs_financial.row_id;
ALTER SEQUENCE entity.ir_roles_row_id_seq1 OWNED BY entity.ir_roles.row_id;
ALTER SEQUENCE public.backup_logs_row_id_seq OWNED BY public.backup_logs.row_id;

ALTER TABLE dic.coding_sheet ADD CONSTRAINT coding_sheet_entity_prop_value UNIQUE (entity, prop_name, prop_value_code);
ALTER TABLE dic.coding_sheet ADD CONSTRAINT coding_sheet_pkey PRIMARY KEY (row_id);
ALTER TABLE entity.general_packs ADD CONSTRAINT general_packs_pkey PRIMARY KEY (row_id);
ALTER TABLE entity.general_packs ADD CONSTRAINT general_packs_rand_id UNIQUE (rand_id);
ALTER TABLE entity.ir_organ_class ADD CONSTRAINT ir_organ_class_pkey PRIMARY KEY (row_id);
ALTER TABLE entity.ir_organ_class ADD CONSTRAINT ir_organ_class_rand_id UNIQUE (rand_id);
ALTER TABLE entity.ir_organs ADD CONSTRAINT ir_organs_local_id UNIQUE (local_id);
ALTER TABLE entity.ir_organs ADD CONSTRAINT ir_organs_pkey PRIMARY KEY (row_id);
ALTER TABLE entity.ir_organs ADD CONSTRAINT ir_organs_rand_id UNIQUE (rand_id);
ALTER TABLE entity.ir_organs_financial ADD CONSTRAINT ir_organs_financial_pkey PRIMARY KEY (row_id);
ALTER TABLE entity.ir_roles ADD CONSTRAINT ir_roles_pkey PRIMARY KEY (row_id);
ALTER TABLE entity.packs ADD CONSTRAINT pack_rand_id UNIQUE (rand_id);
ALTER TABLE entity.packs ADD CONSTRAINT packs_pkey PRIMARY KEY (row_id);
ALTER TABLE entity.packs_config ADD CONSTRAINT packs_config_pkey PRIMARY KEY (row_id);
ALTER TABLE entity.packs_config ADD CONSTRAINT packs_config_rand_id UNIQUE (rand_id);
ALTER TABLE entity.persons ADD CONSTRAINT persons_pkey PRIMARY KEY (row_id);
ALTER TABLE entity.persons_addresses ADD CONSTRAINT persons_addresses_pkey PRIMARY KEY (row_id);
ALTER TABLE entity.persons_contacts ADD CONSTRAINT persons_contacts_pkey PRIMARY KEY (row_id);
ALTER TABLE entity.persons_family ADD CONSTRAINT persons_family_pkey PRIMARY KEY (row_id);
ALTER TABLE entity.persons_family ADD CONSTRAINT persons_family_rand_id_family_rand_id_unique UNIQUE (rand_id, family_rand_id);
ALTER TABLE entity.persons_homo ADD CONSTRAINT persons_homo_pkey PRIMARY KEY (row_id);
ALTER TABLE entity.persons_profession ADD CONSTRAINT persons_profession_pkey PRIMARY KEY (row_id);
ALTER TABLE upro.person_organ_profiles ADD CONSTRAINT person_organ_profiles_pkey PRIMARY KEY (row_id);

CREATE INDEX persons_addresses_phone_number_idx ON entity.persons_addresses USING btree (phone_number) WITH (fillfactor='100', deduplicate_items='true');
CREATE INDEX persons_addresses_postcode_idx ON entity.persons_addresses USING btree (postcode) WITH (fillfactor='100', deduplicate_items='true');
CREATE INDEX persons_addresses_rand_id_idx ON entity.persons_addresses USING btree (pr_rand_id) WITH (fillfactor='100', deduplicate_items='true');
CREATE INDEX persons_addresses_type_idx ON entity.persons_addresses USING btree (type) WITH (fillfactor='100', deduplicate_items='true');


CREATE VIEW entity.ir_organ_classview AS
 SELECT row_id AS rowid,
    rand_id AS randid,
    cr AS createdat,
    rev_seq AS revisionsequence,
    up AS updatedat,
    status,
    name,
    path,
    or_rand_id AS orrandid,
    or_path AS orpath,
    meta
   FROM entity.ir_organ_class t;

CREATE VIEW entity.person_data_view AS
 SELECT persons.rand_id,
    persons.natcode,
    persons.natname,
    persons.fname,
    persons.lname,
    persons.father_name,
    persons_contacts.value AS cellphone,
    t4.birth_date,
    t4.birth_meta,
    t3.meta ->> 'type'::text AS profession,
    t4.gender
   FROM entity.persons
     LEFT JOIN entity.persons_contacts ON persons.rand_id = persons_contacts.rand_id AND persons_contacts.type = 'cellphone'::text
     LEFT JOIN entity.persons_profession t3 ON persons.rand_id = t3.rand_id
     LEFT JOIN entity.persons_homo t4 ON persons.rand_id = t4.rand_id;

CREATE VIEW entity.personsview AS
 SELECT row_id AS rowid,
    rand_id AS randid,
    cr AS createdat,
    up AS updatedat,
    rev_seq AS revisionsequence,
    natname AS nationalname,
    natcode AS nationalcode,
    fname AS firstname,
    lname AS lastname,
    father_name AS fathername,
    source,
    alt_rand_id AS altrandid,
    status
   FROM entity.persons p;

CREATE VIEW upro.view_person_organ_profiles_ir_organs AS
 SELECT t1.row_id,
    t1.pr_rand_id,
    t1.or_rand_id,
    t1.or_path,
    t1.start_date,
    t1.end_date,
    t1.part_key,
    t1.cr,
    t1.rev_seq,
    t1.up,
    t1.branch,
    t1.meta,
    t1.status,
    t2.name AS or_name,
    t2.local_id,
    t2.sida2 ->> 'stagetype_id'::text AS stagetype_id,
    COALESCE(t2.meta ->> 'typology'::text, NULL::text)::jsonb AS typology
   FROM upro.person_organ_profiles t1
     LEFT JOIN entity.ir_organs t2 ON t1.or_rand_id = t2.rand_id;

CREATE TRIGGER auto_up_time BEFORE UPDATE ON entity.persons_addresses FOR EACH ROW EXECUTE FUNCTION public.update_up_time();

SELECT pg_catalog.set_config('search_path', 'public', false);
