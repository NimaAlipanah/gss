# LIMS Design System — Light Enterprise (Redesign Lock v3+)

## Product
سامانه جامع استعلامات حقوقی (LIMS) — Ministry of Education legal inquiry system.
RTL Persian · Vazirmatn · staff (AdminShell) + portal (PortalShell).

## Direction
- Modern Light Enterprise: complete, usable, eye-catching — not sparse mockups, not cramped 2018 gov UI
- Innovation allowed in presentation (texture, theme toggle, lively sidebar, contextual wayfinding) — NOT in business process
- PRD / RBAC / routes / state machine unchanged

## Color (locked B + lively sidebar)
| Token | Value |
|-------|-------|
| brand / primary | `#1D4F91` |
| action | `#2F6FED` |
| soft | `#EAF1FB` |
| bg | `#F3F6FB` + subtle fine noise grain |
| surface | `#FFFFFF` |
| border | `#E6ECF5` |
| fg | `#17212F` |
| muted | `#66758A` |
| sidebar | rich gradient `#1E3A5F` → `#254A73` (alive, not dead gray; not near-black) |
| sidebar active | `#2F6FED` glass pill + clear label |
| ok / warn / danger / info | `#237A57` / `#A9650A` / `#B43A3A` / `#2D6EAA` — always with text |

Dark mode: surfaces `#0F172A` / `#1E293B`, same action blue, grain on dark.

## Chrome
- Staff: right sidebar + frosted topbar
- Topbar: NO profile photo; text role/name; Shamsi weekday + date + time; day/night toggle
- Active nav MUST be obvious (pill + icon weight) so user always knows which module they’re in
- Breadcrumb / page eyebrow under header for wayfinding
- Soft card shadow lighter than reference: `0 8px 30px rgba(29,79,145,0.06)` · radius 16

## Density
Balanced breathing room — not empty, not widget-wall.

## Components language
KPI cards, data tables, filter bars, tabs with badges, donut+counters where useful, SLA chips with labels, confirm modals, steppers, upload zones, master-detail, empty/loading/error.

## Anti-patterns
Purple neon gradients · heavy black sidebar · rainbow badges without meaning · missing active nav · fake mock data claiming to be API · inventing new workflows
