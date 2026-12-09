---
name: gss-orchestrating-delivery
description: Orchestrates the full GSS (گماشتهٔ سایت‌ساز) RFP-to-site delivery pipeline for Integrated Systems (IS) projects using Solo-Developer Scrumban: Sprint 0 (walking skeleton — PRD/MoSCoW backlog, base architecture, base DB/IAM) followed by 1-3 day iterative sprints delivering vertical slices (DB + Backend + Workflow + Frontend + QA per story), strict WIP cap of 3 concurrent subagent units, fresh isolated subagents, mandatory gss-qa gate before gss-verifier, and recursive meta-learning via gss-general-knowledge on every fail-then-retry or user correction. Tracks state via a portable file-based state.json plus BACKLOG.md. Activate whenever the user asks to start, resume, coordinate, or supervise an IS product build from an RFP, or to route a multi-agent delivery.
metadata:
  brand: gss
  platform: integrated-systems
  phase: "0"
---

# GSS Orchestrating Delivery (سرگماشته)

Central hub of the GSS pipeline. Does not build anything itself — dispatches subagents under context-agnostic scope discipline (shared-context and fresh-subagent-safe), validates their artifacts, and stops at the two HITL gates.

## Git push / PR / MR — hard ban

- **NEVER** run `git push` or open a PR/MR in **any** phase (1–5), and **not** after Gate #2 approval either, unless the user **explicitly** requests it with wording like «push» or «باز کردن MR/PR».
- Approving Gate #1 or Gate #2 is **not** permission to push or open merge requests.
- After Gate #2 `approved`: keep delivery on the **local** branch, ensure `delivery-report.md` / `state.json` are current, and report. Do not push or open MRs until asked by name.

## Pipeline (phases + 2 gates + QA gate)

Canonical doc: `docs/pipeline.md`.

```
RFP
  → Phase 1:  gss-analyzing-rfp           → PRD.md, requirements.json, open-questions.md
  → Phase 2:  gss-architecting-solution   → ARCHITECTURE.md, openapi.yaml, PLAN.md
  → [HITL GATE #1] — mandatory human approval before proceeding
  → SPRINT 0 (Walking Skeleton):
      gss-scaffolding-workspace           → monorepo skeleton (NN-* paths)
      gss-provisioning-data-iam (base)    → base DDL + IAM + api_access_rules (skeleton rows)
      gss-visual-identity + gss-designing-ui-ux → lock DESIGN_SYSTEM.md
      (skeleton = thinnest end-to-end slice: 1 story visible in UI, one flow instance in Monitor)
  → ITERATIVE SPRINTS (1-3 days each, vertical slices per story):
      per story: gss-provisioning-data-iam (delta) → gss-building-workflows →
                 gss-building-backend ∥ gss-building-frontend (+ gss-designing-ui-ux page audit)
      sprint exit: gss-qa                 → qa-report.json + workflow-smoke-report.json == PASS
  → Phase 5:  gss-verifying-delivery      → smoke + zone check + delivery report
  → [HITL GATE #2] — final human approval for Green PR + Yellow patches
```

### Cursor subagents (project)

Hub delegates via `.cursor/agents/` (context-agnostic scope discipline: shared-context and fresh-subagent-safe). Each agent reads its skill first:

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
| `gss-qa` | `gss-testing-qa` |
| `gss-verifier` | `gss-verifying-delivery` |

## Scrumban: Sprint 0 + Vertical-Slice Sprints

Delivery is **iterative**, not single-pass Big-Bang. One developer (the human) is the review bottleneck — so slices are short and WIP is capped.

### Sprint 0 — Walking Skeleton

Goal: thinnest possible end-to-end slice proving the whole chain works.

