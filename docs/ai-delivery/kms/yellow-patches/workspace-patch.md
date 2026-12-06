# Yellow Zone — workspace wiring (do not apply in product PR)

Proposed separate `platform/*` patches:

1. Root `package.json` workspaces entries for `services/assessment/05-kms` and `frontends/assessment/05-mf-kms`
2. `apps/gateway/src/config/services.ts` — proxy `/api/v1/kms` → `05-kms:3024`
3. `apps/shell` — tile / frontendUrls for `05-mf-kms` on `:5183`
4. Apply `databases/assessment/05-kms/sso-parts/*.sql` on SSO/IAM DB

No Red Zone touch.
