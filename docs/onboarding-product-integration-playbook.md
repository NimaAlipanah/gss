# Playbook آنبوردینگ — اتصال محصول جدید به integrated-systems

> **مخاطب:** تیم ۷ نفره full-stack — فرانت آماده (از تحلیل) → سرویس + اتصال پلتفرم → staging → prod  
> **مالک سند:** CTO / Integration Lead  
> **مرجع dev:** [run-dev-stack.md](./run-dev-stack.md)

---

## فهرست

1. [نمای کلی](#۱-نمای-کلی)
2. [قلمروها (RED / YELLOW / GREEN)](#۲-قلمروها-red--yellow--green)
3. [معماری — یک نگاه](#۳-معماری--یک-نگاه)
4. [دستور پخت ۵ فاز](#۴-دستور-پخت-۵-فاز)
5. [Git و PR](#۵-git-و-pr)
6. [Cursor — قوانین کار](#۶-cursor--قوانین-کار)
7. [چک‌لیست تست](#۷-چک‌لیست-تست)
8. [تقسیم نقش ۷ نفر](#۸-تقسیم-نقش-۷-نفر)
9. [برنامه ۴ هفته](#۹-برنامه-۴-هفته)
10. [مرجع سریع فایل‌ها](#۱۰-مرجع-سریع-فایل‌ها)

---

## ۱. نمای کلی

```mermaid
flowchart TB
  subgraph INPUT["ورودی تیم"]
    A[تحلیل + UI آماده]
    B[Mock API / Prototype]
  end

  subgraph SANDBOX["🟢 GREEN — Sandbox محصول"]
    C[services/assessment/NN-*]
    D[frontends/assessment/NN-mf-*]
    E[databases/*-NN-*.sql]
  end

  subgraph PLATFORM["🔴 RED / 🟡 YELLOW — پلتفرم"]
    F[SSO / IAM]
    G[Gateway]
    H[Base Entity / Flow]
    I[Shell / packages]
  end

  subgraph OUTPUT["خروجی"]
    J[MF در Shell]
    K[Service + DB]
    L[Staging ✓ → Prod ✓]
  end

  A --> C
  B --> D
  C --> G
  D --> G
  E --> F
  G --> F
  G --> H
  D --> I
  C --> K
  D --> J
  J --> L
  K --> L
```

### یک جمله

> **فرانت آماده می‌آید → داخل GREEN sandbox می‌نشیند → با SQL + wiring محدود به پلتفرم وصل می‌شود → Verify → merge.**

---

## ۲. قلمروها (RED / YELLOW / GREEN)

```mermaid
flowchart LR
  subgraph RED["🔴 RED — ممنوع بدون CTO"]
    R1[services/general/*]
    R2[gateway/middleware/*]
    R3[gateway/lib/*]
    R4[00-sso source]
  end

  subgraph YELLOW["🟡 YELLOW — PR جدا + Review"]
    Y1[gateway/config/services.ts]
    Y2[apps/shell/*]
    Y3[packages/*]
    Y4[databases/sso-*.sql]
    Y5[root package.json workspaces]
  end

  subgraph GREEN["🟢 GREEN — Sandbox تیم"]
    G1[services/assessment/NN-*]
    G2[frontends/assessment/NN-mf-*]
    G3[databases/*-module-name-*]
    G4[specs/medu-apps/.../product/]
  end
```

| Zone | مسیر نمونه | چه کار مجاز است | Reviewer |
|------|-----------|-----------------|----------|
| 🟢 GREEN | `services/assessment/05-myapp/` | سرویس، route، DB، tests | Integration Lead |
| 🟢 GREEN | `frontends/assessment/05-mf-myapp/` | MF، legacyGateway، env | Integration Lead |
| 🟡 YELLOW | `apps/gateway/src/config/services.ts` | **+۱ خط** proxy | CTO + Integration Lead |
| 🟡 YELLOW | `apps/shell/src/routes.tsx` | **+۱ route** | Integration Lead |
| 🟡 YELLOW | `databases/sso-seed-api-access-rules-*.sql` | SQL **جدید** idempotent | CTO |
| 🔴 RED | `apps/gateway/src/middleware/accessControl.ts` | **هیچ** (مگر bug prod) | CTO only |

### قانون طلایی

```
┌─────────────────────────────────────────────────────────────┐
│  PR محصول = فقط GREEN                                       │
│  PR پلتفرم (Platform Touch) = جدا، کوچک، max ~۵ فایل       │
│  هرگز refactor پلتفرم «برای راحتی ماژول جدید»              │
└─────────────────────────────────────────────────────────────┘
```

---

## ۳. معماری — یک نگاه

### ۳.۱ لایه‌ها

```mermaid
flowchart TB
  U[کاربر] --> SH[Shell :5173]
  SH --> MF[Microfrontend :30xx]
  MF --> GW[Gateway :4000]
  GW --> SSO[SSO :3002]
  GW --> BE[Base Entity :4001]
  GW --> FR[Flow Runtime :4021]
  GW --> APP[Business Service :40xx]
  APP --> DB[(PostgreSQL اپ)]
  SSO --> R[(Redis Session)]
  GW --> R
```

### ۳.۲ یک درخواست API

```mermaid
sequenceDiagram
  participant MF as Microfrontend
  participant GW as Gateway
  participant R as Redis
  participant SSO as SSO DB
  participant APP as Business Service

  MF->>GW: GET /api/v1/myapp/cases + cookie
  GW->>R: validate session
  GW->>SSO: lookup api_access_rules
  alt no rule
    GW-->>MF: 403
  else allowed
    GW->>APP: proxy + X-User-Id, X-User-Roles, ...
    APP-->>GW: 200 JSON
    GW-->>MF: 200 JSON
  end
```

### ۳.۳ Monorepo — نقشه پوشه

```
integrated-systems/
├── apps/
│   ├── gateway/          ← 🟡 routing
│   └── shell/            ← 🟡 MF loader
├── services/
│   ├── general/          ← 🔴 پلتفرم
│   └── assessment/       ← 🟢 محصولات
│       ├── 02-student-pre-registration/   ← الگو: wizard
│       ├── 03-internship/                 ← الگو: legacy bridge
│       └── NN-<your-app>/                 ← sandbox شما
├── frontends/assessment/
│   ├── 02-mf-student-pre-registration/
│   ├── 03-mf-internship/
│   └── NN-mf-<your-app>/
├── packages/             ← 🟡 shared-ui, base-entity-client
├── databases/            ← 🟡/🟢 SQL seeds
└── specs/medu-apps/      ← 🟢 product specs
```

### ۳.۴ دو الگوی اتصال فرانت

```mermaid
flowchart LR
  subgraph PATTERN_A["الگو A — پیش‌ثبت‌نام"]
    A1[React مدرن]
    A2[FlowWizard + hydrators]
    A3[formHydrators/]
  end

  subgraph PATTERN_B["الگو B — کارورزی ← فرانت آماده"]
    B1[Legacy / Prototype UI]
    B2[legacyGateway.ts]
    B3[Real API service]
  end

  B1 --> B2 --> B3
  A1 --> A2 --> A3
```

| اگر… | الگو | مرجع کد |
|------|------|---------|
| فرانت mock/prototype دارید | **B — legacyGateway** | `frontends/assessment/03-mf-internship/src/legacy/legacyGateway.ts` |
| فرم spec-driven / wizard | **A — FlowWizard** | `frontends/assessment/02-mf-student-pre-registration/` |

**اصل الگو B:** UI prototype **دست نخورده** — فقط `legacyGateway.ts` map می‌کند.

---

## ۴. دستور پخت ۵ فاز

```mermaid
flowchart LR
  P1[① Scaffold] --> P2[② Backend]
  P2 --> P3[③ Connect]
  P3 --> P4[④ Frontend]
  P4 --> P5[⑤ Verify]
  P5 --> MERGE[Merge develop]
```

---

### فاز ① — Scaffold

**هدف:** پوشه‌های sandbox بدون تغییر پلتفرم

```
┌─ Copy ─────────────────────────────────────────────────────┐
│  services/assessment/03-internship  →  NN-<name>/          │
│  frontends/assessment/03-mf-internship  →  NN-mf-<name>/   │
└────────────────────────────────────────────────────────────┘
         │
         ▼
┌─ Rename ───────────────────────────────────────────────────┐
│  package name, port, APP_NAME, DB name                     │
│  root package.json → workspace + dev:* script              │
└────────────────────────────────────────────────────────────┘
         │
         ▼
┌─ PR ───────────────────────────────────────────────────────┐
│  feature/NN-<name>-scaffold  │  فقط 🟢 GREEN               │
└────────────────────────────────────────────────────────────┘
```

**تست فاز ①:**
```bash
npm run dev:kill-ports
npm run dev:<your-module>    # سرویس + MF + gateway + sso + shell
curl http://localhost:<port>/health   # → 200
```

---

### فاز ② — Backend

**هدف:** endpointهایی که `legacyGateway` (یا MF) نیاز دارد

```mermaid
flowchart TB
  MOCK[List mock endpoints از فرانت]
  ROUTES[Implement routes/]
  HDR[userFromGatewayHeaders]
  ACL[assertModuleWriteAccess برای mutation]
  DB[ensureTables / migrations]
  MOCK --> ROUTES --> HDR --> ACL --> DB
```

**الگوهای اجباری:**

| موضوع | الگو |
|-------|------|
| خواندن user | headerهای Gateway (`X-User-Id`, `X-User-Roles`, …) |
| mutation | `assertModuleWriteAccess(req, 'module_id')` |
| Base Entity | HTTP via `base-entity-client` — **نه** direct DB |
| DB | PostgreSQL اختصاصی؛ `AUTO_CREATE_DATABASE=1` در dev |

**مرجع:** `services/assessment/03-internship/`, `services/assessment/02-student-pre-registration/src/lib/preregModuleAccess.ts`

---

### فاز ③ — Connect

**هدف:** IAM + Gateway rules + wiring

```mermaid
flowchart TB
  subgraph TEAM_DELIVER["تحویل تیم (🟢 + SQL)"]
    SQL1[sso-update-iam-app-*.sql]
    SQL2[sso-seed-api-access-rules-*.sql]
    SQL3[frontend-sections-*.sql]
    SQL4[seed-workflow-*.sql]
  end

  subgraph PLATFORM_PR["Platform Touch PR (🟡)"]
    SVC[services.ts +1 entry]
    URL[frontendUrls.ts +1]
    RTE[routes.tsx +1]
    WS[package.json workspace]
  end

  TEAM_DELIVER --> RUN[(psql SSO + flow_orchestrator)]
  PLATFORM_PR --> GW[Gateway proxy live]
  RUN --> GW
```

**فایل‌های SQL — نام‌گذاری:**
```
databases/sso-update-iam-app-<module>.sql
databases/sso-seed-api-access-rules-<module>.sql
databases/sso-seed-frontend-sections-<module>.sql
databases/seed-workflow-<module>.sql          # اگر workflow
```

**هماهنگی env:**
```
FLOW_RUNTIME_INTERNAL_SECRET  ← یکسان در flow-runtime + سرویس اپ
APP_NAME در MF               ← = iam_apps.name
```

**Platform Touch PR جدا** — از PR محصول جدا merge شود.

---

### فاز ④ — Frontend

**هدف:** bridge + Shell registration

```
Prototype UI (بدون تغییر)
        │
        ▼
legacyGateway.ts  ──map──▶  ../api/<module>.ts  ──▶  Gateway
        │
        ▼
env.ts: APP_NAME, APP_BASENAME, API_SSO, SHELL_ORIGIN
AuthGuard + UserMenu
```

**Shell (Platform Touch):**
- `apps/shell/src/frontendUrls.ts`
- `apps/shell/src/routes.tsx`

---

### فاز ⑤ — Verify

→ [بخش ۷ — چک‌لیست تست](#۷-چک‌لیست-تست)

---

## ۵. Git و PR

### ۵.۱ مدل branch

```mermaid
gitGraph
  commit id: "main (prod)"
  branch develop
  checkout develop
  commit id: "integration"
  branch feature/05-myapp-scaffold
  checkout feature/05-myapp-scaffold
  commit id: "scaffold"
  commit id: "backend"
  checkout develop
  merge feature/05-myapp-scaffold
  branch platform/05-myapp-wiring
  checkout platform/05-myapp-wiring
  commit id: "gateway+shell"
  checkout develop
  merge platform/05-myapp-wiring
  checkout main
  merge develop tag: "release"
```

| Branch | کاربرد | merge به |
|--------|--------|----------|
| `main` | prod | — (protected) |
| `develop` | integration هفتگی | main (CTO) |
| `feature/<module>-<task>` | کار روزانه 🟢 | develop |
| `platform/<desc>` | Platform Touch 🟡 | develop (CTO) |

### ۵.۲ دو نوع PR

| نوع | Template | محتوا |
|-----|----------|-------|
| **Product** | `.github/pull_request_template/product.md` | فقط GREEN + Verify |
| **Platform Touch** | `.github/pull_request_template/platform-touch.md` | max ~۵ فایل 🟡 |

### ۵.۳ CI محلی — قبل از PR

```bash
# از ریشه ریپو — در برابر develop یا main
./scripts/ci/check-pr-boundaries.sh develop
```

---

## ۶. Cursor — قوانین کار

### ۶.۱ Rules فعال

| Rule | مسیر | نقش |
|------|------|-----|
| Platform read-only | `.cursor/rules/platform-readonly.mdc` | جلوگیری از edit 🔴 |
| Product sandbox | `.cursor/rules/product-integration-sandbox.mdc` | راهنمای 🟢 |

### ۶.۲ Prompt استاندارد (کپی در Cursor)

```
Context: integrated-systems monorepo — product integration
Module: services/assessment/NN-<name> + frontends/assessment/NN-mf-<name>

Task: [توضیح دقیق]

Constraints:
- ONLY edit files under services/assessment/NN-* and frontends/assessment/NN-mf-*
- DO NOT modify services/general/, apps/gateway/middleware/, apps/gateway/lib/, packages/
- For IAM/Gateway: create NEW idempotent SQL in databases/ — do not edit existing sso seeds
- Follow internship (03) patterns: legacyGateway.ts, userFromGatewayHeaders, assertModuleWriteAccess
- Reference: services/assessment/03-internship/

If platform wiring needed: list files for a separate Platform Touch PR — do not implement inline.
```

### ۶.۳ Anti-patterns

| ❌ هرگز | ✅ به‌جای آن |
|---------|-------------|
| refactor gateway middleware | SQL rule جدید |
| import از `services/general` | HTTP client / package |
| query DB SSO از سرویس اپ | seed SQL + Gateway |
| edit `shared-ui` برای یک دکمه | MUI local یا prop |
| skip api_access_rules | seed + test 403 |

---

## ۷. چک‌لیست تست

### ۷.۱ Verify — قبل از merge

```
□ dev stack بالا می‌آید (npm run dev:kill-ports && dev:stack یا subset)
□ GET localhost:4000/health → 200
□ GET localhost:<service-port>/health → 200
□ Login → Shell → MF جدید load (بدون CORS)
□ GET /api/v1/sso/me/<APP_NAME> → roles درست
□ API بدون login → 401
□ API با login بدون rule → 403
□ API با login + rule → 200
□ mutation با read-only role → 403
□ regression: پیش‌ثبت‌نام یک صفحه ✓
□ regression: کارورزی یک صفحه ✓
□ git diff: هیچ تغییر در services/general/** (مگر Platform Touch جدا)
□ SQL idempotent — اجرای دوباره خطا ندهد
```

### ۷.۲ ماتریس تست نقش

| سناریو | User | انتظار |
|--------|------|--------|
| T1 | admin / app-manager | همه API + UI write |
| T2 | staff read-only | GET ✓ / POST ✗ |
| T3 | end-user | فقط scope خودش |
| T4 | بدون login | 401 + redirect login |

### ۷.۳ UX دسترسی — 403/404 تمام‌صفحه (Microfrontend)

**زیرساخت:** `packages/shared-ui-base` (`reportHttpForbidden`, `fetchJson`) + `ProductAccessShell` در `@integrated-systems/shared-ui`.

**Wiring اجباری per MF (یک‌بار):**

```
□ root: <ProductAccessShell homeHref={...}>...</ProductAccessShell>
□ route guards → ForbiddenPage (قبل از layout / sidebar)
□ <Route path="*" element={<NotFoundPage homeHref={...} />} /> بیرون layout
□ API client مشترک (الگو: pre-reg `src/api/preregHttpClient.ts`) — نه fetchJson محلی
□ bootstrap سشن: skipAccessGate: true روی probeهای /me/.../visible-sections
```

**چک QA per محصول (۵ اپ assessment):**

| # | سناریو | انتظار |
|---|--------|--------|
| A1 | URL بدون دسترسی IAM/ماژول | فقط 403 تمام‌صفحه — بدون منو/فیلتر |
| A2 | URL نامعتبر | فقط 404 تمام‌صفحه |
| A3 | flow عادی با دسترسی | بدون regression |
| A4 | API mutation بدون write (DevTools) | 403 full-page (اگر client مشترک) |
| A5 | `/403` و `/404` مستقیم | standalone — بدون layout shell داخلی MF |

**Gateway:** فقط HTTP status برمی‌گرداند؛ render صفحه مسئولیت MF است.

### ۷.۴ Regression سریع (۱۵ دقیقه)

```bash
curl -s http://localhost:4000/health | head -1
# manual: login → /student-pre-registration → یک صفحه
# manual: login → /internship → یک صفحه
# manual: login → /<your-module> → flow اصلی
```

---

## ۸. تقسیم نقش ۷ نفر

```mermaid
flowchart TB
  CTO[CTO / Integration Lead<br/>Review + Platform Touch merge]
  CTO --> B1[Backend A<br/>فاز ② routes + DB]
  CTO --> B2[Backend B<br/>فاز ③ SQL drafts]
  CTO --> F1[Frontend A<br/>legacyGateway]
  CTO --> F2[Frontend B<br/>env + Shell wiring draft]
  CTO --> QA[QA / Spec<br/>فاز ⑤ Verify]
  CTO --> OPS[DevOps<br/>dev stack + staging deploy]
```

| # | نقش | مسئولیت اصلی | فاز |
|---|-----|-------------|-----|
| 1 | Integration Lead | review PR، Platform Touch، sign-off | همه |
| 2 | Backend A | service routes، module access | ② |
| 3 | Backend B | SQL files، env.example | ③ |
| 4 | Frontend A | legacyGateway، API client | ④ |
| 5 | Frontend B | MF env، Shell PR draft | ④ |
| 6 | QA / Spec | Verify checklist، specs/ | ⑤ |
| 7 | DevOps | stack scripts، staging | ①⑤ |

> **Rotating:** هر sprint یک نفر جانشین Integration Lead.

---

## ۹. برنامه ۴ هفته

```mermaid
gantt
  title آنبوردینگ محصول جدید
  dateFormat  YYYY-MM-DD
  section هفته ۱
  کلاس + dev stack           :w1a, 2026-01-01, 2d
  Scaffold PR                :w1b, after w1a, 3d
  section هفته ۲
  Backend + legacyGateway    :w2, after w1b, 5d
  section هفته ۳
  Connect SQL + Platform PR  :w3, after w2, 5d
  section هفته ۴
  Verify + staging           :w4, after w3, 5d
```

| هفته | تحویل | Gate |
|------|-------|------|
| ۱ | scaffold merged + `/health` 200 | Integration Lead |
| ۲ | endpoints + legacyGateway map | curl tests pass |
| ۳ | SQL applied + Platform Touch merged | 403/200 matrix |
| ۴ | Verify ✓ + staging demo | CTO sign-off |

---

## ۱۰. مرجع سریع فایل‌ها

### محصولات live

| محصول | Service | MF | IAM `name` | الگو |
|-------|---------|-----|------------|------|
| پیش‌ثبت‌نام | `02-student-pre-registration` | `02-mf-student-pre-registration` | `pre-register` | A |
| کارورزی | `03-internship` | `03-mf-internship` | `internship` | B |

### Platform

| موضوع | فایل |
|-------|------|
| Gateway routes | `apps/gateway/src/config/services.ts` |
| Access rules | `apps/gateway/src/middleware/accessControl.ts` |
| SSO /me | `services/general/00-sso/src/routes/auth.ts` |
| Shell routes | `apps/shell/src/routes.tsx`, `frontendUrls.ts` |
| Dev stack | `docs/run-dev-stack.md` |

### SQL نمونه

| موضوع | فایل |
|-------|------|
| IAM app prereg | `databases/sso-update-iam-app-student-pre-registration-related-roles.sql` |
| API rules internship | `databases/sso-update-api-access-rules-internship.sql` |
| Flow seed internship | `databases/seed-workflow-internship.sql` |

### Governance

| موضوع | فایل |
|-------|------|
| PR boundary check | `scripts/ci/check-pr-boundaries.sh` |
| CODEOWNERS | `.github/CODEOWNERS` |
| PR templates | `.github/pull_request_template/` |
| Cursor platform rule | `.cursor/rules/platform-readonly.mdc` |

---

## ضمیمه — Platform Touch Protocol

```mermaid
flowchart TD
  A[نیاز به wiring پلتفرم] --> B[Issue: platform-touch]
  B --> C[PR جدا platform/*]
  C --> D{max ~۵ فایل 🟡?}
  D -->|نه| E[تقسیم PR]
  D -->|بله| F[Review CTO]
  F --> G[Staging deploy]
  G --> H[Regression همه محصولات]
  H --> I[Merge develop]
```

---

*آخرین به‌روزرسانی: playbook اولیه برای کلاس آنبوردینگ تیم محصول.*
