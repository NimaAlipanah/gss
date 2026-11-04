## الگوی توصیه‌شده برای متغیرهای محیطی (env)

این الگو برای تمام **اپ‌های جدید React/Vite** در این مونو‌ریپو توصیه می‌شود، مخصوصاً جاهایی که قرار است کد در چند runtime (مثلاً Vite dev server + WebIDE/host دیگر) استفاده شود.

---

### ۱. همیشه یک لایه‌ی واسط `env.ts` بساز

- **هدف**: کد اپ هیچ‌وقت مستقیماً به `import.meta.env` دست نزند، فقط از یک ماژول `env` استفاده کند.
- **الگو** (نمونه از `apps/shell`):

```ts
// src/env.ts
type AppEnv = {
  VITE_ENTITY_CORE_URL?: string;
  VITE_SSO_LOGIN_URL?: string;
  VITE_WORKFLOW_URL?: string;
  VITE_IDP_PORTAL_URL?: string;
};

declare global {
  interface Window {
    __APP_ENV__?: AppEnv;
  }
}

function readEnv(): AppEnv {
  const winEnv: AppEnv | undefined =
    typeof window !== 'undefined' ? window.__APP_ENV__ : undefined;

  const viteEnv = (import.meta as any).env as AppEnv | undefined;

  return {
    VITE_ENTITY_CORE_URL:
      viteEnv?.VITE_ENTITY_CORE_URL ?? winEnv?.VITE_ENTITY_CORE_URL,
    VITE_SSO_LOGIN_URL:
      viteEnv?.VITE_SSO_LOGIN_URL ?? winEnv?.VITE_SSO_LOGIN_URL,
    VITE_WORKFLOW_URL:
      viteEnv?.VITE_WORKFLOW_URL ?? winEnv?.VITE_WORKFLOW_URL,
    VITE_IDP_PORTAL_URL:
      viteEnv?.VITE_IDP_PORTAL_URL ?? winEnv?.VITE_IDP_PORTAL_URL,
  };
}

export const env: AppEnv = readEnv();
```

**قاعده**:  
- نام global روی `window` را برای هر اپ یکتا نگه دار (`__SHELL_ENV__`, `__IDP_PORTAL_ENV__`, ...).
- نوع `AppEnv` را متناسب با همان اپ تنظیم کن.

---

### ۲. در بقیه‌ی کد فقط از `env` استفاده کن

- **بد**:

```ts
const url =
  (import.meta.env as { VITE_ENTITY_CORE_URL?: string }).VITE_ENTITY_CORE_URL ??
  'http://localhost:5175/entity-core/';
```

- **خوب**:

```ts
import { env } from './env';

const url = env.VITE_ENTITY_CORE_URL ?? 'http://localhost:5175/entity-core/';
```

این کار:
- وابستگی مستقیم به Vite را از بقیه‌ی کد حذف می‌کند.
- اجازه می‌دهد در runtimeهای دیگر (مثلاً ادیتور درون مرورگر) با `window.__APP_ENV__` مقداردهی کنیم.

---

### ۳. مقداردهی در host / runtime

- در اپ اصلی (یا هر host دیگر) قبل از mount شدن React:

```ts
// مثال: داخل index.html یا اسکریپت میزبان
window.__SHELL_ENV__ = {
  VITE_ENTITY_CORE_URL: 'https://example.com/entity-core/',
  VITE_SSO_LOGIN_URL: 'https://example.com/login/',
  // ...
};
```

- در حالت توسعه با Vite، مقادیر همچنان از `import.meta.env` خوانده می‌شوند و نیاز به کار اضافی نیست.

---

### ۴. چک‌لیست برای پروژه‌های جدید

- **[ ]** فایل `src/env.ts` با الگوی بالا ساخته شده است.
- **[ ]** هیچ فایلی مستقیماً از `import.meta.env` استفاده نمی‌کند (فقط `env.ts`).
- **[ ]** نام global روی `window` برای این اپ یکتا است.
- **[ ]** برای هر متغیر env، default منطقی (آدرس dev/local) تعریف شده است.
- **[ ]** در hostهایی که Vite ندارند، `window.__XXX_ENV__` مقداردهی می‌شود.

