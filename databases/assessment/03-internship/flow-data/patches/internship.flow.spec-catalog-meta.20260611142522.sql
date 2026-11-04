-- Patch meta catalog fields on published internship permit flow (idempotent).
-- Run against flow_orchestrator after deploying internship flowSpecCatalog.
-- Alternative: node databases/_seed-internship-workflow-from-specs.mjs

UPDATE flow_specs
SET spec = jsonb_set(
  jsonb_set(
    jsonb_set(
      jsonb_set(
        spec,
        '{meta,iamRoleBindings}',
        '{
          "apps.internship.roles.region-expert": "REGION_EXPERT",
          "apps.internship.roles.province-expert": "PROVINCE_EXPERT",
          "apps.internship.roles.hq": "HQ_EXPERT"
        }'::jsonb,
        true
      ),
      '{meta,kartablLegacyKeys}',
      '{
        "region_review": "region",
        "province_review": "province",
        "hq_expert_review": "hq"
      }'::jsonb,
      true
    ),
    '{meta,reviewPolicyKeys}',
    '{
      "region_review": "regionReview",
      "province_review": "provinceReview",
      "hq_expert_review": "hqReview"
    }'::jsonb,
    true
  ),
  '{meta,kartablModuleIds}',
  '{
    "region": "timing_kartabl",
    "province": "timing_kartabl_province",
    "hq": "timing_kartabl_hq"
  }'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'internship.request.approval.v1'
  AND status = 'PUBLISHED'
  AND (
    spec #>> '{meta,iamRoleBindings,apps.internship.roles.region-expert}' IS DISTINCT FROM 'REGION_EXPERT'
    OR spec #>> '{meta,kartablLegacyKeys,region_review}' IS DISTINCT FROM 'region'
  );
