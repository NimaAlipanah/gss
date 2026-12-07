-- wave-4b B-49 probes: create DRAFT owned by A-uuid, plus B-uuid user row
INSERT INTO kms.users (id) VALUES ('44444444-aaaa-bbbb-cccc-000000000002') ON CONFLICT (id) DO NOTHING;
INSERT INTO kms.knowledge (id, title, body, status, version, created_by, organ_path)
VALUES ('44444444-aaaa-bbbb-cccc-000000000001', 'QA wave-4b B-49 DRAFT', 'x', 'DRAFT', 1, '33333333-aaaa-bbbb-cccc-000000000001', 'IR2O2')
ON CONFLICT (id) DO UPDATE SET status='DRAFT', updated_at=now();
SELECT id, status, created_by FROM kms.knowledge WHERE id='44444444-aaaa-bbbb-cccc-000000000001';
