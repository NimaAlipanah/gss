---
name: gss-testing-qa
description: GSS QA & Runtime Verification skill (runs after phase builds, before gss-verifier). Covers the functional, security, and workflow runtime testing gap: (1) Requirements Traceability Gate (RTM) cross-checking requirements.json and BACKLOG.md Gherkin scenarios against implemented API/UI tests; (2) API & Fail-Closed Security testing — positive role tests and negative IDOR/unauthorized-role tests expecting HTTP 403, derived from openapi.yaml and sso-parts/; (3) Live Workflow Runtime & Flow-Monitor E2E gate across flow-admin, flow-runtime (x-internal-secret callbacks), and the flow-monitor history endpoint. Emits docs/ai-delivery/<product_slug>/qa-report.json and workflow-smoke-report.json; any CRITICAL or FAIL status blocks gss-verifier. Activate when the user asks to run QA, test a GSS build, verify workflow runtime, check requirements traceability, or when gss-qa is dispatched.
metadata:
  brand: gss
  platform: integrated-systems
  phase: "4.5"
---

# GSS Testing & QA — Functional, Security, and Workflow Runtime Verification

Independent QA layer between the build phases (3a-4c) and `gss-verifying-delivery` (Phase 5). QA writes ONLY test suites, contract checks, and reports — never production code.

## Ground rules

- Read-only on everything except `docs/ai-delivery/<product_slug>/qa-report.json`, `docs/ai-delivery/<product_slug>/workflow-smoke-report.json`, and files under a product test directory (`test/`, `*.test.ts`, `*.spec.ts`).
- Evidence over claims: every check records command + observed output/HTTP status.
- Progressive Consumption Rule: read ONLY the `[QA]` section of `.cursor/skills/gss-general-knowledge/references/platform-knowledge-base.md` before starting.
- Paths use Unix forward slashes `/`.

## Gate 1 — Requirements Traceability Matrix (RTM)

Inputs:
- `docs/ai-delivery/<product_slug>/requirements.json` — every `requirement_id`.
- `BACKLOG.md` (repo root or product docs dir) — every Gherkin `Scenario:` / `Scenario Outline:`.
- Implemented tests: `*.test.ts`, `*.spec.ts` in service and MF test dirs.

Procedure:
1. Extract the full `requirement_id` list from `requirements.json` (all requirement objects, any nesting).
2. Extract every Gherkin scenario name from `BACKLOG.md` (lines starting with `Scenario:` / `Scenario Outline:`).
3. Grep the test files for each `requirement_id` and scenario name (or an alias declared next to the test).
4. Build the matrix. Per item: `status` = `COVERED` (test exists and passes), `MISSING_TEST` (no test references it), or `STALE` (test exists but fails).
5. `MISSING_TEST` on a P0/P1 requirement = `CRITICAL`. `MISSING_TEST` on P2/P3 = `FAIL`. `STALE` = `FAIL`.

## Gate 2 — API & Fail-Closed Security Testing

Inputs:
- `docs/ai-delivery/<product_slug>/openapi.yaml` — every operation with a mutating method (POST/PUT/PATCH/DELETE) and every `:id` GET.
- `sso-parts/` (and `databases/*-iam*.sql`) — `api_access_rules` rows, `iam_apps`, roles.

Procedure:
1. **Positive role tests** — for each endpoint, pick the role(s) allowed by its `api_access_rules` row and call it via Gateway `/api/v1/*` with a session for that role. Expect 2xx.
2. **Negative unauthorized-role tests** — for each mutating endpoint, call it with a role NOT in the `api_access_rules` allow set. Expect HTTP `403`. A 2xx here = `CRITICAL` (fail-open).
3. **IDOR tests** — for each GET/mutation `:id` route, call it as an authorized role but with an id owned by another org path / user. Expect `403` or `404`. A 2xx leaking the row = `CRITICAL`.
4. **Bypass payload tests** — for each mutating endpoint, resend the happy-path payload plus forged authority fields (`status`, `payment_status`, `gateOk`, `*_bypass`, `total_cost`, `manager_approved`). Expect `403`/`409` and no state change (re-read the row).
5. Unregistered endpoint check: every openapi.yaml operation must have a matching `api_access_rules` row; missing row = `FAIL` (default-deny must hold).

## Gate 3 — Live Workflow Runtime & Flow-Monitor E2E Gate

Targets (platform, read-only — inspect and call, never edit):
- `services/general/03-1-flow-admin`
- `services/general/03-2-flow-runtime`
- `frontends/general/04-mf-flow-monitor`

