## Platform Touch PR — 🟡 Wiring

<!-- از GitHub: ?template=platform-touch.md -->
<!-- ⚠️ جدا از Product PR — max ~۵ فایل -->

### Reason

<!-- چرا به wiring پلتفرم نیاز است؟ (مثلاً register service در Gateway) -->

---

### Files changed (max ~5)

| File | Change |
|------|--------|
| `apps/gateway/src/config/services.ts` | +1 proxy entry |
| `apps/shell/src/frontendUrls.ts` | +1 MF URL |
| `apps/shell/src/routes.tsx` | +1 route |
| `package.json` | workspace + dev script |
| | |

---

### SQL (if any)

- [ ] فایل **جدید** idempotent در `databases/` (نه edit seed قدیمی)
- [ ] اجرا روی staging SSO: `psql ... -f databases/...`

---

### Risk & rollback

**Risk:**
<!-- چه چیزی ممکن است بشکند؟ -->

**Rollback:**
<!-- revert commit / nginx / env -->

---

### Testing (staging)

- [ ] Gateway `/health` → 200
- [ ] Proxy جدید → service `/health` → 200
- [ ] Shell → MF جدید load
- [ ] Regression **همه** محصولات live:
  - [ ] پیش‌ثبت‌نام
  - [ ] کارورزی
  - [ ] exam-centers (if used)

---

### CI

```bash
ALLOW_PLATFORM=1 ./scripts/ci/check-pr-boundaries.sh develop
```

---

### Approval

- [ ] Reviewed by Integration Lead
- [ ] **Approved by CTO**
