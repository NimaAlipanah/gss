---
name: senior-ui-ux-redesign
description: Audits then redesigns product UIs with senior decision logic—60-30-10 tokens, figure-ground elevation, RTL density, jargon-free labels. Use before any visual refactor of dashboards, tables, forms, shells, or empty states. Never copy prior product tweaks without re-running the diagnostic.
---

# Senior UI/UX Redesign — Decision Skill

**Job:** teach *why* each visual change exists.  
**Not the job:** paste the last KMS/internship CSS recipe onto the next page.

Every color, border, spacing, and layout edit must answer: which failure mode does this fix, and which perceptual rule justifies the replacement?

Source logic file (canonical principles): user-supplied `senior-ui-ux-redesign` brief. This skill stores the **decision framework** for reuse across GSS MFs.

---

## 0. Hard rule — diagnose before copy

Before editing:

1. Run §1 Diagnostic Audit on the **live** UI (screenshot/DOM), not from memory of a prior redesign.
2. Map each finding to a failure mode.
3. Only then pick tokens/components from §2–§3.
4. If a prior project used cyan `#0284c7` + navy accents, **do not** assume that is still correct. Re-evaluate against §2. The previous KMS redesign optimized for “IS cyan identity”; this framework optimizes for **enterprise figure–ground + cobalt authority**. When they conflict, **this skill wins for a redesign pass** unless HITL locks a different product DESIGN_SYSTEM.

Conflict with locked `DESIGN_SYSTEM.md`: stop and HITL — do not silently override a locked Phase-0 without user approval.

---

## 1. Diagnostic Audit (five failure modes)

| # | Failure | How it looks | What users feel | Fix direction (why) |
|---|---|---|---|---|
| 1 | **Figure–Ground Collapse** | Cards same tint as canvas; only thin colored borders separate them | Flat admin sheet; no hierarchy | Neutral cool canvas + pure white elevated surfaces so depth comes from luminance, not borders |
| 2 | **Color & Contrast Noise** | Bright cyan primaries; `#000` text; thick `4px` status borders | Loud, legacy, eye strain | Cobalt brand + deep slate text + soft pills/badges for status |
| 3 | **Dead Whitespace / Orphan Empty** | ≥60% empty canvas; tiny 24px icon; CTA floating alone | Abandoned page | Empty state lives *inside* an elevated card with icon circle + title + one line + attached CTA |
| 4 | **Layout Asymmetry** | KPI grid not full width; search in double boxes; 1-word selects at `w-full` | Unfinished / amateur | Full balanced grids; one toolbar card; width matches content |
| 5 | **Developer Jargon Leakage** | `F02`, `REP-01`, `system_admin`, `mock` in labels | Product feels unfinished / for engineers | Plain Persian (or locale) user language only |

Do not start CSS until you can name which of these five the page fails.

---

## 2. Color architecture — 60 / 30 / 10 (and why)

### Why 60–30–10

- **60% surfaces:** calm field so content (not chrome paint) carries attention.
- **30% type + brand:** authority and navigation without painting every box blue.
- **10% semantic status:** rare, soft, never neon strips.

### Replacement logic (current bad → target → why)

| Reject | Prefer | Why |
|---|---|---|
| Washed tinted canvas (e.g. `#F0F7FF`) | Cool Alabaster `#F8FAFC` | Neutral cool gray lets `#FFFFFF` cards rise without heavy borders |
| Card = same tint as page | Pure white `#FFFFFF` + hairline + soft shadow | True figure–ground; elevation hierarchy |
| Text `#000000` | Deep Slate `#0F172A` (+ `#475569` secondary) | Pure black halates on white; slate keeps >12:1, feels refined |
| Raw cyan `#0284C7` as primary | Cobalt / Sapphire `#2563EB` (+ hover `#1D4ED8`, soft `#EFF6FF`) | Higher enterprise trust; clean on slate; WCAG AA for white label text |
| Thick `4px` colored card borders | Soft tinted icon badges / status pills | Thick bars fragment attention = legacy admin look |

### Token set (implement as CSS variables or theme map)

```css
:root {
  --bg-canvas: #F8FAFC;
  --bg-surface: #FFFFFF;
  --bg-subtle: #F1F5F9;
  --border-hairline: #E2E8F0;
  --border-strong: #CBD5E1;

  --text-primary: #0F172A;
  --text-secondary: #475569;
  --text-muted: #94A3B8;
  --brand-primary: #2563EB;
  --brand-hover: #1D4ED8;
  --brand-soft: #EFF6FF;

  --success-text: #15803D; --success-bg: #F0FDF4; --success-border: #BBF7D0;
  --info-text: #1D4ED8;    --info-bg: #EFF6FF;    --info-border: #BFDBFE;
  --warning-text: #B45309; --warning-bg: #FFFBEB; --warning-border: #FDE68A;
  --neutral-text: #475569; --neutral-bg: #F1F5F9; --neutral-border: #E2E8F0;

  --shadow-card: 0 1px 3px rgba(15, 23, 42, 0.04), 0 6px 16px rgba(15, 23, 42, 0.03);
}
```

