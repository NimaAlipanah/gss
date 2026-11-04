-- Repair: flow_instances stuck on deleted flow_spec versions after internship location v5 seed.
-- Symptom: flow-monitor shows empty history/tasks; current_node stuck at route_entry_actor.
-- Idempotent: safe to re-run.

BEGIN;

UPDATE flow_instances fi
SET
  flow_version = fs.version,
  updated_at = NOW()
FROM flow_specs fs
WHERE fs.key = 'internship.location.registration.v1'
  AND fs.status = 'PUBLISHED'
  AND fi.flow_key = fs.key
  AND fi.flow_version IS DISTINCT FROM fs.version;

COMMIT;

-- Verify:
-- SELECT id, flow_key, flow_version, current_node, status
-- FROM flow_instances
-- WHERE flow_key = 'internship.location.registration.v1';

-- Verify:
-- SELECT id, flow_key, flow_version, current_node, status
-- FROM flow_instances
-- WHERE flow_key = 'internship.location.registration.v1';
