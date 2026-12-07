---
name: gss-building-workflows
description: Designs IS process flows after DB/IAM provisioning (Phase 3c)—complete state machines with transition tables, runtime flow-specs, form-specs and presentation-specs JSON, and WORKFLOW_RUNTIME_CONTRACT.md. Single ownership rule: this skill produces ONLY runtime JSON specs and contract docs — never raw SQL (all SQL/migrations/seed files, including flow_orchestrator seeds, are owned by gss-provisioning-data-iam). Wires Flow Runtime clients with X-Workspace-Id and businessKey, mounts task.send callbacks before auth with x-internal-secret, and ensures live instances appear in Flow Monitor. Activate when the user asks to build workflows, flow-specs, form-specs, presentation-specs, state machines, or Flow Runtime/Monitor integration for a GSS product.
metadata:
  brand: gss
  platform: integrated-systems
  phase: "3c"
---

# GSS Building Workflows (Phase 3c)

Owns process design. **Single ownership of SQL: ALL database migrations and SQL seed files — including `flow_orchestrator` workflow seeds — are owned by `gss-provisioning-data-iam` (3b).** This skill produces ONLY: runtime JSON specs (`flow-specs`, `form-specs`, `presentation-specs`), state-machine docs, `WORKFLOW_RUNTIME_CONTRACT.md`, and the runtime-contract hand-off doc. It never writes, edits, or applies `.sql` files.

## Inputs

- `docs/ai-delivery/<product_slug>/ARCHITECTURE.md` (Flow-vs-CRUD rows) + `openapi.yaml`
- `docs/ai-delivery/<product_slug>/requirements.json` (processes, roles, acceptance)
- Phase-3b artifacts: product DDL, `sso-parts`, `entity-core-specs`, `index.spec.json` skeleton
- Invariants: `.cursor/rules/gss-is-invariants.mdc` + `product-api-security-fail-closed.mdc`
- Pattern ref: `references/internship-flow-patterns.md` (internship-derived; portable)

## Outputs

### 1. State machine docs — `docs/ai-delivery/<product_slug>/workflows/`

Per Flow feature from `ARCHITECTURE.md`:

| File | Purpose |
|---|---|
| `<flowKey>.state-machine.md` | Full transition table: from_status × event/decision → to_status, actor role, side-effects |
| `<flowKey>.checklist.md` | Nodes, formKeys, `task.send` URLs, Monitor verification steps |

Every status that product DB or UI shows **MUST** appear in the transition table. No orphan statuses.

### 2. Specs — `specs/medu-apps/<domain>/<product_slug>/`

- `runtime/flow-specs/*.json` — nodes: `task.start|end|form|router|send|query|…`; form nodes: `formKey` + `assignedRole` + `decisions[]`; `task.send` config with product callback URL + `x-internal-secret: ${FLOW_RUNTIME_INTERNAL_SECRET}`
- `runtime/form-specs/*.json` — sections, fields, `decisions[]`, `settings.dir = "rtl"`
- `runtime/presentation-specs/*.json` — flow-related report/dashboard presentations (non-flow presentations stay in 3b)
- `docs/ai-delivery/<product_slug>/WORKFLOW_RUNTIME_CONTRACT.md` — approved contract: states, transitions, SLA/voting locks, DB↔Runtime transaction path, callback rules (the QA gate validates against this)
- Update `index.spec.json` → `flows[]` / `forms[]` to match (cross-refs resolve)
- Validate against `reference/is-campaign/specs/meta/spec-schema/` (or repo equivalent)

### 3. Orchestrator seed requirements (owned by 3b, specified here)

This skill does **NOT** write SQL. It specifies exactly what the seed must contain; `gss-provisioning-data-iam` (3b) writes and applies the file:

- File (3b): `databases/<area>/<NN>-<product_slug>/flow-data/seed-workflow-*.sql` — new idempotent file targeting DB `flow_orchestrator` (never product DB)
- Register / ensure:
  - `workspaces` row (key e.g. `ministry-of-education` unless ARCHITECTURE names another)
  - `domains` for the product domain
  - `form_specs` + `flow_specs` rows with `status = 'PUBLISHED'` and correct `workspace_id` — content derived from this skill's JSON specs
- 3b applies with `psql -d flow_orchestrator -f …` (twice for idempotency proof)

Hand-off: when a flow spec changes, re-open the 3b seed unit (change-request cascade) — do not apply SQL yourself.

### 4. Runtime contract notes — `docs/ai-delivery/<product_slug>/workflows/runtime-contract.md`

Hand-off for `gss-building-backend` (does **not** implement product service here):

