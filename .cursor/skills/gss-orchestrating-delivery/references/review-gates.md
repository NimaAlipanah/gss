# Review Gates — GSS Two-Stage Review + Recursive Unit Loop

Applied by the orchestrator before marking any phase `completed`. Stage 1: **Spec Compliance**. Stage 2: **IS Quality**. Both must pass; either fail = phase `failed` with the exact violated item cited as evidence.

> Every item below is a hard gate. No "acceptable with caveat" outcomes.

## TOC

0. Recursive Unit Loop (all phases)
1. Phase 1 — `gss-analyzing-rfp`
2. Phase 2 — `gss-architecting-solution` (+ HITL Gate #1)
3. Sprint 0 — walking skeleton
4. Phase 3b — `gss-provisioning-data-iam`
5. Phase 4 — `gss-building-backend` ∥ `gss-building-frontend`
6. QA gate — `gss-qa` (mandatory before Phase 5)
7. Phase 5 — `gss-verifying-delivery` (+ HITL Gate #2)
8. Meta-learning hook (all failures & corrections)

## Recursive Unit Loop (all phases)

Unit schema: `assets/unit-review-schema.json`. Hub breaks each phase into units before work starts.

Loop (per unit):

1. Executor delivers only that unit's `scope_paths`.
2. Skill specialist board reviews (roles in each skill `## Recursive Specialist Loop`).
3. Count findings: `critical` / `major` / `minor` / `nit`.
4. **Pass unit** only if `critical == 0` AND `major == 0` AND skill validator/build exit code `0` (evidence lines saved on the unit).
5. Else mark `needs_fix`, `round += 1`, re-task executor with the finding list. **Before re-dispatch, run the meta-learning hook (§ 8) if the failure was due to a missing handoff artifact, oversized unit, wrong dependency order, or a broken platform invariant.**
6. After **3** failed rounds → `blocked` + Hub uses `ask questions`. Do not open the next unit.

Phase exit add-ons (in addition to phase checklists below):

- [ ] `phases.<phase>.units` present; every unit `status == approved`.
- [ ] No unit with open critical/major; no unit `blocked` without a user answer recorded.
- [ ] **WIP cap respected**: at no point were more than `active_sprint.wip_limit` (3) subagent units in flight (evidence: dispatch timestamps in `state.json`).
- [ ] **Dispatch contract respected**: every dispatch prompt contained (a) atomic unit scope, (b) exact file paths, (c) `WORKFLOW_RUNTIME_CONTRACT.md` / `sso-parts` references where relevant, (d) the `gss-general-knowledge` tagged-section instruction.
- [ ] Change-request cascade (if any): chain `PRD ← Architecture/OpenAPI ← DB/IAM/Spec ← Backend ← Frontend ← QA ← Verify` — only affected units re-run, upstream first; dependents that consume the change are not skipped.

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
- [ ] **`BACKLOG.md` exists** with Story ID / Epic / MoSCoW / Sprint / Status / Gherkin Acceptance Criteria columns; **Must-Have rows <= 60% of total rows**.

IS Quality:
- [ ] Roles named with the standard shape (to be mapped later to `role_spec@organ_path`).
- [ ] No session/JWT/OTP mechanism invented — auth is SSO+Redis session only.

## Phase 2 — architecting solution (→ HITL Gate #1)

Spec Compliance:
- [ ] `ARCHITECTURE.md` names `<NN>-<product_slug>`, a port, a dedicated DB name, the role-to-`role_spec@organ_path[#tag]` mapping (org levels 2–5), the Flow-vs-CRUD decision per feature, and the Green/Yellow matrix.
- [ ] `openapi.yaml` covers every FR endpoint; paths are all `/api/v1/*`.
- [ ] `PLAN.md` exists, follows `plan-template.md`, tasks are 2–5 minutes.
- [ ] **Sprint plan present**: `BACKLOG.md` rows carry a `Sprint` column; `sprints/sprint-0.md` exists with the walking-skeleton goal; each iterative sprint has `sprints/sprint-XX.md` (goal, story IDs, done-definition).

IS Quality:
- [ ] Service port is a free service port (not colliding with Gateway `4000`, SSO `3002`, IAM `3003`, Base Entity `4001`, Spec Kernel Exec `3016`, Flow `4021-4023`, Shell `5173`).
- [ ] DB is a new dedicated PostgreSQL name; `readWritePools` planned.
- [ ] No Red Zone file in the plan; Yellow items listed as separate `platform/<desc>` patches.

Gate #1: `state.json.hitl_approvals.gate_1.status` MUST be `approved` before Sprint 0 starts.

## Sprint 0 — walking skeleton

The thinnest end-to-end slice proving the whole chain before iterative sprints:

- [ ] Monorepo skeleton exists (`services/<area>/<NN>-<product_slug>/`, `frontends/<area>/<NN>-mf-<product_slug>/`, `databases/<area>/<NN>-<product_slug>/`, `specs/medu-apps/<domain>/<product_slug>/`); backend `build` is exactly `tsc`.
- [ ] Base DB/IAM: dedicated DB + `readWritePools` boots; `iam_apps` + `api_access_rules` skeleton rows + `frontend_access_sections` for the skeleton page; all SQL **new** idempotent files (Gate H: read-only readiness check at startup only).
- [ ] `DESIGN_SYSTEM.md` locked by `gss-ui-ux`.
- [ ] One story flows end-to-end: DB row → API via Gateway `/api/v1/*` → flow instance visible in `04-mf-flow-monitor` → page rendered in the MF.
- [ ] Evidence saved in `state.json` (smoke commands + output). Sprint 0 not marked complete on prose.

## Phase 3b — provisioning data & IAM

Spec Compliance:
- [ ] DDL covers every entityCore table from `requirements.json` (Sprint 0 base + per-sprint deltas).
- [ ] Seed includes a test account for every role in the architecture mapping.
- [ ] `api_access_rules` row exists for **every** endpoint in `openapi.yaml`.
- [ ] `frontend_access_sections` covers every page; `iamPageComponents.ts` covers every sensitive control.

IS Quality:
- [ ] All SQL files are **new** files and idempotent; no existing seed edited.
- [ ] Endpoint not in `api_access_rules` ⇒ 403 (default deny verified by one test).
- [ ] No direct query to another service's DB.

## Phase 4 — backend ∥ frontend (per-story vertical slices)

Each story's slice = DB delta + backend routes + workflow node/edges + frontend page. A story is not `DONE` until its slice exists in all four layers plus QA evidence.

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

## QA gate — `gss-qa` (mandatory before Phase 5)

Runs at every sprint exit and again immediately before Phase 5. `gss-verifier` MUST NOT start while any item below is open. Verdict recorded in `state.json.qa_status`.

- [ ] `docs/ai-delivery/<product_slug>/qa-report.json` exists with `overall_status == "PASS"` and `block_gss_verifier == false`.
- [ ] `docs/ai-delivery/<product_slug>/workflow-smoke-report.json` exists with `overall_status == "PASS"` and `block_gss_verifier == false`.
- [ ] RTM: every `requirement_id` in `requirements.json` and every Gherkin scenario in `BACKLOG.md` is `COVERED` by a passing test (no `MISSING_TEST` on P0/P1, no `STALE`).
- [ ] API fail-closed security: positive role tests pass (2xx); unauthorized-role tests return `403`; IDOR tests on `GET :id` return `403`/`404`; bypass-payload tests rejected (`403`/`409`) with no state change; every `openapi.yaml` operation has an `api_access_rules` row.
- [ ] Workflow runtime E2E: `node .cursor/skills/gss-testing-qa/scripts/verify-workflow-runtime.mjs --product <product_slug>` exits `0`; live callback matrix (no secret → 401/403, wrong secret → 401/403, invalid business state → 409, idempotent replay changes state once); `04-mf-flow-monitor` history rows match actual transitions.
- [ ] Any `CRITICAL`/`FAIL` finding routed to the owning subagent (`findings_routed_to` in `state.json.qa_status`) and re-verified after the fix.

## Phase 5 — verifying delivery (→ HITL Gate #2)

Entry condition: `state.json.qa_status.overall_status == "PASS"` (QA gate above fully green). If not — Phase 5 does not run.

Spec Compliance:
- [ ] Smoke report: login, happy path, reject path — all pass with saved evidence.
- [ ] Delivery report lists every created file, grouped by zone.
- [ ] Sprint history in delivery report: `sprints/sprint-XX.md` goals vs. delivered stories; `active_sprint.retrospective_lessons` lesson IDs cited.

IS Quality:
- [ ] Zone check (e.g. `check-pr-boundaries`): PR touches Green only; Yellow documented in `state.json.yellow_zone_patches`; Red untouched.
- [ ] Security DoD: no client authority field persisted; bypass payload rejected; no IDOR on `GET :id`; callback/finalize/pay paths gated server-side.

Gate #2: `state.json.hitl_approvals.gate_2.status` MUST be `approved` before the PR is opened.

## Meta-learning hook (all failures & corrections)

Mandatory `gss-general-knowledge` invocation (Recursive Attribution Protocol → `scripts/record-lesson.mjs`) when:

1. A unit **fails a review gate and passes on retry** — classify `ORCHESTRATOR_DEFECT` (missing handoff artifact / oversized unit / wrong dependency order) vs `SUBAGENT_DEFECT` (broken platform invariant/contract); extract the fix delta; promote to `references/platform-knowledge-base.md` or the responsible skill.
2. **The user rejects or manually corrects an output** — the user's edit is the authoritative delta.
3. A **sprint completes** — retrospective pass over the sprint.

Gate:
- [ ] Every recorded lesson ID appears in `state.json.active_sprint.retrospective_lessons` AND in `references/platform-knowledge-base.md` under the correct `[DOMAIN]` section (verified via `record-lesson.mjs` confirmation output, not prose).
- [ ] The next dispatch of the affected role includes the tagged-section read instruction (Progressive Consumption Rule).
