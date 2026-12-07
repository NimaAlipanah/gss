SELECT id, status, flow_key, flow_instance_id FROM kms.knowledge WHERE id='22222222-aaaa-bbbb-cccc-000000000001';
SELECT id, knowledge_id, status, seat_index, expert_id FROM kms.review_assignments WHERE knowledge_id='22222222-aaaa-bbbb-cccc-000000000001' ORDER BY seat_index;
