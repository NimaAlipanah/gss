# Shared UI primitives — mf-lims

Focus directory: `frontends/assessment/04-mf-lims/src/components/ui/` and `primitives/`.

## Button — `components/ui/button.tsx`
CVA variants: default (brand), secondary, outline, ghost, danger, success. Sizes: default/sm/lg/icon. Rounded-xl, focus ring brand/40.

## Input / Textarea / Badge / Pagination / ViewSwitcher / Modal / ConfirmModal / Toast
Standard form and feedback primitives under `components/ui/*`.

## PageHeader — `components/ui/page-header.tsx`
Page title + subtitle + actions slot (redesign: add eyebrow/breadcrumb for wayfinding).

## SurfaceCard / MetricCard
Card shells for sections and KPI strips.

## InquiryTable — `components/widgets/InquiryTable.tsx`
Dense RTL table: row, tracking code, title, applicant, date, StatusBadge, SLABadge, details action; selected row highlight.

## Admin/Portal shells
See `layouts.md` for full chrome behavior.

When redesigning: prefer Brand B tokens from `design-system.md` over legacy `#1e40af` / near-black sidebar.
