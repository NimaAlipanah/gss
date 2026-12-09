---
name: gss-building-frontend
description: Builds the React + Vite + MUI microfrontend (fully RTL) for an Integrated Systems (IS) product in parallel with the backend (Phase 4b). Wires the /api proxy to the Gateway, the AuthGuard to visible-sections, renders forms and presentations from spec JSON via shared-ui DynamicFormRenderer and SpecPresentationView, gates every sensitive control with componentAccess, and documents the Shell tile Yellow Zone patch. Activate when the user asks to build, implement, or wire the frontend, pages, forms, kartabl, or IAM access for a GSS build.
metadata:
  brand: gss
  platform: integrated-systems
  phase: "4b"
---

# GSS Building Frontend (Phase 4b)

Implements the product microfrontend inside the Phase-3a skeleton. **Runs in parallel with `gss-building-backend` (4a)** — coordinate only through `state.json` and the locked `openapi.yaml` (typed contract for API calls).

## Inputs

- `docs/ai-delivery/<product_slug>/ARCHITECTURE.md` + `openapi.yaml` (locked)
- `frontend_access_sections` (from Phase 3b `sso-parts/02-iam-roles-and-api-access.sql`)
- `specs/medu-apps/<domain>/<product_slug>/runtime/form-specs/` + `presentation-specs/`
- Shared UI: `packages/shared-ui-base` (or `packages/shared-ui` in the campaign repo — pick the one present in the target repo)
- Invariants: `.cursor/rules/gss-is-invariants.mdc` + `.cursor/rules/shared-ui-iam-access.mdc`

## Output — `frontends/<area>/<NN>-mf-<product_slug>/`

Structure:
```
vite.config.ts           # free port, proxy /api -> :4000
index.html               # dir="rtl", Vazirmatn
src/
  main.tsx / App.tsx     # Router + AuthGuard wrapper
  config/
    iamPageComponents.ts # routePath + componentName map, helper access('name')
    apiEndpoints.ts      # typed from openapi.yaml
  types/                 # from openapi.yaml
  hooks/                 # data-fetching hooks (query wrappers)
  pages/                 # entry, kartabl (worklist), detail, report pages
  components/            # status badge, timeline, shared pieces
  styles/
```

## Mandatory requirements

1. **Proxy** — `vite.config.ts` proxies `/api` to Gateway `:4000`. No direct service calls, no `any` in API types.
2. **AuthGuard** — wrapped router connected to `/api/v1/sso/me/<app>/visible-sections` (`frontend_access_sections`). UI gating only — the API enforces its own access.
3. **Spec-driven rendering** — forms via `DynamicFormRenderer` (or `DynamicFormWithSubmit` for decision buttons) fed by `form-specs` JSON; reports/dashboards via `SpecPresentationView` from `presentation-specs`. Field types: text, textarea, number, date, select, radio, checkbox, file, row-repeater; honor `required`, `readOnly`, `dependsOn`, `options`.
4. **shared-ui first** — `Button` (`primary` | `secondary` | `danger`), `DataGrid`, `Dialog`, `TextField`, `Alert` from shared-ui. MUI raw only for gaps (Autocomplete, Tabs, Chip, complex Select).
5. **Component IAM** — every sensitive control (button, dialog, grid action, export) carries `componentAccess={{ routePath, componentName }}`; large blocks wrapped in `RequireComponentAccess`; names centralized in `iamPageComponents.ts` (CRUD conventions: `add-form`, `edit-form`, `delete-item`, `export-json`, `*-list`). Dialogs switch `add-form`/`edit-form`.
6. **RTL everywhere** — `dir="rtl"`, Vazirmatn, shared-ui `Alert` spacing via `className` (not `sx`).

## Yellow Zone (document, do not edit)

The Shell needs a tile/entry for this MF. **Do not edit `apps/shell` in the product PR.** Write `docs/ai-delivery/<product_slug>/yellow-patches/shell-tile.md`:
- Proposed `frontendUrls.ts` + `routes.tsx` entries (MF name, port, base path, section labels)
- Branch: `platform/add-<product-slug>-tile`
Record it in `state.json` → `yellow_zone_patches[]`.

## Instructions

