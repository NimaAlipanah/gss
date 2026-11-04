-- Detach mirror when flow_instance_id points to a CANCELLED/COMPLETED runtime row.
-- 1) In flow_orchestrator:
--    SELECT id, status FROM flow_instances
--    WHERE flow_key = 'internship.location.registration.v1' AND UPPER(status) <> 'ACTIVE';
-- 2) Run on internship DB (replace :instance_id):
--
-- UPDATE internship.location_registrations
-- SET flow_instance_id = NULL, current_node = NULL, updated_at = NOW()
-- WHERE flow_instance_id = ':instance_id';

BEGIN;

UPDATE internship.location_registrations
SET
  flow_instance_id = NULL,
  current_node = NULL,
  updated_at = NOW()
WHERE flow_instance_id = '6dff4282-8b1e-4243-9bcd-04dd0395d85b';

COMMIT;
