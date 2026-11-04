# ساختار سرویس Base Entity

سرویس با الگوی **model → action → controller → route** و استفاده از **Sequelize** سازماندهی شده است.

## پوشه‌ها

| پوشه | نقش |
|------|-----|
| `src/config/` | تنظیمات (مثلاً `database.ts` برای اتصال Sequelize و `search_path`) |
| `src/models/` | مدل‌های Sequelize (جداول اسکیمای `entity`) |
| `src/lib/` | توابع کمکی (مثل `generateRandId`, `isRowId`, `paginationParams`) |
| `src/actions/` | منطق کسب‌وکار و دسترسی به داده (استفاده از مدل‌ها و کوئری‌های raw در صورت نیاز) |
| `src/controllers/` | کنترلرها: دریافت `req`/`res`، فراخوانی action، ارسال پاسخ با فرمت یکسان |
| `src/routes/` | مسیرها: فقط اتصال میدلور (مثل `verifyToken`) و متد کنترلر |
| `src/middleware/` | میدلورهای Express (احراز هویت و غیره) |

## جریان درخواست

```
درخواست → route (verifyToken, ...) → controller.method(req, res) → action(...) → model / sequelize.query
                                                                         ↓
پاسخ ← res.json({ ok, data, pagination }) ← controller
```

## منابعی که با الگوی جدید پیاده شده‌اند

همهٔ منابع به الگوی **model → action → controller → route** منتقل شده‌اند:

| منبع | مدل | اکشن | کنترلر | روت |
|------|-----|------|--------|-----|
| roles | Role | role.actions | Role.controller | roles.ts |
| organ-classes | OrganClass | organ-class.actions | OrganClass.controller | organ-classes.ts |
| persons | Person | person.actions | Person.controller | persons.ts |
| organs | Organ | organ.actions | Organ.controller | organs.ts |
| packs | Pack | pack.actions | Pack.controller | packs.ts |
| general-packs | GeneralPack | general-pack.actions | GeneralPack.controller | general-packs.ts |
| packs-config | PacksConfig | packs-config.actions | PacksConfig.controller | packs-config.ts |
| units (+ branches) | Unit, UnitBranch | unit.actions | Unit.controller | units.ts |
| auth | — | auth.actions | Auth.controller | auth.ts |
| users | — | user.actions | User.controller | users.ts |
| hrm (eblagh) | — (raw SQL `hrm.*`) | hrmEblaghMoalemNemone.actions | HrmEblagh.controller | hrm.ts + internalLookup |

- **auth**: از توابع میدلور (`verifyPassword`, `getUserWithRole`, `generateToken`) برای login و از `auth.actions.getMySchools` با Sequelize برای my-schools استفاده می‌کند.
- **users**: فقط `GET /by-ids` با `user.actions.getUsersByIds` و Sequelize.
- **hrm**: خواندن ابلاغ معلم نمونه از `hrm.bkfv14_eblaghformoalemnemone` (سال جاری؛ جدول سالانه). Gateway: `GET/POST /hrm/eblagh-moalem-nemone`؛ سرویس‌به‌سرویس: `POST /internal/lookup/hrm-eblagh-moalem-nemone`.

## مدل‌های تعریف‌شده

- `Person`, `Organ`, `OrganClass`, `Role`, `Pack`, `GeneralPack`, `PacksConfig`, `Unit`, `UnitBranch`

همه در اسکیمای `entity` و با `underscored: true` برای تطابق نام ستون‌های snake_case دیتابیس.

## راه‌اندازی

- اتصال دیتابیس با Sequelize در `config/database.ts` انجام می‌شود و قبل از `app.listen` تابع `initDatabase()` فراخوانی می‌شود تا `search_path` روی `entity, public` تنظیم شود.
- میدلور احراز هویت همچنان برای login از `src/db/index.js` (pool) استفاده می‌کند؛ بقیهٔ مسیرها از Sequelize.