- **Design Modes:**
  - **Mode A (Standard IS Build):** Follow locked `docs/ai-delivery/<product_slug>/DESIGN_SYSTEM.md` (from `gss-designing-ui-ux` Phase 0), `.cursor/skills/gss-visual-identity/SKILL.md` (+ `references/`), and `.cursor/skills/gss-designing-ui-ux/references/ui-ux-standards.md`.
  - **Mode B (Visual Redesign Wave):** Follow `.cursor/skills/senior-ui-ux-redesign/SKILL.md` (5-failure-mode diagnostic + 60-30-10 tokens). **Mandatory HITL Stop:** if Mode B tokens conflict with a locked `DESIGN_SYSTEM.md`, stop and obtain explicit HITL approval before modifying theme tokens.
- Consume UI/UX audit tasks from `docs/ai-delivery/<product_slug>/page-audit-state.json`; fix `critical`/`major` before asking for re-audit.

## Page patterns (from flow-specs)

- Applicant form node → entry page: `DynamicFormWithSubmit`, decisions mapped (SUBMIT→primary, SAVE_DRAFT→secondary).
- Review/approval node → kartabl page: `DataGrid` of items pending for the caller role; detail page with form + APPROVE/REJECT/RETURN (RETURN takes a comment).
- `task.send` → status badge in lists + timeline in detail (who, when, decision).

## Invariants check (deterministic gate)

Before any page unit is approved, run:

`node .cursor/skills/gss-building-frontend/scripts/check-frontend-invariants.mjs --mf frontends/<area>/<NN>-mf-<product_slug>`

Exit 0 required (JSON report on stdout; `--out` to save). The script checks, read-only:

1. `shared_ui_guard` — `AuthGuard` / `RouteSectionGuard` imported from the shared-ui package in `App.tsx`/`main.tsx`.
2. `no_raw_http_bypass` — no `fetch`/`axios` call to an absolute service URL (`http(s)://localhost:NNNN`); all API traffic via the `/api` proxy to Gateway `:4000`.
3. `rtl_compliance` — `index.html` carries `dir="rtl"` (or `lang="fa"`) and Vazirmatn is referenced.

Any `FAIL` blocks the frontend unit (fix, re-run, exit 0). Do not mark a page unit `approved` while the script fails.

## Verification (Evidence over Claims)

- [ ] `check-frontend-invariants.mjs` exits 0 (saved JSON report).
- [ ] `vite build` exits 0 (saved output).
- [ ] Every PRD/ARCHITECTURE page exists and routes; forms render from form-specs (screenshot or render check).
- [ ] `componentAccess` present on all sensitive controls (grep count vs control list).
- [ ] `iamPageComponents.ts` covers every page/component; API types come from `openapi.yaml` (no `any`).
- [ ] `state.json`: `phases.building_frontend.status` + artifacts + evidence. No `completed` without the build passing.
- [ ] Every recursive unit `approved` before phase `completed`.

## Recursive Specialist Loop

Hub breaks the MF into units; this skill runs **one page/route at a time**. Schema: `gss-orchestrating-delivery/assets/unit-review-schema.json`.

- **Unit:** one page/route (kartabl, inbox, settings, search, …) including its `iamPageComponents` entries and API hooks — never a whole-app rewrite in one unit.
- **Board:** implementation review with `gss-designing-ui-ux` four-lens board (UI/UX/System/Graphic) via Hub — do not self-approve visual quality.
- **Consistency:** locked `DESIGN_SYSTEM.md` + `gss-visual-identity` + `gss-designing-ui-ux/references/ui-ux-standards.md`; prefer `packages/shared-ui` (`AuthGuard`, `DynamicFormRenderer`/`DynamicFormWithSubmit`, `SpecPresentationView`, `componentAccess`); RTL; proxy `/api` → Gateway `:4000` only.
- **Loop:** build page → invariants check exit 0 → hand to UI/UX audit unit (part of QA gate) → fix filed critical/major (max **3** rounds) → next page. After 3 failures → `blocked` + Hub `ask questions`.
- **Exit unit:** `check-frontend-invariants.mjs` exit `0` **and** UI/UX page `approved` (`0 critical, 0 major`) **and** `vite build` (or unit `tsc --noEmit`) exit `0`.
