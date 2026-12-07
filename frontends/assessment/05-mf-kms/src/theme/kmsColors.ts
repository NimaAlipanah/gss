/**
 * KMS cobalt / alabaster tokens (HITL redesign override — senior-ui-ux-redesign).
 * Replaces prior IS cyan `#0284c7` + navy accents for this wave.
 */

export const BG_CANVAS = "#F8FAFC";
export const BG_SURFACE = "#FFFFFF";
export const BG_SUBTLE = "#F1F5F9";

export const BORDER_HAIRLINE = "#E2E8F0";
export const BORDER_STRONG = "#CBD5E1";

export const TEXT_PRIMARY = "#0F172A";
export const TEXT_SECONDARY = "#475569";
export const TEXT_MUTED = "#94A3B8";

export const BRAND_PRIMARY = "#2563EB";
export const BRAND_HOVER = "#1D4ED8";
export const BRAND_SOFT = "#EFF6FF";

/** Hero gradient stops (SoftWelcomeStrip) — B-31: no hardcoded hex in components */
export const BRAND_HERO_START = "#1E3A5F";
export const BRAND_HERO_END = "#1E40AF";

export const SUCCESS = { text: "#15803D", bg: "#F0FDF4", border: "#BBF7D0" } as const;
export const INFO = { text: "#1D4ED8", bg: "#EFF6FF", border: "#BFDBFE" } as const;
export const WARNING = { text: "#B45309", bg: "#FFFBEB", border: "#FDE68A" } as const;
export const NEUTRAL = { text: "#475569", bg: "#F1F5F9", border: "#E2E8F0" } as const;
export const DANGER = { text: "#991B1B", bg: "#FEE2E2", border: "#FECACA" } as const;

export const SHADOW_CARD =
  "0 1px 3px rgba(15,23,42,0.04), 0 6px 16px rgba(15,23,42,0.03)";

/** @deprecated Use BRAND_PRIMARY — kept as alias during migration */
export const PRIMARY = BRAND_PRIMARY;
/** @deprecated Use TEXT_PRIMARY */
export const NAVY = TEXT_PRIMARY;
/** @deprecated Use BRAND_HOVER */
export const NAVY_MID = BRAND_HOVER;
/** @deprecated Use BRAND_SOFT */
export const SOFT_BLUE = BRAND_SOFT;
/** @deprecated Use BG_CANVAS — was tinted sky; now alabaster */
export const SOFT_SKY = BG_CANVAS;
/** @deprecated Use BG_SURFACE */
export const DRAWER_PAPER = BG_SURFACE;

export const kmsCssVars: Record<string, string> = {
  "--bg-canvas": BG_CANVAS,
  "--bg-surface": BG_SURFACE,
  "--bg-subtle": BG_SUBTLE,
  "--border-hairline": BORDER_HAIRLINE,
  "--border-strong": BORDER_STRONG,
  "--text-primary": TEXT_PRIMARY,
  "--text-secondary": TEXT_SECONDARY,
  "--text-muted": TEXT_MUTED,
  "--brand-primary": BRAND_PRIMARY,
  "--brand-hover": BRAND_HOVER,
  "--brand-soft": BRAND_SOFT,
  "--brand-hero-start": BRAND_HERO_START,
  "--brand-hero-end": BRAND_HERO_END,
  "--success-text": SUCCESS.text,
  "--success-bg": SUCCESS.bg,
  "--success-border": SUCCESS.border,
  "--info-text": INFO.text,
  "--info-bg": INFO.bg,
  "--info-border": INFO.border,
  "--warning-text": WARNING.text,
  "--warning-bg": WARNING.bg,
  "--warning-border": WARNING.border,
  "--neutral-text": NEUTRAL.text,
  "--neutral-bg": NEUTRAL.bg,
  "--neutral-border": NEUTRAL.border,
  "--shadow-card": SHADOW_CARD,
};
