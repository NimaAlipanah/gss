import type { PresentationNode, SxProps, Theme, SubstitutePresentationPlaceholdersOptions } from '../../../../types';
import { getNodeValue } from './valueHelpers';
import { adaptPresentationNodeStyle } from '../../presentationStyleTheme';
import { substitutePresentationPlaceholders } from '../../expandPresentationTemplate';

export function resolvePresentationNodeStyle(
  nodeStyle: Record<string, unknown> | undefined,
  values: Record<string, unknown>,
  options?: SubstitutePresentationPlaceholdersOptions,
): Record<string, unknown> | undefined {
  if (!nodeStyle || typeof nodeStyle !== 'object') return undefined;
  /** مقادیر CSS (width/height/…) باید ASCII بمانند — «۲۹٪» در width نوار پیشرفت را خراب می‌کند. */
  const substituted = substitutePresentationPlaceholders(nodeStyle, values, {
    ...options,
    usePersianDigits: false,
  });
  if (substituted && typeof substituted === 'object' && !Array.isArray(substituted)) {
    return substituted as Record<string, unknown>;
  }
  return nodeStyle;
}

export function toAdaptedPresentationSx(
  nodeStyle: Record<string, unknown> | undefined,
  theme: Theme,
  values?: Record<string, unknown>,
  options?: SubstitutePresentationPlaceholdersOptions,
): SxProps<Theme> | undefined {
  const resolved = values ? resolvePresentationNodeStyle(nodeStyle, values, options) : nodeStyle;
  if (!resolved || typeof resolved !== 'object') return undefined;
  return adaptPresentationNodeStyle(resolved, theme.palette) as SxProps<Theme>;
}

const BORDER_INLINE_START_RE = /^(\d+(?:\.\d+)?px)\s+solid\s+(.+)$/i;

/**
 * `border` shorthand روی MUI Card معمولاً `borderInlineStart` را می‌پوشاند.
 * نوار accent را مثل legacy StatTile با `::before` رندر می‌کنیم.
 */
export function splitCardAccentStripeStyle(resolvedStyle: Record<string, unknown> | undefined): {
  style: Record<string, unknown> | undefined;
  stripeSx?: SxProps<Theme>;
} {
  if (!resolvedStyle || typeof resolvedStyle !== 'object') {
    return { style: resolvedStyle };
  }

  let accentColor: string | undefined;
  let width = '4px';

  const inlineStart = resolvedStyle.borderInlineStart;
  if (typeof inlineStart === 'string' && inlineStart.trim()) {
    const match = inlineStart.trim().match(BORDER_INLINE_START_RE);
    if (match) {
      width = match[1];
      accentColor = match[2].trim();
    }
  }

  if (!accentColor && typeof resolvedStyle.borderInlineStartColor === 'string') {
    accentColor = resolvedStyle.borderInlineStartColor.trim();
    if (resolvedStyle.borderInlineStartWidth != null) {
      width = String(resolvedStyle.borderInlineStartWidth);
    }
  }

  if (!accentColor) {
    return { style: resolvedStyle };
  }

  const {
    borderInlineStart: _inlineStart,
    borderInlineStartColor: _inlineStartColor,
    borderInlineStartWidth: _inlineStartWidth,
    borderInlineStartStyle: _inlineStartStyle,
    ...rest
  } = resolvedStyle;

  return {
    style: rest,
    stripeSx: {
      position: rest.position ?? 'relative',
      overflow: rest.overflow ?? 'hidden',
      '&::before': {
        content: '""',
        position: 'absolute',
        inset: 0,
        borderInlineStart: `${width} solid`,
        borderInlineStartColor: accentColor,
        pointerEvents: 'none',
        borderRadius: 'inherit',
      },
    },
  };
}

export function cardPresentationStyleSx(
  nodeStyle: Record<string, unknown> | undefined,
  theme: Theme,
  values: Record<string, unknown>,
  options?: SubstitutePresentationPlaceholdersOptions,
): SxProps<Theme> | undefined {
  const resolved = resolvePresentationNodeStyle(nodeStyle, values, options);
  const { style: styleWithoutStripe, stripeSx } = splitCardAccentStripeStyle(resolved);
  const adapted = styleWithoutStripe
    ? (adaptPresentationNodeStyle(styleWithoutStripe, theme.palette) as SxProps<Theme>)
    : undefined;
  if (!adapted && !stripeSx) return undefined;
  if (!stripeSx) return adapted;
  if (!adapted) return stripeSx;
  return [adapted, stripeSx] as SxProps<Theme>;
}

export function mergeCardSx(base: SxProps<Theme>, extra: SxProps<Theme> | undefined): SxProps<Theme> {
  return extra != null ? ([base, extra] as SxProps<Theme>) : base;
}

/** دیتای زنده اگر برای این `id` فیلد `href` داشت اولویت دارد؛ وگرنه از `href` استاتیک روی نود اسپک استفاده می‌شود. */
export function resolveCardHref(node: PresentationNode, values: Record<string, unknown>): string | undefined {
  const raw = getNodeValue(node, values);
  if (raw && typeof raw === 'object' && 'href' in raw) {
    const v = (raw as { href: unknown }).href;
    if (v == null) return undefined;
    const h = String(v).trim();
    if (h === '' || h === '#') return undefined;
    return h;
  }
  const staticHref = typeof node.href === 'string' ? node.href.trim() : '';
  if (staticHref !== '' && staticHref !== '#') return staticHref;
  return undefined;
}

/** دیتای زنده اگر برای این `id` فیلد `navigateTo` داشت اولویت دارد؛ وگرنه از `navigateTo` استاتیک روی نود اسپک استفاده می‌شود. */
export function resolveCardNavigateTo(node: PresentationNode, values: Record<string, unknown>): string | undefined {
  const raw = getNodeValue(node, values);
  if (raw && typeof raw === 'object' && 'navigateTo' in raw) {
    const v = (raw as { navigateTo: unknown }).navigateTo;
    if (v == null) return undefined;
    const t = String(v).trim();
    if (t === '' || t === '#') return undefined;
    return t;
  }
  const staticNav = typeof node.navigateTo === 'string' ? node.navigateTo.trim() : '';
  if (staticNav !== '' && staticNav !== '#') return staticNav;
  return undefined;
}

