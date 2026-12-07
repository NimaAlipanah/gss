---
name: gss-analyzing-rfp
description: Analyzes an RFP or SOW document and extracts a structured PRD, requirements.json, and open-questions.md for an Integrated Systems (IS) product build (Phase 1 of the GSS pipeline). Identifies roles, entities, processes, forms, reports, and acceptance criteria with traceability back to RFP sections and pages, and raises critical ambiguities to the user. Activate whenever the user asks to analyze, parse, or write a PRD from an RFP/SOW for an IS product.
metadata:
  brand: gss
  platform: integrated-systems
  phase: "1"
---

# GSS Analyzing RFP (Phase 1 — PRD Extraction)

Reads one RFP/SOW and produces a machine-usable PRD package. This phase decides **nothing technical** — it only captures what the document says, and asks the user about what it does not.

## Inputs

- RFP document (PDF or text), path given by the user.
- Target slug: `<product_slug>` (kebab-case) and IS domain `<domain>` — taken from the RFP or confirmed via `ask questions`.

## Outputs (all under `docs/ai-delivery/<product_slug>/`)

| File | Purpose |
|---|---|
| `PRD.md` | Human-readable PRD (sections below) |
| `requirements.json` | Machine-readable requirements, schema in `assets/requirements-schema.json` |
| `BACKLOG.md` | Initial MoSCoW backlog table (see below) — one row per requirement, Story ID `S-<nn>` |
| `open-questions.md` | Every ambiguity raised to the user, with the answer (or `unanswered` status) |

### `BACKLOG.md` (initial backlog)

One table, columns: `Story ID` (`S-01`, `S-02`, … stable forever), `Epic`, `MoSCoW` (`Must` / `Should` / `Could` / `Won't`), `Sprint` (`sprint-0` / `unscheduled`), `Status` (`BACKLOG`), `Gherkin Acceptance Criteria` (the requirement's Gherkin scenarios).

- **Must-Have rows must be <= 60% of total rows.** When extracting, re-balance: if Must rows exceed 60%, move the weakest Musts to `Should` and record the move in `open-questions.md` as a flagged assumption.
- The hub (`gss-orchestrating-delivery`) owns this file afterwards; Phase 1 only creates the initial version.

## `PRD.md` sections

1. **Overview & Goals** — system name, scope, one-paragraph summary.
2. **Personas & Roles** — each role with its duties. Note the intended IS mapping target (`role_spec@organ_path[#tag]`) *as a hint only*; the final mapping is Phase 2's job.
3. **User Stories** — with acceptance criteria.
4. **Functional Requirements** — numbered `FR-001`, `FR-002`, … each traceable to an RFP section/page.
5. **Non-Functional Requirements** — only what the RFP states (performance, retention, integrations named in it).
6. **Domain Model** — entities + relationships, as stated.
7. **Flows** — name, trigger, actors, steps, terminal states.
8. **Forms** — name, fields, decisions/buttons.
9. **Reports/Dashboards** — as stated.
10. **Out of Scope** — explicitly what the RFP excludes or does not mention.

## Hard rules

- **No invented requirements.** Every FR/NFR/field/flow must trace to an RFP section or page. If the document is silent, put the gap in `open-questions.md` — never fill it with an assumption presented as fact. Assumptions must be marked `ASSUMPTION:` and also listed in `open-questions.md`.
- **Life-critical ambiguity ⇒ `ask questions`.** Missing role hierarchy, unknown org levels (2–5), unclear approval chains, integration names, data ownership, or conflicting statements MUST be asked to the user before `requirements.json` is finalized. Do not guess approval chains.
- **No tech decisions here.** No ports, no DB names, no Flow-vs-CRUD, no service number. That is Phase 2.
- All paths use forward slash `/`; no backslash anywhere in artifacts.
- **NEVER summarize as prose lists in `PRD.md`:** If the RFP contains (a) State Machine **transition tables**, (b) numeric default **SLA / settings / Job schedules**, (c) **decision / scoring / voting formulas**, or (d) **role×operation access matrices** (e.g. C/R/U/D/A/E) and integration failure rules, they **MUST** be copied into `PRD.md` as complete tables (from→to→trigger→rule; id→default→range; formula rows; full matrix). A textual bullet summary of those artifacts is a phase-1 defect — not an acceptable abstraction.

## `requirements.json` shape (summary — full schema in `assets/requirements-schema.json`)

- `product`: `slug`, `domain`, `source_rfp` (path), `extracted_at`.
- `roles[]`: `id`, `label`, `duties[]`, `org_level_hint` (2–5 or `unknown`).
- `entities[]`: `name`, `fields[]`, `relationships[]`.
- `requirements[]`: `id` (`FR-###` / `NFR-###`), `text`, `source_ref` (RFP section + page), `moscow` (`Must` | `Should` | `Could` | `Wont`), `epic_id`, `sprint_slice`, `acceptance_criteria` — **Gherkin objects** `{ scenario, given[], when[], then[] }`, `status` (`stated` | `assumption` | `open`).
- `flows[]`: `name`, `trigger`, `actors[]`, `steps[]`, `terminal_states[]`.
- `forms[]`: `name`, `fields[]`, `decisions[]`.
- `open_questions[]`: mirrored in `open-questions.md`.

## Acceptance (phase exit)

- [ ] `PRD.md` has all 10 sections; `requirements.json` validates against `assets/requirements-schema.json`.
- [ ] 100% of `requirements[]` have `source_ref`; zero unmarked assumptions.
- [ ] 100% of `requirements[]` carry `moscow`, `epic_id`, `sprint_slice`, and at least one Gherkin `{ scenario, given, when, then }`.
- [ ] `BACKLOG.md` exists; Must-Have rows <= 60% of total rows (count shown as evidence).
- [ ] All life-critical questions asked; each entry in `open-questions.md` has an answer or is flagged `unanswered` with a blocking note.
- [ ] No technical decision (port, DB, flow engine, service number) appears in any artifact.
- [ ] Every recursive unit `approved` (`0 critical, 0 major`) before phase exit.

## Recursive Specialist Loop

Hub breaks the RFP into units; this skill runs **one unit at a time**. Schema: `gss-orchestrating-delivery/assets/unit-review-schema.json`.

- **Unit:** one RFP section/module (roles block, entity cluster, flow family, form set, or FR/NFR batch) → matching slices of `PRD.md` / `requirements.json` / `open-questions.md`.
- **Board:** `Business Analyst`, `Domain Reviewer`, `Traceability Auditor`.
- **Consistency:** every FR keeps `source_ref`; no invented tech; role/org language aligned across units; open questions not silently closed.
- **Loop:** deliver unit → board review → if critical/major > 0, fix (max **3** rounds) → else next unit. After 3 failures → `blocked` + Hub `ask questions`.
- **Exit unit:** `0 critical, 0 major` and requirements schema / acceptance checks green for that unit's scope. Phase exit only when all units `approved`.
