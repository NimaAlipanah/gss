-- انتقال جداول Prisma استعلامات حقوقی از public به اسکیمای lims
-- اجرا روی دیتابیس محصول:
--   psql -d campaign_lims -f databases/assessment/04-legal-inquiry/migration/lims.move-tables-to-lims-schema.20261116142500.sql
--
-- Idempotent: هر جدول/enum فقط وقتی جابه‌جا می‌شود که هنوز در public باشد.
-- جدول _prisma_migrations عمداً در public می‌ماند (ابزار migration آن را مدیریت می‌کند).
-- پیش‌نیاز runtime سرویس: DATABASE_URL باید ?schema=lims داشته باشد.

CREATE SCHEMA IF NOT EXISTS lims;

-- ── enum types (اگر در public مانده‌اند) ──
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'Role','DataScope','InquiryStatus','ApplicantType','InquirySource',
    'ResponseApproval','CommentType','CommentStatus','AttachmentOwner',
    'ScanStatus','NotifyChannel','NotifyStatus','PargarDirection','PargarStatus'
  ] LOOP
    IF EXISTS (SELECT 1 FROM pg_type ty JOIN pg_namespace ns ON ns.oid = ty.typnamespace
               WHERE ty.typname = t AND ns.nspname = 'public')
       AND NOT EXISTS (SELECT 1 FROM pg_type ty JOIN pg_namespace ns ON ns.oid = ty.typnamespace
               WHERE ty.typname = t AND ns.nspname = 'lims') THEN
      EXECUTE format('ALTER TYPE public.%I SET SCHEMA lims', t);
    END IF;
  END LOOP;
END $$;

-- ── جداول (اگر در public مانده‌اند) ──
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'users','sessions','categories','inquiries','response_versions','decisions',
    'attachments','comments','ratings','audit_logs','workflow_logs','notifications',
    'pargar_messages','sla_timers','settings','idempotency_keys','captchas',
    'error_logs','counters'
  ] LOOP
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = t)
       AND NOT EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'lims' AND tablename = t) THEN
      EXECUTE format('ALTER TABLE public.%I SET SCHEMA lims', t);
    END IF;
  END LOOP;
END $$;
