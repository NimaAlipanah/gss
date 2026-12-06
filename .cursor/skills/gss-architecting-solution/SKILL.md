---
name: gss-architecting-solution
description: Architects an Integrated Systems (IS) solution from a Phase-1 PRD: assign the NN service number, service port, dedicated database, role-to-role_spec@organ_path mapping across org levels 2-5, per-feature Flow-vs-CRUD decisions, Green/Yellow Zone matrix, openapi.yaml contract, and a micro-task PLAN.md, then stop for the mandatory HITL Gate 1 human approval. Activate when the user asks to architect, design, or plan the IS solution, service layout, ports, database, IAM roles, or API contract for a GSS product build.
metadata:
  brand: gss
  platform: integrated-systems
  phase: "2"
---

# GSS Architecting Solution (Phase 2 — IS Architect)

Turns the Phase-1 PRD package into the full IS architecture. Every decision here is binding for Phases 3–5. **This phase ends with a mandatory human stop (HITL Gate #1).**

## Inputs

- `docs/ai-delivery/<product_slug>/PRD.md`
- `docs/ai-delivery/<product_slug>/requirements.json`
- `.cursor/rules/gss-is-invariants.mdc` (invariants — non-negotiable)
- `references/is-architecture-guide.md` (decision guide: ports, `NN-*` naming, Flow vs CRUD, Green/Yellow)

## Outputs (all under `docs/ai-delivery/<product_slug>/`)

| File | Purpose |
|---|---|
| `ARCHITECTURE.md` | Binding architecture decisions (below) |
| `openapi.yaml` | Full API contract, every path under `/api/v1/*` |
| `PLAN.md` | Micro-task plan built from `assets/plan-template.md` |

## Required decisions in `ARCHITECTURE.md`

1. **Service identity**
   - Number: `<NN>-<product_slug>` (two digits, next free in the area — check existing `services/<area>/`).
   - Paths: `services/<area>/<NN>-<product_slug>/`, `frontends/<area>/<NN>-mf-<product_slug>/`, `databases/<area>/<NN>-<product_slug>/`, `specs/medu-apps/<domain>/<product_slug>/`.
   - Service port (free port, no collision with the standard IS ports — see guide).
   - Dedicated PostgreSQL DB name (e.g. `campaign_<product_slug>` for campaign env or a product DB name in production); plan `readWritePools` (read + write).
2. **Role mapping** — every role from `requirements.json` → `role_spec@organ_path[#tag]`, with the org level (2 hq `IR2O2`, 3 province, 4 region, 5 school) and the territory derivation rule.
3. **Flow vs CRUD** — per feature: is it a multi-step/multi-role state machine (Flow, `task.send` callbacks with `x-internal-secret`) or plain CRUD (direct routes)? One row per feature, decision + reason.
4. **Zone matrix** — Green files this product will create; Yellow wiring needed (Gateway `services.ts` entry, Shell URLs, package additions) listed as proposed patches (`platform/<desc>`, ≤ ~5 files); confirm zero Red Zone touch.
5. **API contract** — every endpoint, method, roles allowed (these become `api_access_rules` rows), default deny for the rest.

## Instructions

- After writing the three outputs, run the Phase-2 verifier before presenting for Gate #1:
  `node .cursor/skills/gss-architecting-solution/scripts/validate-architecture.mjs docs/ai-delivery/<product_slug>/`
- **Validator loop:** Run validator → fix reported errors → repeat until exit 0. Do not present for Gate #1 while the verifier fails.
  Exit 0 is required; attach its output as evidence for the gate.

## Hard rules

- **Fail-closed everywhere**: every mutation endpoint needs ACL + IDOR guard + state-machine check in the contract's notes; client-never-trusted fields listed per endpoint.
- **No hardcoded product paths** in the rule text of this skill — only in `## Examples`. Generic placeholders: `<domain>/<product_slug>`, `<NN>-<product_slug>`.
- **Gate H**: state explicitly that the service performs read-only `schemaReadiness` at startup; all DDL/seed are separate idempotent SQL files owned by Phase 3b.
- **Session only**: no JWT/OTP anywhere in the architecture.
- All paths forward slash `/`; no backslash.

## HITL Gate #1 (mandatory stop)

After writing the three outputs:
1. Present `ARCHITECTURE.md` summary + `openapi.yaml` endpoint count + Yellow patch list to the user.
2. **Stop and wait for explicit human approval.** Never auto-proceed.
3. Record the decision in `state.json` → `hitl_approvals.gate_1` (`approved` / `rejected` + notes). On reject: fix and re-present (count as retry).

## Acceptance (phase exit)

- [ ] `ARCHITECTURE.md` contains all 5 decision blocks; `openapi.yaml` valid and every path is `/api/v1/*`.
- [ ] `PLAN.md` present with 2–5 minute tasks.
- [ ] No standard-port collision; DB name unique; `NN` unused.
- [ ] Zero Red Zone references as changes; Yellow patches documented.
- [ ] `state.json.hitl_approvals.gate_1.status` is `approved` (or the phase is still `in_progress` waiting — never silently passed).

## Examples

For the campaign env with a legal-domain product: `04-legal-inquiry` under `services/assessment/`, DB `campaign_legal_inquiry`, roles like `inquiry.expert@IR2O201` (province level 3). This example is illustrative only — real values come from the RFP and free-port check.

## Recursive Specialist Loop

Hub breaks architecture into units; this skill runs **one unit at a time**. Schema: `gss-orchestrating-delivery/assets/unit-review-schema.json`.

- **Unit:** service identity (`NN`/port/DB), role/UPRO mapping batch, API operation group in `openapi.yaml`, or Flow-vs-CRUD feature set + matching `PLAN.md` tasks.
- **Board:** `IS Solution Architect`, `IAM/Security Architect`, `API Designer`.
- **Consistency:** one `NN`/port/DB; roles stay `role_spec@organ_path[#tag]`; all paths `/api/v1/*`; Green/Yellow/Red matrix coherent across units; no JWT/OTP.
- **Loop:** deliver unit → board review → fix if critical/major > 0 (max **3** rounds) → next unit. After 3 failures → `blocked` + Hub `ask questions`.
- **Exit unit:** `0 critical, 0 major` **and** `validate-architecture.mjs` exit `0` after the unit lands. Do not present Gate #1 until every unit is `approved`.
