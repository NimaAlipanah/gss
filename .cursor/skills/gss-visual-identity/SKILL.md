---
name: gss-visual-identity
description: >-
  Defines the portable Integrated Systems (IS) visual identity for GSS microfrontends
  (palette, type, spacing, RTL shell, kartabl, status chips, Loading/Empty/Error). Use when
  locking DESIGN_SYSTEM.md Phase-0, aligning a product MF to shared-ui tokens, or extracting
  org-wide UI patterns without product-domain logic. Prefer this skill before inventing
  local colors, shells, or state views.
metadata:
  brand: gss
  platform: integrated-systems
  phase: "4c-0"
---

# GSS Visual Identity (Phase 4c-0)

Portable **org-wide** visual contracts for IS React+MUI RTL microfrontends. Product rules (roles, domain statuses, form codes) stay in `docs/ai-delivery/<product_slug>/DESIGN_SYSTEM.md`. This skill holds only reusable tokens and patterns.

## When to use

- Phase-0 design lock before page coding
- Aligning MF shell, chips, kartabl, StateViews to IS look
- Seeding or refreshing a product `DESIGN_SYSTEM.md` from org standards

## Do not put here

- Product role matrices, domain status enums, form IDs (F01…)
- Gateway/IAM/security rules (see `gss-is-invariants` / fail-closed rules)
- Red-zone platform edits

## Canonical references (one level)

| File | Topic |
|---|---|
| [tokens-is-palette.md](references/tokens-is-palette.md) | Color tokens + WCAG AA |
| [tokens-type-space.md](references/tokens-type-space.md) | Vazirmatn, `tnum`, 4px grid, radius |
| [pattern-shell-rtl.md](references/pattern-shell-rtl.md) | Sidebar 260 right, AppBar, UserMenu, sticky tables |
| [pattern-kartabl.md](references/pattern-kartabl.md) | Kartabl layout, SLA tag, review Drawer, decision buttons |
| [pattern-states.md](references/pattern-states.md) | StateViews + Persian HTTP copy |
| [pattern-status-chip.md](references/pattern-status-chip.md) | Soft-fill `sx` chips + non-color markers |
| [checklist-phase0.md](references/checklist-phase0.md) | Phase-0 lock checklist |

Also read sibling standards: `../gss-designing-ui-ux/references/ui-ux-standards.md`.

## Hard rules (summary)

1. **Palette** = `packages/shared-ui` sky primary `#0284c7`; links/text accent `#0369a1`. No LIMS teal/gold as base.
2. **Type** = Vazirmatn (prefer Tahoma fallback in product DESIGN_SYSTEM if needed); `tnum` on tables/KPI/tracking codes.
3. **Space** = 4px base; Paper radius 8; controls 6; kartabl cards 12 outlined.
4. **Shell** = `dir="rtl"`; sidebar `anchor="right"` width **260**; AppBar paper + divider; **UserMenu** required.
5. **Review body** = responsive **Drawer** (or full detail page), not Dialog. Destructive confirm may use Dialog.
6. **Access UI** = Hide-over-Disable; `componentAccess` on sensitive controls.
7. **States** = every data page has Loading / Empty / Error (403 / 502-503 / network) via shared StateViews pattern.
8. Status chips: central meta map + **`sx` soft-fill**; do not rely on raw MUI `color` alone; add Dot/Icon for sibling statuses.

## Workflow with other GSS skills

1. Hub / `gss-ui-ux` opens Phase-0 → author product `DESIGN_SYSTEM.md` using these references.
2. HITL approves DESIGN_SYSTEM → seed `page-audit-state.json`.
3. `gss-building-frontend` implements pages against locked DESIGN_SYSTEM + this skill.
4. `gss-designing-ui-ux` audits page-by-page (four lenses) until `0 critical / 0 major`.

## Outputs

- Product `DESIGN_SYSTEM.md` cites these reference files (not copy-paste of whole skill).
- MF uses `ThemeProvider` / `getTheme` from shared-ui; no parallel Button/Chip design system in the MF.

## Recursive Specialist Loop

Hub sequences visual-identity units; this skill runs **one concern at a time** (tokens, shell, kartabl pattern, or status-chip contract). Schema: `../gss-orchestrating-delivery/assets/unit-review-schema.json`.

- **Unit:** one reference file application into a product DESIGN_SYSTEM or MF shared foundation.
- **Board:** `UI Designer`, `UX Designer`, `System Designer`, `Graphic Designer` (via `gss-designing-ui-ux`).
- **Consistency:** matches this skill's `references/*` + product locked `DESIGN_SYSTEM.md`; shared-ui first; RTL; no product-domain leakage into this skill.
- **Loop:** apply reference → four-lens check → open critical/major for `gss-building-frontend` → re-check (max **3** rounds). After 3 failures → `blocked` + Hub ask questions.
- **Exit unit:** `0 critical, 0 major`. Never mark Phase-0 complete while visual identity contradictions remain open.