- Client: `FLOW_RUNTIME_URL` → `/api/v1/flow-runtime/business`
- Headers: Gateway identity + **`X-Workspace-Id`** (workspace of the PUBLISHED specs)
- Start/advance with **`businessKey`** (stable subject id) so instances are findable and Monitor-visible
- Callbacks: mount **before** normal auth; each `task.send` route checks `x-internal-secret` **and** a DB business gate; idempotent; fail-closed
- Env: `FLOW_RUNTIME_INTERNAL_SECRET` identical on flow-runtime and product service

## Instructions

1. List every Flow feature from ARCHITECTURE. Skip pure CRUD.
2. For each feature: write state-machine table → form-specs → flow-spec → presentation-specs (if any) → `WORKFLOW_RUNTIME_CONTRACT.md` rows → runtime-contract slice.
3. Cross-check: every `formKey` in flow exists; every `task.send` URL matches an `openapi.yaml` internal path; every decision maps to a transition row.
4. Hand off seed requirements to 3b (`gss-provisioning-data-iam`); 3b applies the idempotent seed and confirms specs `PUBLISHED` under the workspace.
5. **Flow Monitor:** start a dry-run / sample instance (or document exact Monitor path); every live instance for these flow keys must appear in Flow Monitor (`:4023` IS standard). No silent/orphan instances.
6. Update `state.json` → `phases.building_workflows`.

## Boundary with Phase 3b

| Owned by 3b (`gss-provisioning-data-iam`) | Owned by 3c (this skill) |
|---|---|
| **ALL SQL**: product schema, migrations, `sso-parts`, `flow-data/seed-workflow-*.sql` on `flow_orchestrator` | State machines + transition tables |
| `api_access_rules`, roles, sections | `flow-specs` / `form-specs` / `presentation-specs` JSON |
| `entity-core-specs`, presentation stubs, seed apply + PUBLISHED proof | `WORKFLOW_RUNTIME_CONTRACT.md` + runtime-contract doc |
| `index.spec.json` skeleton / entity registry | `flows[]`/`forms[]` JSON completion |

Do not re-seed IAM or product DDL here. Do not write `.sql` files here. Do not edit Red Zone flow-runtime/admin code.

## Hard rules

- **No SQL, ever.** This skill's outputs are JSON specs, markdown docs, and `state.json` updates. Any seed content change goes to 3b as a re-opened unit.
- Fail-closed: client never sets process status; transitions only via Flow decisions + server gates.
- Forward slashes only; no hardcoded product slug outside Examples.
- `continueOnError: true` in a flow node ≠ security; callbacks still need secret + business gate.

## Verification (Evidence over Claims)

- [ ] Every Flow feature has a complete transition table (no missing statuses).
- [ ] Spec JSONs validate; `formKey` / `flows[]` / `forms[]` cross-refs resolve.
- [ ] `WORKFLOW_RUNTIME_CONTRACT.md` present, APPROVED, and consistent with the flow-specs (statuses/transitions match).
- [ ] 3b seed evidence (from 3b): seed applied twice on `flow_orchestrator` (idempotent); rows `PUBLISHED` + correct workspace/domain.
- [ ] `runtime-contract.md` lists every `task.send` URL, secret header, and `businessKey` rule.
- [ ] Evidence that instances show in **Flow Monitor** (screenshot path or Monitor query output).
- [ ] `state.json`: `phases.building_workflows.status = "completed"` + artifacts + evidence.
- [ ] Every recursive unit `approved` before phase `completed`.

## Examples

Internship pattern (illustrative): domain `internship`, workspace `ministry-of-education`, seeds under `databases/.../flow-data/seed-workflow-internship-*.sql`, client sets `X-Workspace-Id`, callbacks mount before auth with `requireFlowRuntimeInternalSecret`. Real values come from ARCHITECTURE.

## Recursive Specialist Loop

Hub breaks workflows into units; this skill runs **one flow at a time**. Schema: `gss-orchestrating-delivery/assets/unit-review-schema.json`.

- **Unit:** one flowKey = state-machine doc + form-specs + flow-spec + (presentation-specs if any) + `WORKFLOW_RUNTIME_CONTRACT.md` rows + runtime-contract rows for its `task.send` endpoints. No SQL in the unit.
- **Board:** `Process/BPM Designer`, `Flow Spec Engineer`, `Runtime/Monitor Integrator`.
- **Consistency:** transition table covers all statuses; `WORKFLOW_RUNTIME_CONTRACT.md` matches specs; `X-Workspace-Id` + `businessKey`; callbacks secret+gate; Monitor-visible instances; zero SQL files written by this skill (ownership stays in 3b).
- **Loop:** design/implement unit → board review → fix if critical/major > 0 (max **3** rounds) → next flow. After 3 failures → `blocked` + Hub `ask questions`.
- **Exit unit:** `0 critical, 0 major` **and** schema validation of that flowKey's JSON specs + contract consistency check.
