-- =============================================================================
-- Create script دیتابیس مرتبط با mf-workflow-studio (فرض: محیط خام)
-- دیتابیس: flow_orchestrator | اسکیما: public (پیش‌فرض)
-- =============================================================================
--
-- اجرا روی سرور (یک بار، از صفر):
--   psql -U postgres -d postgres -f frontends/mf-workflow-studio/database-create.sql
--
-- پیش‌نیاز:
--   - PostgreSQL 11+
--   - PostgreSQL 13+ برای gen_random_uuid()؛ در نسخه قدیمی‌تر قبل از اجرا:
--     CREATE EXTENSION IF NOT EXISTS "uuid-ossp"; و جایگزینی gen_random_uuid با uuid_generate_v4
--   - کاربر اجراکننده باید حق CREATE DATABASE داشته باشد (postgres یا نقش با CREATEDB)
--
-- اگر سرویس‌های flow با کاربری غیر از postgres وصل می‌شوند، پس از اجرا:
--   GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO your_app_user;
--   GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA public TO your_app_user;
--
-- اگر دیتابیس از قبل وجود داشت، خطای already exists را نادیده بگیرید یا CREATE DATABASE را کامنت کنید.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- ۰. ساخت دیتابیس و اتصال
-- -----------------------------------------------------------------------------
CREATE DATABASE flow_orchestrator
  WITH OWNER = postgres
       ENCODING = 'UTF8'
       TEMPLATE = template0;

\c flow_orchestrator

-- جلوگیری از NOTICE برای دستورات IF NOT EXISTS / DROP IF EXISTS
SET client_min_messages TO WARNING;

-- -----------------------------------------------------------------------------
-- ۱. جداول (اسکیمای public)
-- -----------------------------------------------------------------------------

-- ============================================================
-- DOMAINS: دامنه‌های کسب‌وکار (مراکز آزمون، ...)
-- ============================================================
CREATE TABLE IF NOT EXISTS domains (
    id VARCHAR(100) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    basename VARCHAR(100) NOT NULL,
    config JSONB NOT NULL DEFAULT '{}',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- ============================================================
-- FLOW SPECS: تعریف فلوها با نودها
-- ============================================================
CREATE TABLE IF NOT EXISTS flow_specs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key VARCHAR(255) NOT NULL,
    version INT NOT NULL DEFAULT 1,
    status VARCHAR(50) NOT NULL DEFAULT 'DRAFT',
    name VARCHAR(255),
    description TEXT,
    spec JSONB NOT NULL,
    created_by VARCHAR(255),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    domain VARCHAR(100),
    UNIQUE(key, version)
);

-- ============================================================
-- RULE SPECS: تعریف قوانین مستقل
-- ============================================================
CREATE TABLE IF NOT EXISTS rule_specs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key VARCHAR(255) NOT NULL,
    version INT NOT NULL DEFAULT 1,
    status VARCHAR(50) NOT NULL DEFAULT 'DRAFT',
    name VARCHAR(255),
    description TEXT,
    spec JSONB NOT NULL,
    created_by VARCHAR(255),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    domain VARCHAR(100),
    UNIQUE(key, version)
);

-- ============================================================
-- FORM SPECS: تعریف فرم‌ها (form builder)
-- ============================================================
CREATE TABLE IF NOT EXISTS form_specs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key VARCHAR(255) NOT NULL,
    version INT NOT NULL DEFAULT 1,
    status VARCHAR(50) NOT NULL DEFAULT 'DRAFT',
    name VARCHAR(255),
    description TEXT,
    spec JSONB NOT NULL,
    created_by VARCHAR(255),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    domain VARCHAR(100),
    UNIQUE(key, version)
);

-- ============================================================
-- TASK SPECS: تعریف تسک‌ها (قالب نودها)
-- ============================================================
CREATE TABLE IF NOT EXISTS task_specs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key VARCHAR(255) NOT NULL,
    version INT NOT NULL DEFAULT 1,
    status VARCHAR(50) NOT NULL DEFAULT 'DRAFT',
    name VARCHAR(255),
    description TEXT,
    task_type VARCHAR(50) NOT NULL,
    spec JSONB NOT NULL DEFAULT '{}',
    created_by VARCHAR(255),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    domain VARCHAR(100),
    UNIQUE(key, version)
);