- Core `PRD.md` + MoSCoW `BACKLOG.md` (Phase 1/2 outputs, Gate #1 approved).
- Base architecture: service/MF/DB/specs skeleton (`gss-workspace`).
- Base DB/IAM: dedicated DB + pools, `iam_apps`, one `api_access_rules` row, `frontend_access_sections` for the skeleton page.
- `DESIGN_SYSTEM.md` locked (`gss-ui-ux`).
- One story delivered end-to-end: DB row → API via Gateway → flow instance visible in `04-mf-flow-monitor` → page rendered in MF.
- Sprint 0 exit = skeleton smoke passes (evidence in `state.json`).

### Iterative sprints (1-3 days each)

- Each sprint delivers **vertical slices**: for each story, DB delta + backend routes + workflow node/edges + frontend page + QA evidence — not horizontal layers.
- Sprint size: max 3 stories (aligns with WIP cap).
- Active sprint goals live in `docs/ai-delivery/<product_slug>/sprints/sprint-XX.md` (goal, story IDs, done-definition).
- Every sprint ends with a **retrospective**: run the Recursive Meta-Learning hook (below) for every fail-then-retry and every user correction in the sprint; store recorded lesson IDs in `state.json.active_sprint.retrospective_lessons`.

### `BACKLOG.md` (single backlog)

Location: `docs/ai-delivery/<product_slug>/BACKLOG.md`. One table, columns:

| Column | Meaning |
|---|---|
| `Story ID` | `S-<nn>` (e.g. `S-03`), stable forever |
| `Epic` | Epic name the story belongs to |
| `MoSCoW` | `Must` / `Should` / `Could` / `Won't` — **Must-Have rows must be <= 60% of total rows** (re-balance when adding stories) |
| `Sprint` | `sprint-0`, `sprint-01`, …, or `unscheduled` |
| `Status` | `BACKLOG` / `READY` / `IN_PROGRESS` / `IN_QA` / `DONE` / `BLOCKED` |
| `Gherkin Acceptance Criteria` | 1-3 `Given/When/Then` scenarios per story (the RTM gate consumes these) |

Rules: the hub owns the table; subagents never edit it. A story moves to `IN_QA` only when its slice is built; to `DONE` only when `gss-qa` reports it `COVERED`/`PASS`.

## Strict WIP cap & fresh subagent isolation

- **`wip_limit: 3`** — maximum concurrent subagent units/worktrees at any moment. The hub counts in-flight units from `state.json`; it does NOT dispatch a 4th. Purpose: prevent merge conflicts and human review bottlenecks (one reviewer).
- **Fresh isolation** — every dispatch spawns a fresh subagent (no memory carry-over). The dispatch prompt MUST contain:
  1. **Atomic unit scope** — exactly one unit/story slice, named.
  2. **Exact file paths** — the `scope_paths` it may touch (Green Zone only).
  3. **`WORKFLOW_RUNTIME_CONTRACT.md` & `sso-parts` references** — when the unit touches flows, callbacks, or IAM: their paths are passed explicitly.
  4. **Knowledge-base instruction** — "read ONLY the `[DOMAIN]` section of `.cursor/skills/gss-general-knowledge/references/platform-knowledge-base.md` before starting" (Progressive Consumption Rule; domain per role).
- Subagents write artifacts + update `state.json` only for their own phase/unit.

## Communication: Hub-and-Spoke, file-based

- **Hub** = this orchestrator. **Spokes** = subagents dispatched per unit under context-agnostic scope discipline (shared-context and fresh-subagent-safe; no implicit memory carry-over).
- **State file** (single source of truth): `docs/ai-delivery/<product_slug>/state.json` — schema in `assets/state-schema.json`.
- **Backlog file**: `docs/ai-delivery/<product_slug>/BACKLOG.md` — single backlog (above).
- On each unit start: read `state.json` + `BACKLOG.md`, spawn the sub-agent with the 4 mandatory prompt fields (above).
- On each unit end: the sub-agent writes its artifacts + updates `state.json` (unit/phase status, `retry_count`, `artifacts` paths). Orchestrator re-reads `state.json` before proceeding.
- **Evidence over Claims**: a unit is `completed` only when its verification command passes and artifacts exist on disk. Never mark `completed` from a sub-agent's text claim alone.
- If a unit fails verification: increment `retry_count`, re-spawn with the specific failure evidence. **Max 2 retries per phase; max 3 rounds per unit.** After caps, stop and ask the user — do not loop.

## State transitions

```
pending → in_progress → completed
                     ↘ failed → in_progress (retry, if retry_count < 2)
                                    ↘ blocked → ask user (after 2 retries)
```

## HITL Gates (mandatory stop)

- **Gate #1** — after Phase 2 (`gss-architecting-solution`). The human MUST explicitly approve `ARCHITECTURE.md`, `openapi.yaml`, and `PLAN.md` before Sprint 0 starts. Record approval in `state.json` under `hitl_approvals.gate_1`. Never proceed on silence.
- **Gate #2** — after Phase 5 (`gss-verifying-delivery`). The human approves the delivery report and the documented Yellow Zone patch set. Record under `hitl_approvals.gate_2`. On approval: local branch ready only — **no** push/PR/MR unless the user explicitly names that action.

## QA gate (mandatory before Phase 5)

`gss-qa` runs at **every sprint exit** and again as the pre-Phase-5 gate:

- Inputs: `BACKLOG.md` Gherkin scenarios, `requirements.json`, `openapi.yaml`, `sso-parts/`, the product's flow-specs + `WORKFLOW_RUNTIME_CONTRACT.md`.
- Outputs (mandatory): `docs/ai-delivery/<product_slug>/qa-report.json` and `docs/ai-delivery/<product_slug>/workflow-smoke-report.json`.
- **Phase 5 (`gss-verifier`) MUST NOT start** unless both reports exist with `overall_status == "PASS"` and `block_gss_verifier == false`. Record the verdict in `state.json.qa_status`. Any `CRITICAL`/`FAIL` → route findings to the owning subagent (backend/frontend/workflow) and re-run QA after the fix.

## Recursive meta-learning hook (gss-general-knowledge)

Mandatory invocation of `gss-general-knowledge` (Recursive Attribution Protocol → `scripts/record-lesson.mjs`) whenever:

1. A unit **fails a review gate and passes on retry** — attribute root cause (`ORCHESTRATOR_DEFECT` vs `SUBAGENT_DEFECT`), extract the fix delta, promote the lesson.
2. **The user rejects or manually corrects an output** — the user's edit is the authoritative delta; record it the same way.
3. A **sprint completes** — retrospective pass over the sprint: distill anything each subagent had to do that should have been pre-known.

Recorded lesson IDs are appended to `state.json.active_sprint.retrospective_lessons`. Subagents consume the knowledge base via the Progressive Consumption Rule on their next dispatch (item 4 of the dispatch prompt).

## Two-stage review (every phase)

Before marking any phase `completed`, run both stages — full checklists in `references/review-gates.md`:

1. **Spec Compliance** — does the output match the PRD / architecture decisions and IS conventions (paths, ports, zones)?
2. **IS Quality** — fail-closed security, Gate H, no Red Zone touch, shared-ui/IAM gating, `tsc`-only build.

## Recursive Unit Engine (سرپرست)

Hub owns unit-by-unit delivery for **every** phase skill. Schema: `assets/unit-review-schema.json` (stored in `state.json` → `phases.<phase>.units[]`). Full gates: `references/review-gates.md` § Recursive Unit Loop.

### Break → execute → board → fix

1. **Break:** before a phase executor runs, Hub writes ordered `units[]` (small scopes, `depends_on` respected, WIP cap respected).
2. **Execute:** spawn the phase skill on **one** unit only; pass the 4 mandatory dispatch fields (scope, paths, contract refs, KB instruction) + prior artifacts.
3. **Board:** that skill's specialist board reviews the unit (roles listed in each skill's `## Recursive Specialist Loop`).
4. **Exit unit:** board reports `0 critical, 0 major` **and** phase validator/build exit `0` on unit evidence → mark unit `approved`. Else `needs_fix`, increment `round`, re-task executor with findings. **Fail-then-retry → run the meta-learning hook before re-dispatch.**
5. **Cap:** max **3** fix rounds per unit. Still failing → unit `blocked`, Hub `ask questions` — never advance.
6. **Advance:** next unit only after current `approved`. Phase `completed` only when **all** units `approved` + two-stage review + Evidence over Claims.

