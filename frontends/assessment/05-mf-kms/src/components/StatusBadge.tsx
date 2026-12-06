import { Box, Chip } from "@mui/material";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import { getStatusMeta, statusChipSx } from "../config/statusMeta";

function Marker({ marker }: { marker: string | null }) {
  if (marker === "dot") {
    return (
      <Box
        component="span"
        sx={{
          width: 8,
          height: 8,
          borderRadius: "50%",
          border: "1.5px solid currentColor",
          display: "inline-block",
          flexShrink: 0,
        }}
      />
    );
  }
  if (marker === "clock") return <AccessTimeIcon sx={{ fontSize: 14 }} />;
  if (marker === "lock") return <LockOutlinedIcon sx={{ fontSize: 14 }} />;
  return null;
}

export function StatusBadge({ status }: { status: string }) {
  const meta = getStatusMeta(status);
  const prefix = meta.marker && meta.marker !== "dash" ? <Marker marker={meta.marker} /> : null;
  return (
    <Chip
      size="small"
      icon={prefix || undefined}
      label={meta.label}
      sx={statusChipSx(status)}
    />
  );
}
