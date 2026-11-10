# Extractable layout components

| Name | Path | Props idea | Priority |
|------|------|------------|----------|
| AdminShell | `src/components/shells/AdminShell.tsx` | activeHref, collapsed, role | HIGH |
| PortalShell | `src/components/shells/PortalShell.tsx` | activeHref | HIGH |
| PageHeader | `src/components/ui/page-header.tsx` | title, subtitle, actions | HIGH |
| SurfaceCard | `src/components/ui/surface-card.tsx` | title, children | MED |
| MetricCard | `src/components/ui/metric-card.tsx` | label, value, icon | MED |
| StatusBadge | `src/components/primitives/StatusBadge.tsx` | status | MED |
| SLABadge | `src/components/primitives/SLABadge.tsx` | inquiry fields | MED |

Skip extracting Button/Input/Badge primitives — keep inline in drafts.