-- ============================================================
-- FLOW INSTANCES: فرایندهای در حال اجرا
-- ============================================================
CREATE TABLE IF NOT EXISTS flow_instances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    flow_key VARCHAR(255) NOT NULL,
    flow_version INT NOT NULL,
    subject_type VARCHAR(255) NOT NULL,
    subject_id VARCHAR(255) NOT NULL,
    current_node VARCHAR(255) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE',
    org_path TEXT[],
    org_id VARCHAR(255),
    region_id VARCHAR(255),
    district_id VARCHAR(255),
    runtime_context JSONB DEFAULT '{}',
    form_data JSONB DEFAULT '{}',
    created_by VARCHAR(255),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- ============================================================
-- TASK INSTANCES: وظایف (هر نود در حال اجرا)
-- ============================================================
CREATE TABLE IF NOT EXISTS task_instances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    instance_id UUID NOT NULL REFERENCES flow_instances(id) ON DELETE CASCADE,
    node_id VARCHAR(255) NOT NULL,
    task_key VARCHAR(255),
    assigned_role VARCHAR(255),
    assigned_user_id VARCHAR(255),
    status VARCHAR(50) NOT NULL DEFAULT 'OPEN',
    input_data JSONB DEFAULT '{}',
    output_data JSONB DEFAULT '{}',
    decision VARCHAR(100),
    comment TEXT,
    due_at TIMESTAMP,
    started_at TIMESTAMP,
    completed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(instance_id, node_id)
);

-- ============================================================
-- FLOW INSTANCE HISTORY: تاریخچه تغییرات فرایند
-- ============================================================
CREATE TABLE IF NOT EXISTS flow_instance_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    instance_id UUID NOT NULL REFERENCES flow_instances(id) ON DELETE CASCADE,
    from_node VARCHAR(255),
    to_node VARCHAR(255),
    action VARCHAR(255),
    actor_id VARCHAR(255),
    actor_role VARCHAR(255),
    data JSONB,
    created_at TIMESTAMP DEFAULT NOW()
);

-- ============================================================
-- STATE HISTORY: تاریخچه تغییرات (legacy - برای سازگاری)
-- ============================================================
CREATE TABLE IF NOT EXISTS state_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    instance_id UUID NOT NULL REFERENCES flow_instances(id) ON DELETE CASCADE,
    from_node VARCHAR(255),
    to_node VARCHAR(255) NOT NULL,
    action VARCHAR(255),
    actor_user_id VARCHAR(255),
    actor_role VARCHAR(255),
    meta JSONB,
    changed_at TIMESTAMP DEFAULT NOW()
);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_flow_specs_key ON flow_specs(key);
CREATE INDEX IF NOT EXISTS idx_flow_specs_status ON flow_specs(status);
CREATE INDEX IF NOT EXISTS idx_rule_specs_key ON rule_specs(key);
CREATE INDEX IF NOT EXISTS idx_form_specs_key ON form_specs(key);
CREATE INDEX IF NOT EXISTS idx_task_specs_key ON task_specs(key);
CREATE INDEX IF NOT EXISTS idx_task_specs_type ON task_specs(task_type);
CREATE INDEX IF NOT EXISTS idx_flow_instances_flow_key ON flow_instances(flow_key);
CREATE INDEX IF NOT EXISTS idx_flow_instances_subject ON flow_instances(subject_type, subject_id);
CREATE INDEX IF NOT EXISTS idx_flow_instances_status ON flow_instances(status);
CREATE INDEX IF NOT EXISTS idx_task_instances_instance ON task_instances(instance_id);
CREATE INDEX IF NOT EXISTS idx_task_instances_role ON task_instances(assigned_role, status);
CREATE INDEX IF NOT EXISTS idx_task_instances_status ON task_instances(status);
CREATE INDEX IF NOT EXISTS idx_flow_instance_history_instance ON flow_instance_history(instance_id);
CREATE INDEX IF NOT EXISTS idx_flow_instances_org ON flow_instances(org_id, region_id, district_id);
