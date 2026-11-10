# Layouts — mf-lims

## AdminShell
Path: `frontends/assessment/04-mf-lims/src/components/shells/AdminShell.tsx`

RTL staff chrome:
- Fixed right sidebar 264px (collapsed 72px, localStorage)
- Nav from `ADMIN_NAV_ITEMS` filtered by role; active pill with motion `layoutId`
- Badge counters on cartable/peykar items
- Shamsi mini calendar at sidebar bottom
- Top content area with alarms/dock patterns
- Mobile drawer overlay

Redesign intent: richer sidebar gradient, clearer active state, topbar with datetime + theme toggle, no profile photo.

## PortalShell
Path: `frontends/assessment/04-mf-lims/src/components/shells/PortalShell.tsx`

- Dark top header with brand + RoleSwitcher + user chip
- Horizontal `PORTAL_NAV_ITEMS` nav (knowledge, search, new, my inquiries)
- Active pill on current route

## Wrappers
- `layouts/AdminLayout.tsx` → AdminShell + RoleRouteGuard + Outlet
- `layouts/PortalLayout.tsx` → PortalShell + guard + Outlet
- `components/shells/Providers.tsx` — app providers
