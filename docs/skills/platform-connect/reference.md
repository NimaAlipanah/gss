# مرجع — اتصال پلتفرم

## پروتکل Platform Touch (خلاصه playbook)

```
نیاز wiring → Issue platform-touch → branch platform/*
→ حداکثر حدود ۵ فایل YELLOW؟ → اگر نه، تقسیم PR
→ Review → staging → regression محصولات قبلی → merge
```

جزئیات: `docs/onboarding-product-integration-playbook.md` بخش ضمیمه.

## فایل‌های پلتفرم برای مصرف (خواندن / پیشنهاد)

| موضوع | مسیر |
|-------|------|
| جدول proxy سرویس‌ها | `apps/gateway/src/config/services.ts` |
| Access control (RED) | `apps/gateway/src/middleware/accessControl.ts` |
| Shell routes | `apps/shell/src/routes.tsx` |
| Shell URLs | `apps/shell/src/frontendUrls.ts` |
| Dev stack | `docs/run-dev-stack.md` |
| معماری Gateway | `docs/architecture/api-gateway.md` |

## الگوی محصول سبز که به پلتفرم وصل می‌شود

کارورزی بعد از wiring:

- API: `/api/v1/internship/*` → سرویس `:4012`
- MF: معمولاً `:3022` زیر path `/internship/`
- me: `/api/v1/sso/me/internship`

محصول جدید همان شکل با نام و پورت خودش.

## CI مرزی (اگر در ریپو باشد)

```
./scripts/ci/check-pr-boundaries.sh develop
```

قبل از merge محصول، مطمئن شو فایل RED وارد diff نشده.

## کمپین

در `integrated-system-campaign` ممکن است زیرمجموعهٔ پلتفرم برای بوت‌کمپ آمده باشد؛ قانون RED همچنان برقرار است: برای اسکیل‌سازی محصول، پلتفرم را عوض نکن مگر Platform Touch صریح.
