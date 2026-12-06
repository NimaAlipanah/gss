# RTL shell pattern

## Direction

- Document root `dir="rtl"`
- MUI theme `direction: 'rtl'`

## Layout

| Part | Contract |
|---|---|
| Sidebar | Permanent on `md+`, `anchor="right"`, width **260px** |
| AppBar | Sticky, height 64px, `background.paper`, bottom `divider` |
| Logical start (right) | Product title `h6` + mobile menu toggle |
| Logical end (left) | **UserMenu** (name, active role, role switch, logout) — required |
| Content maxWidth | Operational kartabl/forms ≈ **1040**; KPI/reports ≈ **1400** |

Prefer `AppLayout` + `headerRightElement={<UserMenu …/>}` from shared-ui when migrating; custom AppShell must match the same contracts.

## Nav / access (UX only)

- Menu items via `hasSectionKeyAccess`
- Sensitive actions via `componentAccess`
- **Hide-over-Disable** for unauthorized actions (Tooltip only when temporarily disabled for form/data reasons)

## Breadcrumb / tables

- Breadcrumb on all inner routes except home dashboard
- Wide tables: sticky header + pin first column (title/code) on the right under horizontal scroll
