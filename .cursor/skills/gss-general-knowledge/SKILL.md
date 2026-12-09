---
name: gss-general-knowledge
description: Recursive, cross-project portable meta-learning skill for the GSS (Integrated Systems) pipeline. Captures durable lessons when (a) a subagent task transitions from FAIL to PASS on retry, (b) the user rejects or manually corrects an output, or (c) an agile sprint/delivery completes. Runs the Recursive Attribution Protocol to classify root cause as ORCHESTRATOR_DEFECT or SUBAGENT_DEFECT, extracts the winning fix delta, abstracts away product-specific names, and promotes the rule into references/platform-knowledge-base.md or the responsible skill/validator. Also enforces the Progressive Consumption Rule: every subagent reads only its domain-tagged knowledge-base section before starting work. Activate automatically on the trigger events, or when the user says "record a lesson", "generalize this failure", "update the knowledge base", or asks which platform invariants apply to a GSS phase.
metadata:
  brand: gss
  platform: integrated-systems
  layer: meta-learning
---

# GSS General Knowledge — Recursive Meta-Learning

Meta-layer skill. It does not build product code. It turns failures and corrections into durable, portable platform knowledge that future subagent runs consume before they start.

## Triggers (automatic)

This skill activates without user request when any of:

1. **FAIL -> PASS on retry** — a subagent task failed once (lint/build/test/gate/smoke) and passed after a fix on retry. The first attempt is the anti-pattern; the retry diff is the winning fix.
2. **User rejection or manual correction** — the user rejects an artifact or edits it by hand. The user's edit is the authoritative delta.
3. **Sprint/delivery completion** — a GSS phase or the full pipeline reaches its HITL gate (Gate 1 approval, Gate 2 sign-off, or delivery-report.md written). Distill what each subagent had to do that should have been pre-known.

On trigger, the orchestrator (`gss-orchestrating-delivery` / `gss-supervisor`) dispatches this skill before the next subagent launch.

## Recursive Attribution Protocol

Goal: attribute every failure to exactly one owner and promote the fix so it never recurs in any project.

### Step 1 — Compare attempts

Line up: the failing output/artifact + error, the passing output/artifact + what changed. Isolate the **winning fix delta**: the minimal change that flipped FAIL to PASS. Ignore cosmetic noise.

### Step 2 — Classify root cause (strictly one of)

| Attribution | Definition | Example |
|---|---|---|
| `ORCHESTRATOR_DEFECT` | The defect lives in dispatch, not execution: missing handoff artifact (subagent never received `PLAN.md`/`DESIGN_SYSTEM.md`/prior phase state), oversized unit (one task spanned two phases), wrong dependency order (frontend launched before `DESIGN_SYSTEM.md` was locked, workflows before DB/IAM). Fix lands in `gss-supervisor` / `gss-orchestrating-delivery`. | Subagent guessed a port instead of reading `state.json`; retry passed after the orchestrator passed the artifact. |
| `SUBAGENT_DEFECT` | The subagent had correct inputs but broke a platform invariant or contract in its own `gss-<role>` skill. Fix lands in that role's skill or validator script. | `gss-building-backend` emitted JWT code; retry passed after removing it (Redis session is mandatory). |

Rule: if the same subagent would have failed again given the same inputs, it is `SUBAGENT_DEFECT`. If better inputs would have prevented the failure, it is `ORCHESTRATOR_DEFECT`.

### Step 3 — Extract the fix delta

Record three fields, each 1-3 lines, phrased so a fresh agent with no context can act on them:

- `--anti-pattern` — what the failed attempt did, stated as the wrong behavior.
- `--rule` — the mandatory rule that produces the correct behavior (from `.cursor/rules/*.mdc` where one exists).
- `--check` — the concrete verification (command, test name, grep pattern, or gate) that proves the rule holds.

### Step 4 — Abstract away product-specific names

Strip every product-specific identifier (e.g., `kms`, `internship`, `prereg`, module numbers `NN-*`) and replace with the generic role it played: `the service`, `the MF`, `the module`, `the phase`. The lesson must survive moving to a different repo. Port numbers, file paths, and rule names from the platform rules are payload — keep them exact.

### Step 5 — Promote

Promote into the narrowest correct location:

1. `references/platform-knowledge-base.md` under the matching `## [DOMAIN]` section — default, always.
2. The responsible skill's `SKILL.md` (e.g., `gss-building-backend/SKILL.md`) when the rule belongs to one role's checklist — only if the skill already exists and the rule fits its scope.
3. A validator script (e.g., a CI check) when the rule is mechanically verifiable and no validator covers it yet.

Never rewrite platform rules in `services/general/**` or Gateway middleware — that is Red Zone. Promoting means adding a lesson entry, not editing platform code.

## Progressive Consumption Rule

Every GSS subagent, **before starting work**, reads exactly one section of `references/platform-knowledge-base.md`: the one tagged to its role.

| Role | Domain tag |
|---|---|
| `gss-orchestrating-delivery`, `gss-supervisor`, `gss-analyzing-rfp`, `gss-architecting-solution`, `gss-scaffolding-workspace` | `[ORCHESTRATOR]` |
| `gss-provisioning-data-iam` | `[DATA-IAM]` |
| `gss-building-workflows` | `[WORKFLOW]` |
| `gss-building-backend` | `[BACKEND]` |
| `gss-building-frontend`, `gss-designing-ui-ux`, `gss-visual-identity` | `[FRONTEND]` |
| `gss-qa`, `gss-testing-qa`, `gss-verifier`, `gss-verifying-delivery` | `[QA]` |

Rules:

- Read **only** the tagged section. Do not read the whole knowledge base; other domains' entries are not actionable for that role and waste context.
- Treat each entry as binding: `Anti-Pattern` is what to avoid, `Rule` is what to do, `Check` is how the verifier will confirm it.
- `gss-verifying-delivery` reads ONLY `[QA]` (and `[ORCHESTRATOR]` if needed for gate/zone coordination) — never the full knowledge base (aligns with `.cursor/rules/gss-is-invariants.mdc` §10).
- After a lesson is promoted, the next run of the owning subagent consumes it automatically. That is the recursion: fail once, generalize once, never fail the same way again.

## Recording a lesson

Preferred: run the script (zero dependencies, Node ESM):

```
node .cursor/skills/gss-general-knowledge/scripts/record-lesson.mjs \
  --id ORCH-001 \
  --domain ORCHESTRATOR \
  --attribution ORCHESTRATOR_DEFECT \
  --anti-pattern "Subagent guessed service port instead of reading state.json" \
  --rule "Orchestrator passes handoff artifacts (PLAN.md, state.json) to every subagent launch" \
  --check "Subagent output cites artifact it read; ports match state.json"
```

Domains: `ORCHESTRATOR`, `DATA-IAM`, `WORKFLOW`, `BACKEND`, `FRONTEND`, `QA`.
Attributions: `ORCHESTRATOR_DEFECT`, `SUBAGENT_DEFECT`.

The script validates flags, rejects duplicate `--id`, appends the entry under the matching `## [DOMAIN]` heading, and prints a confirmation.

## Portability

- All paths in this skill and its references use Unix forward slashes `/`.
- The knowledge base and script contain no absolute paths; they resolve relative to the skill's own directory.
- To carry lessons into another project, copy `.cursor/skills/gss-general-knowledge/` (or its global copy at `~/.cursor/skills/gss-general-knowledge/`) as a whole.
