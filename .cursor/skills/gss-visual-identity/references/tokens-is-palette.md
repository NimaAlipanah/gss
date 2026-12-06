# IS palette tokens (WCAG 2.1 AA)

Source of truth: `packages/shared-ui/src/theme.ts` (aligned with `apps/shell/src/theme.ts`).

## Light tokens

| CSS token | Value | Use / AA note |
|---|---|---|
| `--color-primary` | `#0284c7` | Contained primary (bold or ≥18px text) |
| `--color-primary-dark` | `#0369a1` | Hover/pressed; **required for links and text icons** (~5.8:1) |
| `--color-primary-light` | `#38bdf8` | Soft highlight, focus ring |
| `--color-primary-contrast` | `#ffffff` | On primary |
| `--color-bg` | `#f8fafc` | Page canvas |
| `--color-surface` | `#ffffff` | Paper / Card / AppBar / Drawer |
| `--color-text` | `rgba(0,0,0,0.87)` | Body |
| `--color-muted` | `rgba(0,0,0,0.6)` | Hints, empty |
| `--color-disabled` | `rgba(0,0,0,0.38)` | Disabled |
| `--color-border` | `rgba(0,0,0,0.08)` | Dividers / outlined |
| `--color-success` | `#16a34a` | Success fills; text-on-white prefer `#15803d` |
| `--color-warning` | `#d97706` | Warning fills; text-on-white prefer `#b45309` |
| `--color-error` | `#dc2626` | Errors / destructive |
| `--color-info` | `#0369a1` | In-progress states |

## Rules

- Dark mode: only `getTheme('dark')` from shared-ui. No one-off hard-coded hex in pages.
- Medu login CTA `#2f6df6` is **login landing only**; app chrome returns to IS primary after auth.
- Do not adopt LIMS teal/gold as the product base palette.
