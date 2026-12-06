# Yellow Zone — Gateway proxy for KMS

**Do not apply in the product PR.** Branch: `platform/add-kms-gateway-proxy`

## Proposed change — `apps/gateway/src/config/services.ts`

Add entry:

```ts
{
  name: "kms",
  prefix: "/api/v1/kms",
  target: "http://127.0.0.1:4032",
  // stripPrefix: true|false per gateway convention
}
```

## Reason

All MF and Flow Runtime traffic must reach `services/assessment/05-kms` only via Gateway `:4000`. Direct browser→service is forbidden.

## Related

- IAM `api_access_rules` in `databases/assessment/05-kms/sso-parts/02-iam-roles-and-api-access.sql`
- Internal callbacks still require `x-internal-secret` at the service
