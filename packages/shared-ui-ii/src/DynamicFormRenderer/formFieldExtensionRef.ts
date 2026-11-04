/**
 * قرارداد رسمی: فیلدهای type === 'info' می‌توانند با extensionRef محتوای زنده از spec.extensions بکشند.
 * @see docs/forms/form-spec-extensions-contract.md — بخش extensionRef
 */

export type ShahedCharterBand = 'PRIMARY' | 'MIDDLE_FIRST' | 'MIDDLE_SECOND';

export type FormFieldExtensionRef =
  | {
      kind: 'shahedEthicalCharter';
      /** اگر نباشد و bandFromFieldId هم نباشد، پیش‌فرض PRIMARY */
      band?: ShahedCharterBand;
      /**
       * شناسهٔ فیلدی در values که پایهٔ مقطع (۱–۱۲) را دارد؛ همان قاعدهٔ ویزارد:
       * ≤۶ ابتدایی، ≤۹ متوسطه اول، وگرنه متوسطه دوم.
       */
      bandFromFieldId?: string;
      /** در استودیو/پیش‌نمایش: سوئیچ دستی مقطع */
      showBandSelector?: boolean;
      /** نمایش چک‌باکس‌های غیرفعال با برچسب‌های extension (مثل ویزارد) */
      showCharterConfirmationPreview?: boolean;
    }
  | {
      kind: 'extensionText';
      /** مسیر نسبت به ریشهٔ spec.extensions، مثلاً shahedEthicalCharter.textPrimary */
      path: string;
      emptyMessage?: string;
    }
  | {
      kind: 'extensionJson';
      path: string;
    };
