-- Patch: فقط متن meta.courseModel.derivedRouting["summer + outside_school"]
-- روی فلو internship.request.approval.v1 (idempotent)
-- Target DB: flow_orchestrator / جدول flow_specs
-- منبع: specs/medu-apps/education/internship/runtime/flow-specs/internship.request.approval.v1.json

UPDATE flow_specs
SET
  spec = jsonb_set(
    spec,
    ARRAY['meta', 'courseModel', 'derivedRouting', 'summer + outside_school'],
    to_jsonb('courseRoute=no_permit → بدون کارتابل کارشناسی؛ صدور مستقیم و نهایی‌سازی مجوز'::text),
    true
  ),
  updated_at = NOW()
WHERE key = 'internship.request.approval.v1'
  AND status = 'PUBLISHED'
  AND (
    spec #>> ARRAY['meta', 'courseModel', 'derivedRouting', 'summer + outside_school']
    IS DISTINCT FROM 'courseRoute=no_permit → بدون کارتابل کارشناسی؛ صدور مستقیم و نهایی‌سازی مجوز'
  );
