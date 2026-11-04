import type { PresentationLayout } from '../../../types';



export function resolveLayoutGap(gap: PresentationLayout['gap'], fallback: number): number | string {
  if (gap === undefined) return fallback;
  if (typeof gap === 'string') return gap;
  return gap;
}

/**
 * چیدمان فرزندان: `stack` با فلکس؛ `grid` و `split` با CSS Grid و ستون‌های واکنش‌گرا.
 * در `stack` افقی، پیش‌فرض هر فرزند `flex: 1 1 0%` است؛ با `{ id, flex: "auto" }` در `layout.children` می‌توان ستون با عرض محتوا (مثلاً آیکن) گذاشت؛ تک‌فرزند افقی `flex: 0 0 auto` است تا وسط‌چین کار کند.
 * ترتیب فرزندان از `layout.children` (طریق `getOrderedPresentationChildren`) است.
 */
/** هم‌خوان با پیش‌فرض اسپک: فقط `flex: "auto"` صریح؛ بقیه مثل `grow` رفتار می‌کنند. */
export function childStackFlexMode(
  childId: string | undefined,
  childFlexById: Record<string, 'grow' | 'auto'> | undefined
): 'grow' | 'auto' {
  if (childId != null && childFlexById?.[childId] === 'auto') return 'auto';
  return 'grow';
}

export function horizontalStackChildSx(args: {
  childCount: number;
  childId: string | undefined;
  childFlexById: Record<string, 'grow' | 'auto'> | undefined;
  parentFlexWrap: 'nowrap' | 'wrap' | 'wrap-reverse' | undefined;
  /** عرض صریح (مثلاً segment نوار توزیع) — روی wrapper اعمال می‌شود. */
  explicitWidth?: string | number;
  /** حداکثر عرض (مثلاً کارت گرید ۳ ستونه). */
  explicitMaxWidth?: string | number;
}): { flex: string; minWidth: number | string; maxWidth?: string; width?: string | number } {
  const { childCount, childId, childFlexById, parentFlexWrap, explicitWidth, explicitMaxWidth } = args;
  const isWrap = parentFlexWrap != null && parentFlexWrap !== 'nowrap';
  const flexMode = childStackFlexMode(childId, childFlexById);
  const hasExplicitWidth = explicitWidth != null && explicitWidth !== '';
  const hasExplicitMaxWidth = explicitMaxWidth != null && explicitMaxWidth !== '';

  if (isWrap) {
    if (childCount === 1) {
      return {
        flex: '0 0 auto',
        minWidth: 0,
        maxWidth: hasExplicitMaxWidth ? String(explicitMaxWidth) : '100%',
        ...(hasExplicitMaxWidth ? { width: '100%' } : {}),
      };
    }
    if (flexMode === 'grow') {
      /** با `maxWidth` سه‌ستونه (مثلاً HQ analytics) همان مقدار پایهٔ flex هم می‌شود تا ۶ کارت در یک ردیف ننشینند. */
      if (hasExplicitMaxWidth) {
        const basis = String(explicitMaxWidth);
        return {
          flex: `1 1 ${basis}`,
          minWidth: basis,
          maxWidth: basis,
          width: basis,
        };
      }
      return {
        flex: '1 1 10rem',
        minWidth: 0,
        maxWidth: '100%',
      };
    }
    if (hasExplicitWidth) {
      return {
        flex: `0 0 ${explicitWidth}`,
        minWidth: 0,
        width: explicitWidth,
        maxWidth: String(explicitMaxWidth ?? explicitWidth),
      };
    }
    return { flex: '0 0 auto', minWidth: 'max-content', maxWidth: hasExplicitMaxWidth ? String(explicitMaxWidth) : '100%' };
  }

  if (childCount === 1) {
    if (hasExplicitWidth) {
      return { flex: `0 0 ${explicitWidth}`, minWidth: 0, width: explicitWidth };
    }
    return { flex: '0 0 auto', minWidth: 0 };
  }
  /** عرض درصدی صریح (نوار پیشرفت، segment) — قبل از grow/auto تا flex-grow عرض را نبلعد. */
  if (hasExplicitWidth) {
    return {
      flex: `0 0 ${explicitWidth}`,
      minWidth: 0,
      width: explicitWidth,
      maxWidth: String(explicitMaxWidth ?? explicitWidth),
    };
  }
  if (flexMode === 'auto') {
    return { flex: '0 0 auto', minWidth: 'max-content' };
  }
  return { flex: '1 1 0%', minWidth: 0 };
}
