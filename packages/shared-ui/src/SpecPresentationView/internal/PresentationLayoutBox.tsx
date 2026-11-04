import { Children, isValidElement, type ReactNode } from 'react';
import { Box } from '@mui/material';
import { usePresentationSpecDir } from '../context/PresentationSpecDirContext';
import type { PresentationLayout } from '../presentationTypes';

export type PresentationLayoutBoxProps = {
  layout: PresentationLayout | undefined;
  children: ReactNode;
  className?: string;
  /** هم‌تراز با ترتیب `children`؛ برای `stack` افقی جهت `flex` هر ستون. */
  orderedChildIds?: string[];
  /** از `layout.children`؛ اگر برای `id` مقداری نباشد، پیش‌فرض `grow` (به‌جز تک‌فرزند). */
  childFlexById?: Record<string, 'grow' | 'auto'>;
};

function resolveLayoutGap(gap: PresentationLayout['gap'], fallback: number): number | string {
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
function childStackFlexMode(
  childId: string | undefined,
  childFlexById: Record<string, 'grow' | 'auto'> | undefined
): 'grow' | 'auto' {
  if (childId != null && childFlexById?.[childId] === 'auto') return 'auto';
  return 'grow';
}

function horizontalStackChildSx(args: {
  childCount: number;
  childId: string | undefined;
  childFlexById: Record<string, 'grow' | 'auto'> | undefined;
  parentFlexWrap: 'nowrap' | 'wrap' | 'wrap-reverse' | undefined;
}): { flex: string; minWidth: number | string; maxWidth?: string } {
  const { childCount, childId, childFlexById, parentFlexWrap } = args;
  const isWrap = parentFlexWrap != null && parentFlexWrap !== 'nowrap';
  const flexMode = childStackFlexMode(childId, childFlexById);

  if (isWrap) {
    if (childCount === 1) {
      return { flex: '0 0 auto', minWidth: 0, maxWidth: '100%' };
    }
    if (flexMode === 'grow') {
      /** پایهٔ انعطاف‌پذیر تا در عرض کم چند ستون شود و هر کارت حداقل ~۱۰rem بماند. */
      return { flex: '1 1 10rem', minWidth: 0, maxWidth: '100%' };
    }
    return { flex: '0 0 auto', minWidth: 0, maxWidth: '100%' };
  }

  if (childCount === 1) {
    return { flex: '0 0 auto', minWidth: 0 };
  }
  if (flexMode === 'auto') {
    return { flex: '0 0 auto', minWidth: 0 };
  }
  return { flex: '1 1 0%', minWidth: 0 };
}

export function PresentationLayoutBox({
  layout,
  children,
  className,
  orderedChildIds,
  childFlexById,
}: PresentationLayoutBoxProps) {
  const presentationDir = usePresentationSpecDir();

  if (!layout) {
    return <>{children}</>;
  }

  if (layout.kind === 'stack') {
    const flexDirection = layout.direction === 'horizontal' ? 'row' : 'column';
    const isRow = flexDirection === 'row';
    const flexWrap = layout.flexWrap ?? 'nowrap';
    /** محور فرعی: برای `row` همان `alignItems` (مثلاً وسط‌چین عمودی کنار آیکن)؛ برای `column` تراز افقی فرزندان. */
    const crossAlign = layout.alignItems ?? 'stretch';
    const mainJustify = layout.justifyContent;
    const childCount = Children.count(children);
    const alignContent =
      layout.alignContent ??
      (isRow && flexWrap !== 'nowrap' ? ('center' as const) : undefined);
    return (
      <Box
        className={className}
        dir={presentationDir}
        sx={{
          display: 'flex',
          flexDirection,
          flexWrap: isRow ? flexWrap : undefined,
          gap: resolveLayoutGap(layout.gap, 2),
          alignItems: crossAlign,
          ...(alignContent ? { alignContent } : {}),
          ...(mainJustify ? { justifyContent: mainJustify, flex: 1, minHeight: 0 } : {}),
          width: '100%',
          minWidth: 0,
        }}
      >
        {isRow
          ? Children.map(children, (child, index) => {
              const childId = orderedChildIds?.[index];
              const sx = horizontalStackChildSx({
                childCount,
                childId,
                childFlexById,
                parentFlexWrap: flexWrap,
              });
              return (
                <Box
                  key={
                    isValidElement(child) && child.key != null
                      ? child.key
                      : `presentation-stack-${index}`
                  }
                  sx={sx}
                >
                  {child}
                </Box>
              );
            })
          : children}
      </Box>
    );
  }

  return (
    <Box
      className={className}
      dir={presentationDir}
      sx={{
        display: 'grid',
        gap: resolveLayoutGap(layout.gap, 2),
        width: '100%',
        minWidth: 0,
        gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))',
      }}
    >
      {children}
    </Box>
  );
}
