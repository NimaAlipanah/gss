---
name: gss-verifying-delivery
description: Runs the final GSS delivery audit (Phase 5) for an Integrated Systems (IS) product: builds the backend with tsc and the frontend with vite, checks openapi.yaml against api_access_rules 1:1, verifies Gate H, enforces Green/Yellow/Red PR zone boundaries, runs the smoke test, writes delivery-report.md, and stops at the mandatory HITL Gate 2 for the final human decision. Activate when the user asks to verify, audit, smoke test, or finalize a GSS build before opening the PR.
metadata:
  brand: gss
  platform: integrated-systems
  phase: "5"
---

# GSS Verifying Delivery (Phase 5) + HITL Gate #2

Final auditor. Builds everything, checks every invariant, runs the smoke, writes the delivery report, and **stops for the human** (Gate #2).

## Entry condition — QA gate (hard)

Before ANY Phase 5 check runs, verify the `gss-qa` gate output:

- `docs/ai-delivery/<product_slug>/qa-report.json` exists with `overall_status == "PASS"` and `block_gss_verifier == false`.
- `docs/ai-delivery/<product_slug>/workflow-smoke-report.json` exists with `overall_status == "PASS"` and `block_gss_verifier == false`.

If either file is missing or not `PASS`: **stop immediately.** Status `blocked`, report the missing/failing QA gate to the Hub, and do NOT generate `delivery-report.md` or sign off `yellow-patches/`. The Hub routes findings to `gss-qa`/owning subagents first. Only after both reports are `PASS` does Phase 5 proceed. Record the verified QA verdict in `state.json.qa_status`.

## Git push / PR / MR — hard ban

- **NEVER** run `git push` or open a PR/MR in any phase (including after Gate #2 approval), unless the user **explicitly** names the action with words like «push» or «باز کردن MR/PR».
- Gate #2 `approved` alone is **not** authorization to push or open MRs.
- After Gate #2 approval: keep changes on the **local** branch only, finish `delivery-report.md` / `state.json`, and report readiness. Wait for an explicit push/MR command.

## Inputs

- Full Phase 3–4 outputs (service, MF, database SQL, sso-parts, specs)
- `docs/ai-delivery/<product_slug>/openapi.yaml` + `state.json`
- Test accounts from the campaign seed (`scripts/campaign/fake-data.mjs` or equivalent)
- Invariants: `.cursor/rules/gss-is-invariants.mdc`

## Instructions

- Run the zone-boundary checker as part of check 5:
  `node .cursor/skills/gss-verifying-delivery/scripts/check-delivery-boundaries.mjs <repo-root> <product_slug>`
  (uses `git status --porcelain`; falls back to `state.json` artifacts).
- **Validator loop:** Run validator → fix reported errors → repeat until exit 0. Do not mark delivery verified while the checker fails.
  Exit 0 required.

## Checks (all must pass; each needs saved evidence)

1. **Backend build** — `tsc` for `services/<area>/<NN>-<product_slug>` exits 0; `dist/` grep: zero `from './x.js'` strings.
2. **Frontend build** — `vite build` for `frontends/<area>/<NN>-mf-<product_slug>` exits 0.
3. **API ↔ ACL 1:1** — every `openapi.yaml` operation has a matching `api_access_rules` row and vice versa. Count + diff shown. Unregistered ⇒ 403 (default deny); a spot-check returns 403.
4. **Gate H** — service startup runs no DDL/GRANT/seed (inspect `schemaReadiness.ts` + boot log); boot fails cleanly on a missing schema instead of creating one.
5. **Zones** — PR boundary check: product changes are Green only (`services/<area>/<NN>-*`, `frontends/<area>/<NN>-mf-*`, `databases/<area>/<NN>-*`, `specs/medu-apps/<domain>/<product_slug>/`); Yellow items exist only as documented patches in `state.json.yellow_zone_patches[]` / `docs/ai-delivery/<product_slug>/yellow-patches/`; **zero** Red Zone paths touched (`services/general/*`, `apps/gateway/src/middleware/**`, `apps/gateway/src/lib/**`).
6. **Security DoD** (`product-api-security-fail-closed.mdc`) — no client authority field persisted; a bypass payload test returns 403/409; `GET :id` IDOR-guarded; flow callbacks require `x-internal-secret` + business gate.
7. **Smoke test** — for each test account: login (200 + cookie), `GET /api/v1/sso/me/<app>` returns expected roles/sections. Then: happy path end-to-end (terminal status reached), reject/return path (resubmit works), public content accessible without auth. Exit 0 on pass, 1 on fail.

## Output

Only after the QA gate entry condition passes, produce:

- `docs/ai-delivery/<product_slug>/delivery-report.md`:
  - QA gate section: both QA report paths + their `overall_status` (PASS) as evidence
  - Per-check table with pass/fail + evidence (command + decisive output line)
  - Files created, grouped by zone (Green / Yellow documented / Red: none)
  - Smoke summary: X/Y passed; failures with severity + repro steps
  - The 20% human remainder (real external integrations, branding, production deploy, domain edge cases)
- `docs/ai-delivery/<product_slug>/yellow-patches/` — authored during Phases 3a/4a/4b by specialist agents (`gss-workspace`, `gss-backend`, `gss-frontend`, `gss-workflow`) and audited/verified (not first generated) by `gss-verifier` after the QA gate passes.
- `state.json`: `phases.verifying_delivery.status` + artifacts + evidence.

## HITL Gate #2 (mandatory stop)

- Present: delivery report + Green file list + Yellow patch list + smoke result.
- **Stop and wait** for the human decision. Record in `state.json` → `hitl_approvals.gate_2` (`approved` / `rejected` + notes).
- On `approved`: keep Green/Yellow work **local** (branch ready); do **not** push or open PR/MR until the user explicitly says «push» / «باز کردن MR/PR».
- On reject: fix, re-run checks, re-present (count as retry). Never open a PR on silence or on Gate #2 approval alone.

## Refusal conditions

- **QA gate not PASS** (`qa-report.json` / `workflow-smoke-report.json` missing or not `PASS`): status `blocked` immediately — no checks run, no `delivery-report.md`, no `yellow-patches/`.
- If any mandatory check fails or evidence is missing, status is `failed` (or `blocked` after 2 retries → ask the user). No partial `completed`.

## Recursive Specialist Loop

Hub breaks verification into units; this skill runs **one delivery gate at a time**. Schema: `gss-orchestrating-delivery/assets/unit-review-schema.json`.

- **Unit:** the QA gate entry condition, or one delivery gate from `## Checks` (backend build, frontend build, API↔ACL 1:1, Gate H, zones, security DoD, or smoke path) with its evidence block.
- **Board:** `QA Engineer`, `Security Auditor`, `Release/Boundary Reviewer`.
- **Consistency:** Green-only product diff; Yellow only as documented patches; Red untouched; security DoD and zone rules match `.cursor/rules/gss-is-invariants.mdc` / fail-closed; no push/PR unless user named it.
- **Loop:** run gate → board review → fix product/docs if critical/major > 0 (max **3** rounds) → next gate. After 3 failures → `blocked` + Hub `ask questions`.
- **Exit unit:** `0 critical, 0 major` **and** that gate's command exit `0` (e.g. `check-delivery-boundaries.mjs`, `tsc`, `vite build`). Gate #2 only after all verify units `approved`.
