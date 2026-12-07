import {
  Avatar, Box, Chip, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle,
  IconButton, InputAdornment, Paper, Stack, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, TextField, Typography,
} from "@mui/material";
import { useMemo, useState } from "react";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import AddIcon from "@mui/icons-material/Add";
import { Button } from "@integrated-systems/shared-ui";
import { PageHeader } from "../components/PageHeader";
import { EmptyBlock } from "../shared-ui/StateViews";
import { RequireComponentAccess } from "../adapters/RequireComponentAccess";
import { access } from "../config/iamPageComponents";
import { roleLabelFa } from "../config/roleLabels";
import {
  BG_SUBTLE, BG_SURFACE, BORDER_HAIRLINE, BRAND_PRIMARY, BRAND_SOFT, DANGER, NEUTRAL,
  SHADOW_CARD, SUCCESS, TEXT_MUTED, TEXT_PRIMARY, TEXT_SECONDARY,
} from "../theme/kmsColors";

type UserRow = {
  id: string;
  name: string;
  email: string;
  role: string;
  organ: string;
  active: boolean;
};

const INITIAL: UserRow[] = [
  { id: "u1", name: "نیما علی‌پناه", email: "nima@example.com", role: "system_admin", organ: "تهران / فناوری", active: true },
  { id: "u2", name: "سارا محمدی", email: "sara@example.com", role: "knowledge_manager", organ: "تهران / دانش", active: true },
  { id: "u3", name: "رضا احمدی", email: "reza@example.com", role: "expert", organ: "استان ۱ / منطقه ۲", active: true },
  { id: "u4", name: "مریم حسینی", email: "maryam@example.com", role: "author", organ: "استان ۱ / منطقه ۲", active: false },
];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase() || "؟";
}

