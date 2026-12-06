# Internship-derived Flow patterns (portable)

Patterns from the internship product. Adapt keys/paths; keep mechanics.

## 1. Workspace + domain + PUBLISHED

- DB: `flow_orchestrator` (not the product DB).
- Ensure `workspaces.key` (campaign default often `ministry-of-education`).
- Ensure product `domains` row.
- Insert/update `form_specs` and `flow_specs` with `status = 'PUBLISHED'` and matching `workspace_id`.
- Seeds are **new** idempotent SQL under `databases/<area>/<NN>-<product_slug>/flow-data/`.

## 2. Flow Runtime client

- Base: `FLOW_RUNTIME_URL` → `/api/v1/flow-runtime/business`.
- Forward Gateway identity headers; always set **`X-Workspace-Id`** to the workspace that owns the PUBLISHED specs.
- Start/submit with a stable **`businessKey`** / `subjectId` so instances are unique and Monitor-findable.
- Map IAM `role_spec@organ_path` → flow `assignedRole` via a catalog derived from the published flow-spec (do not hardcode ad-hoc role strings in routes).

## 3. task.send callbacks

- Mount callback router **before** session/auth middleware.
- Per-route (not global `router.use`): verify `x-internal-secret` == `FLOW_RUNTIME_INTERNAL_SECRET`.
- Re-check business gate on product DB (status, ownership, eligibility). Idempotent responses when already applied.
- Spec node `config.headers` includes `"x-internal-secret": "${FLOW_RUNTIME_INTERNAL_SECRET}"`.
- Product service and flow-runtime **must** share the same secret env value.

## 4. Flow Monitor

- After seed + a sample start, every instance for the product flow keys must appear in Flow Monitor.
- IS standard port for Flow Monitor: `4023`.
- Missing from Monitor = phase not done (orphan runtime / wrong workspace / unpublished spec).

## 5. State machine table (required shape)

| from_status | event / decision | to_status | actor (flow role) | side-effect |
|---|---|---|---|---|
| draft | SUBMIT | pending_review | applicant | create instance, businessKey=… |
| pending_review | APPROVE | approved | reviewer | task.send → … |
| pending_review | REJECT | rejected | reviewer | … |

Every UI/DB status column value must appear in `from_status` or `to_status`.
