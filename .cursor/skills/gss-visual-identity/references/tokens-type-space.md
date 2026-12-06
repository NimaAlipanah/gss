# Typography, spacing, radius

## Font

- Primary: **Vazirmatn**
- Prefer product fallback `Tahoma, sans-serif` when locking DESIGN_SYSTEM (shared-ui stack may still list Roboto; optional Yellow sync later)

## Type scale

| Level | Size | Weight | Use |
|---|---|---|---|
| h4 | 2rem (32px) | 700 | Full-page errors only |
| h5 | 1.5rem (24px) | 700 | Page title / KPI number |
| h6 | 1.25rem (20px) | 600 | Section, AppBar, Drawer title |
| body1 | 1rem (16px) | 400 | Forms, reading text |
| body2 | 0.875rem (14px) | 400 | Tables, case cards |
| caption | 0.75rem (12px) | 400 | Field labels, timestamps, SLA |

## RTL type rules

1. `font-feature-settings: "tnum"` on tables, tracking codes, Jalali dates, KPI numbers.
2. Long unbroken strings: `overflow-wrap: break-word`; kartabl titles `line-clamp-2` + Tooltip.
3. Buttons: `textTransform: none`, `fontWeight: 600`.
4. Display digits Persian `۰–۹`; technical IDs/UUID stay LTR English.

## Spacing / radius / elevation

- Base **4px**: `4 / 8 / 12 / 16 / 24 / 32 / 48`
- Page padding desktop `p: 3` (24); mobile `p: 2` (16)
- Form field gap 16; logical form section gap 24
- Paper/Dialog/Drawer radius **8**; Button/TextField/Alert **6**; kartabl card **12** (`borderRadius: 1.5`) outlined
- AppBar elevation ≤ 1; clickable card hover `boxShadow: 2` max; no heavy decorative shadows
