# GSS Delivery Pipeline

Portable map of the گماشتهٔ سایت‌ساز (GSS) RFP→site flow for Integrated Systems (IS) products.

Skills live under `.cursor/skills/`. Cursor subagents live under `.cursor/agents/` and each loads its skill on invoke. Hub: `gss-supervisor` → `gss-orchestrating-delivery`.

## Cycle

```
RFP
  → 1  gss-analyzing-rfp            (gss-analyst)
  → 2  gss-architecting-solution    (gss-architect)
  → [HITL GATE #1]
  → 3a gss-scaffolding-workspace    (gss-workspace)
  → 3b gss-provisioning-data-iam    (gss-data-iam)
  → 3c gss-building-workflows       (gss-workflow)
  → 4c₀ gss-visual-identity         (portable IS tokens/patterns)
       + gss-designing-ui-ux        (gss-ui-ux) — lock product DESIGN_SYSTEM.md
  → 4a gss-building-backend         (gss-backend)
       ∥ 4b gss-building-frontend   (gss-frontend)
       + 4c page audit              (gss-ui-ux) until 0 critical / 0 major per page
  → 5  gss-verifying-delivery       (gss-verifier)
  → [HITL GATE #2]
```

State file: `docs/ai-delivery/<product_slug>/state.json`  
Schema: `.cursor/skills/gss-orchestrating-delivery/assets/state-schema.json`

## Change cascade

When the user changes a layer, re-open only dependents, upstream first:

`PRD` ← `Architecture/OpenAPI` ← `DB/IAM` + `Workflows` ← `Backend` ∥ `Frontend` + `UI/UX` ← `Verify`

| Layer | Skill | Typical reopen trigger |
|---|---|---|
| PRD | `gss-analyzing-rfp` | New RFP scope / roles / entities |
| Architecture/OpenAPI | `gss-architecting-solution` | Port, zones, Flow-vs-CRUD, API paths |
| DB/IAM | `gss-provisioning-data-iam` | Schema, roles, `api_access_rules`, sections |
| Workflows | `gss-building-workflows` | Status machine, flow/form specs, seeds, callbacks |
| Backend | `gss-building-backend` | Routes, Gate H, `task.send` handlers |
| Frontend | `gss-building-frontend` | Pages, hooks, IAM component names |
| Visual identity | `gss-visual-identity` | Portable palette/type/shell/kartabl/states/chips |
| UI/UX | `gss-designing-ui-ux` | DESIGN_SYSTEM, page audit findings |
| Verify | `gss-verifying-delivery` | Smoke, zones, delivery report |

## Phase ownership (non-overlap)

- **3b** — product DDL, IAM/sso-parts, entity-core, presentation stubs. Not detailed flows.
- **3c** — state machines, `flow-specs`/`form-specs`, `flow_orchestrator` PUBLISHED seeds, Runtime/`X-Workspace-Id`/`businessKey`, Flow Monitor proof.
- **4c₀** — apply `gss-visual-identity`, then lock product `DESIGN_SYSTEM.md` before FE page units.
- **4b + 4c** — FE implements against locked DESIGN_SYSTEM + visual-identity; UI/UX audits with screenshot/DOM/Console/Network evidence.

## Hard bans

- No `git push` / PR/MR unless the user explicitly asks.
- No Red Zone edits without explicit «Platform Touch».
- Evidence over claims for every `completed` phase.
