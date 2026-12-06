# IS Architecture Guide (Phase 2 Decision Reference)

Compact decision reference for `gss-architecting-solution`. Full non-negotiable rules live in `.cursor/rules/gss-is-invariants.mdc`; this guide is the how-to on top of them.

## TOC

1. Numbering & paths (`NN-*`)
2. Ports
3. Database naming & pools
4. Role mapping (`role_spec@organ_path[#tag]`)
5. Flow vs CRUD decision
6. Green / Yellow / Red zoning
7. API contract conventions

## 1. Numbering & paths (`NN-*`)

- `NN` = two-digit sequence, **next free number** in the target area. List `services/<area>/` before picking; never reuse a taken number.
- Layout (all forward slash):
  - `services/<area>/<NN>-<product_slug>/`
  - `frontends/<area>/<NN>-mf-<product_slug>/`
  - `databases/<area>/<NN>-<product_slug>/`
  - `specs/medu-apps/<domain>/<product_slug>/`
- `<area>` is `assessment` for product modules in the IS monorepo; `<domain>` is the spec domain folder (e.g. `education`, `legal`).

## 2. Ports

Standard IS ports (never reuse): Gateway `4000`, SSO `3002`, IAM `3003`, Base Entity `4001`, Spec Kernel Exec `3016`, Flow Runtime `4021`, Flow Admin `4022`, Flow Monitor `4023`, Shell `5173`.

- Product **backend services**: pick a free port in the `3xxx` range not used above (campaign env uses e.g. `3022` for internship — avoid campaign ports when targeting production, and avoid `4021-4023` regardless).
- Product **microfrontends (Vite)**: `517x` range, next free (campaign env: `5176` SSO MF, `5177` IAM MF, `5182` base-entity MF — pick the next free one).
- Record the chosen port in `ARCHITECTURE.md` and in the service `.env.example` (`PORT=`) and the MF `vite.config.ts`.
- Every MF proxies `/api` → Gateway `:4000`. Frontends never call services directly.

## 3. Database naming & pools

- One dedicated PostgreSQL DB per service. Campaign env convention: `campaign_<product_slug>` (the campaign setup creates `campaign_*` DBs and never touches others).
- Two pools: `readWritePools = { read, write }` — read pool for queries, write pool for mutations.
- **Gate H**: at startup the service only checks `schemaReadiness` read-only. DDL, GRANT, seed are separate **new idempotent** SQL files in `databases/<area>/<NN>-<product_slug>/`, applied by provisioning (Phase 3b), never by the service.

## 4. Role mapping

Template: `role_spec@organ_path[#tag]`.

| Level | Org type | Example path |
|---|---|---|
| 2 | HQ / ستاد | `IR2O2` |
| 3 | Province / استان | `IR2O201` |
| 4 | Region / منطقه | `IR2O20101` |
| 5 | School / مدرسه | `IR2O2010101` |

- Every `requirements.json` role becomes one or more `role_spec@organ_path` entries (a role may exist at multiple levels).
- `#tag` optional for role variants (e.g. read-only observer).
- Territory is derived from the session's org path (server-side), never from client input.

## 5. Flow vs CRUD decision

Use **Flow** (Flow Runtime + spec) when the feature is:
- multi-step with different actors per step, or
- a state machine with approval/rejection/return, or
- needs callbacks to other services (`task.send`).

Use **CRUD** (direct Express routes) when:
- single-actor create/read/update/delete on a record, or
- lookup/list with filters.

Flow callback rules (binding):
- Mount before normal auth, but guard with **both**: `x-internal-secret` header (`FLOW_RUNTIME_INTERNAL_SECRET`, identical on flow-runtime and product service) **and** a business gate re-validated on DB.
- Callbacks must be idempotent and fail-closed.

Write one table row per feature: `feature | Flow|CRUD | reason`.

## 6. Green / Yellow / Red zoning

| Zone | Paths | Phase 2 stance |
|---|---|---|
| 🟢 Green | `services/<area>/<NN>-*`, `frontends/<area>/<NN>-mf-*`, `databases/<area>/<NN>-*`, `specs/medu-apps/<domain>/<product_slug>/` | everything the product PR creates |
| 🟡 Yellow | `apps/gateway/src/config/services.ts`, `apps/shell` (frontendUrls, routes), `packages/*`, sso-parts | list each needed wiring as a proposed patch: branch `platform/<desc>`, ≤ ~5 files, one file per patch row |
| 🔴 Red | `services/general/*`, `apps/gateway/src/middleware/**`, `apps/gateway/src/lib/**` | **zero** changes; if the RFP seems to require one, raise it as an open question / Platform Touch request — do not plan it |

## 7. API contract conventions

- All paths under `/api/v1/*` (e.g. `/api/v1/<product_slug>/...`).
- Per endpoint document: methods, allowed roles (`role_spec@organ_path` entries), request/response shape, and the fail-closed notes: ACL check, IDOR guard (owner/school/territory), state-machine precondition, client fields that are stripped/never trusted.
- Every endpoint in `openapi.yaml` gets an `api_access_rules` row in Phase 3b; anything unregistered is 403 by default.
- Identity comes only from Gateway-injected headers: `X-User-Id`, `X-Username`, `X-Active-Role`, `X-User-Roles`, `X-Workspace-Id`.
