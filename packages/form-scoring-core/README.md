# `@integrated-systems/form-scoring-core`

کتابخانهٔ **بدون وابستگی به React** برای:

- محاسبهٔ امتیاز خطی با سقف خط و سقف گروه (`capGroups`) — **`computeFormScoringTotal`**
- اعتبارسنجی سرور در برابر دستکاری امتیاز — **`validateFormScoringComputedScores`** (کلیدهای payload و جدول سهمیه را از بیرون می‌گیرد تا پکیج دامنه‌محور نباشد)

جدول سهمیه و نام فیلدهای فرم (مثلاً پیشوند «شاهد» در پیش‌ثبت‌نام) در **لایهٔ محصول** تعریف می‌شوند، نه در این پکیج.

```bash
npm run build
```

خروجی: `dist/`.