Status colors stay soft fills — never neon text-only, never 4px edge paint as the only signal. Prefer non-color cue (dot/icon) too when statuses are near-family.

---

## 3. Component standards (structure = usability)

### Shell
- Sidebar: white surface, 1px hairline inner edge. Active = soft pill `brand-soft` + `brand-primary` text — not full-bleed block, not stripe-only.
- Header: ~64px white; global search trigger; bell; compact user/role pill.

*Why:* navigation is orientation, not a second dashboard of color.

### KPI cards
- Full-width balanced grid (`repeat(4, minmax(0,1fr))` desktop) — no trailing dead column.
- Top: label + soft circular icon badge. Bottom: bold tabular numeral.

*Why:* metrics must scan as a system, not four uneven tiles.

### Empty states
- Inside elevated white card (`rounded-2xl`, padding generous).
- Soft brand circle 64–80px icon + bold title + one instruction line + CTA attached (`mt-4`).

*Why:* empty is guidance, not apology on bare canvas.

### Tables / toolbars
- Search + filter pills + primary action in **one** card header strip.
- Header row subtle slate; body rows with air (`py-3.5`); avatars; role chips; status pills; Actions column always populated.

*Why:* one cognitive surface for “find + act”; blank Actions = broken affordance.

### Forms / RTL
- `dir="rtl"` at root; logical properties only (`ps/pe/ms/me`, start/end).
- Control width matches content (short selects ≠ `w-full`).
- 2–3 exclusive options → segmented pills, not raw radios.
- No internal codes in labels.

*Why:* RTL breaks when physical left/right is hardcoded; jargon breaks trust.

---

## 4. Reading KMS “now” vs “after this framework”

Use this as orientation when redesigning `05-mf-kms` — re-audit live UI; do not treat this table as a blind patch list.

| Concern | Typical current KMS posture (post prior redesign) | Desired under this skill |
|---|---|---|
| Brand primary | IS cyan `#0284c7` locked in older DESIGN_SYSTEM | Cobalt `#2563EB` if HITL accepts skill override |
| Canvas / cards | Soft blue accents; risk of tinted sameness | Alabaster canvas + white cards + hairline/shadow |
| Text | Often near-black / MUI default blacks | Deep slate hierarchy |
| Status | Soft chips (good direction) but watch thick borders / cyan bleed | Soft pills + icon/dot; ban 4px borders |
| Empty / KPI / toolbar | Improved vs prototype, still audit for dead space & asymmetric grids | Full KPI grid; empty-in-card; unified toolbar |
| Labels | Some form/report codes may still leak | User language only |

**Prior VISUAL_IDENTITY_REDESIGN** taught internship *patterns* (kartabl density, role-visible chrome). Keep those **interaction patterns**. Replace the **color/elevation recipe** when this skill is the active redesign brief.

---

## 5. Workflow when applying later (with user)

1. HITL: confirm whether this skill overrides locked cyan DESIGN_SYSTEM for the redesign pass.
2. Audit each route against §1; write findings (failure mode + evidence).
3. Change tokens once (theme / `kmsColors` / CSS vars) — then components.
4. Page pass: shell → dashboard/KPI → kartabl/tables → forms → empty/error.
5. Stop when failure modes are gone — not when “looks like last sprint.”

---

## 6. Anti-patterns (never)

- Arbitrary hex tweaks without naming a §1 failure.
- Copying internship/KMS file diffs as style truth.
- Purple/glow/cream AI-default themes.
- Fixing hierarchy with more borders instead of elevation.
- Shipping developer IDs in chrome.

---

## 7. Relationship to other GSS skills

| Skill | Owns |
|---|---|
| `gss-visual-identity` | Portable IS tokens / patterns library |
| `gss-designing-ui-ux` | Four-lens audit loop + DESIGN_SYSTEM lock |
| `gss-building-frontend` | Implementation after lock |
| **This skill** | Senior *decision logic* for a redesign wave (audit → 60-30-10 → density) |

When both `gss-visual-identity` and this skill apply: use this skill’s diagnostic + cobalt/alabaster rationale for the redesign wave; fold approved tokens back into visual-identity references after HITL.
