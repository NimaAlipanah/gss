# KMS — SSO / IAM / upro (ترتیب pgAdmin)

| # | فایل | دیتابیس هدف |
|---|------|-------------|
| 1 | `01-iam-app.sql` | SSO (`iam_apps`, `frontend_access_sections`) |
| 2 | `02-iam-roles-and-api-access.sql` | SSO (`roles`, `api_access_rules`) |
| 3 | `04-role-names.sql` | SSO (`iam_role_names`) |
| 4 | `03-upro-profiles.sql` | Base Entity (`upro.person_organ_profiles`) |

نقش runtime: `apps.kms.roles.<role>@<organ_path>` (نمونه فاز ۱: `@IR2O2`).
