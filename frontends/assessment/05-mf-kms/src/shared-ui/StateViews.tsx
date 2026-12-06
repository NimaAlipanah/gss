import { Alert, Box, Button, CircularProgress, Paper, Skeleton, Stack, Typography } from "@mui/material";
import InboxOutlinedIcon from "@mui/icons-material/InboxOutlined";
import {
  BG_SURFACE, BORDER_HAIRLINE, BRAND_PRIMARY, BRAND_SOFT, SHADOW_CARD,
  TEXT_MUTED, TEXT_PRIMARY, TEXT_SECONDARY,
} from "../theme/kmsColors";

/** First-paint centered spinner (DESIGN_SYSTEM §3.5). */
export function LoadingSpinner() {
  return (
    <Box display="flex" justifyContent="center" py={6}>
      <CircularProgress size={36} sx={{ color: BRAND_PRIMARY }} />
    </Box>
  );
}

/** Standard kartabl-card skeleton (Phase A chrome). */
export function CaseCardSkeleton() {
  return (
    <Paper
      elevation={0}
      sx={{
        p: 2,
        borderRadius: 2,
        mb: 1.5,
        border: `1px solid ${BORDER_HAIRLINE}`,
        boxShadow: SHADOW_CARD,
        bgcolor: BG_SURFACE,
      }}
    >
      <Stack direction="row" justifyContent="space-between" mb={1.5} gap={1}>
        <Skeleton width={96} height={20} sx={{ fontFeatureSettings: '"tnum"' }} />
        <Skeleton width={72} height={24} variant="rounded" />
      </Stack>
      <Skeleton width="72%" height={22} sx={{ mb: 1 }} />
      <Skeleton width="100%" height={14} sx={{ mb: 0.5 }} />
      <Skeleton width="55%" height={14} sx={{ mb: 2 }} />
      <Stack direction="row" spacing={1}>
        <Skeleton width={88} height={32} variant="rounded" />
        <Skeleton width={88} height={32} variant="rounded" />
      </Stack>
    </Paper>
  );
}

/** Refetch/filter: Skeleton rows or case cards. */
export function LoadingBlock({
  rows = 3,
  variant = "skeleton",
}: {
  rows?: number;
  variant?: "skeleton" | "spinner" | "cards";
}) {
  if (variant === "spinner") return <LoadingSpinner />;
  if (variant === "cards") {
    return (
      <Box>
        {Array.from({ length: rows }).map((_, i) => (
          <CaseCardSkeleton key={i} />
        ))}
      </Box>
    );
  }
  return (
    <Stack spacing={1}>
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} variant="rounded" height={48} />
      ))}
    </Stack>
  );
}

export function EmptyBlock({
  message,
  helper,
  actionLabel,
  onAction,
  embedded = false,
  iconSize = 72,
}: {
  message: string;
  /** One-line helper under the title (mockup empty-in-card). */
  helper?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Skip outer card when already inside a parent Paper. */
  embedded?: boolean;
  iconSize?: number;
}) {
  const content = (
    <Box textAlign="center" py={embedded ? 5 : 6} px={2}>
      <Box
        sx={{
          width: iconSize,
          height: iconSize,
          borderRadius: "50%",
          bgcolor: BRAND_SOFT,
          color: BRAND_PRIMARY,
          display: "grid",
          placeItems: "center",
          mx: "auto",
          mb: 2,
        }}
      >
        <InboxOutlinedIcon sx={{ fontSize: iconSize * 0.45 }} aria-hidden />
      </Box>
      <Typography fontWeight={700} sx={{ color: TEXT_PRIMARY, mb: helper ? 0.75 : 2 }}>
        {message}
      </Typography>
      {helper ? (
        <Typography variant="body2" sx={{ color: TEXT_SECONDARY, mb: 2, maxWidth: 420, mx: "auto" }}>
          {helper}
        </Typography>
      ) : null}
      {actionLabel && onAction ? (
        <Button
          variant="contained"
          onClick={onAction}
          sx={{
            mt: helper || !message ? 0 : 0.5,
            textTransform: "none",
            fontWeight: 600,
            bgcolor: BRAND_PRIMARY,
            "&:hover": { bgcolor: "#1D4ED8" },
            borderRadius: 1.5,
          }}
        >
          {actionLabel}
        </Button>
      ) : null}
      {!helper && !actionLabel ? (
        <Typography variant="body2" sx={{ color: TEXT_MUTED }} />
      ) : null}
    </Box>
  );

  if (embedded) return content;

  return (
    <Paper
      elevation={0}
      sx={{
        borderRadius: 2,
        border: `1px solid ${BORDER_HAIRLINE}`,
        bgcolor: BG_SURFACE,
        boxShadow: SHADOW_CARD,
      }}
    >
      {content}
    </Paper>
  );
}

const MSG_403 = "شما با نقش فعلی به این بخش دسترسی ندارید.";
const MSG_502 = "سرویس مدیریت دانش موقتاً در دسترس نیست.";

/** ErrorState — 403 / 502-503 / network copy from DESIGN_SYSTEM §3.5. */
export function ErrorBlock({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const is403 = message.includes("نقش فعلی به این بخش دسترسی ندارید");
  const is502 = message.includes("موقتاً در دسترس نیست") || message.includes("در دسترس نیست");
  const display = is403 ? MSG_403 : is502 ? MSG_502 : message;
  return (
    <Alert
      severity={is403 ? "warning" : "error"}
      className="kms-alert"
      action={
        onRetry && !is403 ? (
          <Button color="inherit" size="small" onClick={onRetry} sx={{ flexShrink: 0, whiteSpace: "nowrap", textTransform: "none" }}>
            تلاش مجدد
          </Button>
        ) : undefined
      }
    >
      <Typography component="span" variant="body2">
        {display}
      </Typography>
    </Alert>
  );
}

export const ErrorState = ErrorBlock;
