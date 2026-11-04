# @integrated-systems/shared-ui-base

لایهٔ **مشترک و فاقد وابستگی به Material UI** برای خانوادهٔ `shared-ui`. اینجا چیزی که باید بین پیاده‌سازی‌ها (مثلاً `@integrated-systems/shared-ui-mui6`) **یکی بماند** نگه داشته می‌شود تا میکروفرانت‌ها و اسپک‌ها روی **یک قرارداد تایپی و رفتاری** بنشینند.

## هدف

تدریجاً باید هر چه از `shared-ui-mui6` **لزوماً به MUI وصل نیست**، از آن پکیج **بیرون** و **اینجا** قرار بگیرد. تا آن زمان `shared-ui-base` هنوز در حال تکمیل است.

## چه چیزی *باید* در base باشد

| بخش | توضیح |
|--------|--------|
| **۱. تایپ‌ها** | تعریف `Props` کامپوننت‌ها، تایپ‌های دامنهٔ presentation/spec، `FormSpec` و غیره — بدون import از `@mui/*`. اگر تایپ فقط ساختار داده است، پایه است. |
| **۲. هلپر و JS خالص** | تابع‌های بدون React و بدون DOM (یا با APIهای استاندارد)، normalize کردن داده، validation خالص، `dateCalendar` و مشابه. |
| **۳. React خالص** | `Context` + `Provider`/`useContext`، هوک‌هایی که فقط React می‌زنند، کامپوننت‌هایی که **هیچ** `@mui`، `@emotion` و تم MUI ندارند. |

## چه چیزی *نباید* در base باشد

- هر import از **Material UI**، **MUI X**، **Emotion** مخصوص MUI.
- کامپوننتی که DOM را با `Button`/`Stack`/`sx` MUI می‌سازد؛ آن بخش در `@integrated-systems/shared-ui-mui6` می‌ماند.

`peerDependencies` اختیاری روی `@mui/material` فقط برای جاهاییست که **تایپ** یا re-export وابسته به مدیتیپ MUI دارد؛ هدف نهایی حداقل‌کردن این حالت است.

## رابطه با `shared-ui-mui6`

- **`shared-ui-base`**: قرارداد + تایپ + منطق/ری‌اکت خالص.
- **`shared-ui-mui6`**: پیاده‌سازی **runtime** روی MUI 6 — props را از base می‌گیرد و همان API را رندر می‌کند.

الگوی توصیه‌شده برای مصرف‌کننده:

- **تایپ‌ها** و قراردادها را از `@integrated-systems/shared-ui-base` import کنید.
- **کامپوننت‌های رندرشده** را از `@integrated-systems/shared-ui-mui6` (یا entry مشترک پروژه) import کنید.

جزئیات re-export در entry مربوط به `shared-ui-mui6` توضیح داده می‌شود.

## بیلد و توسعه

```bash
npm run build
```

`sideEffects: false` برای tree-shaking مناسب است؛ اگر فایل جدیدی side effect دارد (مثلاً ثبت global)، باید آگاهانه `sideEffects` به‌روز شود.

## وضعیت

این پکیج **به‌تدریج** با انتقال موارد بالا از `shared-ui-mui6` کامل می‌شود؛ تا قبل از اتمام این مهاجرت، ممکن است بخشی از تایپ یا هلپر هنوز فقط در لایهٔ MUI تکرار شده باشد — PRها را ترجیحاً در جهت **کاهش** آن تکرار نگه دارید.
