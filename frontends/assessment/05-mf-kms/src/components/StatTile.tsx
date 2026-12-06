import { Box, Paper, Typography } from "@mui/material";
import type { SvgIconComponent } from "@mui/icons-material";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import CategoryOutlinedIcon from "@mui/icons-material/CategoryOutlined";
import PeopleOutlineIcon from "@mui/icons-material/PeopleOutline";
import GavelOutlinedIcon from "@mui/icons-material/GavelOutlined";
import UndoOutlinedIcon from "@mui/icons-material/UndoOutlined";
import { Link as RouterLink } from "react-router-dom";
import {
  BORDER_HAIRLINE, BRAND_PRIMARY, BRAND_SOFT, INFO, NEUTRAL, SHADOW_CARD,
  SUCCESS, TEXT_PRIMARY, TEXT_SECONDARY, WARNING, DANGER, BG_SURFACE,
} from "../theme/kmsColors";

const faDigits = (n: number) =>
  String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);

export type StatTileAccent = "success" | "info" | "warning" | "navy" | "primary" | "error" | "neutral";

type AccentStyle = { iconBg: string; iconColor: string; Icon: SvgIconComponent };

const ACCENT: Record<StatTileAccent, AccentStyle> = {
  success: { iconBg: SUCCESS.bg, iconColor: SUCCESS.text, Icon: CheckCircleOutlineIcon },
  info: { iconBg: INFO.bg, iconColor: INFO.text, Icon: GavelOutlinedIcon },
  warning: { iconBg: WARNING.bg, iconColor: WARNING.text, Icon: UndoOutlinedIcon },
  navy: { iconBg: BRAND_SOFT, iconColor: BRAND_PRIMARY, Icon: DescriptionOutlinedIcon },
  primary: { iconBg: BRAND_SOFT, iconColor: BRAND_PRIMARY, Icon: DescriptionOutlinedIcon },
  error: { iconBg: DANGER.bg, iconColor: DANGER.text, Icon: CategoryOutlinedIcon },
  neutral: { iconBg: NEUTRAL.bg, iconColor: NEUTRAL.text, Icon: PeopleOutlineIcon },
};

export function StatTile({
  label,
  value,
  accent = "primary",
  to,
  onClick,
  icon,
}: {
  label: string;
  value: number;
  accent?: StatTileAccent;
  to?: string;
  onClick?: () => void;
  icon?: SvgIconComponent;
}) {
  const interactive = Boolean(to || onClick);
  const a = ACCENT[accent];
  const Icon = icon || a.Icon;

  const body = (
    <Box display="flex" flexDirection="column" gap={1.25}>
      <Box display="flex" alignItems="flex-start" justifyContent="space-between" gap={1}>
        <Typography variant="subtitle2" sx={{ color: TEXT_SECONDARY, fontWeight: 500, pt: 0.5 }}>
          {label}
        </Typography>
        <Box
          sx={{
            width: 40,
            height: 40,
            borderRadius: "50%",
            bgcolor: a.iconBg,
            color: a.iconColor,
            display: "grid",
            placeItems: "center",
            flexShrink: 0,
          }}
        >
          <Icon sx={{ fontSize: 22 }} />
        </Box>
      </Box>
      <Typography
        sx={{
          fontSize: "2rem",
          fontWeight: 800,
          lineHeight: 1.15,
          fontFeatureSettings: '"tnum"',
          color: TEXT_PRIMARY,
        }}
      >
        {faDigits(value)}
      </Typography>
    </Box>
  );

  const sx = {
    p: 2.25,
    borderRadius: 2,
    border: `1px solid ${BORDER_HAIRLINE}`,
    bgcolor: BG_SURFACE,
    boxShadow: SHADOW_CARD,
    textDecoration: "none",
    color: "inherit",
    cursor: interactive ? "pointer" : "default",
    transition: "box-shadow 0.15s ease",
    "&:hover": interactive ? { boxShadow: "0 2px 8px rgba(15,23,42,0.08)" } : undefined,
    display: "block",
  } as const;

  if (to) {
    return (
      <Paper component={RouterLink} to={to} elevation={0} sx={sx}>
        {body}
      </Paper>
    );
  }

  return (
    <Paper elevation={0} onClick={onClick} sx={sx}>
      {body}
    </Paper>
  );
}

/** Gradient-tinted welcome hero (dashboard). */
export function SoftWelcomeStrip({ children }: { children: React.ReactNode }) {
  return (
    <Box
      sx={{
        background: `linear-gradient(135deg, #1e3a5f 0%, #1e40af 45%, ${BRAND_PRIMARY} 100%)`,
        borderRadius: 2.5,
        px: { xs: 2.5, md: 3.5 },
        py: { xs: 2.5, md: 3 },
        mb: 3,
        color: "#fff",
        boxShadow: SHADOW_CARD,
      }}
    >
      {children}
    </Box>
  );
}
