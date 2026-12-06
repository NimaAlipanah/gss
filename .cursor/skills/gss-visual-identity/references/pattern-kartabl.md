# Kartabl, SLA, review Drawer

## Kartabl structure

1. Header: `h5` title + one-line purpose
2. Filter bar: key status tabs + title/code search + date range + clear filters
3. Case cards: tracking code (`tnum`), title, category/branch, status chip, **SLA** tag, primary action

## SLA indicator

| Remaining | UI |
|---|---|
| > 48h | `caption` muted + clock icon |
| ≤ 48h | Amber soft `#fff4e0` / `#8a5a12` + exact remaining text |
| Overdue | Red soft `#fee2e2` / `#991b1b` + «مهلت گذشته» |

## Review container

- **Forbidden:** Dialog for long review body text
- **Required:** right Drawer or full detail page so reviewer sees content + actions together
- Drawer width:
  - `lg+`: 560–680px
  - `md` with 260 sidebar: `min(560px, calc(100vw - 280px))` or detail page
  - `< md`: full width `100vw` or navigate to full-page detail
- Diff view when comparing revisions / merge candidates
- Privacy: hide submitter identity in expert review UI when product requires it

## Decision button hierarchy (Fitts)

- Right: positive — `Button` primary
- Middle: corrective — secondary
- Left (≥24px gap): destructive — danger + **confirm Dialog** with required reason

Destructive confirm Dialog is allowed; review-body Dialog is not.
