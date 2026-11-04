-- Upsert current canonical flow/form specs for:
-- 1) کلاس‌بندی هنرجویان
-- 2) تخصیص نیروی اداری دوره
--
-- این فایل wrapper است تا هر دو فرایند با یک اجرا روی flow_orchestrator seed شوند.

\ir ../seed-workflow-internship-classification.sql
\ir ../seed-workflow-internship-staff-assignment.sql