export function UsersAccessPage() {
  const [rows, setRows] = useState(INITIAL);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "active" | "inactive">("ALL");
  const [deleteTarget, setDeleteTarget] = useState<UserRow | null>(null);

  const setActive = (id: string, active: boolean) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, active } : r)));
  };
  const softDelete = (id: string) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter === "active" && !r.active) return false;
      if (statusFilter === "inactive" && r.active) return false;
      if (!needle) return true;
      return (
        r.name.toLowerCase().includes(needle) ||
        r.email.toLowerCase().includes(needle) ||
        roleLabelFa(r.role).includes(needle)
      );
    });
  }, [rows, q, statusFilter]);

  return (
    <>
      <PageHeader
        title="مدیریت کاربران و دسترسی‌ها"
        subtitle="تخصیص نقش‌های سامانه به کاربران سازمانی"
        roleAware={false}
      />

      <Paper
        elevation={0}
        sx={{
          borderRadius: 2,
          border: `1px solid ${BORDER_HAIRLINE}`,
          bgcolor: BG_SURFACE,
          boxShadow: SHADOW_CARD,
          overflow: "hidden",
        }}
      >
        <Box
          sx={{
            px: 2,
            py: 1.5,
            borderBottom: `1px solid ${BORDER_HAIRLINE}`,
            display: "flex",
            flexWrap: "wrap",
            gap: 1.5,
            alignItems: "center",
          }}
        >
          <RequireComponentAccess componentAccess={access("users", "add-form")}>
            <Button variant="primary" size="small" startIcon={<AddIcon />}>
              افزودن کاربر جدید
            </Button>
          </RequireComponentAccess>

          <Box
            sx={{
              display: "inline-flex",
              bgcolor: BG_SUBTLE,
              borderRadius: 999,
              p: 0.5,
              gap: 0.25,
            }}
          >
            {([
              ["ALL", "همه"],
              ["active", "فعال"],
              ["inactive", "غیرفعال"],
            ] as const).map(([k, label]) => (
              <Chip
                key={k}
                label={label}
                clickable
                size="small"
                onClick={() => setStatusFilter(k)}
                sx={
                  statusFilter === k
                    ? {
                        fontWeight: 700,
                        bgcolor: BG_SURFACE,
                        color: BRAND_PRIMARY,
                        boxShadow: "0 1px 2px rgba(15,23,42,0.06)",
                      }
                    : { bgcolor: "transparent", color: TEXT_SECONDARY, fontWeight: 500 }
                }
              />
            ))}
          </Box>

          <TextField
            size="small"
            placeholder="جستجوی کاربر..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchOutlinedIcon sx={{ color: TEXT_MUTED, fontSize: 20 }} />
                </InputAdornment>
              ),
            }}
            sx={{
              flex: 1,
              minWidth: 180,
              ms: "auto",
              "& .MuiOutlinedInput-root": {
                borderRadius: 1.5,
                bgcolor: BG_SUBTLE,
                "& fieldset": { borderColor: BORDER_HAIRLINE },
              },
            }}
          />
        </Box>

        {!filtered.length ? (
          <EmptyBlock embedded message="کاربری برای نمایش وجود ندارد." />
        ) : (
          <TableContainer sx={{ maxHeight: 520 }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  {["نام و کاربر", "نقش", "سازمان", "وضعیت", "اقدامات"].map((h) => (
                    <TableCell
                      key={h}
                      sx={{
                        bgcolor: BG_SUBTLE,
                        fontWeight: 700,
                        color: TEXT_PRIMARY,
                        borderBottom: `1px solid ${BORDER_HAIRLINE}`,
                      }}
                    >
                      {h}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {filtered.map((r) => (
                  <TableRow key={r.id} hover sx={{ "& td": { py: 1.75, borderColor: BORDER_HAIRLINE } }}>
                    <TableCell>
                      <Stack direction="row" spacing={1.25} alignItems="center">
                        <Avatar sx={{ width: 36, height: 36, bgcolor: BRAND_SOFT, color: BRAND_PRIMARY, fontSize: 13, fontWeight: 700 }}>
                          {initials(r.name)}
                        </Avatar>
                        <Box>
                          <Typography fontWeight={700} sx={{ color: TEXT_PRIMARY, lineHeight: 1.3 }}>{r.name}</Typography>
                          <Typography variant="caption" sx={{ color: TEXT_MUTED }}>{r.email}</Typography>
                        </Box>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={roleLabelFa(r.role)}
                        sx={{ bgcolor: NEUTRAL.bg, color: NEUTRAL.text, fontWeight: 600, border: "none" }}
                      />
                    </TableCell>
                    <TableCell sx={{ color: TEXT_SECONDARY }}>{r.organ}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={r.active ? "فعال" : "غیرفعال"}
                        sx={
                          r.active
                            ? { bgcolor: SUCCESS.bg, color: SUCCESS.text, fontWeight: 600 }
                            : { bgcolor: NEUTRAL.bg, color: NEUTRAL.text, fontWeight: 600 }
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.25}>
                        <RequireComponentAccess componentAccess={access("users", r.active ? "deactivate" : "activate")}>
                          <IconButton
                            size="small"
                            aria-label={r.active ? "غیرفعال‌سازی" : "فعال‌سازی"}
                            onClick={() => setActive(r.id, !r.active)}
                            sx={{ color: TEXT_SECONDARY }}
                          >
                            <EditOutlinedIcon fontSize="small" />
                          </IconButton>
                        </RequireComponentAccess>
                        <RequireComponentAccess componentAccess={access("users", "soft-delete")}>
                          <IconButton
                            size="small"
                            aria-label="بیشتر"
                            onClick={() => setDeleteTarget(r)}
                            sx={{ color: TEXT_SECONDARY }}
                          >
                            <MoreVertIcon fontSize="small" />
                          </IconButton>
                        </RequireComponentAccess>
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>
      <Typography variant="caption" sx={{ color: TEXT_MUTED, mt: 1.5 }} display="block">
        پیش‌نمایش محلی؛ layout برای اتصال API آماده است.
      </Typography>

      <Dialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)}>
        <DialogTitle sx={{ color: DANGER.text, fontWeight: 700 }}>
          تأیید حذف کاربر
        </DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ color: TEXT_SECONDARY }}>
            آیا از حذف منطقی کاربر «{deleteTarget?.name}» مطمئن هستید؟ این عملیات قابل بازگشت است اما کاربر
            تا زمان بازگردانی، دسترسی نخواهد داشت.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
            انصراف
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              if (deleteTarget) softDelete(deleteTarget.id);
              setDeleteTarget(null);
            }}
          >
            حذف کاربر
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
