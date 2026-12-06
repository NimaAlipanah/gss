# Runtime contract — KMS Path A (MVP-W1)

> Hand-off for `gss-backend`. Workflow owns specs/seed; product routes are **not** implemented here.  
> Workspace: `ministry-of-education` · Domain: `kms` · Primary flowKey: `kms.knowledge.lifecycle.v2`

## Client → Flow Runtime

| Item | Value |
|---|---|
| Base | `FLOW_RUNTIME_URL` → `/api/v1/flow-runtime/business` |
| Headers | Gateway identity + **`X-Workspace-Id`** (workspace owning PUBLISHED specs) |
| businessKey | `knowledge_id` (UUID) — stable; Monitor-findable |
| idempotency_key | per Start / per callback side-effect |
| Flow start | After product API intent (auth+ACL+validate); Runtime down ⇒ HTTP 5xx — never treat SUBMIT as success |

Path A sequence: intent API → Start Runtime → callback persists mirror → Reconcile on mismatch.

## Env

| Var | Where |
|---|---|
| `FLOW_RUNTIME_INTERNAL_SECRET` | flow-runtime **and** `05-kms` (identical) |
| `FLOW_RUNTIME_URL` | `05-kms` client |
| `KMS_FLOW_ENGINE` | `v2` (default, new cases) · `v1` only for legacy instances already on v1 |
| `KMS_FLOW_WORKSPACE_ID` | **workspace UUID** owning PUBLISHED specs (key `ministry-of-education`; campaign example `cb6aa868-3e9b-4484-bb66-888e954a1e0e`) — Runtime rejects non-UUID keys |
| `KMS_REQUIRE_FLOW_CALLBACK_SECRET=1` | strict: empty secret ⇒ 403 (also honors `INTERNSHIP_REQUIRE_FLOW_CALLBACK_SECRET`) |

**Dual-engine hard rule:** same `knowledge_id` never decided by both v1 and v2. Row with `flow_key=kms.knowledge.lifecycle.v2` blocks v1 paths.

## task.send callback URLs

Mount **before** session auth. Per-route: verify `x-internal-secret` **and** DB business gate. Idempotent. Fail-closed. Client never sets `status`.

### Existing (ARCHITECTURE)

| URL | When |
|---|---|
| `POST /api/v1/kms/internal/flow/knowledge-submitted` | SUBMIT / SAVE_DRAFT / RESUBMIT |
| `POST /api/v1/kms/internal/flow/branch-decided` | APPROVE_BRANCH / REJECT_BRANCH |
| `POST /api/v1/kms/internal/flow/review-decided` | expert / returner decisions |
| `POST /api/v1/kms/internal/flow/lifecycle-transition` | EXPIRING / REVIEWING / EXTEND / ARCHIVE / **REPLACE** |
| `POST /api/v1/kms/internal/flow/content-report-decided` | BLOCKED / AUTO_BLOCKED_REPORTS |
| `POST /api/v1/kms/internal/flow/comment-moderated` | moderation (sibling flow) |
| `POST /api/v1/kms/internal/flow/training-doc-status` | training docs (sibling flow) |

### New Path-A (backend must add; openapi later)

| URL | When |
|---|---|
| `POST /api/v1/kms/internal/flow/round-entered` | enter UNDER_REVIEW or RE_REVIEW — snapshot Settings, spawn seats (N seed=5) |
| `POST /api/v1/kms/internal/flow/publish-applied` | all N APPROVE + median → PUBLISHED |
| `POST /api/v1/kms/internal/flow/merge-applied` | APPLY_MERGE → MERGED |
| `POST /api/v1/kms/internal/flow/expert-replaced` | SLA_EXPIRE replace seat (counter++) |
| `POST /api/v1/kms/internal/flow/km-queue-opened` | limit reached or RE_REVIEW stuck — set ops reason; cancel timers |
| `POST /api/v1/kms/internal/flow/km-expert-limit-decided` | MANUAL_ASSIGN_ONE / HOLD |
| `POST /api/v1/kms/internal/flow/correction-deadline` | JOB-03 → RETURN_DEADLINE_EXPIRED |
| `POST /api/v1/kms/internal/flow/majority-resolved` | majority / auto-reject / KM force |
| `POST /api/v1/kms/internal/flow/sla-event` | Job emits SLA_WARN_1 / SLA_WARN_2 / SLA_EXPIRE — **no direct status mutate** |

## SLA event payload (§۳.۱)

```json
{
  "knowledge_id": "uuid",
  "assignment_id": "uuid",
  "expert_id": "uuid",
  "event_type": "SLA_WARN_1 | SLA_WARN_2 | SLA_EXPIRE",
  "due_at": "ISO-8601",
  "replacement_count": 0,
  "idempotency_key": "string",
  "round_snapshot_id": "uuid"
}
```

Runtime applies only if assignment still `ACTIVE` and not already expired/cancelled. Domain SLA only on `UNDER_REVIEW` + `RE_REVIEW` (not `PENDING_MERGE`).

## Seed defaults (F05 mutable)

| Key | Seed |
|---|---|
| expertCount N (HQ) | **5** |
| warn1 / warn2 / expire | 24h / 48h / 72h |
| maxAutoReplace | 3 |

## Hard rules for backend

- No domain status `BURNED`.
- REJECT_FINAL / RETURN cancel sibling timers.
- Publish only all-N APPROVE + median.
- RE_REVIEW: no auto-replace; MANUAL_ASSIGN_ONE allowed when stuck.
- Strip client authority fields; derive status from Runtime + DB gate only.
