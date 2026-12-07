INSERT INTO kms.users (id) VALUES ('11111111-aaaa-bbbb-cccc-000000000001') ON CONFLICT (id) DO NOTHING;
INSERT INTO kms.knowledge (id, title, body, status, version, created_by, organ_path)
VALUES (
  '22222222-aaaa-bbbb-cccc-000000000001',
  'QA E2E re-run B-44 (S-02/S-07)',
  'Synthetic knowledge row for live workflow E2E after B-44 env fix.',
  'DRAFT', 1,
  '11111111-aaaa-bbbb-cccc-000000000001',
  'IR2O2'
) ON CONFLICT (id) DO UPDATE SET status='DRAFT', updated_at=now();
SELECT id, title, status, flow_key, flow_instance_id FROM kms.knowledge WHERE id='22222222-aaaa-bbbb-cccc-000000000001';
