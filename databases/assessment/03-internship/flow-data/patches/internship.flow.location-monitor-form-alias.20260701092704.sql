-- Flow monitor (04-mf-flow-monitor) loads form spec via formSpecsApi.getByKey(flow_key).
-- Location flow_key ≠ form_key — without this alias the monitor shows «مشخصات فرم در دسترس نیست».
-- Product-only fix; no changes to frontends/general.
-- Idempotent. Run on flow_orchestrator after internship location form seed.

BEGIN;

DELETE FROM form_specs
WHERE key = 'internship.location.registration.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT
  gen_random_uuid(),
  'internship.location.registration.v1',
  1,
  'PUBLISHED',
  fs.name,
  COALESCE(fs.description, '') || ' (alias: flow-monitor reads form by flow_key)',
  fs.domain,
  fs.spec,
  'seed:internship-location-flow-monitor-alias',
  NOW(),
  NOW(),
  fs.workspace_id
FROM form_specs fs
WHERE fs.key = 'internship.location.registration.form.v1'
  AND fs.status = 'PUBLISHED'
  AND fs.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
ORDER BY fs.version DESC
LIMIT 1;

COMMIT;

-- Verify:
-- SELECT key, status, name FROM form_specs WHERE key = 'internship.location.registration.v1';
