# مرجع — IAM و نقش‌ها

## فایل‌های الگوی کارورزی

| فایل | کار |
|------|-----|
| `databases/assessment/03-internship/sso-parts/01-iam-app-related-roles.sql` | ثبت اپ + related_roles |
| `.../02-api-access-rules.sql` | rule اصلی `/api/v1/internship` |
| `.../03-api-access-flow-runtime.sql` | دسترسی به flow-runtime |
| `.../05-role-names-and-shell-sections.sql` | نام نمایشی نقش + section شل |
| `.../11-staff-base-entity-api-access.sql` | دسترسی staff به base-entity API |
| `.../13-student-location-registration-access.sql` | rule باریک‌تر برای سناریوی خاص |

فهرست کامل و ترتیب: `databases/assessment/03-internship/sso-parts/README.md`

## شکل حداقل iam_apps

```sql
INSERT INTO iam_apps (name, title, description, related_roles, created_at, updated_at)
VALUES (
  '<app>',
  '<title>',
  '<description>',
  '[
    "apps.<app>.roles.<app>:supervisor",
    "roles.admin",
    "roles.student"
  ]'::jsonb,
  NOW(),
  NOW()
)
ON CONFLICT (name) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  related_roles = EXCLUDED.related_roles,
  updated_at = NOW();
```

## شکل حداقل api_access_rules

الگو: INSERT با `WHERE NOT EXISTS` روی `(path_prefix, method)` سپس UPDATE `allowed_roles`.

نقش `admin` گاهی برای عملیات داخلی/مدیریت در لیست است؛ هر محصول باید آگاهانه تصمیم بگیرد، کور کپی نکند.

## اتصال به فلو

در flow spec کارورزی (`internship.request.approval.v1.json`) شکل **قدیمی** نقش اپ آمده (`apps.internship.roles.region-expert`). آن فایل را برای سامانهٔ جدید الگو از نظر رشتهٔ نقش نگیر.

سامانهٔ جدید:

- `meta.roles` — نقش منطقی فلو (کوتاه، مثلاً `SUPERVISOR`)
- `meta.iamRoleBindings` — کلید = رشتهٔ UPRO جدید، مثلاً `"apps.planning.roles.planning:supervisor": "SUPERVISOR"`
- `meta.kartablModuleIds` — id ماژول کارتابل برای ACL سرویس/فرانت

## Verify سریع

```
GET /api/v1/sso/me/<APP_NAME>     → roles درست
API بدون login                    → 401
API با login بدون rule            → 403
API با login + rule               → 200
mutation با نقش read-only         → 403 از سرویس
```

## نام‌گذاری پیشنهادی فایل جدید

```
databases/assessment/NN-<name>/sso-parts/01-iam-app-related-roles.sql
databases/assessment/NN-<name>/sso-parts/02-api-access-rules.sql
...
```

یا در ریشه `databases/` فقط اگر قرارداد ریپو همان را می‌خواهد — در کمپین ترجیح با کنار ماژول است مثل کارورزی.
