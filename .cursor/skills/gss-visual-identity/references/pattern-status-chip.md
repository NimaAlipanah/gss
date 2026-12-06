# Status chip contract (multi-state enums)

## Implementation lock

1. Central map module (product-named, e.g. `statusMeta.ts`) owns labels + soft-fill colors + optional marker.
2. Apply fill via **`sx` only** (`bgcolor`, text `color`, optional border).
3. MUI Chip `color` prop is optional/secondary and must not override `sx`.
4. Sibling statuses that share hue **must** add a non-color marker (Dot, dashed border, or Icon).

## Soft-fill recipe

- Background: light tint
- Text: darker tone ≥ ~4.5:1 on that tint
- `size="small"`
- Persian label mandatory in UI (raw enum string forbidden on chip)

## Marker examples (generic)

| Situation | Marker |
|---|---|
| Draft-like | Hollow dot |
| Same-hue “again” / re-open | Dashed border or refresh icon |
| Time-bound review | Clock icon |
| Blocked / forbidden | Lock / ban icon |

Feature-flagged statuses: hide or `skip` in audit when flag off.
