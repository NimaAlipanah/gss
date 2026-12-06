# Yellow Zone — Shell tile for KMS MF

**Do not apply in the product PR.** Branch: `platform/add-kms-shell-tile`

## Proposed — `apps/shell/src/frontendUrls.ts`

```ts
kms: {
  name: "kms",
  title: "سامانه مدیریت دانش",
  url: "http://127.0.0.1:5183",
  basePath: "/kms",
}
```

## Proposed — `apps/shell/src/routes.tsx`

Register lazy/iframe or module federation entry for `05-mf-kms` at base path `/kms`.

## Sections (from sso-parts)

Eight menu sections under `frontend_slug = kms` (author, expert, branches, search, settings, training, lifecycle, reports).
