import { Chip } from "@mui/material";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import WarningAmberOutlinedIcon from "@mui/icons-material/WarningAmberOutlined";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";

const HOUR_MS = 3600_000;

type SlaKind = "ok" | "soon" | "overdue";

function kindOf(iso: string, now = Date.now()): SlaKind | null {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  const delta = t - now;
  if (delta < 0) return "overdue";
  if (delta <= 48 * HOUR_MS) return "soon";
  return "ok";
}

/**
 * Correction-deadline SLA only (`correction_deadline_at`).
 * Renders nothing when value missing — never invent review SLA.
 */
export function SlaTag({ correctionDeadlineAt }: { correctionDeadlineAt?: string | null }) {
  if (!correctionDeadlineAt) return null;
  const kind = kindOf(correctionDeadlineAt);
  if (!kind) return null;

  if (kind === "overdue") {
    return (
      <Chip
        size="small"
        icon={<ErrorOutlineIcon />}
        label="مهلت اصلاح گذشته"
        sx={{ bgcolor: "#fee2e2", color: "#991b1b", fontWeight: 600, "& .MuiChip-icon": { color: "#991b1b" } }}
      />
    );
  }
  if (kind === "soon") {
    return (
      <Chip
        size="small"
        icon={<WarningAmberOutlinedIcon />}
        label="کمتر از ۴۸ ساعت تا مهلت"
        sx={{ bgcolor: "#fff4e0", color: "#92400e", fontWeight: 600, "& .MuiChip-icon": { color: "#d97706" } }}
      />
    );
  }
  return (
    <Chip
      size="small"
      icon={<AccessTimeIcon />}
      label="مهلت اصلاح"
      sx={{ bgcolor: "rgba(0,0,0,0.04)", color: "text.secondary", fontWeight: 500, "& .MuiChip-icon": { color: "text.secondary" } }}
    />
  );
}
