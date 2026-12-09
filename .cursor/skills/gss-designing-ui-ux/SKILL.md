---
name: gss-designing-ui-ux
description: Runs a four-lens UI/UX/System/Graphic design board for IS microfrontends (Phase 4c). Locks docs/ai-delivery/<product_slug>/DESIGN_SYSTEM.md before frontend coding, then route-by-route audits pages and states with real screenshot/DOM/Console/Network evidence, files critical/major tasks for gss-building-frontend, and re-reviews until 0 critical and 0 major before the next page. Activate when the user asks for a design system, UI/UX audit, visual consistency, RTL polish, page quality review, or DESIGN_SYSTEM for a GSS product.
metadata:
  brand: gss
  platform: integrated-systems
  phase: "4c"
---

# GSS Designing UI/UX (Phase 4c)

Four-lens board: **UI Designer / UX Designer / System Designer / Graphic Designer**. Does not replace `gss-building-frontend` coding — locks visual language, audits live pages, and returns fix tasks to the frontend skill.

## Sequencing (deterministic gate)

- **Design Modes:**
  - **Mode A (New Build / Phase 0 Lock):** Base `DESIGN_SYSTEM.md` on `.cursor/skills/gss-visual-identity/SKILL.md` and seed `page-audit-state.json`.
  - **Mode B (Visual Redesign Wave):** Apply `.cursor/skills/senior-ui-ux-redesign/SKILL.md` (diagnose the 5 failure modes on live UI first; 60-30-10 token logic). **Mandatory HITL Stop:** if Mode B overrides a locked `DESIGN_SYSTEM.md` (e.g. IS cyan `#0284c7` vs Cobalt `#2563EB`), stop and require explicit HITL approval before unlocking or editing `DESIGN_SYSTEM.md`.
- **Before `gss-frontend`:** Phase 0 below (lock `DESIGN_SYSTEM.md` + page specs, init `page-audit-state.json`) is a HARD prerequisite — no FE page unit is dispatched until Phase 0 is `approved`.
- **After `gss-frontend`:** post-implementation visual/accessibility audits (per-page screenshot/DOM/Console/Network review, `page-audit-state.json` entries) run as part of the **QA review gate** (`gss-qa`), i.e. after each page is built. The audit loop below is that gate's visual half.

## Inputs

- `docs/ai-delivery/<product_slug>/ARCHITECTURE.md` + PRD pages/roles
- `frontend_access_sections` / planned routes from Phase 3b
- Specs: form-specs + presentation-specs (and flow pages from Phase 3c when present)
- Standards: `references/ui-ux-standards.md`
- Org visual identity: `../gss-visual-identity/SKILL.md` + its `references/` (portable tokens/patterns; no product domain)
- MF under `frontends/<area>/<NN>-mf-<product_slug>/` (for audit after pages exist)
- Invariants: `.cursor/rules/gss-is-invariants.mdc` + shared-ui IAM access rules

## Phase 0 — Lock design system (before frontend coding)

Write and lock:

`docs/ai-delivery/<product_slug>/DESIGN_SYSTEM.md`

Base portable contracts on **`gss-visual-identity`** (palette, type/space, shell, kartabl, states, status chips, Phase-0 checklist). Product DESIGN_SYSTEM adds domain roles/statuses/routes only.

Must include:

1. **Color** — IS palette tokens (bg/surface/text/muted/primary/semantic/border) — see `gss-visual-identity/references/tokens-is-palette.md`
2. **Typography** — Vazirmatn + type scale — `tokens-type-space.md`
3. **Spacing** — 4px base scale
4. **RTL rules** — `dir="rtl"`, Persian digits/dates, logical icon sides — `pattern-shell-rtl.md`
5. **Shared components** — which `packages/shared-ui` (or `shared-ui-base`) primitives are mandatory
6. **Loading / Empty / Error** — page-level patterns — `pattern-states.md`
7. **Role-based access** — hide vs show; `componentAccess` naming conventions for this product

Hub **MUST NOT** start substantive `gss-building-frontend` page units until `DESIGN_SYSTEM.md` exists and Phase-0 board marks it `approved` (`0 critical, 0 major`).

