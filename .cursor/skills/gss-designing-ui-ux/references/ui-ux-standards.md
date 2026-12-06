# UI/UX Standards — IS Microfrontends (MUI + RTL)

Canonical standards for `gss-designing-ui-ux` and `gss-building-frontend`. Product visual lock lives in `docs/ai-delivery/<product_slug>/DESIGN_SYSTEM.md`.

## TOC

1. Color (IS palette)
2. Typography
3. Spacing
4. RTL and Persian
5. Shared components (`packages/shared-ui`)
6. Loading / Empty / Error
7. Accessibility and privacy
8. Role-based UI access
9. Visual hierarchy

## ۱. Color (IS palette)

Lock tokens in `DESIGN_SYSTEM.md` (CSS variables). Prefer calm institutional hues; avoid default AI looks (purple-indigo gradient hero, warm cream+#terracotta serif, broadsheet hairlines).

Required token groups: `--color-bg`, `--color-surface`, `--color-text`, `--color-muted`, `--color-primary`, `--color-primary-contrast`, `--color-success|warning|error|info`, `--color-border`.

Status badges map to semantic colors only (no one-off hex in pages).

## ۲. Typography

- Default UI font: **Vazirmatn** (not Inter/Roboto/Arial/system).
- Define scale in `DESIGN_SYSTEM.md`: `display`, `h1–h3`, `body`, `caption` with rem sizes and weights.
- Persian copy for labels, errors, empty states, placeholders.

## ۳. Spacing

- Base unit `4px`; scale `4 / 8 / 12 / 16 / 24 / 32 / 48`.
- Page padding and section gaps from the scale only — no magic numbers in page CSS.
- Dense tables may use 8; forms prefer 16 between fields.

## ۴. RTL and Persian

- App root `dir="rtl"`.
- Digits in UI: Persian `۰–۹` unless technical id (UUID).
- Dates: Jalali in user-facing views; API may keep ISO.
- Icons/margins on the logical RTL side; shared-ui `Alert` spacing via `className` (not crowded `sx`).

## ۵. Shared components (`packages/shared-ui`)

Prefer shared-ui (or `packages/shared-ui-base` if that is what the repo has):

- `Button` (`primary` | `secondary` | `danger`), `TextField`, `DataGrid`, `Dialog`, `Alert`
- Forms: `DynamicFormRenderer` / `DynamicFormWithSubmit` from form-specs
- Reports: `SpecPresentationView` from presentation-specs
- Access: `AuthGuard`, `RequireComponentAccess`, `componentAccess={{ routePath, componentName }}`

Raw MUI only for gaps (Autocomplete, Tabs, Chip, complex Select). Do not invent parallel design-system components in the MF.

## ۶. Loading / Empty / Error (mandatory)

| State | Pattern |
|---|---|
| Loading | `Skeleton` matching content shape; full-page spinner only for first boot |
| Empty | Persian guidance + one clear CTA |
| Error | Non-technical Persian message + Retry; tech detail only in console/log |

Every list/detail/form page covers all three.

## ۷. Accessibility and privacy

- Sufficient contrast; keyboard focus on interactive controls; `aria-label` on icon-only actions.
- Role DTO privacy: expert worklists without submitter identity when required; public pages without judge identity/scores.
- Errors must not leak secrets or stacks.

## ۸. Role-based UI access

- Hide unauthorized controls (do not show disabled bait).
- `AuthGuard` + `visible-sections` for routes/menus.
- `componentAccess` on every sensitive control; names in `iamPageComponents.ts`.
- UI gate never replaces server ACL/IDOR.

## ۹. Visual hierarchy

- One job per section; one headline + short support line.
- Dashboard: KPI row first; kartabl: status badge + SLA cue; multi-step forms: `Stepper` + clear prev/next; draft separate from submit.
- Cards only as interaction containers — no decorative card chrome in heroes.
