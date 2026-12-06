import { Box, Paper, Stack, Tooltip, Typography } from "@mui/material";
import { StatusBadge } from "./StatusBadge";
import { SlaTag } from "./SlaTag";
import { BG_SURFACE, BORDER_HAIRLINE, SHADOW_CARD, TEXT_PRIMARY, TEXT_SECONDARY } from "../theme/kmsColors";

export type CaseMeta = { label: string; value: string };

export function KnowledgeCaseCard({
  id,
  title,
  status,
  meta,
  correctionDeadlineAt,
  primaryAction,
  onClick,
}: {
  id: string;
  title: string;
  status?: string | null;
  meta?: CaseMeta[];
  correctionDeadlineAt?: string | null;
  primaryAction?: React.ReactNode;
  onClick?: () => void;
}) {
  return (
    <Paper
      elevation={0}
      onClick={onClick}
      sx={{
        p: 2,
        borderRadius: 2,
        border: `1px solid ${BORDER_HAIRLINE}`,
        bgcolor: BG_SURFACE,
        boxShadow: SHADOW_CARD,
        transition: "box-shadow 0.15s ease",
        cursor: onClick ? "pointer" : "default",
        "&:hover": onClick ? { boxShadow: "0 2px 8px rgba(15,23,42,0.08)" } : undefined,
      }}
    >
      <Stack spacing={1.25}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1} flexWrap="wrap">
          <Typography
            variant="caption"
            sx={{ color: TEXT_SECONDARY, fontFeatureSettings: '"tnum"', fontWeight: 600, letterSpacing: 0.2 }}
          >
            {id}
          </Typography>
          <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
            {status ? <StatusBadge status={status} /> : null}
            <SlaTag correctionDeadlineAt={correctionDeadlineAt} />
          </Stack>
        </Stack>

        <Tooltip title={title || id}>
          <Typography
            variant="subtitle1"
            fontWeight={700}
            sx={{
              color: TEXT_PRIMARY,
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
              lineHeight: 1.35,
            }}
          >
            {title || id}
          </Typography>
        </Tooltip>

        {meta && meta.length > 0 ? (
          <Box
            display="grid"
            gridTemplateColumns={{ xs: "1fr", sm: "1fr 1fr" }}
            gap={1}
          >
            {meta.map((m) => (
              <Box key={`${m.label}-${m.value}`}>
                <Typography variant="caption" sx={{ color: TEXT_SECONDARY }} display="block">
                  {m.label}
                </Typography>
                <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: "anywhere", color: TEXT_PRIMARY }}>
                  {m.value || "—"}
                </Typography>
              </Box>
            ))}
          </Box>
        ) : null}

        {primaryAction ? <Box mt={0.5}>{primaryAction}</Box> : null}
      </Stack>
    </Paper>
  );
}
