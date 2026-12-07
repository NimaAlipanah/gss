# GSS Platform Knowledge Base

Portable, cross-project lessons for the GSS (Integrated Systems) pipeline. Each entry:
`Anti-Pattern -> Mandatory Rule -> Verification Check`.
Append new entries under the matching `## [DOMAIN]` heading (via `scripts/record-lesson.mjs`).
No product-specific names — entries must survive moving to another repo.

---

## [ORCHESTRATOR]

- **Anti-Pattern:** Launching a subagent without the artifacts it needs (PLAN.md, DESIGN_SYSTEM.md, state.json, prior phase output); subagent guesses ports, names, or contract details.
  **Rule:** Every subagent launch passes its handoff artifacts explicitly; dependency order is enforced: analyze -> architect (Gate 1) -> scaffold -> data/iam -> workflows -> backend | frontend -> ui-ux lock -> verify (Gate 2).
  **Check:** Subagent prompt/cwd contains the required artifacts; `state.json` phase order intact; no phase skips its predecessor.

- **Anti-Pattern:** One subagent task spanning two phases (oversized unit) or running phases in parallel when one consumes the other's output (e.g., frontend before DESIGN_SYSTEM.md is locked).
  **Rule:** One task = one phase = one role; parallel only for backend | frontend after DESIGN_SYSTEM.md is locked; unit size bounded by a single phase deliverable.
  **Check:** Task list in PLAN.md maps 1:1 to phases; parallel launches only for the backend/frontend pair.

