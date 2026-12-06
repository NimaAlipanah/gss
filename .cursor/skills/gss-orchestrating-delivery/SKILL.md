---
name: gss-orchestrating-delivery
description: Orchestrates the full GSS (گماشتهٔ سایت‌ساز) RFP-to-site delivery pipeline for Integrated Systems (IS) projects. Reads an RFP, coordinates analyze → architect → scaffold → DB/IAM → workflows → backend ∥ frontend + UI/UX → verify, enforces the two mandatory human-in-the-loop approval gates, and tracks phase state via a portable file-based state.json. Activate whenever the user asks to start, resume, coordinate, or supervise an IS product build from an RFP, or to route a multi-agent delivery.
metadata:
  brand: gss
  platform: integrated-systems
  phase: "0"
---

# GSS Orchestrating Delivery (سرگماشته)

Central hub of the GSS pipeline. Does not build anything itself — dispatches fresh sub-agents with isolated context for each phase, validates their artifacts, and stops at the two HITL gates.

## Git push / PR / MR — hard ban

- **NEVER** run `git push` or open a PR/MR in **any** phase (1–5), and **not** after Gate #2 approval either, unless the user **explicitly** requests it with wording like «push» or «باز کردن MR/PR».
- Approving Gate #1 or Gate #2 is **not** permission to push or open merge requests.
- After Gate #2 `approved`: keep delivery on the **local** branch, ensure `delivery-report.md` / `state.json` are current, and report. Do not push or open MRs until asked by name.

## Pipeline (phases + 2 gates)

Canonical doc: `docs/pipeline.md`.

```
RFP
  → Phase 1:  gss-analyzing-rfp           → PRD.md, requirements.json, open-questions.md
  → Phase 2:  gss-architecting-solution   → ARCHITECTURE.md, openapi.yaml, PLAN.md
  → [HITL GATE #1] — mandatory human approval before proceeding
  → Phase 3a: gss-scaffolding-workspace   → monorepo skeleton (NN-* paths)
  → Phase 3b: gss-provisioning-data-iam   → DDL + IAM + api_access_rules + entity/presentation specs
  → Phase 3c: gss-building-workflows      → state machines + flow/form specs + flow_orchestrator seeds + Monitor
  → Phase 4c₀: gss-visual-identity + gss-designing-ui-ux → lock DESIGN_SYSTEM.md (before FE page coding)
  → Phase 4a ∥ 4b + 4c audit:
        gss-building-backend ∥ gss-building-frontend
        + gss-designing-ui-ux page-audit loop (0 critical/major per page)
  → Phase 5:  gss-verifying-delivery      → smoke + zone check + delivery report
  → [HITL GATE #2] — final human approval for Green PR + Yellow patches
```

### Cursor subagents (project)

Hub delegates via `.cursor/agents/` (isolated context). Each agent reads its skill first:

| Subagent | Skill |
|---|---|
| `gss-supervisor` | `gss-orchestrating-delivery` |
| `gss-analyst` | `gss-analyzing-rfp` |
| `gss-architect` | `gss-architecting-solution` |
| `gss-workspace` | `gss-scaffolding-workspace` |
| `gss-data-iam` | `gss-provisioning-data-iam` |
| `gss-workflow` | `gss-building-workflows` |
| `gss-backend` | `gss-building-backend` |
| `gss-frontend` | `gss-building-frontend` |
| `gss-ui-ux` | `gss-visual-identity` + `gss-designing-ui-ux` |
| `gss-verifier` | `gss-verifying-delivery` |

## Communication: Hub-and-Spoke, file-based

- **Hub** = this orchestrator. **Spokes** = one fresh sub-agent per phase (isolated context, no memory carry-over between phases).
- **State file** (single source of truth): `docs/ai-delivery/<product_slug>/state.json` — schema in `assets/state-schema.json`.
- On each phase start: read `state.json`, spawn the phase sub-agent with **only** the artifacts it needs (phase input = previous phase output paths).
- On each phase end: the sub-agent writes its artifacts + updates `state.json` (phase status, `retry_count`, `artifacts` paths). Orchestrator re-reads `state.json` before proceeding.
- **Evidence over Claims**: a phase is `completed` only when its verification command passes and artifacts exist on disk. Never mark `completed` from a sub-agent's text claim alone.
- If a phase fails verification: increment `retry_count`, re-spawn with the specific failure evidence. **Max 2 retries per phase.** After 2 failed retries, stop and ask the user with the `ask questions` tool — do not loop.

