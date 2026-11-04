## Product PR — 🟢 Sandbox

<!-- از GitHub: ?template=product.md -->

### Module

- **نام محصول:**
- **شماره NN:** (مثلاً `05`)
- **Branch:** `feature/NN-<name>-<task>`

---

### Scope

- [ ] فقط مسیرهای 🟢 GREEN تغییر کرده (`services/assessment/NN-*`, `frontends/assessment/NN-mf-*`, SQL جدید)
- [ ] **هیچ** تغییری در `services/general/**` نیست
- [ ] **هیچ** تغییری در `apps/gateway/src/middleware/**` یا `lib/**` نیست
- [ ] اگر wiring لازم بود → PR جدا `platform/*` ساخته شده

---

### فاز دستور پocht

- [ ] ① Scaffold
- [ ] ② Backend
- [ ] ③ Connect (SQL)
- [ ] ④ Frontend / legacyGateway
- [ ] ⑤ Verify

---

### Verify checklist

- [ ] `npm run dev:kill-ports` + dev stack بالا می‌آید
- [ ] `GET /health` (Gateway + service) → 200
- [ ] Login → MF load بدون CORS
- [ ] `/me/<APP_NAME>` roles درست
- [ ] API بدون login → 401
- [ ] API بدون rule → 403 / با rule → 200
- [ ] mutation read-only role → 403
- [ ] Regression: پیش‌ثبت‌نام ✓
- [ ] Regression: کارورزی ✓
- [ ] `./scripts/ci/check-pr-boundaries.sh develop` → OK

---

### CI

```bash
./scripts/ci/check-pr-boundaries.sh develop
```

---

### Screenshots / notes

<!-- optional -->
