---
name: gss-scaffolding-workspace
description: Scaffolds the npm-workspaces skeleton for a new Integrated Systems (IS) product after Gate 1 approval, creating the Green Zone directories for service, microfrontend, database, and specs with package.json, tsconfig.json, vite.config.ts, and .env.example based on templates/is-monorepo, verifies a baseline workspace build, and records created paths in state.json. Activate when the user asks to scaffold, create the workspace skeleton, or set up the NN product folders for a GSS build.
metadata:
  brand: gss
  platform: integrated-systems
  phase: "3a"
---

# GSS Scaffolding Workspace (Phase 3a)

Creates the empty-but-valid product skeleton from the approved `ARCHITECTURE.md`. **Low freedom**: file layout is fixed by IS conventions; only values (slug, NN, port, DB name) come from the architecture.

## Inputs

- `docs/ai-delivery/<product_slug>/ARCHITECTURE.md` (approved at Gate #1)
- `docs/ai-delivery/<product_slug>/PLAN.md`
- `docs/ai-delivery/<product_slug>/state.json` (must show `hitl_approvals.gate_1.status = "approved"`)
- `templates/is-monorepo/` (structural template — read it, do not modify it)

## Refusal condition

If `state.json` has no approved Gate #1, stop and say so. Never scaffold on an unapproved architecture.

## Output (Green Zone only)

Create exactly these roots (values from `ARCHITECTURE.md`):

| Root | Contents |
|---|---|
| `services/<area>/<NN>-<product_slug>/` | `package.json` (name `<product_slug>-service`, `build: "tsc"`), `tsconfig.json`, `.env.example` (`PORT`, `DATABASE_URL`, `REDIS_URL`, `FLOW_RUNTIME_INTERNAL_SECRET`), `src/index.ts` (Express bootstrap + `GET /health` placeholder) |
| `frontends/<area>/<NN>-mf-<product_slug>/` | `package.json` (name `mf-<product_slug>`, Vite + React + MUI), `vite.config.ts` (free port, proxy `/api` → `:4000`), `tsconfig.json`, `index.html` (`dir="rtl"`, Vazirmatn), `src/main.tsx`, `src/App.tsx` |
| `databases/<area>/<NN>-<product_slug>/` | empty dirs: `migration/`, `seed/` (+ `.gitkeep`) — SQL is Phase 3b |
| `specs/medu-apps/<domain>/<product_slug>/` | empty dirs: `runtime/flow-specs/`, `runtime/form-specs/`, `runtime/presentation-specs/` (+ `.gitkeep`) — JSON specs are Phase 3b |

Rules:
- No business code here — skeleton only. No routes, no models, no pages beyond the minimal App shell.
- No Yellow Zone files created or edited (Gateway config, Shell, `packages/*` are Phase 4 patch documentation at the earliest).
- No Red Zone touch.
- All paths forward slash `/`.

## Verification (Evidence over Claims)

- [ ] `npm install` at repo root resolves the new workspaces (add workspaces entries are a Yellow patch — document in `docs/ai-delivery/<product_slug>/yellow-patches/workspace-patch.md`, do not edit root `package.json` in the product PR).
- [ ] Backend baseline: `npx tsc --noEmit -p services/<area>/<NN>-<product_slug>` exits 0.
- [ ] Frontend baseline: `npx vite build` (or `tsc --noEmit`) for the MF exits 0.
- [ ] `state.json` updated: `phases.scaffolding_workspace.status = "completed"`, `retry_count`, and `artifacts` listing every created path. Save the verification command output as evidence.

No `completed` status without the commands actually run and passing.

## Recursive Specialist Loop

Hub breaks scaffolding into units; this skill runs **one unit at a time**. Schema: `gss-orchestrating-delivery/assets/unit-review-schema.json`.

- **Unit:** one workspace slice — `services/<area>/<NN>-*`, `frontends/<area>/<NN>-mf-*`, `databases/<area>/<NN>-*`, or `specs/medu-apps/<domain>/<product_slug>/` (package.json/tsconfig/vite/.env.example for that slice).
- **Board:** `Monorepo Engineer`, `TSConfig/Build Reviewer`, `Zone Reviewer`.
- **Consistency:** shared `NN`/slug/area; skeleton-only (no business code); Green only; Yellow root workspace noted as patch doc, not edited in product PR; forward-slash paths.
- **Loop:** scaffold unit → board review → fix if critical/major > 0 (max **3** rounds) → next unit. After 3 failures → `blocked` + Hub `ask questions`.
- **Exit unit:** `0 critical, 0 major` **and** baseline `tsc` / `vite` (or `tsc --noEmit`) exit `0` for that unit. Phase complete only when all four workspace units are `approved`.