### Change-request cascade

If the user asks to change any layer, Hub maps impact on the chain:

`PRD` ← `Architecture/OpenAPI` ← `DB/IAM` + `Workflows` ← `Backend` ∥ `Frontend` + `UI/UX` ← `QA` ← `Verify`

- Re-open **only** affected units (set `cascade_from`).
- Run the same recursive loop on those units in chain order (upstream first).
- Workflows (3c) re-open when process/status/OpenAPI internal callbacks change; UI/UX re-opens when routes/DESIGN_SYSTEM/pages change. QA re-runs for the affected stories.
- Do not re-approve untouched units; do not skip a dependent layer that consumes the change.
- User-initiated corrections always trigger the meta-learning hook (above).

### Hard rules

- No next unit / next phase while any open unit has critical/major > 0 or validator ≠ 0.
- WIP cap 3: never 4 in-flight units.
- Phase `retry_count` (max 2) still applies to whole-phase verification; unit `round` (max 3) is separate.
- Never mark phase `completed` from prose alone.

## Recursive Specialist Loop

Hub role (not a product builder):

- **Unit:** one phase slice recorded in `units[]` (or a cascade-affected set).
- **Board:** Hub + Spec Compliance + IS Quality reviewers (see `references/review-gates.md`).
- **Consistency:** every unit must keep Green/Yellow/Red, path/`NN` naming, and prior HITL decisions intact.
- **Exit:** all units `approved`, two-stage review pass, no open `blocked` unit, QA gate `PASS`.

## Planning

- For each phase, produce a `PLAN.md` (template in `assets/plan-template.md`) with 2–5 minute micro-tasks: file path, action, verify command, status.
- Re-run plan updates after every retry so the human can see exactly what changed.

## Final delivery

After Gate #2 approval, write `docs/ai-delivery/<product_slug>/delivery-report.md`:
- Files created (per zone: Green / Yellow / none-Red)
- Sprint history: `sprints/sprint-XX.md` goals vs. delivered stories; retrospective lessons recorded
- Working features vs. the 20% human remainder (real integrations, branding, production deploy)
- Open questions and risks

## Invariants

All phases MUST follow `.cursor/rules/gss-is-invariants.mdc`. The orchestrator refuses any phase output that violates it — that is a `failed` status with the violated rule cited, not a `completed` with a caveat.
