---
name: gss-building-backend
description: Builds the Express + TypeScript backend service for an Integrated Systems (IS) product in parallel with the frontend (Phase 4a). Implements readWritePools, the read-only Gate H schemaReadiness startup check, Gateway-header-only identity, fail-closed route security, task.send flow callbacks guarded by x-internal-secret, and a tsc-only build, then documents the Gateway Yellow Zone patch without touching the real gateway config. Activate when the user asks to build, implement, or wire the backend service, API routes, flow callbacks, or DB pools for a GSS build.
metadata:
  brand: gss
  platform: integrated-systems
  phase: "4a"
---

# GSS Building Backend (Phase 4a)

Implements the product service inside the Phase-3a skeleton. **Runs in parallel with `gss-building-frontend` (4b)** — coordinate only through `state.json` and the locked `openapi.yaml` (the shared contract).

## Inputs

- `docs/ai-delivery/<product_slug>/ARCHITECTURE.md` + `openapi.yaml` (locked)
- `databases/<area>/<NN>-<product_slug>/<product_slug>.schema.sql`
- `specs/medu-apps/<domain>/<product_slug>/` (flow-specs, form-specs, entity-core-specs)
- `.cursor/rules/gss-is-invariants.mdc` + `reference/is-campaign/.cursor/rules/product-api-security-fail-closed.mdc`

## Output — `services/<area>/<NN>-<product_slug>/`

Structure:
```
src/
  index.ts               # Express bootstrap, mount routes, error handler, GET /health
  db/
    index.ts             # pool init
    readWritePools.ts    # two SEPARATE pools: read (queries) + write (mutations)
    schemaReadiness.ts   # Gate H: read-only check only
  middleware/
    auth.ts              # identity from Gateway headers ONLY
    access.ts            # assertModuleWriteAccess / territory / IDOR guards
  routes/                # one file per feature (from flow-specs / openapi.yaml)
  controllers/           # HTTP handlers: validate, delegate, response shape
  services/              # business logic + state machine transitions
  models/                # one file per entityCore table
  lib/                   # roleNotation, accessFilter (org-path filtering)
  integrations/          # external clients (mock for local)
tests/                   # happy + bypass test per mutation
```

## Mandatory requirements

1. **`readWritePools.ts`** — separate read and write pools (`readWritePools = { read, write }`). Mutations only via the write pool; queries via read.
2. **Gate H (`schemaReadiness.ts`)** — at startup, **read-only** readiness check. **Zero** DDL, GRANT, or seed at startup. Missing schema ⇒ fail fast, do not attempt to fix it.
3. **Identity** — only from Gateway-injected headers: `X-User-Id`, `X-Username`, `X-Active-Role`, `X-User-Roles`, `X-Workspace-Id`. Never read identity from body/query.
4. **Fail-closed routes** (`product-api-security-fail-closed.mdc` checklist) — every mutation route: auth → module ACL → ownership/IDOR → state-machine precondition → authoritative re-validation (catalog/policy/DB, recompute amounts, strip client-bypass fields like `status`, `*_bypass`, `total_cost`) → persist. Every `GET :id` and mutation: IDOR guard by owner/school/territory.
5. **Flow callbacks (`task.send`)** — mounted before normal auth, guarded by **both** `x-internal-secret` (value `FLOW_RUNTIME_INTERNAL_SECRET`, identical to flow-runtime) **and** a business gate re-validated on DB. Idempotent, fail-closed. Without the secret or the gate ⇒ no side-effect.
6. **Build** — `package.json` `build` = `tsc` only (no esbuild/frontend tooling). Verify `dist/` contains no `from './x.js'`-style strings.

## Yellow Zone (document, do not edit)

The Gateway proxy entry is required. **Do not edit `apps/gateway/src/config/services.ts` in the product PR.** Instead write `docs/ai-delivery/<product_slug>/yellow-patches/gateway-route.md`:
- Proposed diff (add the `<product_slug>` service → its port)
- Reason (product API must be reachable via `/api/v1/<product_slug>/*`)
- Branch: `platform/add-<product-slug>-proxy`
Record it in `state.json` → `yellow_zone_patches[]`.

## Instructions

- Run the Phase-4a invariant checker before reporting completion:
  `node .cursor/skills/gss-building-backend/scripts/check-backend-invariants.mjs services/<area>/<NN>-<product_slug>/`
- **Validator loop:** Run validator → fix reported errors → repeat until exit 0. Do not mark the phase complete while the checker fails.
  Exit 0 is required; attach its output as evidence.

## Verification (Evidence over Claims)

- [ ] Service boots: `GET /health` returns 200 on its port (saved output).
- [ ] `tsc` build exits 0; `dist/` grep shows zero `from './x.js'` strings (saved).
- [ ] Every `openapi.yaml` operation has a registered route (route list saved).
- [ ] One happy + one bypass test per mutation route passes (bypass ⇒ 403/409, saved).
- [ ] Gate H verified: startup runs no DDL (inspect `schemaReadiness.ts` + boot log).
- [ ] `state.json`: `phases.building_backend.status` + artifacts + evidence. No `completed` without these running.
- [ ] Every recursive unit `approved` before phase `completed`.

## Recursive Specialist Loop

Hub breaks the service into units; this skill runs **one unit at a time**. Schema: `gss-orchestrating-delivery/assets/unit-review-schema.json`.

- **Unit:** one route/module, one Flow `task.send` callback group, or one outbound client (Flow Runtime / Base Entity) + its tests.
- **Board:** `Backend Engineer`, `IS Invariants/Gate-H Auditor`, `Fail-Closed Security Reviewer`.
- **Consistency:** Gateway headers only; mutations ACL+IDOR+state-machine+strip-bypass; callbacks `x-internal-secret` + DB gate; `readWritePools`; no DDL at boot; `tsc`-only build.
- **Loop:** implement unit → board review → fix if critical/major > 0 (max **3** rounds) → next unit. After 3 failures → `blocked` + Hub `ask questions`.
- **Exit unit:** `0 critical, 0 major` **and** `check-backend-invariants.mjs` exit `0` (plus unit happy/bypass tests when the unit is a mutation surface).
