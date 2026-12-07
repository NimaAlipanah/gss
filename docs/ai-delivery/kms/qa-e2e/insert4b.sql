-- wave-4b fresh E2E seed (idempotent)
INSERT INTO kms.users (id) VALUES ('33333333-aaaa-bbbb-cccc-000000000001') ON CONFLICT (id) DO NOTHING;
INSERT INTO kms.knowledge (id, title, body, status, version, created_by, organ_path)
VALUES (
  '33333333-aaaa-bbbb-cccc-000000000001',
  'QA wave-4b fresh E2E (S-02/S-07)',
  'Synthetic knowledge row for wave-4b live workflow E2E.',
  'DRAFT', 1,
  '33333333-aaaa-bbbb-cccc-000000000001',
  'IR2O2'
) ON CONFLICT (id) DO UPDATE SET status='DRAFT', updated_at=now();
SELECT id, title, status, flow_key, flow_instance_id FROM kms.knowledge WHERE id='33333333-aaaa-bbbb-cccc-000000000001';
