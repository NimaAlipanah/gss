---
name: gss-provisioning-data-iam
description: Provisions database, IAM, and specs for an Integrated Systems (IS) product after Gate 1, merging spec authoring with db-migrate and iam-seed. Produces the product schema and idempotent migrations, sso-parts SQL for iam_apps, api_access_rules (1:1 with openapi.yaml, default-deny 403), role_spec@organ_path roles, frontend_access_sections, and the spec JSON tree validated against the reference is-campaign spec schemas. Activate when the user asks to provision the database, seed IAM roles, write api_access_rules, or generate spec files for a GSS build.
metadata:
  brand: gss
  platform: integrated-systems
  phase: "3b"
---

# GSS Provisioning Data & IAM (Phase 3b)

Fills the Phase-3a skeleton with database, IAM, and spec artifacts. **Low freedom**: every artifact must match the locked `openapi.yaml` and `ARCHITECTURE.md` 1:1.

## Inputs

- `docs/ai-delivery/<product_slug>/ARCHITECTURE.md` + `openapi.yaml` (locked)
- `docs/ai-delivery/<product_slug>/requirements.json` (entities, roles, acceptance criteria)
- Phase-3a skeleton paths from `state.json`
- Schema references: `reference/is-campaign/specs/meta/spec-schema/` (16 schemas)
- Invariants: `.cursor/rules/gss-is-invariants.mdc` (Gate H, default-deny, role notation)

## Outputs

### 1. Database SQL — `databases/<area>/<NN>-<product_slug>/`

- `<product_slug>.schema.sql` — full product schema: `CREATE SCHEMA IF NOT EXISTS <product_slug>`; tables from `requirements.json` entities; types per entityCore (`UUID DEFAULT gen_random_uuid()`, `TEXT`, `NUMERIC`, `DATE`, `JSONB`); indexes on FK, status, org-path columns.
- `migration/<product_slug>.<desc>.<YYYYMMDDHHmmss>.sql` — every later change is a **new** idempotent file (`IF NOT EXISTS` / `IF EXISTS` guards). Never edit an applied migration.

### 2. SSO/IAM parts — `databases/<area>/<NN>-<product_slug>/sso-parts/`

- `01-iam-app.sql` — registers the app (`iam_apps`): name = `<product_slug>`, sections list, frontend entry.
- `02-iam-roles-and-api-access.sql`:
  - **`api_access_rules`**: exactly one row per path+method in `openapi.yaml` — 1:1, no more, no fewer. Anything unregistered ⇒ Gateway/module denies with `403` (default deny).
  - **Roles**: full `role_spec@organ_path[#tag]` notation from `ARCHITECTURE.md` role mapping (org levels 2 hq `IR2O2`, 3 province, 4 region, 5 school); role assignments per level.
  - **`frontend_access_sections`**: one row per MF page/section; matches the pages planned in `ARCHITECTURE.md`.
- All SQL idempotent; all new files (never edit existing platform seed).

### 3. Spec files — `specs/medu-apps/<domain>/<product_slug>/`

- `index.spec.json` — registry skeleton: `specFolder`, `runtimeRoot`, `entityCore`, empty or stub `flows[]`/`forms[]`, `integrationContracts[]`. **Full flow/form authorship is Phase 3c** (`gss-building-workflows`).
- `runtime/entity-core-specs/` — per-table specs matching `entity-core-specs.*.schema.json` family; every entity in entityCore exists in DDL.
- `runtime/presentation-specs/` — one per report/dashboard (non-flow presentations).
- Do **not** own detailed `runtime/flow-specs/`, `runtime/form-specs/`, or `flow-data/seed-workflow-*.sql` here — see **Boundary with Phase 3c** below.
- JSON validated against matching schemas in `reference/is-campaign/specs/meta/spec-schema/` (16 schemas).

## Instructions

- After writing all outputs, run the Phase-3b verifier before reporting completion:
  `node .cursor/skills/gss-provisioning-data-iam/scripts/validate-contracts.mjs docs/ai-delivery/<product_slug>/ <repo-root>`
- **Validator loop:** Run validator → fix reported errors → repeat until exit 0. Do not mark the phase complete while the verifier fails.
  Exit 0 is required; attach its output as evidence.

## Boundary with Phase 3c (`gss-building-workflows`)

| This skill (3b) | Deferred to `gss-building-workflows` (3c) |
|---|---|
| Product DDL, migrations, Gate H readiness | Complete state-machine transition tables |
| `sso-parts` IAM + `api_access_rules` 1:1 openapi | `runtime/flow-specs/*.json` + `runtime/form-specs/*.json` |
| `entity-core-specs`, presentation stubs | `flow-data/seed-workflow-*.sql` on `flow_orchestrator` (`PUBLISHED`, workspace/domain) |
| `index.spec.json` skeleton | Filling `flows[]`/`forms[]`, Flow Runtime/`X-Workspace-Id`/`businessKey`, `task.send` contracts, Flow Monitor proof |

If a unit needs a flow or form body, hand off to Phase 3c — do not duplicate Flow authorship here.

## Hard rules

- **Gate H respected**: these files are applied by provisioning tooling, never by the service at startup.
- No client-trusted authority fields modeled; process status machines are defined in Phase 3c, not invented in DDL alone.
- Forward slashes only; no hardcoded product example outside `## Examples`.

## Verification (Evidence over Claims)

- [ ] Schema SQL runs clean on an empty DB (`psql -f` twice — second run proves idempotency).
- [ ] `api_access_rules` row count == distinct openapi operations (script or manual count shown as evidence).
- [ ] All spec JSONs pass schema validation.
- [ ] `state.json`: `phases.provisioning_data_iam.status = "completed"` + artifacts list + verification evidence.
- [ ] Every recursive unit `approved` before phase `completed`.

## Recursive Specialist Loop

Hub breaks provisioning into units; this skill runs **one unit at a time**. Schema: `gss-orchestrating-delivery/assets/unit-review-schema.json`.

- **Unit:** one table/migration file, one `sso-parts/*.sql` file, one entity-core or presentation-spec slice — **not** a full flow/form seed (those are 3c units).
- **Board:** `DB Architect`, `IAM/UPRO Specialist`, `IS Spec Engineer`.
- **Consistency:** DDL matches entityCore; `api_access_rules` 1:1 with `openapi.yaml`; roles `role_spec@organ_path`; Gate H (no startup DDL); new idempotent SQL only; no Flow ownership creep into 3c.
- **Loop:** provision unit → board review → fix if critical/major > 0 (max **3** rounds) → next unit. After 3 failures → `blocked` + Hub `ask questions`.
- **Exit unit:** `0 critical, 0 major` **and** `validate-contracts.mjs` exit `0` after the unit lands (or scoped evidence proving that unit's contract).
