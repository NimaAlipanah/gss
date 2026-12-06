# Review Gates — GSS Two-Stage Review + Recursive Unit Loop

Applied by the orchestrator before marking any phase `completed`. Stage 1: **Spec Compliance**. Stage 2: **IS Quality**. Both must pass; either fail = phase `failed` with the exact violated item cited as evidence.

> Every item below is a hard gate. No "acceptable with caveat" outcomes.

## TOC

0. Recursive Unit Loop (all phases)
1. Phase 1 — `gss-analyzing-rfp`
2. Phase 2 — `gss-architecting-solution` (+ HITL Gate #1)
3. Phase 3a — `gss-scaffolding-workspace`
4. Phase 3b — `gss-provisioning-data-iam`
5. Phase 4 — `gss-building-backend` ∥ `gss-building-frontend`
6. Phase 5 — `gss-verifying-delivery` (+ HITL Gate #2)

## Recursive Unit Loop (all phases)

Unit schema: `assets/unit-review-schema.json`. Hub breaks each phase into units before work starts.

Loop (per unit):

1. Executor delivers only that unit's `scope_paths`.
2. Skill specialist board reviews (roles in each skill `## Recursive Specialist Loop`).
3. Count findings: `critical` / `major` / `minor` / `nit`.
4. **Pass unit** only if `critical == 0` AND `major == 0` AND skill validator/build exit code `0` (evidence lines saved on the unit).
5. Else mark `needs_fix`, `round += 1`, re-task executor with the finding list.
6. After **3** failed rounds → `blocked` + Hub uses `ask questions`. Do not open the next unit.

Phase exit add-ons (in addition to phase checklists below):

- [ ] `phases.<phase>.units` present; every unit `status == approved`.
- [ ] No unit with open critical/major; no unit `blocked` without a user answer recorded.
- [ ] Change-request cascade (if any): chain `PRD ← Architecture/OpenAPI ← DB/IAM/Spec ← Backend ← Frontend` — only affected units re-run, upstream first; dependents that consume the change are not skipped.

Consistency (every unit, every skill):

- [ ] Green/Yellow/Red boundaries respected; Red never touched without explicit Platform Touch.
- [ ] Naming/`NN`/ports/`role_spec@organ_path` match `ARCHITECTURE.md` / prior approved units.
- [ ] No silent drift from Gate #1 / Gate #2 decisions.

## Phase 1 — analyzing RFP

Spec Compliance:
- [ ] `PRD.md`, `requirements.json`, `open-questions.md` exist under `docs/ai-delivery/<product_slug>/`.
- [ ] Every FR in `requirements.json` carries a traceability ref to an RFP section/page.
- [ ] No invented technical requirement (every requirement maps to an RFP statement or an explicitly flagged assumption).
- [ ] `open-questions.md` lists every life-critical ambiguity already asked to the user via `ask questions`.

IS Quality:
- [ ] Roles named with the standard shape (to be mapped later to `role_spec@organ_path`).
- [ ] No session/JWT/OTP mechanism invented — auth is SSO+Redis session only.

## Phase 2 — architecting solution (→ HITL Gate #1)

Spec Compliance:
- [ ] `ARCHITECTURE.md` names `<NN>-<product_slug>`, a port, a dedicated DB name, the role-to-`role_spec@organ_path[#tag]` mapping (org levels 2–5), the Flow-vs-CRUD decision per feature, and the Green/Yellow matrix.
- [ ] `openapi.yaml` covers every FR endpoint; paths are all `/api/v1/*`.
- [ ] `PLAN.md` exists, follows `plan-template.md`, tasks are 2–5 minutes.

IS Quality:
- [ ] Service port is a free service port (not colliding with Gateway `4000`, SSO `3002`, IAM `3003`, Base Entity `4001`, Spec Kernel Exec `3016`, Flow `4021-4023`, Shell `5173`).
- [ ] DB is a new dedicated PostgreSQL name; `readWritePools` planned.
- [ ] No Red Zone file in the plan; Yellow items listed as separate `platform/<desc>` patches.

Gate #1: `state.json.hitl_approvals.gate_1.status` MUST be `approved` before Phase 3 starts.

## Phase 3a — scaffolding workspace

Spec Compliance:
- [ ] `services/<area>/<NN>-<product_slug>/`, `frontends/<area>/<NN>-mf-<product_slug>/`, `databases/<area>/<NN>-<product_slug>/`, `specs/medu-apps/<domain>/<product_slug>/` all exist.
- [ ] `package.json` `build` script is exactly `tsc` (backend).

IS Quality:
- [ ] No DDL/seed/GRANT runs at startup (Gate H readiness check only, read-only).
- [ ] No `legal/lims`-style hardcoded product path outside `## Examples`.

## Phase 3b — provisioning data & IAM

Spec Compliance:
- [ ] DDL covers every entityCore table from `requirements.json`.
- [ ] Seed includes a test account for every role in the architecture mapping.
- [ ] `api_access_rules` row exists for **every** endpoint in `openapi.yaml`.
- [ ] `frontend_access_sections` covers every page; `iamPageComponents.ts` covers every sensitive control.

IS Quality:
- [ ] All SQL files are **new** files and idempotent; no existing seed edited.
- [ ] Endpoint not in `api_access_rules` ⇒ 403 (default deny verified by one test).
- [ ] No direct query to another service's DB.

## Phase 4 — backend ∥ frontend

Backend, Spec Compliance:
- [ ] Every `openapi.yaml` route registered; `/health` boots.
- [ ] Flow callbacks mounted before auth **only** with `x-internal-secret` + business gate on DB.

Backend, IS Quality:
- [ ] Identity only from Gateway headers (`X-User-Id`, `X-Username`, `X-Active-Role`, `X-User-Roles`, `X-Workspace-Id`).
- [ ] Every mutation route: ACL check, IDOR guard, state-machine check, strip of client-bypass fields, one happy + one bypass test (403/409).
- [ ] `tsc`-only build; no `from './x.js'` strings in `dist/`.

Frontend, Spec Compliance:
- [ ] Pages match form-specs; DynamicFormRenderer renders every form.
- [ ] `AuthGuard` wired to `/api/v1/sso/me/<app>/visible-sections`.

Frontend, IS Quality:
- [ ] Sensitive controls carry `componentAccess={{ routePath, componentName }}`; constants centralized in `iamPageComponents.ts`.
- [ ] Vite proxy `/api` → Gateway `:4000`; UI is RTL.
- [ ] shared-ui components preferred; MUI only for gaps.

## Phase 5 — verifying delivery (→ HITL Gate #2)

Spec Compliance:
- [ ] Smoke report: login, happy path, reject path — all pass with saved evidence.
- [ ] Delivery report lists every created file, grouped by zone.

IS Quality:
- [ ] Zone check (e.g. `check-pr-boundaries`): PR touches Green only; Yellow documented in `state.json.yellow_zone_patches`; Red untouched.
- [ ] Security DoD: no client authority field persisted; bypass payload rejected; no IDOR on `GET :id`; callback/finalize/pay paths gated server-side.

Gate #2: `state.json.hitl_approvals.gate_2.status` MUST be `approved` before the PR is opened.
