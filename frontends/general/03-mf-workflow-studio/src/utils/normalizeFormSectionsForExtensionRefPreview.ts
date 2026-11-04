import type { FormFieldExtensionRef } from '@medu/shared-ui';

/**
 * اسپک‌های قدیمی بدون `extensionRef` روی فیلد info منشور؛ فقط برای پیش‌نمایش استودیو/DynamicFormRenderer.
 */
export function normalizeFormSectionsForExtensionRefPreview<
  S extends { fields?: Array<Record<string, unknown> & { id?: string; type?: string; extensionRef?: unknown }> },
>(sections: S[], extensions: Record<string, unknown>): S[] {
  const hasCharter =
    extensions.shahedEthicalCharter && typeof extensions.shahedEthicalCharter === 'object';
  if (!hasCharter) return sections;

  return sections.map((sec) => ({
    ...sec,
    fields: (sec.fields ?? []).map((f) => {
      if (f.type === 'info' && f.id === 'shahedEthicalCharterUiNote' && f.extensionRef == null) {
        const extensionRef: FormFieldExtensionRef = {
          kind: 'shahedEthicalCharter',
          showBandSelector: true,
          showCharterConfirmationPreview: true,
        };
        return { ...f, extensionRef };
      }
      return f;
    }),
  })) as S[];
}
