---
name: gss-building-workflows
description: Designs and implements full IS process flows after DB/IAM provisioning (Phase 3c)—complete state machines with transition tables, runtime flow-specs and form-specs JSON, and idempotent flow_orchestrator seed SQL. Registers domains and workspace (e.g. ministry-of-education) as PUBLISHED, wires Flow Runtime clients with X-Workspace-Id and businessKey, mounts task.send callbacks before auth with x-internal-secret, and ensures live instances appear in Flow Monitor. Activate when the user asks to build workflows, flow-specs, form-specs, state machines, flow-data seeds, or Flow Runtime/Monitor integration for a GSS product.
metadata:
  brand: gss
  platform: integrated-systems
  phase: "3c"
---

# GSS Building Workflows (Phase 3c)

Owns process design end-to-end. **DB/IAM stay in `gss-provisioning-data-iam` (3b).** This skill owns `flow-specs`, `form-specs`, `flow-data/seed-workflow-*.sql`, state-machine tables, Flow Runtime client contract, `task.send` callback contracts, and Flow Monitor visibility.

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
- Update `index.spec.json` → `flows[]` / `forms[]` to match (cross-refs resolve)
- Validate against `reference/is-campaign/specs/meta/spec-schema/` (or repo equivalent)

### 3. Orchestrator seed — `databases/<area>/<NN>-<product_slug>/flow-data/`

- `seed-workflow-*.sql` — **new idempotent** files targeting DB `flow_orchestrator` (never product DB)
- Register / ensure:
  - `workspaces` row (key e.g. `ministry-of-education` unless ARCHITECTURE names another)
  - `domains` for the product domain
  - `form_specs` + `flow_specs` rows with `status = 'PUBLISHED'` and correct `workspace_id`
- Apply with `psql -d flow_orchestrator -f …` (twice for idempotency proof)

### 4. Runtime contract notes — `docs/ai-delivery/<product_slug>/workflows/runtime-contract.md`

Hand-off for `gss-building-backend` (does **not** implement product service here):

- Client: `FLOW_RUNTIME_URL` → `/api/v1/flow-runtime/business`
- Headers: Gateway identity + **`X-Workspace-Id`** (workspace of the PUBLISHED specs)
- Start/advance with **`businessKey`** (stable subject id) so instances are findable and Monitor-visible
- Callbacks: mount **before** normal auth; each `task.send` route checks `x-internal-secret` **and** a DB business gate; idempotent; fail-closed
- Env: `FLOW_RUNTIME_INTERNAL_SECRET` identical on flow-runtime and product service

## Instructions

1. List every Flow feature from ARCHITECTURE. Skip pure CRUD.
2. For each feature: write state-machine table → form-specs → flow-spec → seed SQL → runtime-contract slice.
3. Cross-check: every `formKey` in flow exists; every `task.send` URL matches an `openapi.yaml` internal path; every decision maps to a transition row.
4. Seed into `flow_orchestrator`; confirm specs `PUBLISHED` under the workspace.
5. **Flow Monitor:** start a dry-run / sample instance (or document exact Monitor path); every live instance for these flow keys must appear in Flow Monitor (`:4023` IS standard). No silent/orphan instances.
6. Update `state.json` → `phases.building_workflows`.

## Boundary with Phase 3b

| Owned by 3b (`gss-provisioning-data-iam`) | Owned by 3c (this skill) |
|---|---|
| Product schema, migrations | State machines + transition tables |
| `api_access_rules`, roles, sections | `flow-specs` / `form-specs` JSON |
| `entity-core-specs`, presentation stubs | `flow-data/seed-workflow-*.sql` on `flow_orchestrator` |
| `index.spec.json` skeleton / entity registry | `flows[]`/`forms[]` completion + PUBLISHED publish |

Do not re-seed IAM or product DDL here. Do not edit Red Zone flow-runtime/admin code.

## Hard rules

- Fail-closed: client never sets process status; transitions only via Flow decisions + server gates.
- Forward slashes only; no hardcoded product slug outside Examples.
- New SQL files only; never edit applied seeds from other products.
- `continueOnError: true` in a flow node ≠ security; callbacks still need secret + business gate.

## Verification (Evidence over Claims)

- [ ] Every Flow feature has a complete transition table (no missing statuses).
- [ ] Spec JSONs validate; `formKey` / `flows[]` / `forms[]` cross-refs resolve.
- [ ] Seed applied twice on `flow_orchestrator` (idempotent); rows `PUBLISHED` + correct workspace/domain.
- [ ] `runtime-contract.md` lists every `task.send` URL, secret header, and `businessKey` rule.
- [ ] Evidence that instances show in **Flow Monitor** (screenshot path or Monitor query output).
- [ ] `state.json`: `phases.building_workflows.status = "completed"` + artifacts + evidence.
- [ ] Every recursive unit `approved` before phase `completed`.

## Examples

Internship pattern (illustrative): domain `internship`, workspace `ministry-of-education`, seeds under `databases/.../flow-data/seed-workflow-internship-*.sql`, client sets `X-Workspace-Id`, callbacks mount before auth with `requireFlowRuntimeInternalSecret`. Real values come from ARCHITECTURE.

## Recursive Specialist Loop

Hub breaks workflows into units; this skill runs **one flow at a time**. Schema: `gss-orchestrating-delivery/assets/unit-review-schema.json`.

- **Unit:** one flowKey = state-machine doc + form-specs + flow-spec + seed slice + runtime-contract rows for its `task.send` endpoints.
- **Board:** `Process/BPM Designer`, `Flow Spec Engineer`, `Runtime/Monitor Integrator`.
- **Consistency:** transition table covers all statuses; PUBLISHED under workspace/domain; `X-Workspace-Id` + `businessKey`; callbacks secret+gate; Monitor-visible instances; no IAM/DDL ownership creep into 3b.
- **Loop:** design/implement unit → board review → fix if critical/major > 0 (max **3** rounds) → next flow. After 3 failures → `blocked` + Hub `ask questions`.
- **Exit unit:** `0 critical, 0 major` **and** schema validation + seed idempotency evidence for that flowKey.
