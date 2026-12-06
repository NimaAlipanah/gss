# StateViews — Loading / Empty / Error

Every data page must cover all three. Prefer one shared product module (e.g. `StateViews.tsx`) using shared-ui `Alert` / `Skeleton` / `Button`.

## Loading

| Kind | Pattern |
|---|---|
| First paint | Centered `CircularProgress`, `py: 6` |
| Refetch / filter | `Skeleton` matching cards/rows (avoid layout jump) |

## Empty

- Simple line icon optional
- Muted guidance text
- At most one CTA (or «بازنشانی فیلترها» when empty due to filters)

## Error copy (Persian)

| Case | Message | Action |
|---|---|---|
| 403 | «شما با نقش فعلی به این بخش دسترسی ندارید.» | No stack; no retry required |
| 502 / 503 | «سرویس مدیریت دانش موقتاً در دسترس نیست.» | Retry button (product may generalize service name) |
| Network | «ارتباط با شبکه برقرار نشد. اتصال اینترنت خود را بررسی کنید.» | Retry |

No technical details or stack traces in UI.