- **Anti-Pattern:** Orchestrator letting a subagent edit the platform (services/general/**, Gateway middleware/lib, shared packages) "to make integration easier".
  **Rule:** Red Zone is read-only without explicit user "Platform Touch"; wiring goes to a separate proposed PR `platform/<desc>` (~5 files max: gateway services.ts, shell frontendUrls/routes, root package.json) plus a NEW idempotent SQL file.
  **Check:** PR diff touches only Green Zone (`services/*/NN-*`, `frontends/*/NN-mf-*`, `databases/*/NN-*`, `specs/medu-apps/<domain>/<app>/`); boundary check passes with no Red Zone file.

- **ORCH-014:** [ORCHESTRATOR_DEFECT]
  Anti-Pattern: gss-qa reported a CRITICAL based on observed port behavior (callbacks 404 on :4012, 401 on Gateway) without confirming which env file the running flow-runtime loads
  Rule: Before filing a CRITICAL config finding, verify the running process's actual env (env file path + value) and the platform's intended path — in this repo product callbacks go direct to the product service (:4032), while flow-runtime SEND_BASE_URL only serves the internship pattern (:4012)
  Check: workflow-smoke-report.json evidence section must include the env file path and the exact value observed; subagent must re-read the platform flow spec before concluding a port is wrong

- **ORCH-016:** [ORCHESTRATOR_DEFECT]
  Anti-Pattern: During audit, misread the internship-pattern default (SEND_BASE_URL=:4012) as a KMS defect and proposed editing flow-runtime .env.example / opening a Gateway PR (Red Zone)
  Rule: Internship sets SEND_BASE_URL=:4012 because its callbacks are internship-shaped; each product's SEND_BASE_URL must point to that product's own internal service port. Verify which product the base URL serves before classifying a port value as a defect, and never propose Red Zone edits for it
  Check: AUDIT report cites the target service of the configured base URL; fix is limited to the product's own env/config (Green Zone)

## [DATA-IAM]

- **Anti-Pattern:** Querying another service's database directly or sharing one PostgreSQL database between services.
  **Rule:** Each service owns exactly one PostgreSQL database with two pools (read/write in `readWritePools`); cross-service data access only via HTTP clients (e.g., `base-entity-client`), never direct DB.
  **Check:** Service env has its own DB credentials; grep of service source shows no foreign DB connection strings or cross-service SQL.

- **Anti-Pattern:** Service executing DDL, GRANT, or seed at startup (Gate H violation), or editing an existing seed/DDL file.
  **Rule:** Gate H: at startup the service only checks schema readiness read-only (`schemaReadiness`) and fails if not ready; all product SQL is a NEW idempotent file in `databases/`.
  **Check:** Startup path contains a read-only readiness query and no CREATE/ALTER/GRANT seeding; `databases/` diff adds files only, never modifies existing seeds.

- **Anti-Pattern:** New API endpoint shipped without an entry in `api_access_rules` (or with client-side-only access control).
  **Rule:** Every endpoint is registered in `api_access_rules` 1:1 with openapi.yaml; unregistered = default deny 403; roles follow `role_spec@organ_path[#tag]`; territory derived from session org path, never client input.
  **Check:** openapi.yaml endpoints equal api_access_rules rows (count and path set); unregistered endpoint returns 403; no territory field read from body/query.

- **DATAIAM-001:** [ORCHESTRATOR_DEFECT]
  Anti-Pattern: Counting flow-callback routes from a stale/derived number (backlog said 14) instead of from the route file; parity declared from memory not code
  Rule: Before editing api_access_rules/openapi for flow callbacks, grep the service routes file for every internal.post flow route and count from code; every route needs BOTH an IAM rule and an openapi op; reconcile any count difference against the code inventory, not the backlog number
  Check: contract validator reports openapi ops == api_access_rules INSERTs 1:1 and N internal/flow ops all locked to flow_runtime_internal; grep count of internal/flow POST routes in routes file equals openapi count equals SQL rule count

## [WORKFLOW]

- **Anti-Pattern:** Flow callback (`task.send`) mounted before auth with only a secret check, or with `continueOnError: true` assumed to be safe, so a callback without a business gate mutates state.
  **Rule:** Flow callbacks are authenticated with header `x-internal-secret` (`FLOW_RUNTIME_INTERNAL_SECRET`, identical between flow-runtime and the service) AND gated by a business check on the DB mirror; callback must be idempotent and fail-closed.
  **Check:** Route verifies secret before any handler; a forged/missing secret returns 401/403; replaying the same callback twice changes state once; business gate rejects invalid transitions (409).

- **Anti-Pattern:** Business state (status, payment, eligibility, permit issuance) advanced by trusting `ok: true` in a flow message or any field from the client body.
  **Rule:** State machine transitions only from the current DB status; every transition validated against the DB before side-effects; permit/payment/finalize gated by authoritative validation (catalog/policy/inquiry re-fetched server-side).
  **Check:** Bypass test: POST with forged status/flag is rejected 403/409; happy-path UI payload passes; transition table in flow spec matches code.

- **Anti-Pattern:** Flow spec seeds written as non-idempotent or hand-edited existing flow seeds.
  **Rule:** flow_orchestrator seeds are idempotent SQL (domain + workspace PUBLISHED, keyed by stable ids); Flow Runtime client sends `X-Workspace-Id` and `businessKey` per the contract.
  **Check:** Re-running the seed SQL twice leaves row counts unchanged; flow monitor shows the flow in PUBLISHED state.

- **WORKFLOW-015:** [ORCHESTRATOR_DEFECT]
  Anti-Pattern: Assumed flow-runtime task.send callbacks must go through the user-session Gateway (:4000); filed a CRITICAL that Gateway rejects secret-carrying internal callbacks (401 session required)
  Rule: Internal flow-runtime task.send callbacks MUST target the product service's direct internal port (e.g. :4032) via FLOW_RUNTIME_SEND_BASE_URL, authenticated with x-internal-secret; NEVER route them through the user-session Gateway (:4000) — Gateway sessions do not exempt internal server-to-server paths and no Platform Touch is needed
  Check: services/general/03-2-flow-runtime/.env FLOW_RUNTIME_SEND_BASE_URL points to the product service internal port; live E2E task.send callback returns HTTP 200 on that port; no gateway change in PR diff

## [BACKEND]

- **Anti-Pattern:** Service implementing JWT, OTP, or any local session/secret for auth.
  **Rule:** Session is ONLY Redis (`sess:<id>`) + HttpOnly cookie `_lsr` from SSO; the service trusts only Gateway-injected headers: `X-User-Id`, `X-Username`, `X-Active-Role`, `X-User-Roles`, `X-Workspace-Id`; all traffic via `/api/v1/*` on Gateway `:4000`.
  **Check:** grep of service source: no JWT library, no OTP, no direct cookie parsing; auth read after `userFromGatewayHeaders`; no route bypasses the gateway path prefix.

- **Anti-Pattern:** Persisting authority fields from the client (`status`, `payment_status`, `total_cost`, `manager_approved`, `gateOk`, `*_bypass`, managerName/school/region, inquiry snapshots) or skipping the mutation checklist.
  **Rule:** Strip/derive all such fields: sanitize input, recompute cost/status from catalog/policy, derive identity from session + org path; every mutation route runs: Auth -> module ACL (`assertModuleWriteAccess`) -> ownership/IDOR -> state machine -> authoritative validation -> strip client meta.
  **Check:** Bypass payload test per mutation (403/409); GET `:id` for a foreign id returns 404/403; payment amount recomputed from fresh DB row (`total_cost - paid_amount`), never body.

- **Anti-Pattern:** Backend build using esbuild or bundlers, leaving `from './x.js'` style imports in `dist/`.
  **Rule:** `build` script is exactly `tsc`; no frontend tooling in the service build.
  **Check:** `npm run build` runs tsc only; grep of `dist/` for `from '...js'` returns nothing.

## [FRONTEND]

- **Anti-Pattern:** Microfrontend calling a service directly (bypassing Gateway `/api` proxy), or treating UI guards (`_denyStaffWrite`, `canWrite`, disabled buttons) as access control.
  **Rule:** All API calls go through the Vite proxy `/api` to Gateway `:4000`; every new mutation has a server-side gate — UI gates are UX only; section visibility from `AuthGuard` via `/api/v1/sso/me/<app>/visible-sections` (`frontend_access_sections`).
  **Check:** No requests to non-4000 ports in network trace; direct-fetch test of a server gate without UI returns 403; `frontend_access_sections` rows exist for every new section.

- **Anti-Pattern:** Rendering sensitive controls with raw MUI or without component-level IAM gating; hard-coding route paths/component names inline.
  **Rule:** Sensitive controls use `@integrated-systems/shared-ui` with `componentAccess={{ routePath, componentName }}` (or `RequireComponentAccess` for blocks); CRUD names follow convention (`add-form`, `edit-form`, `delete-item`, `*-list`, `export-json`, `import-json`); constants centralized in one config file; forms via DynamicFormRenderer from spec JSON; UI fully RTL.
  **Check:** Every sensitive control carries `componentAccess`; `componentName` matches `meta.components[].name` and IAM `path_full` fragment; no raw MUI Button/TextField for gated actions; RTL render verified in audit.

- **Anti-Pattern:** Editing the legacy UI prototype "for security" or wiring fixes into the prototype screens.
  **Rule:** Prototype is untouched (except visual bugs); all mapping lives in `legacyGateway.ts` -> `../api/<module>.ts` -> Gateway; `APP_NAME` equals `iam_apps.name`.
  **Check:** Prototype diff is empty (or visual-bug-only); all mutations traced to `legacyGateway.ts` mappings; `APP_NAME` matches IAM app name.

## [QA]

- **Anti-Pattern:** Declaring delivery done on build success alone, without per-route security tests or zone audit.
  **Rule:** Delivery DoD: backend `tsc` build + frontend `vite` build pass; openapi.yaml vs `api_access_rules` 1:1; Gate H readiness; Green/Yellow/Red zone audit; smoke test; at least one bypass test per mutation route; delivery-report.md written; stop at HITL Gate 2 for the human decision.
  **Check:** `delivery-report.md` lists every check with evidence (commands + output), not claims; bypass tests present and failing as expected; no Red Zone file in the PR diff.

- **Anti-Pattern:** Verifier trusting subagent self-reports ("tests pass") without re-running them.
  **Rule:** Evidence over claims: re-run builds, gates, and the smoke test from a clean state during Phase 5; record exact commands and outputs.
  **Check:** delivery-report.md contains re-run output (exit codes, line counts), not copy-pasted subagent summaries.


- **QA-007:** [ORCHESTRATOR_DEFECT]
  Anti-Pattern: QA live browser/E2E session assumed a fully UUID-mapped identity plane: (1) SSO login maps every user to a non-UUID persons_ucid (e.g. CMP-style), so KMS-style uuid-strict services return 400 INVALID_USER_ID on every gateway-authenticated data path, and (2) two distinct UUID author sessions are impossible, so IDOR cross-user probes cannot run live. (3) MF dev server port was assumed up.
  Rule: QA plan must pre-flight the identity plane: before browser/probe sections, one probe request through the gateway determines whether session user id is UUID or persons_ucid; if non-UUID, immediately demote all data-path DOM checks to CODE_EVIDENCE and cross-user probes to BLOCKED-live/CODE_EVIDENCE (with unit tests as evidence) instead of burning the 2-attempt budget per route; verify MF dev port health before the browser window starts.
  Check: qa-report/page-audit note states identity-plane pre-flight result; no route retried >2 times; CODE_EVIDENCE/SESSION_LIMITED markers present for affected checks