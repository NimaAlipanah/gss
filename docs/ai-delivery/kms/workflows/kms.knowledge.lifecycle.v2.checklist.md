# Checklist — `kms.knowledge.lifecycle.v2`

## Nodes / forms

| Node | formKey | Role |
|---|---|---|
| st.draft | kms.f01.submit.form.v2 | author |
| st.pending_branch | kms.f02.branch.form.v2 | kms_team_member |
| st.under_review.seat | kms.f03.review.form.v2 | expert |
| st.returned | kms.author.correction.form.v2 | author |
| st.re_review | kms.f03.review.form.v2 | expert (returner) |
| st.pending_merge | kms.merge.apply.form.v2 | knowledge_manager |
| st.reviewing | kms.f07.lifecycle.form.v2 | knowledge_manager |
| st.km_expert_limit_queue | kms.km.expert-limit.form.v2 | knowledge_manager |
| st.km_rereview_queue | kms.km.expert-limit.form.v2 | knowledge_manager |
| st.km_deadline_queue | kms.km.deadline.form.v2 | knowledge_manager |

## task.send URLs

See `runtime-contract.md`. Every send uses `x-internal-secret: ${FLOW_RUNTIME_INTERNAL_SECRET}` and `continueOnError: false` (fail-closed).

## Seed

```bash
# campaign local:
Get-Content -Raw databases/assessment/05-kms/flow-data/seed-workflow-kms-v2-runtime-contract.sql |
  docker exec -i integrated-system-campaign-second-postgres-1 `
  psql -U campaign_app -d campaign_flow_orchestrator -v ON_ERROR_STOP=1
# apply twice for idempotency
```

Expect: domain `kms`, workspace `ministry-of-education`, flow `kms.knowledge.lifecycle.v2` `PUBLISHED`, forms v2 `PUBLISHED`, `expertCountSeedN=5`. Legacy linear keys remain `PUBLISHED` until backend cutover.

## Monitor

1. Start: `POST /api/v1/flow-runtime/business/flows/kms.knowledge.lifecycle.v2/start` + `X-Workspace-Id`.
2. Flow Monitor `:4023` — `GET /api/v1/flow-monitor/instances?flowKey=kms.knowledge.lifecycle.v2`.

### Evidence (2026-12-02)

- Seed applied **twice** on `campaign_flow_orchestrator` — idempotent OK.
- Instance `6bd8f20f-e273-49b8-b5fb-7260e7641795` · `ACTIVE` · `current_node=st.draft` · visible in Flow Monitor.

## Verification gates

- [x] Transition table covers 17 statuses + REPLACE + MANUAL_ASSIGN_ONE
- [x] formKey cross-refs in flow (0 missing)
- [x] Seed applied twice on flow_orchestrator
- [x] Monitor instance evidence
- [x] Backend Path A callbacks mounted (`round-entered` … `sla-event`) + dual-engine block tests
- [ ] Live E2E: product SUBMIT → DB `flow_instance_id` matches new Monitor instance (needs running 05-kms + Gateway headers)
