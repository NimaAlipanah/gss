# مسیر دقیق Setup کارورزی — از Prototype تا Production

**نسخه:** ۱.۰ — منبع یکپارچه ارائه PowerPoint  
**الگو:** B — legacyGateway (مرجع برای محصولات بعدی با فرانت آماده)  
**محصول:** 03 کارورزی / کارآموزی (`internship`)

> این سند **کامل و خودکفا** است. هر بلوک «اسلاید» را می‌توانید مستقیم به slide تبدیل کنید.

---

# فهرست

1. [نقطه شروع — چه چیزی تحویل گرفتیم](#۱-نقطه-شروع)
2. [ایده اصلی — UI دست نخورده، سرویس وصل شود](#۲-ایده-اصلی)
3. [نقشه ۸ فاز — از mock تا prod](#۳-نقشه-۸-فاز)
4. [فاز ۰ — Prototype مستقل](#۴-فاز-۰)
5. [فاز ۱ — Scaffold میکروفرانت](#۵-فاز-۱)
6. [فاز ۲ — gen:legacy و shims](#۶-فاز-۲)
7. [فاز ۳ — legacyGateway (قلب اتصال)](#۷-فاز-۳)
8. [فاز ۴ — legacyAuth (SSO → Store)](#۸-فاز-۴)
9. [فاز ۵ — Backend Service](#۹-فاز-۵)
10. [فاز ۶ — Flow Runtime + Callbacks](#۱۰-فاز-۶)
11. [فاز ۷ — Connect پلتفرم (IAM/Gateway/Shell)](#۱۱-فاز-۷)
12. [فاز ۸ — Verify و prod](#۱۲-فاز-۸)
13. [قبل vs بعد — diagram](#۱۳-قبل-vs-بعد)
14. [تمرین تیم — reverse trace](#۱۴-تمرین-تیم)
15. [چک‌لیست و دستورات](#۱۵-چک‌لیست)

---

# ۱. نقطه شروع

## اسلاید ۱ — عنوان

**مسیر Setup کارورزی**  
از فرانت آماده (localStorage + mock) تا integrated-systems

---

## اسلاید ۲ — ورودی: Prototype تحلیل

تحلیل/طراح UI یک **سامانه مستقل مرورگر** تحویل داد:

```
legacy-prototype/
├── index.js              ← App اصلی
├── components/           ← UI مشترک
├── features/             ← صفحات per role
│   ├── student/
│   ├── manager/
│   ├── supervisor/
│   ├── expert/
│   └── shared/           ← TimingPermissionApprovalPage
├── helper/
│   ├── store/
│   │   ├── models.js     ← تعریف local vs remote
│   │   ├── store.js      ← createStore + localStorage
│   │   └── data-seed.js  ← mock seed
│   └── actions.js        ← Store.persist(...)
└── styles.css
```

**Tech stack prototype:**
- React 18 (در edus به‌صورت concat)
- Tailwind + Material Icons + Vazirmatn
- **localStorage** با کلید `INTERNSHIP_app`
- **بدون** backend واقعی

---

## اسلاید ۳ — محدودیت‌های نسخه اول

| بود | نبود |
|-----|------|
| UI کامل همه نقش‌ها | PostgreSQL |
| mock data + seed | SSO واقعی |
| localStorage persistence | Gateway / IAM |
| hash routing `#/dashboard` | Flow Runtime |
| demo login (کد ملی + 1234) | SIDA / Base Entity |

**هدف integration:** UI و user journey **همان** بماند — فقط **لایه داده** عوض شود.

---

## اسلاید ۴ — مدل داده Prototype

```
Student
  └─ InternshipLocation, DailyReport[], Certificate, Survey, ...

SchoolManager → Class[] → Student[]

timingPermissions[]     ← remote (mock gateway id)
approvalRequests[]      ← remote (mock gateway id)

locations, reports, scores, centers, ...  ← local (localStorage)
```

**کلید localStorage:** `INTERNSHIP_app`

**Sliceهای persist شده (نمونه):**
```
currentUser, activeRoute, users, locations, classes,
courses, reports, scores, centers, timingPermissions, ...
```

---

# ۲. ایده اصلی

## اسلاید ۵ — قانون طلایی الگو B

```
┌─────────────────────────────────────────────────────────────┐
│  UI / JSX / actions.js  →  دست نخورده (یا حداقل تغییر)       │
│  createStore remote     →  به جای mock → legacyGateway.ts    │
│  legacyGateway          →  api/internship.ts → Gateway       │
│  Backend جدید           →  PostgreSQL + Flow                │
└─────────────────────────────────────────────────────────────┘
```

**جمله برای تیم:**

> «فقط سرویس‌ها را وصل می‌کنیم — UI byte-for-byte همان prototype است.»

---

## اسلاید ۶ — سه لایه اتصال

```mermaid
flowchart TB
  subgraph L1["لایه ۱ — Prototype UI (بدون تغییر منطقی)"]
    UI[features/*.jsx]
    ACT[actions.js]
    UI --> ACT
  end

  subgraph L2["لایه ۲ — Bridge (جدید — TypeScript)"]
    SHIM[shims.tsx createStore]
    LG[legacyGateway.ts]
    AUTH[legacyAuth.ts]
    ACT --> SHIM
    SHIM --> LG
  end

  subgraph L3["لایه ۳ — Platform (جدید)"]
    API[api/internship.ts]
    GW[Gateway]
    SVC[internship :4012]
    API --> GW --> SVC
  end

  LG --> API
  AUTH --> SSO[/me/internship]
```

---

# ۳. نقشه ۸ فاز

## اسلاید ۷ — Timeline کلی

```mermaid
flowchart LR
  F0["⓪ Prototype<br/>localStorage"]
  F1["① MF scaffold<br/>Vite 3022"]
  F2["② gen:legacy<br/>+ shims"]
  F3["③ legacyGateway<br/>map API"]
  F4["④ legacyAuth<br/>SSO bridge"]
  F5["⑤ Service<br/>4012 + DB"]
  F6["⑥ Flow<br/>callbacks"]
  F7["⑦ Platform<br/>IAM SQL"]
  F8["⑧ Verify"]

  F0 --> F1 --> F2 --> F3 --> F4
  F3 --> F5 --> F6 --> F7 --> F8
```

| فاز | تحویل | تست |
|-----|-------|-----|
| ⓪ | prototype در `legacy-prototype/` | demo login + localStorage |
| ① | MF بالا در Vite | `/internship/` load |
| ② | `legacyBundle.jsx` generate | `npm run gen:legacy` |
| ③ | timing-permissions از API واقعی | Network 200 |
| ④ | login SSO → auto role در store | `/me/internship` |
| ⑤ | service `/health` + CRUD | curl + UI |
| ⑥ | flow approve → callback | permit issued |
| ⑦ | Shell menu + 403/200 matrix | 3 roles |
| ⑧ | regression + staging | CTO sign-off |

---

# ۴. فاز ⓪ — Prototype مستقل

## اسلاید ۸ — createStore در Prototype

Prototype از الگوی **parham/edus createStore** استفاده می‌کرد:

```javascript
// legacy-prototype/helper/store/store.js
const Store = createStore({
  models: storeModels,
  localStoreKey: "INTERNSHIP_app",
});
```

**دو نوع model در `models.js`:**

| store | رفتار prototype | مثال |
|-------|-----------------|------|
| `local` | memory + localStorage | locations, reports, scores |
| `remote` | `Store.persist` → gateway id (mock) | timingPermissions, approvalRequests |

---

## اسلاید ۹ — Remote models (mock)

```javascript
// legacy-prototype/helper/store/models.js

{
  name: "timingPermissions",
  type: "list",
  store: "remote",
  remoteGateway: {
    fetch:   { id: "ds/medu-internship/timing-permissions/load" },
    create:  { id: "fr/medu-internship/timing-permissions/create" },
    update:  { id: "fr/medu-internship/timing-permissions/update" },
    cancel:  { id: "fr/medu-internship/timing-permissions/cancel" },
    delete:  { id: "fr/medu-internship/timing-permissions/delete" },
    "approve-item": { id: "fr/.../approve-item" },
    "reject-item":  { id: "fr/.../reject-item" },
    "return-item":  { id: "fr/.../return-item" },
  },
}

{
  name: "approvalRequests",
  store: "remote",
  remoteGateway: {
    fetch: { id: "ds/medu-internship/timing-permissions/approvals" },
  },
}
```

**نکته برای تیم:**  
این `id`ها در edus به mock service اشاره می‌کرد.  
در integration **همان action names** (`fetch`, `create`, …) در `legacyGateway.ts` map می‌شوند — **models.js عوض نشد**.

---

## اسلاید ۱۰ — actions.js چطور persist می‌زند

```javascript
// نمونه — legacy-prototype/helper/actions.js

Store.persist("timingPermissions", "create", newItem)
  .then(function () { /* UI update */ });

Store.persist("timingPermissions", "approve-item", {
  requestId: requestId,
  itemId: itemId,
  comment: comment,
});
```

**جریان در prototype:**
```
UI click → Actions → Store.persist(model, action, value)
       → (mock) gateway id → mock response
       → Store.state update → localStorage mirror
```

**جریان بعد از integration:**
```
همان کد Actions
       → shims.createStore.persist
       → legacyGateway(model, action, value)
       → fetch('/api/v1/internship/timing-permissions...')
       → PostgreSQL
```

---

# ۵. فاز ① — Scaffold میکروفرانت

## اسlاید ۱۱ — ساختار MF

```
frontends/assessment/03-mf-internship/
├── legacy-prototype/          ← منبع UI (source of truth)
├── scripts/gen-legacy-bundle.mjs
├── src/
│   ├── main.tsx
│   ├── InternshipHost.tsx     ← Auth + bootstrap
│   ├── legacy/
│   │   ├── LegacyAppHost.tsx
│   │   ├── legacyBundle.jsx   ← AUTO-GENERATED
│   │   ├── shims.tsx
│   │   ├── legacyGateway.ts
│   │   └── legacyAuth.ts
│   ├── api/internship.ts
│   └── pages/hq/              ← React embeds برای ستاد
├── vite.config.ts             port 3022, base /internship/
└── package.json               predev: gen:legacy
```

---

## اسلاید ۱۲ — Vite config

```typescript
// vite.config.ts
base: '/internship/',
server: {
  port: 3022,
  strictPort: true,
  proxy: {
    '/api': { target: 'http://localhost:4000' },  // Gateway
  },
},
```

| تنظیم | مقدار | چرا |
|-------|-------|-----|
| `base` | `/internship/` | Shell لینک خارجی |
| `port` | 3022 | جدا از prereg 3014 |
| `proxy /api` | Gateway 4000 | cookie session |

**Shell:**
- `apps/shell/src/routes.tsx` → `{ href: '/internship', label: 'کارورزی' }`
- `frontendUrls.ts` → `http://localhost:3022/internship/`

---

# ۶. فاز ② — gen:legacy و shims

## اسلاید ۱۳ — gen-legacy-bundle.mjs

**کار اسکript:** concat کردن `legacy-prototype/**` → یک فایل ES module

```
legacy-prototype/helper/config/*.js
legacy-prototype/helper/store/*.js
legacy-prototype/helper/actions.js
legacy-prototype/components/**/*.jsx
legacy-prototype/features/**/*.jsx
legacy-prototype/index.js
         │
         ▼
src/legacy/legacyBundle.jsx   (AUTO-GENERATED — DO NOT EDIT)
```

**دستور:**
```bash
cd frontends/assessment/03-mf-internship
npm run gen:legacy
# یا خودکار: predev / prebuild
```

**چه کار می‌کند:**
1. import/export prototype را strip می‌کند
2. به جای edus imports → `./shims` inject می‌کند
3. `window.__INTERNSHIP__` expose می‌کند (Store, Actions برای auth bridge)
4. `export default App`

---

## اسلاید ۱۴ — shims.tsx — createStore واقعی

```typescript
// shims.tsx — خلاصه رفتار

Store.persist(name, action, value):
  if model.store === 'remote' && __gateway:
    return __gateway(name, action, value, { state, params })
  else:
    return null   // local → prototype خودش localStorage می‌زند

Store.reset(name):
  if remote + gateway:
    rows = __gateway(name, 'fetch', null)
    state[name] = rows
```

```mermaid
flowchart LR
  ACT[actions.js<br/>Store.persist] --> SHIM[shims persist]
  SHIM -->|remote| LG[legacyGateway]
  SHIM -->|local| LS[(localStorage<br/>INTERNSHIP_app)]
  LG --> API[Real HTTP]
```

**setLegacyGateway** در boot:
```typescript
// LegacyAppHost.tsx — useEffect
setLegacyGateway(internshipLegacyGateway);
```

---

# ۷. فاز ③ — legacyGateway

## اسلاید ۱۵ — Map table (مرجع تیم)

| Prototype model | action | legacyGateway | API واقعی |
|-----------------|--------|---------------|-----------|
| `timingPermissions` | `fetch` | `fetchTimingCases` | `GET /timing-permissions?scope=mine\|kartabl` |
| `timingPermissions` | `create` | `saveCase` | `POST /timing-permissions` |
| `timingPermissions` | `update` | `saveCase` | `PUT /timing-permissions/:id` |
| `timingPermissions` | `cancel` | `cancelCase` | `POST .../cancel` |
| `timingPermissions` | `delete` | `deleteCase` | `DELETE .../:id` |
| `timingPermissions` | `approve-item` | `decideItem(approve)` | `POST .../items/:id/decide` |
| `timingPermissions` | `reject-item` | `decideItem(reject)` |同上 |
| `timingPermissions` | `return-item` | `decideItem(return)` |同上 |
| `approvalRequests` | `fetch` | `synthesizeApprovalRequests` | derived از timing cases |

---

## اسlاید ۱۶ — تبدیل شکل داده (مثال)

**API Backend (snake_case):**
```json
{
  "id": "uuid",
  "case_title": "...",
  "manager_id": "...",
  "school_org_path": "IR2O2o...",
  "status": "in_progress",
  "items": [{ "id": "...", "periodType": "...", "currentStage": 2 }]
}
```

**legacyGateway → Prototype shape (camelCase):**
```javascript
{
  id, managerId, managerName, school, region, province,
  schoolOrgPath, periodType, items[], status,
  approvalRequestId: `ar_${id}`,
  workflow: { state, currentStage, stageDecisions, ... }
}
```

**تابع کلیدی:** `apiCaseToPrototype()` + `apiItemToPrototype()`

> تیم backend/API را snake_case می‌سازد — **gateway** translate می‌کند تا UI نشکند.

---

## اسلاید ۱۷ — approvalRequests synthetic

Prototype دو model جدا دارد؛ Backend یک `timing_permission_cases` دارد.

```
Backend: timing_permission_cases (یک جدول)
                │
                ▼
legacyGateway.fetch(timingPermissions)  →  cases[]
                │
                ▼
legacyGateway.fetch(approvalRequests)   →  synthesizeApprovalRequests(cases)
                                           (فقط status !== draft)
```

**چرا:** UI قدیمی `approvalRequests` و `timingPermissions` را جدا می‌خواند — bridge هر دو را از **یک API** feed می‌کند.

---

## اسلاید ۱۸ — Kartabl vs Mine

```typescript
// legacyGateway.ts
function shouldUseKartabl(ctx):
  role in [region_expert, province_expert, hq]
  OR orgPath tier = region/province/hq

fetch:
  expert → listKartabl() + listKartablOutbox() merged
  manager/student → listMyCases() scope=mine
```

| نقش | API scope |
|-----|-----------|
| مدیر مدرسه | `?scope=mine` |
| کارشناس | `?scope=kartabl` + `kartabl-outbox` |

---

# ۸. فاز ④ — legacyAuth

## اسلاید ۱۹ — از demo login به SSO

**Prototype (قبل):**
```
Auth.jsx → currentUser در store → localStorage
demo: کد ملی 0123456789 / رمز 1234
```

**بعد از integration:**
```
InternshipHost → AuthProvider (shared-ui pattern)
             → GET /api/v1/sso/me/internship
             → legacyAuth.bootstrapRealSessionWithRetry()
             → map SSO role → prototype role key
             → Store.update({ currentUser, activeRoute })
```

```mermaid
sequenceDiagram
  participant MF as MF Host
  participant SSO as SSO /me/internship
  participant LA as legacyAuth
  participant ST as Prototype Store

  MF->>SSO: credentials cookie
  SSO-->>MF: roles filtered (vocational)
  MF->>LA: bootstrap
  LA->>ST: currentUser = { role: manager, path, ... }
  LA->>ST: activeRoute = default or hash
  ST->>ST: Store.reset(timingPermissions)
```

**Role map (نمونه):**

| SSO notation | Prototype key |
|--------------|---------------|
| `roles.student@school` | `student` |
| `roles.admin@school` | `manager` |
| `apps.internship.roles.region-expert@region` | `region_expert` |
| `apps.internship.roles.hq@IR2O2` | `hq` |

---

## اسلاید ۲۰ — Boot sequence

```
1. User opens /internship/
2. InternshipHost: AuthProvider loading
3. bootstrapInternshipLaunchConfig()  ← HQ policies از service
4. LegacyAppHost:
   - setLegacyGateway(internshipLegacyGateway)
   - bootstrapRealSessionWithRetry (تا Store آماده)
5. LegacyBootstrapLoader → ready
6. Render <LegacyApp /> + HQ embed controllers
```

**Controllers کنار legacy (React — جدید):**
- `HqEmbedController` — صفحات ستاد در hash
- `InternshipModuleAccessBridge` — read/write matrix
- `InternshipPermitFlowTimelineEmbed` — timeline flow

---

# ۹. فاز ⑤ — Backend Service

## اسلاید ۲۱ — ساخت سرویس

```
services/assessment/03-internship/
├── src/index.ts              PORT 4012
├── routes/
│   ├── timingPermissions.ts  ← CRUD + kartabl
│   ├── flowCallbacks.ts      ← pre-auth S2S
│   ├── schoolCapacity.ts
│   ├── hqAdmin.ts
│   └── monitoring.ts
├── middleware/
│   ├── auth.ts               userFromGatewayHeaders
│   └── vocationalSchoolRoles.ts
├── lib/
│   ├── flowRuntime.ts
│   └── internshipModuleAccess.ts
└── db/index.ts               ensureTimingPermissionTables()
```

**Middleware order (مهم):**
```
1. flowCallbacksRouter     ← بدون X-User-Id (flow-runtime می‌زند)
2. userFromGatewayHeaders
3. enforceVocationalSchoolRoles
4. business routes
```

---

## اسلاید ۲۲ — API که gateway انتظار داشت

```
GET    /api/v1/internship/timing-permissions?scope=mine|kartabl|kartabl-outbox
POST   /api/v1/internship/timing-permissions
PUT    /api/v1/internship/timing-permissions/:id
POST   /api/v1/internship/timing-permissions/:id/cancel
DELETE /api/v1/internship/timing-permissions/:id
POST   /api/v1/internship/timing-permissions/:id/items/:itemId/decide
       body: { decision: approve|reject|return, comment }
```

**DB tables:**
- `timing_permission_cases`
- `timing_permission_history`
- `permit_requests` / `permit_request_events`
- `app_config`, `sida_majors`, `major_internship_catalog`

---

## اسلاید ۲۳ — چه چیز هنوز local است

| هنوز localStorage (prototype) | رفته Backend |
|------------------------------|--------------|
| locations, reports, scores | timingPermissions |
| classes, courses (بخشی) | approvalRequests (synthetic) |
| centers, experiences | permit flow state |
| uiState, notifications mock | HQ config در app_config |

**استرategie تدریجی:**  
اول **مسیر حیاتی** (مجوز زمان‌بندی) remote شد — بقیه mock/local تا فاز بعد.

---

# ۱۰. فاز ⑥ — Flow Runtime

## اسلاید ۲۴ — Flow key

| | |
|--|--|
| Flow key | `internship.request.approval.v1` |
| Version | 2 |
| Domain | `internship` |
| Subject | `INTERNSHIP_PERMIT` / `{caseId}::{itemId}` |

**Seed:** `databases/seed-workflow-internship.sql` → DB `flow_orchestrator`

---

## اسلاید ۲۵ — Flow + Service

```mermaid
sequenceDiagram
  participant MF as Legacy UI
  participant SVC as Internship Service
  participant FR as Flow Runtime

  MF->>SVC: POST timing-permissions (submit)
  SVC->>FR: start / submit-form business API
  FR->>FR: state machine advance
  FR->>SVC: POST /requests/:id/issue-permit (callback)
  SVC->>SVC: update case status = issued
  FR->>SVC: POST /notifications/permit-issued
```

**Env مشترک:**
```
FLOW_RUNTIME_INTERNAL_SECRET  ← flow-runtime + internship service
```

---

# ۱۱. فاز ⑦ — Connect پلتفرم

## اسلاید ۲۶ — SQL seeds (ترتیب اجرا)

```bash
# 1. IAM app
psql -d sso -f databases/sso-update-iam-app-internship-related-roles.sql

# 2. API access rules — service
psql -d sso -f databases/sso-update-api-access-rules-internship.sql

# 3. API access rules — flow-runtime
psql -d sso -f databases/sso-update-api-access-rules-internship-flow-runtime.sql

# 4. Frontend sections (منو)
psql -d sso -f databases/sso-seed-internship-role-names-and-frontend-sections.sql

# 5. Workflow
psql -d flow_orchestrator -f databases/seed-workflow-internship.sql
```

---

## اسلاید ۲۷ — Platform Touch (فایل‌های wiring)

| فایل | تغییر |
|------|-------|
| `apps/gateway/src/config/services.ts` | `internship` → `http://localhost:4012` |
| `apps/gateway/src/middleware/internshipVocationalRoles.ts` | فیلتر نقش (جدید) |
| `apps/shell/src/frontendUrls.ts` | `VITE_INTERNSHIP_URL` |
| `apps/shell/src/routes.tsx` | منوی کارورزی |
| root `package.json` | workspace + `dev:internship` |

**IAM:** `iam_apps.name = internship` = MF `APP_NAME`

---

## اسلاید ۲۸ — Vocational filter (۳ لایه)

```
Login → SSO filterSessionRolesForApp('internship')
     → Base Entity: مدرسه فنی؟
     → student: پایه ۱۱/۱۲؟

API call → Gateway internshipVocationalRolesMiddleware
        → Service enforceVocationalSchoolRoles

Package: @integrated-systems/vocational-school-access
```

**Fail-closed:** بدون مدرسه فنی → 403 / `internshipAccess` denial در `/me`

---

# ۱۲. فاز ⑧ — Verify

## اسلاید ۲۹ — چک‌لیست

```
□ npm run dev:kill-ports && dev:stack (یا internship subset)
□ curl localhost:4012/health → 200
□ curl localhost:4000/health → 200
□ Login SSO → Shell → /internship
□ GET /me/internship → roles vocational
□ مدیر: timing-permission create → POST 200
□ کارشناس: kartabl → scope=kartabl 200
□ read-only role → mutation 403
□ flow submit → callback issue-permit
□ regression prereg ✓
```

---

# ۱۳. قبل vs بعد

## اسلاید ۳۰ — Diagram قبل (Prototype)

```mermaid
flowchart LR
  U[User] --> UI[React Prototype]
  UI --> ACT[actions.js]
  ACT --> ST[createStore]
  ST -->|remote mock| MOCK[Mock Gateway IDs]
  ST -->|local| LS[(localStorage<br/>INTERNSHIP_app)]
  MOCK --> LS
```

---

## اسلاید ۳۱ — Diagram بعد (Integrated)

```mermaid
flowchart LR
  U[User] --> SH[Shell 5173]
  SH --> MF[MF 3022]
  MF --> HOST[InternshipHost + LegacyAppHost]
  HOST --> SSO[SSO session]
  HOST --> BUNDLE[legacyBundle.jsx<br/>same UI]
  BUNDLE --> SHIM[shims]
  SHIM --> LG[legacyGateway]
  LG --> GW[Gateway 4000]
  GW --> SVC[Service 4012]
  SVC --> PG[(internship DB)]
  SVC --> FR[Flow Runtime]
  SHIM -->|local slices| LS[(localStorage<br/>reports etc.)]
```

---

## اسلاید ۳۲ — چه عوض شد / چه نماند

| | قبل | بعد |
|--|-----|-----|
| UI components | ✓ same | ✓ same (via bundle) |
| actions.js | ✓ same | ✓ same |
| models.js remote ids | ✓ same | ✓ same (gateway ignores edus id) |
| Login | demo Auth.jsx | SSO + legacyAuth bridge |
| timingPermissions data | mock | PostgreSQL |
| createStore impl | edus CDN | shims.tsx local |
| Tailwind | CDN | compiled `tailwind.css` |
| Deploy | static HTML | Vite MF + service dist |

---

# ۱۴. تمرین تیم

## اسلاید ۳۳ — تمرین: Trace یک کلیک

**سناریو:** مدیر مدرسه «ثبت مجوز زمان‌بندی» می‌زند.

1. کدام **feature JSX** render می‌شود?
   → `features/manager/...` یا `TimingPermissionApprovalPage`

2. کدام **action** صدا زده می‌شود?
   → `actions.js` → `Store.persist("timingPermissions", "create", ...)`

3. **shims** به کجا می‌رود?
   → `legacyGateway("timingPermissions", "create", ...)`

4. **HTTP** واقعی?
   → `POST /api/v1/internship/timing-permissions`

5. **Response** چطور به UI برمی‌گردد?
   → `apiCaseToPrototype()` → `Store.state.timingPermissions` update

**جواب فایل‌های کلیدی:**
```
legacy-prototype/helper/actions.js
src/legacy/shims.tsx
src/legacy/legacyGateway.ts
src/api/internship.ts
services/assessment/03-internship/src/routes/timingPermissions.ts
```

---

## اسلاید ۳۴ — تمرین: اگر محصول جدید بیاورید

```
1. legacy-prototype/ را copy کنید
2. models.js → کدام model ها remote هستند؟
3. gen-legacy-bundle.mjs → مسیر prototype
4. legacyGateway.ts → map هر remote action
5. api/<product>.ts → HTTP client
6. service routes → implement API
7. SQL IAM + api_access_rules
8. Platform Touch → gateway + shell
```

**Copy from:** `03-mf-internship` — نه از صفر.

---

# ۱۵. چک‌لیست و دستورات

## اسلاید ۳۵ — دستورات dev

```bash
# ریشه monorepo
npm install
npm run dev:kill-ports

# سرویس + MF کارورزی
npm run dev:internship-service    # :4012
npm run dev:mf-internship         # :3022 (auto gen:legacy)

# + Gateway, SSO, Shell, flow-runtime, base-entity
npm run dev:stack

# regenerate بعد از edit prototype
cd frontends/assessment/03-mf-internship
npm run gen:legacy
```

---

## اسلاید ۳۶ — env حداقل

**MF (`APP_NAME=internship`):**
```
VITE_FLOW_KEY=internship.request.approval.v1
VITE_SECTIONS_FILTER_DISABLED=true   # dev
```

**Service:**
```
INTERNSHIP_SERVICE_PORT=4012
INTERNSHIP_DB_NAME=internship
FLOW_RUNTIME_URL=http://127.0.0.1:4021
FLOW_RUNTIME_INTERNAL_SECRET=...
BASE_ENTITY_URL=http://127.0.0.1:4001
```

---

## اسلاید ۳۷ — خطاهای رایج

| symptom | cause | fix |
|---------|-------|-----|
| UI خالی timing | gateway null | `setLegacyGateway` در LegacyAppHost |
| 403 همه API | api_access_rules | run SQL seeds |
| 403 بعد login | vocational filter | user باید مدرسه فنی + UPRO |
| Store not ready | boot race | `bootstrapRealSessionWithRetry` |
| stale data | localStorage cache remote | store.js strips remote from LS snapshot |
| prototype change not seen | forgot gen:legacy | `npm run gen:legacy` |

---

## اسلاید ۳۸ — جمع‌بندی برای تیم

```
┌─────────────────────────────────────────────────────────────┐
│  ۱. Prototype با localStorage + remote mock آمد              │
│  ۲. UI را داخل MF گذاشتیم (gen:legacy) — UI همان است        │
│  ۳. shims.createStore + legacyGateway = bridge               │
│  ۴. legacyAuth = SSO → prototype currentUser                 │
│  ۵. Service + Flow + SQL = backend واقعی                     │
│  ۶. Platform Touch = Gateway + IAM + Shell                   │
│  ۷. Verify = roles × API × regression                        │
└─────────────────────────────────────────────────────────────┘
```

**الگوی تکرار برای محصول بعدی:** همین ۸ فاز — فقط map gateway و API عوض می‌شود.

---

# ضمیمه — ساختار legacy-prototype (درخت)

```
legacy-prototype/
├── index.js
├── styles.css
├── components/          Card, Badge, Input, ApprovalTimeline, ...
├── features/
│   ├── auth/Auth.jsx
│   ├── student/         Dashboard, DailyReports, Certificate, ...
│   ├── manager/         TimingPermission, LocationReview, HR, ...
│   ├── supervisor/      GradeEntry, SurveyResults, ...
│   ├── expert/          CourseApproval, ExpertDashboard
│   └── shared/          TimingPermissionApprovalPage, RequestManagement, ...
└── helper/
    ├── actions.js       ← همه mutationها
    ├── orgPathScope.js
    ├── config/          roles, launchPhases, sidaMajors
    ├── services/        permission, schoolCapacityApi, ...
    ├── store/
    │   ├── models.js    ← local vs remote
    │   ├── store.js     ← createStore + localStorage INTERNSHIP_app
    │   ├── data-seed.js
    │   └── route.js     ← hash routing
    └── utils/
```

---

# ضمیمه — فایل‌های bridge (مسیر کامل)

| نقش | مسیر |
|-----|------|
| Prototype source | `frontends/assessment/03-mf-internship/legacy-prototype/` |
| Bundle generator | `frontends/assessment/03-mf-internship/scripts/gen-legacy-bundle.mjs` |
| Generated bundle | `frontends/assessment/03-mf-internship/src/legacy/legacyBundle.jsx` |
| createStore shim | `frontends/assessment/03-mf-internship/src/legacy/shims.tsx` |
| API map | `frontends/assessment/03-mf-internship/src/legacy/legacyGateway.ts` |
| SSO bridge | `frontends/assessment/03-mf-internship/src/legacy/legacyAuth.ts` |
| Host boot | `frontends/assessment/03-mf-internship/src/legacy/LegacyAppHost.tsx` |
| HTTP client | `frontends/assessment/03-mf-internship/src/api/internship.ts` |
| Service | `services/assessment/03-internship/` |

---

*پایان سند — مسیر Setup کارورزی از Prototype تا Integrated*
