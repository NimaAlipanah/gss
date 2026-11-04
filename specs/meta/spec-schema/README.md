## Runtime Spec Schemas

This folder contains JSON Schemas for validating runtime spec files found under `*/runtime/*`.

### Schemas

- `form-spec.schema.json`: validates both single-form specs and `forms[]` bundle specs.
- `flow-spec.schema.json`: validates workflow/flow specs (`nodes`, `branches`, `terminalNodes`).
- `entity-core-specs.external-services.schema.json`: logical external service bindings (`name` + `kind` only; no connection secrets).
- `entity-core-specs.schema.json`: validates import specs in `entity-core-specs` for:
  - `services`
  - `frontends`
  - `products`
  - `databases`
  - `data_tables`
  - `entity_types`
  - `data_table_relations`
  - `external_services` (dedicated `*.external-services.json` import)
- `migrations.schema.json`: validates migrations manifest files.

### Usage

Use any JSON Schema validator (AJV, VSCode, etc.) and point each runtime file to the matching schema file.
