# Flow Orchestration Cleanup Plan

This plan standardizes Flow/Form ownership while preserving end-user behavior in `pre-registration` and `exam-centers`.

## Scope and Goal

- Keep only two core owners:
  - `services/general/03-1-flow-admin` for Flow/Form authoring and lifecycle.
  - `services/general/03-2-flow-runtime` for read/execute APIs used by business domains.
- Remove parallel and legacy orchestration paths gradually.
- Guarantee no visible regression for end users.

## Non-Negotiable Constraints

- No user-facing behavior change during migration.
- No forced cutover.
- Every migration step must be reversible by flag or route rollback.
- API contracts for existing frontends must remain valid until explicit decommission.

## Canonical Contracts

- Form read:
  - `GET /api/v1/flow-runtime/business/forms/:formKey?version=...`
- Flow read:
  - `GET /api/v1/flow-runtime/business/flows/:flowKey/spec`
  - `GET /api/v1/flow-runtime/business/flows/:flowKey/initial-form`
- Runtime execution:
  - `POST /api/v1/flow-runtime/business/flows/:flowKey/start`
  - `PUT /api/v1/flow-runtime/business/instances/:id/save-draft`
  - `POST /api/v1/flow-runtime/business/instances/:id/submit-form`
  - `GET /api/v1/flow-runtime/business/tasks/my-tasks`

## Five-Phase Execution

### Phase 1 - Inventory and Baseline

- Build endpoint matrix:
  - Current route.
  - Consumer (frontend/service).
  - Data path (flow/form/task/instance).
  - Target canonical route.
- Add usage telemetry for legacy endpoints.
- Freeze new legacy-style endpoints.

Deliverables:
- This document.
- Legacy response markers (`Deprecation`, `Sunset`, compatibility mode header).
- `npm run audit:flow-orchestration` report.

### Phase 2 - Compatibility Layer

- Keep legacy endpoints available, but explicitly transitional.
- Ensure all legacy calls are observable and can be measured.
- Add migration mode flags (compat-first defaults).

Deliverables:
- Runtime legacy markers and logs.
- Migration mode defaults that preserve current behavior.
- Runtime switch to disable legacy compatibility mount:
  - `LEGACY_FLOW_API_ENABLED=true|false` (default `true` during migration).

### Phase 3 - Consumer Migration

- Migrate consumers in small slices:
  - `exam-centers` frontend and service calls.
  - Any remaining business consumers.
- Use per-slice verification:
  - Contract response shape.
  - Functional smoke test.
  - Rollback path.

Deliverables:
- Route-by-route migration checklist with owner and status.

### Phase 4 - Legacy Decommission

- Disable low-traffic legacy routes first.
- Remove routes only after zero-use window and business sign-off.
- Keep one release cycle of opt-in rollback if needed.

Deliverables:
- Removed legacy dependencies.
- Final route map with canonical-only paths.

### Phase 5 - Governance and Regression Safety

- Add automated guard to detect new legacy orchestration usage.
- Keep architecture rule documented and enforceable in CI.
- Add periodic audit output to release checklist.

Deliverables:
- Governance script.
- CI integration (non-blocking -> blocking once migration completes).

## Service Audit Snapshot (Current)

- Core owners:
  - `03-1-flow-admin`: yes.
  - `03-2-flow-runtime`: yes.
- Additional business-specific orchestration paths still exist:
  - `services/assessment/01-exam-centers` calls legacy runtime-style paths.
  - `services/general/03-2-flow-runtime/src/routes/exam-centers.ts` contains domain-specific orchestration behavior.

This confirms architecture direction is correct, but cleanup is still required for full consistency.

## Behavior Preservation Checklist (Mandatory Per Change)

- Parent pre-registration flow still loads same form/version and progresses identically.
- Exam-centers kartabl visibility remains role-correct.
- Existing active instances continue from same node and data.
- No change to decision outcomes for same payload.
- Same error semantics for user-visible failure cases.

## Test and Validation Strategy

- Contract tests:
  - For migrated endpoints, verify payload shape and status codes match legacy expectations.
- Scenario tests:
  - `pre-registration`:
    - parent draft save.
    - submit to school.
    - return/retry path.
  - `exam-centers`:
    - sanjesh -> tech -> parallel -> head path.
    - reject/return variants.
- Runtime compatibility:
  - Legacy endpoint call still succeeds with warning headers during migration window.

## Rollout and Rollback

- Rollout:
  - Canary by endpoint group.
  - Observe logs and error rate.
  - Expand only after stable window.
- Rollback:
  - Route-level fallback to compat mode.
  - No data rollback required for read-path changes.
  - Keep legacy compatibility mounted while telemetry indicates active usage.

## Definition of Done

- Business consumers use canonical `business/*` APIs for flow/form read and runtime actions.
- Legacy orchestration routes have zero production traffic and are removed.
- CI governance blocks reintroduction of legacy patterns.
- No user-visible regression in pre-registration and exam-centers journeys.