Procedure:
1. Run `node .cursor/skills/gss-testing-qa/scripts/verify-workflow-runtime.mjs --product <product_slug>` — validates `WORKFLOW_RUNTIME_CONTRACT.md` + flow-specs JSONs (state transitions, callback `x-internal-secret` header rules) and checks flow-monitor history endpoint compatibility. Its JSON output is embedded in `workflow-smoke-report.json`.
2. **Live E2E (when services are up):**
   - Create an instance for the product's main flow via Flow Admin/Runtime API; verify `current_node`/`current_state` match the flow-spec initial node.
   - Drive one full happy-path transition sequence from the flow-spec; verify each transition lands on the expected node.
   - **Callback gate:** call a product `task.send` callback endpoint WITHOUT `x-internal-secret` → expect 401/403; WITH wrong secret → expect 401/403; WITH correct secret but invalid business state → expect 409 and no side-effect.
   - **Idempotency:** replay the same callback (same `idempotency_key`) twice → state changes once.
   - **Flow-Monitor history:** `GET /api/v1/flow-monitor/instances/{id}` must return `history` rows whose `from_node`/`to_node`/`action` match the transitions actually taken (the monitor's `StateHistory` contract: `instance_id`, `from_node?`, `to_node?`, `action`, `changed_at?`/`created_at?`).
3. A callback accepted without a valid secret, or a side-effect without a business gate, = `CRITICAL`. Any transition reaching a node not in the flow-spec = `FAIL`.

## Mandatory output

### `docs/ai-delivery/<product_slug>/qa-report.json`

```json
{
  "product": "<product_slug>",
  "generated_at": "ISO-8601",
  "overall_status": "PASS | FAIL | CRITICAL",
  "block_gss_verifier": true,
  "gates": {
    "rtm": { "status": "PASS|FAIL|CRITICAL", "total": 0, "covered": 0, "missing_test": 0, "stale": 0,
             "items": [ { "id": "REQ-XX", "type": "requirement|scenario", "source": "requirements.json|BACKLOG.md",
                          "status": "COVERED|MISSING_TEST|STALE", "test_file": "path or null" } ] },
    "api_security": { "status": "PASS|FAIL|CRITICAL", "endpoints_tested": 0, "positive_pass": 0,
                      "negative_403_pass": 0, "idor_pass": 0, "bypass_rejected": 0,
                      "items": [ { "endpoint": "METHOD /path", "test": "positive|unauthorized_role|idor|bypass|unregistered",
                                   "expected": "2xx|403|409", "observed": "HTTP 200", "status": "PASS|FAIL|CRITICAL" } ] }
  },
  "findings": [ { "severity": "CRITICAL|FAIL|WARN", "gate": "rtm|api_security|workflow_runtime",
                  "summary": "...", "evidence": "command + output excerpt" } ]
}
```

### `docs/ai-delivery/<product_slug>/workflow-smoke-report.json`

```json
{
  "product": "<product_slug>",
  "generated_at": "ISO-8601",
  "overall_status": "PASS | FAIL | CRITICAL",
  "block_gss_verifier": true,
  "contract_check": { "<verify-workflow-runtime.mjs JSON output, embedded>" : "..." },
  "live_e2e": {
    "status": "PASS|FAIL|CRITICAL|SKIPPED",
    "instance_id": "uuid or null",
    "transitions_ok": 0, "transitions_total": 0,
    "callback_no_secret": { "expected": "401|403", "observed": "HTTP 403", "status": "PASS|FAIL|CRITICAL" },
    "callback_wrong_secret": { "expected": "401|403", "observed": "HTTP 403", "status": "PASS|FAIL|CRITICAL" },
    "callback_invalid_business": { "expected": "409", "observed": "HTTP 409", "status": "PASS|FAIL|CRITICAL" },
    "callback_idempotent_replay": { "status": "PASS|FAIL|CRITICAL" },
    "flow_monitor_history": { "status": "PASS|FAIL|CRITICAL", "history_rows": 0, "mismatches": 0 }
  }
}
```

### Blocking rule

`overall_status` is `CRITICAL` if any item is `CRITICAL`, `FAIL` if any item is `FAIL`, else `PASS`. `block_gss_verifier` = `true` unless `overall_status` is `PASS`. When blocked, `gss-qa` must name the failing checks in its return so the owning subagent (backend/frontend/workflow) can fix them before `gss-verifier` runs.

## Recording lessons

When QA finds a recurring defect pattern, record it with:

```
node .cursor/skills/gss-general-knowledge/scripts/record-lesson.mjs \
  --id QA-XXX --domain QA --attribution SUBAGENT_DEFECT \
  --anti-pattern "..." --rule "..." --check "..."
```

Use `ORCHESTRATOR_DEFECT` when the failure came from missing handoff artifacts (e.g., openapi.yaml not passed to QA).
