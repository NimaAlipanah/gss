-- Structure only (no data). Generated from catalogs for the campaign bootcamp setup.
SET check_function_bodies = false;
SET client_min_messages = warning;
SELECT pg_catalog.set_config('search_path', '', false);

CREATE SCHEMA IF NOT EXISTS flow_orchestrator;


CREATE OR REPLACE FUNCTION flow_orchestrator.update_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$function$;

CREATE TABLE flow_orchestrator.flow_instances (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  flow_key text NOT NULL,
  flow_version integer NOT NULL,
  subject_type character varying(100) NOT NULL,
  subject_id uuid NOT NULL,
  org_id character varying(50),
  region_id character varying(50),
  district_id character varying(50),
  current_state character varying(100) NOT NULL,
  runtime_context jsonb DEFAULT '{}'::jsonb NOT NULL,
  status character varying(20) DEFAULT 'ACTIVE'::character varying NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE flow_orchestrator.flow_specs (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  key text NOT NULL,
  version integer DEFAULT 1 NOT NULL,
  status character varying(20) DEFAULT 'DRAFT'::character varying NOT NULL,
  spec jsonb NOT NULL,
  created_by character varying(50),
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE flow_orchestrator.hook_executions (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  instance_id uuid NOT NULL,
  hook_name character varying(100) NOT NULL,
  hook_type character varying(20) NOT NULL,
  request jsonb,
  response jsonb,
  status character varying(20) DEFAULT 'PENDING'::character varying NOT NULL,
  error_message text,
  executed_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE flow_orchestrator.outbox_events (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  topic character varying(100) NOT NULL,
  payload jsonb NOT NULL,
  status character varying(20) DEFAULT 'PENDING'::character varying NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  sent_at timestamp with time zone,
  retry_count integer DEFAULT 0,
  last_error text
);

CREATE TABLE flow_orchestrator.rule_specs (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  key text NOT NULL,
  version integer DEFAULT 1 NOT NULL,
  status character varying(20) DEFAULT 'DRAFT'::character varying NOT NULL,
  spec jsonb NOT NULL,
  created_by character varying(50),
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE flow_orchestrator.state_history (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  instance_id uuid NOT NULL,
  from_state character varying(100) NOT NULL,
  to_state character varying(100) NOT NULL,
  action character varying(100),
  actor_user_id character varying(50) NOT NULL,
  actor_role character varying(50) NOT NULL,
  meta jsonb,
  changed_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE flow_orchestrator.task_instances (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  instance_id uuid NOT NULL,
  task_key character varying(100) NOT NULL,
  state_key character varying(100) NOT NULL,
  parallel_group_id character varying(100),
  assigned_role character varying(50) NOT NULL,
  assigned_user_id character varying(50),
  status character varying(20) DEFAULT 'OPEN'::character varying NOT NULL,
  decision jsonb,
  due_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.domains (
  id character varying(100) NOT NULL,
  name character varying(255) NOT NULL,
  description text,
  basename character varying(100) NOT NULL,
  config jsonb DEFAULT '{}'::jsonb,
  is_active boolean DEFAULT true,
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now(),
  workspace_id uuid NOT NULL
);

CREATE TABLE public.flow_instance_history (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  instance_id uuid NOT NULL,
  from_node character varying(255),
  to_node character varying(255),
  action character varying(255),
  actor_id character varying(255),
  actor_role character varying(255),
  data jsonb,
  created_at timestamp without time zone DEFAULT now()
);

CREATE TABLE public.flow_instances (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  flow_key character varying(255) NOT NULL,
  flow_version integer NOT NULL,
  subject_type character varying(255) NOT NULL,
  subject_id character varying(255) NOT NULL,
  current_node character varying(255) NOT NULL,
  status character varying(50) DEFAULT 'ACTIVE'::character varying NOT NULL,
  org_path text[],
  org_id character varying(255),
  runtime_context jsonb DEFAULT '{}'::jsonb,
  form_data jsonb DEFAULT '{}'::jsonb,
  created_by character varying(255),
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now(),
  region_id character varying(255),
  district_id character varying(255),
  workspace_id uuid NOT NULL
);

CREATE TABLE public.flow_specs (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  key character varying(255) NOT NULL,
  version integer DEFAULT 1 NOT NULL,
  status character varying(50) DEFAULT 'DRAFT'::character varying NOT NULL,
  name character varying(255),
  description text,
  spec jsonb NOT NULL,
  created_by character varying(255),
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now(),
  domain character varying(100) DEFAULT 'default'::character varying,
  workspace_id uuid NOT NULL
);

CREATE TABLE public.form_specs (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  key character varying(255) NOT NULL,
  version integer DEFAULT 1 NOT NULL,
  status character varying(50) DEFAULT 'DRAFT'::character varying NOT NULL,
  name character varying(255),
  description text,
  spec jsonb NOT NULL,
  created_by character varying(255),
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now(),
  domain character varying(100) DEFAULT 'default'::character varying,
  workspace_id uuid NOT NULL
);

CREATE TABLE public.rule_specs (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  key character varying(255) NOT NULL,
  version integer DEFAULT 1 NOT NULL,
  status character varying(50) DEFAULT 'DRAFT'::character varying NOT NULL,
  name character varying(255),
  description text,
  spec jsonb NOT NULL,
  created_by character varying(255),
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now(),
  domain character varying(100) DEFAULT 'default'::character varying,
  workspace_id uuid NOT NULL
);

CREATE TABLE public.state_history (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  instance_id uuid NOT NULL,
  from_node character varying(255),
  to_node character varying(255) NOT NULL,
  action character varying(255),
  actor_user_id character varying(255),
  actor_role character varying(255),
  meta jsonb,
  changed_at timestamp without time zone DEFAULT now()
);

CREATE TABLE public.task_instances (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  instance_id uuid NOT NULL,
  assigned_role character varying(255),
  assigned_user_id character varying(255),
  status character varying(50) DEFAULT 'OPEN'::character varying NOT NULL,
  input_data jsonb DEFAULT '{}'::jsonb,
  output_data jsonb DEFAULT '{}'::jsonb,
  decision character varying(100),
  comment text,
  due_at timestamp without time zone,
  started_at timestamp without time zone,
  completed_at timestamp without time zone,
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now(),
  node_id character varying(255) DEFAULT ''::character varying NOT NULL,
  task_key character varying(255)
);

CREATE TABLE public.task_specs (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  key character varying(255) NOT NULL,
  version integer DEFAULT 1 NOT NULL,
  status character varying(50) DEFAULT 'DRAFT'::character varying NOT NULL,
  name character varying(255),
  description text,
  task_type character varying(50) NOT NULL,
  spec jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_by character varying(255),
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now(),
  domain character varying(100) DEFAULT 'default'::character varying,
  workspace_id uuid NOT NULL
);

CREATE TABLE public.workspaces (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  key character varying(120) NOT NULL,
  name character varying(255) NOT NULL,
  description text,
  is_default boolean DEFAULT false NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now()
);


ALTER TABLE flow_orchestrator.flow_instances ADD CONSTRAINT chk_instance_status CHECK (status::text = ANY (ARRAY['ACTIVE'::character varying::text, 'COMPLETED'::character varying::text, 'CANCELED'::character varying::text]));
ALTER TABLE flow_orchestrator.flow_instances ADD CONSTRAINT flow_instances_pkey PRIMARY KEY (id);
ALTER TABLE flow_orchestrator.flow_specs ADD CONSTRAINT chk_spec_status CHECK (status::text = ANY (ARRAY['DRAFT'::character varying::text, 'PUBLISHED'::character varying::text, 'ARCHIVED'::character varying::text]));
ALTER TABLE flow_orchestrator.flow_specs ADD CONSTRAINT flow_specs_key_version_key UNIQUE (key, version);
ALTER TABLE flow_orchestrator.flow_specs ADD CONSTRAINT flow_specs_pkey PRIMARY KEY (id);
ALTER TABLE flow_orchestrator.hook_executions ADD CONSTRAINT chk_hook_status CHECK (status::text = ANY (ARRAY['PENDING'::character varying::text, 'OK'::character varying::text, 'FAILED'::character varying::text]));
ALTER TABLE flow_orchestrator.hook_executions ADD CONSTRAINT chk_hook_type CHECK (hook_type::text = ANY (ARRAY['WEBHOOK'::character varying::text, 'INTERNAL'::character varying::text]));
ALTER TABLE flow_orchestrator.hook_executions ADD CONSTRAINT hook_executions_pkey PRIMARY KEY (id);
ALTER TABLE flow_orchestrator.outbox_events ADD CONSTRAINT chk_outbox_status CHECK (status::text = ANY (ARRAY['PENDING'::character varying::text, 'SENT'::character varying::text, 'FAILED'::character varying::text]));
ALTER TABLE flow_orchestrator.outbox_events ADD CONSTRAINT outbox_events_pkey PRIMARY KEY (id);
ALTER TABLE flow_orchestrator.rule_specs ADD CONSTRAINT chk_rule_spec_status CHECK (status::text = ANY (ARRAY['DRAFT'::character varying::text, 'PUBLISHED'::character varying::text, 'ARCHIVED'::character varying::text]));
ALTER TABLE flow_orchestrator.rule_specs ADD CONSTRAINT rule_specs_key_version_key UNIQUE (key, version);
ALTER TABLE flow_orchestrator.rule_specs ADD CONSTRAINT rule_specs_pkey PRIMARY KEY (id);
ALTER TABLE flow_orchestrator.state_history ADD CONSTRAINT state_history_pkey PRIMARY KEY (id);
ALTER TABLE flow_orchestrator.task_instances ADD CONSTRAINT chk_task_status CHECK (status::text = ANY (ARRAY['OPEN'::character varying::text, 'DONE'::character varying::text, 'CANCELED'::character varying::text]));
ALTER TABLE flow_orchestrator.task_instances ADD CONSTRAINT task_instances_pkey PRIMARY KEY (id);
ALTER TABLE public.domains ADD CONSTRAINT domains_pkey PRIMARY KEY (id);
ALTER TABLE public.flow_instance_history ADD CONSTRAINT flow_instance_history_pkey PRIMARY KEY (id);
ALTER TABLE public.flow_instances ADD CONSTRAINT flow_instances_pkey PRIMARY KEY (id);
ALTER TABLE public.flow_specs ADD CONSTRAINT flow_specs_pkey PRIMARY KEY (id);
ALTER TABLE public.flow_specs ADD CONSTRAINT flow_specs_workspace_key_version_key UNIQUE (workspace_id, key, version);
ALTER TABLE public.form_specs ADD CONSTRAINT form_specs_pkey PRIMARY KEY (id);
ALTER TABLE public.form_specs ADD CONSTRAINT form_specs_workspace_key_version_key UNIQUE (workspace_id, key, version);
ALTER TABLE public.rule_specs ADD CONSTRAINT rule_specs_pkey PRIMARY KEY (id);
ALTER TABLE public.rule_specs ADD CONSTRAINT rule_specs_workspace_key_version_key UNIQUE (workspace_id, key, version);
ALTER TABLE public.state_history ADD CONSTRAINT state_history_pkey PRIMARY KEY (id);
ALTER TABLE public.task_instances ADD CONSTRAINT task_instances_instance_id_node_id_key UNIQUE (instance_id, node_id);
ALTER TABLE public.task_instances ADD CONSTRAINT task_instances_pkey PRIMARY KEY (id);
ALTER TABLE public.task_specs ADD CONSTRAINT task_specs_pkey PRIMARY KEY (id);
ALTER TABLE public.task_specs ADD CONSTRAINT task_specs_workspace_key_version_key UNIQUE (workspace_id, key, version);
ALTER TABLE public.workspaces ADD CONSTRAINT workspaces_key_key UNIQUE (key);
ALTER TABLE public.workspaces ADD CONSTRAINT workspaces_pkey PRIMARY KEY (id);

CREATE INDEX idx_domains_workspace_id ON public.domains USING btree (workspace_id);
CREATE INDEX idx_flow_instance_history_instance ON public.flow_instance_history USING btree (instance_id);
CREATE INDEX idx_flow_instances_context ON flow_orchestrator.flow_instances USING gin (runtime_context);
CREATE INDEX idx_flow_instances_district ON flow_orchestrator.flow_instances USING btree (district_id);
CREATE INDEX idx_flow_instances_flow_key ON flow_orchestrator.flow_instances USING btree (flow_key, flow_version);
CREATE INDEX idx_flow_instances_flow_key ON public.flow_instances USING btree (flow_key);
CREATE INDEX idx_flow_instances_org ON flow_orchestrator.flow_instances USING btree (org_id);
CREATE INDEX idx_flow_instances_org ON public.flow_instances USING btree (org_id, region_id, district_id);
CREATE INDEX idx_flow_instances_region ON flow_orchestrator.flow_instances USING btree (region_id);
CREATE INDEX idx_flow_instances_state ON flow_orchestrator.flow_instances USING btree (current_state);
CREATE INDEX idx_flow_instances_status ON flow_orchestrator.flow_instances USING btree (status);
CREATE INDEX idx_flow_instances_status ON public.flow_instances USING btree (status);
CREATE INDEX idx_flow_instances_subject ON flow_orchestrator.flow_instances USING btree (subject_type, subject_id);
CREATE INDEX idx_flow_instances_subject ON public.flow_instances USING btree (subject_type, subject_id);
CREATE INDEX idx_flow_instances_workspace_id ON public.flow_instances USING btree (workspace_id);
CREATE INDEX idx_flow_instances_ws_flow_subject ON public.flow_instances USING btree (workspace_id, flow_key, subject_type, subject_id);
CREATE INDEX idx_flow_specs_domain ON public.flow_specs USING btree (domain);
CREATE INDEX idx_flow_specs_key ON flow_orchestrator.flow_specs USING btree (key);
CREATE INDEX idx_flow_specs_key ON public.flow_specs USING btree (key);
CREATE INDEX idx_flow_specs_key_version ON flow_orchestrator.flow_specs USING btree (key, version DESC);
CREATE INDEX idx_flow_specs_status ON flow_orchestrator.flow_specs USING btree (status);
CREATE INDEX idx_flow_specs_status ON public.flow_specs USING btree (status);
CREATE INDEX idx_flow_specs_workspace_id ON public.flow_specs USING btree (workspace_id);
CREATE INDEX idx_form_specs_domain ON public.form_specs USING btree (domain);
CREATE INDEX idx_form_specs_key ON public.form_specs USING btree (key);
CREATE INDEX idx_form_specs_workspace_id ON public.form_specs USING btree (workspace_id);
CREATE INDEX idx_hook_executions_executed ON flow_orchestrator.hook_executions USING btree (executed_at DESC);
CREATE INDEX idx_hook_executions_instance ON flow_orchestrator.hook_executions USING btree (instance_id);
CREATE INDEX idx_hook_executions_status ON flow_orchestrator.hook_executions USING btree (status);
CREATE INDEX idx_outbox_created ON flow_orchestrator.outbox_events USING btree (created_at);
CREATE INDEX idx_outbox_pending ON flow_orchestrator.outbox_events USING btree (status, created_at) WHERE ((status)::text = 'PENDING'::text);
CREATE INDEX idx_outbox_status ON flow_orchestrator.outbox_events USING btree (status);
CREATE INDEX idx_rule_specs_domain ON public.rule_specs USING btree (domain);
CREATE INDEX idx_rule_specs_key ON flow_orchestrator.rule_specs USING btree (key);
CREATE INDEX idx_rule_specs_key ON public.rule_specs USING btree (key);
CREATE INDEX idx_rule_specs_status ON flow_orchestrator.rule_specs USING btree (status);
CREATE INDEX idx_rule_specs_workspace_id ON public.rule_specs USING btree (workspace_id);
CREATE INDEX idx_state_history_changed ON flow_orchestrator.state_history USING btree (changed_at DESC);
CREATE INDEX idx_state_history_instance ON flow_orchestrator.state_history USING btree (instance_id);
CREATE INDEX idx_task_instances_due ON flow_orchestrator.task_instances USING btree (due_at) WHERE ((status)::text = 'OPEN'::text);
CREATE INDEX idx_task_instances_instance ON flow_orchestrator.task_instances USING btree (instance_id);
CREATE INDEX idx_task_instances_instance ON public.task_instances USING btree (instance_id);
CREATE INDEX idx_task_instances_parallel ON flow_orchestrator.task_instances USING btree (instance_id, parallel_group_id);
CREATE INDEX idx_task_instances_role ON flow_orchestrator.task_instances USING btree (assigned_role);
CREATE INDEX idx_task_instances_role ON public.task_instances USING btree (assigned_role, status);
CREATE INDEX idx_task_instances_status ON flow_orchestrator.task_instances USING btree (status);
CREATE INDEX idx_task_instances_status ON public.task_instances USING btree (status);
CREATE INDEX idx_task_instances_user ON flow_orchestrator.task_instances USING btree (assigned_user_id);
CREATE INDEX idx_task_specs_domain ON public.task_specs USING btree (domain);
CREATE INDEX idx_task_specs_key ON public.task_specs USING btree (key);
CREATE INDEX idx_task_specs_type ON public.task_specs USING btree (task_type);
CREATE INDEX idx_task_specs_workspace_id ON public.task_specs USING btree (workspace_id);
CREATE UNIQUE INDEX flow_specs_key_version_seed_ux ON public.flow_specs USING btree (key, version);
CREATE UNIQUE INDEX form_specs_key_version_seed_ux ON public.form_specs USING btree (key, version);
CREATE UNIQUE INDEX rule_specs_key_version_seed_ux ON public.rule_specs USING btree (key, version);
CREATE UNIQUE INDEX task_specs_key_version_seed_ux ON public.task_specs USING btree (key, version);

ALTER TABLE flow_orchestrator.hook_executions ADD CONSTRAINT hook_executions_instance_id_fkey FOREIGN KEY (instance_id) REFERENCES flow_orchestrator.flow_instances(id) ON DELETE CASCADE;
ALTER TABLE flow_orchestrator.state_history ADD CONSTRAINT state_history_instance_id_fkey FOREIGN KEY (instance_id) REFERENCES flow_orchestrator.flow_instances(id) ON DELETE CASCADE;
ALTER TABLE flow_orchestrator.task_instances ADD CONSTRAINT task_instances_instance_id_fkey FOREIGN KEY (instance_id) REFERENCES flow_orchestrator.flow_instances(id) ON DELETE CASCADE;
ALTER TABLE public.flow_instance_history ADD CONSTRAINT flow_instance_history_instance_id_fkey FOREIGN KEY (instance_id) REFERENCES public.flow_instances(id) ON DELETE CASCADE;
ALTER TABLE public.flow_instances ADD CONSTRAINT flow_instances_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id);
ALTER TABLE public.state_history ADD CONSTRAINT state_history_instance_id_fkey FOREIGN KEY (instance_id) REFERENCES public.flow_instances(id) ON DELETE CASCADE;
ALTER TABLE public.task_instances ADD CONSTRAINT task_instances_instance_id_fkey FOREIGN KEY (instance_id) REFERENCES public.flow_instances(id) ON DELETE CASCADE;

CREATE TRIGGER trg_flow_instances_updated BEFORE UPDATE ON flow_orchestrator.flow_instances FOR EACH ROW EXECUTE FUNCTION flow_orchestrator.update_updated_at();
CREATE TRIGGER trg_flow_specs_updated BEFORE UPDATE ON flow_orchestrator.flow_specs FOR EACH ROW EXECUTE FUNCTION flow_orchestrator.update_updated_at();
CREATE TRIGGER trg_rule_specs_updated BEFORE UPDATE ON flow_orchestrator.rule_specs FOR EACH ROW EXECUTE FUNCTION flow_orchestrator.update_updated_at();
CREATE TRIGGER trg_task_instances_updated BEFORE UPDATE ON flow_orchestrator.task_instances FOR EACH ROW EXECUTE FUNCTION flow_orchestrator.update_updated_at();

SELECT pg_catalog.set_config('search_path', 'public', false);