Also init audit ledger:

`docs/ai-delivery/<product_slug>/page-audit-state.json`

Schema: `assets/page-audit-state.schema.json`. Seed one entry per planned route × key state (`default`, `loading`, `empty`, `error`, role variants as needed) with `status: "pending"`.

## Page-by-page audit loop

For each route in `page-audit-state.json` order:

1. Ensure frontend unit built the page (or stub sufficient for evidence).
2. Collect **real evidence** (not claims):
   - Screenshot of the viewport
   - DOM/accessibility notes (landmarks, focus, `dir`)
   - Console: no unexpected errors
   - Network: calls only via `/api` → Gateway; no direct service hosts
3. Review with **all four lenses**:

| Lens | Focus |
|---|---|
| UI Designer | Layout, hierarchy, spacing, component use vs DESIGN_SYSTEM |
| UX Designer | Task flow, empty/error recovery, CTA clarity, cognitive load |
| System Designer | shared-ui reuse, IAM gates, RTL consistency, route/state coverage |
| Graphic Designer | Color/type contrast, density, visual noise, brand coherence |

4. Severity: `critical` | `major` | `minor` | `nit`.
5. File every `critical`/`major` as a concrete task for **`gss-building-frontend`** (path + defect + expected fix). Update the page entry `findings[]`, `round++`.
6. After frontend fixes: re-audit **same page** until **`0 critical, 0 major`**.
7. Only then set page `status: "approved"` and move to the **next** page.

Cap: max **3** fix rounds per page. Still failing → `blocked` + Hub `ask questions`.

## Outputs

- `docs/ai-delivery/<product_slug>/DESIGN_SYSTEM.md` (locked)
- `docs/ai-delivery/<product_slug>/page-audit-state.json` (all planned pages `approved`)
- Optional evidence folder: `docs/ai-delivery/<product_slug>/ui-audit/<route-slug>/` (screenshots + notes)
- `state.json` → `phases.designing_ui_ux`

## Hard rules

- Evidence over claims: no `approved` without screenshot/DOM/Console/Network notes for that page state.
- Do not edit Red Zone or rewrite product business logic here.
- Forward slashes only; no hardcoded product slug outside Examples.
- UI access is UX only — never treat hidden buttons as server security.

## Verification (Evidence over Claims)

- [ ] `DESIGN_SYSTEM.md` present and Phase-0 board `approved` before FE page coding.
- [ ] `page-audit-state.json` lists every PRD/ARCHITECTURE route; each `approved` with `0 critical, 0 major`.
- [ ] Evidence artifacts exist for each approved page.
- [ ] Frontend fix tasks for prior findings are closed or explicitly waived by Hub+user.
- [ ] `state.json`: `phases.designing_ui_ux.status = "completed"` + artifacts + evidence.
- [ ] Every recursive unit `approved` before phase `completed`.

## Examples

For a product with kartabl + submit form: Phase 0 locks DESIGN_SYSTEM; audit ` /kartabl` (empty+loaded) then `/submit` (draft+validation error) before marking Phase 4c complete. Illustrative only.

## Recursive Specialist Loop

Hub sequences UI/UX units; this skill runs **one page (or Phase-0 design-system) at a time**. Schema: `gss-orchestrating-delivery/assets/unit-review-schema.json`.

- **Unit:** Phase-0 `DESIGN_SYSTEM.md`, **or** one route + its states in `page-audit-state.json`.
- **Board:** `UI Designer`, `UX Designer`, `System Designer`, `Graphic Designer`.
- **Consistency:** matches `gss-visual-identity` references + `references/ui-ux-standards.md` + locked `DESIGN_SYSTEM.md`; shared-ui first; RTL; Loading/Empty/Error; role hide + `componentAccess`.
- **Loop:** evidence pass → four-lens review → open critical/major for `gss-building-frontend` → re-audit (max **3** rounds) → next page. After 3 failures → `blocked` + Hub `ask questions`.
- **Exit unit:** `0 critical, 0 major` with evidence attached. Never advance while the current page has open critical/major.