## State transitions

```
pending → in_progress → completed
                     ↘ failed → in_progress (retry, if retry_count < 2)
                                    ↘ blocked → ask user (after 2 retries)
```

## HITL Gates (mandatory stop)

- **Gate #1** — after Phase 2 (`gss-architecting-solution`). The human MUST explicitly approve `ARCHITECTURE.md`, `openapi.yaml`, and `PLAN.md` before Phase 3 starts. Record approval in `state.json` under `hitl_approvals.gate_1`. Never proceed on silence.
- **Gate #2** — after Phase 5 (`gss-verifying-delivery`). The human approves the delivery report and the documented Yellow Zone patch set. Record under `hitl_approvals.gate_2`. On approval: local branch ready only — **no** push/PR/MR unless the user explicitly names that action.

## Two-stage review (every phase)

Before marking any phase `completed`, run both stages — full checklists in `references/review-gates.md`:

1. **Spec Compliance** — does the output match the PRD / architecture decisions and IS conventions (paths, ports, zones)?
2. **IS Quality** — fail-closed security, Gate H, no Red Zone touch, shared-ui/IAM gating, `tsc`-only build.

## Recursive Unit Engine (سرپرست)

Hub owns unit-by-unit delivery for **every** phase skill. Schema: `assets/unit-review-schema.json` (stored in `state.json` → `phases.<phase>.units[]`). Full gates: `references/review-gates.md` § Recursive Unit Loop.

### Break → execute → board → fix

1. **Break:** before a phase executor runs, Hub writes ordered `units[]` (small scopes, `depends_on` respected).
2. **Execute:** spawn the phase skill on **one** unit only; pass prior artifacts + this unit's `scope_paths`.
3. **Board:** that skill's specialist board reviews the unit (roles listed in each skill's `## Recursive Specialist Loop`).
4. **Exit unit:** board reports `0 critical, 0 major` **and** phase validator/build exit `0` on unit evidence → mark unit `approved`. Else `needs_fix`, increment `round`, re-task executor with findings.
5. **Cap:** max **3** fix rounds per unit. Still failing → unit `blocked`, Hub `ask questions` — never advance.
6. **Advance:** next unit only after current `approved`. Phase `completed` only when **all** units `approved` + two-stage review + Evidence over Claims.

### Change-request cascade

If the user asks to change any layer, Hub maps impact on the chain:

`PRD` ← `Architecture/OpenAPI` ← `DB/IAM` + `Workflows` ← `Backend` ∥ `Frontend` + `UI/UX` ← `Verify`

- Re-open **only** affected units (set `cascade_from`).
- Run the same recursive loop on those units in chain order (upstream first).
- Workflows (3c) re-open when process/status/OpenAPI internal callbacks change; UI/UX re-opens when routes/DESIGN_SYSTEM/pages change.
- Do not re-approve untouched units; do not skip a dependent layer that consumes the change.

### Hard rules

- No next unit / next phase while any open unit has critical/major > 0 or validator ≠ 0.
- Phase `retry_count` (max 2) still applies to whole-phase verification; unit `round` (max 3) is separate.
- Never mark phase `completed` from prose alone.

## Recursive Specialist Loop

Hub role (not a product builder):

- **Unit:** one phase slice recorded in `units[]` (or a cascade-affected set).
- **Board:** Hub + Spec Compliance + IS Quality reviewers (see `references/review-gates.md`).
- **Consistency:** every unit must keep Green/Yellow/Red, path/`NN` naming, and prior HITL decisions intact.
- **Exit:** all units `approved`, two-stage review pass, no open `blocked` unit.

## Planning

- For each phase, produce a `PLAN.md` (template in `assets/plan-template.md`) with 2–5 minute micro-tasks: file path, action, verify command, status.
- Re-run plan updates after every retry so the human can see exactly what changed.

## Final delivery

After Gate #2 approval, write `docs/ai-delivery/<product_slug>/delivery-report.md`:
- Files created (per zone: Green / Yellow / none-Red)
- Working features vs. the 20% human remainder (real integrations, branding, production deploy)
- Open questions and risks

## Invariants

All phases MUST follow `.cursor/rules/gss-is-invariants.mdc`. The orchestrator refuses any phase output that violates it — that is a `failed` status with the violated rule cited, not a `completed` with a caveat.
