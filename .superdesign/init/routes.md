# Routes — mf-lims

Router: `frontends/assessment/04-mf-lims/src/App.tsx` · basename from env · React Router v6

## Portal (PortalLayout / PortalShell) — ROLE_USER
| Path | Page |
|------|------|
| `/portal` | Knowledge base `pages/portal.tsx` |
| `/portal/search` | Advanced search `pages/portal/search.tsx` |
| `/portal/new` | New inquiry wizard `pages/portal/new.tsx` |
| `/portal/dashboard` | My inquiries `pages/portal/dashboard.tsx` |
| `/portal/inquiry/:id` | Published detail `pages/portal/inquiry/$id.tsx` |
| `/portal/my-inquiries` | redirect legacy |
| `/portal/new-inquiry` | redirect legacy |

## Admin (AdminLayout / AdminShell)
| Path | Page | Typical roles |
|------|------|---------------|
| `/admin` | Expert desk `pages/admin.tsx` | EXPERT |
| `/admin/expert/inbox` | Expert cartable | EXPERT |
| `/admin/expert/inquiry/:id` | F01 form | EXPERT |
| `/admin/expert/peykar-errors` | Peykar errors | EXPERT, ADMIN |
| `/admin/expert/categories` | Category tree | EXPERT, MANAGER, ADMIN |
| `/admin/manager/dashboard` | Manager exec dash | MANAGER |
| `/admin/manager/inbox` | Approval inbox | MANAGER |
| `/admin/manager/inquiry/:id` | Manager decision | MANAGER |
| `/admin/manager/reports` | 12 reports | MANAGER, ADMIN, EXPERT |
| `/admin/unassigned` | Unassigned queue | MANAGER |
| `/admin/comments` | Sensitive comments | MANAGER |
| `/admin/system/dashboard` | System dash | ADMIN |
| `/admin/system/settings` | SLA settings | ADMIN |
| `/admin/system/messengers` | Messengers | ADMIN |
| `/admin/system/audit` | Audit trail | ADMIN |
| `/admin/system/roles` | Users/roles | ADMIN, MANAGER |
| `/admin/system/transfer` | Cartable transfer | ADMIN |
| `/inactive` | Guest holding | GUEST_INACTIVE |

Home by role: USER→`/portal` · EXPERT→`/admin/expert/inbox` · MANAGER→`/admin/manager/dashboard` · ADMIN→`/admin/system/dashboard` (`lib/role-routing.ts`)
