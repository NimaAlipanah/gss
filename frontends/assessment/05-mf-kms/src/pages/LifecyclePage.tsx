import { useState } from "react";
import {
  Box, Drawer, Paper, Stack, TextField, Typography, useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { Button } from "@integrated-systems/shared-ui";
import { PageHeader } from "../components/PageHeader";
import { EmptyBlock } from "../shared-ui/StateViews";
import { RequireComponentAccess } from "../adapters/RequireComponentAccess";
import { access } from "../config/iamPageComponents";
import { apiPost } from "../hooks/useApi";
import {
  BG_CANVAS, BG_SURFACE, BORDER_HAIRLINE, BRAND_PRIMARY, SHADOW_CARD, TEXT_PRIMARY,
} from "../theme/kmsColors";

type Mode = "extend" | "archive" | "replace" | null;

export function LifecyclePage() {
  const theme = useTheme();
  const isLg = useMediaQuery(theme.breakpoints.up("lg"));
  const isMd = useMediaQuery(theme.breakpoints.up("md"));
  const [mode, setMode] = useState<Mode>(null);
  const [knowledgeId, setKnowledgeId] = useState("");
  const [expiry, setExpiry] = useState("");
  const [replacement, setReplacement] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const drawerWidth = !isMd ? "100vw" : isLg ? 600 : "min(560px, calc(100vw - 280px))";

  const close = () => {
    setMode(null);
    setExpiry("");
    setReplacement("");
    setReason("");
  };

  const submit = async () => {
    if (!knowledgeId.trim()) return;
    setBusy(true);
    try {
      const id = knowledgeId.trim();
      if (mode === "extend") await apiPost(`/api/v1/kms/knowledge/${id}/lifecycle/extend`, { new_expiry_date: expiry, reason });
      if (mode === "archive") await apiPost(`/api/v1/kms/knowledge/${id}/lifecycle/archive`, {});
      if (mode === "replace") await apiPost(`/api/v1/kms/knowledge/${id}/lifecycle/replace`, { replacement_knowledge_id: replacement, reason });
      setDone(true);
      close();
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="چرخه عمر و آرشیو" subtitle="تمدید، آرشیو یا جایگزینی دانش" />

      <Paper
        elevation={0}
        sx={{
          p: 2.5,
          mb: 2,
          borderRadius: 2,
          bgcolor: BG_SURFACE,
          border: `1px solid ${BORDER_HAIRLINE}`,
          boxShadow: SHADOW_CARD,
        }}
      >
        <Typography fontWeight={700} mb={1.5} sx={{ color: TEXT_PRIMARY }}>
          شناسه دانش برای اقدام
        </Typography>
        <TextField
          label="شناسه دانش"
          value={knowledgeId}
          onChange={(e) => setKnowledgeId(e.target.value)}
          fullWidth
          sx={{ maxWidth: 440, fontFeatureSettings: '"tnum"' }}
        />

        {!knowledgeId.trim() && !done && (
          <Box mt={2}>
            <EmptyBlock
              embedded
              message="شناسه دانش را وارد کنید"
              helper="پس از ورود شناسه، اقدامات تمدید، جایگزینی و آرشیو فعال می‌شوند."
            />
          </Box>
        )}

        {knowledgeId.trim() && (
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap mt={2}>
            <RequireComponentAccess componentAccess={access("lifecycle", "extend")}>
              <Button variant="primary" onClick={() => setMode("extend")}>تمدید اعتبار</Button>
            </RequireComponentAccess>
            <RequireComponentAccess componentAccess={access("lifecycle", "replace")}>
              <Button variant="secondary" onClick={() => setMode("replace")}>جایگزینی</Button>
            </RequireComponentAccess>
            <Box sx={{ minWidth: 24 }} />
            <RequireComponentAccess componentAccess={access("lifecycle", "archive")}>
              <Button variant="danger" onClick={() => setMode("archive")}>آرشیو</Button>
            </RequireComponentAccess>
          </Stack>
        )}

        {done && (
          <Typography variant="body2" color="success.main" mt={2}>اقدام با موفقیت ثبت شد.</Typography>
        )}
      </Paper>

      <Drawer
        anchor="right"
        open={!!mode}
        onClose={close}
        PaperProps={{ sx: { width: drawerWidth, maxWidth: "100vw", display: "flex", flexDirection: "column" } }}
      >
        <Box sx={{ bgcolor: BRAND_PRIMARY, color: "#fff", px: 2, py: 1.5 }}>
          <Typography variant="h6">
            {mode === "extend" ? "تمدید اعتبار" : mode === "archive" ? "آرشیو دانش" : "جایگزینی دانش"}
          </Typography>
        </Box>
        <Box sx={{ p: 2, flex: 1, bgcolor: BG_CANVAS }}>
          <Paper elevation={0} sx={{ p: 2, mb: 2, border: `1px solid ${BORDER_HAIRLINE}` }}>
            <Typography variant="caption" color="text.secondary">شناسه</Typography>
            <Typography sx={{ fontFeatureSettings: '"tnum"' }}>{knowledgeId}</Typography>
          </Paper>
          {mode === "extend" && (
            <TextField fullWidth type="date" label="تاریخ اعتبار جدید" InputLabelProps={{ shrink: true }} value={expiry} onChange={(e) => setExpiry(e.target.value)} sx={{ mb: 2, bgcolor: BG_SURFACE }} />
          )}
          {mode === "replace" && (
            <TextField fullWidth label="شناسه دانش جایگزین" value={replacement} onChange={(e) => setReplacement(e.target.value)} sx={{ mb: 2, bgcolor: BG_SURFACE }} />
          )}
          <TextField fullWidth multiline minRows={3} label="توضیح" value={reason} onChange={(e) => setReason(e.target.value)} sx={{ mb: 3, bgcolor: BG_SURFACE }} />
        </Box>
        <Box sx={{ p: 2, borderTop: `1px solid ${BORDER_HAIRLINE}` }}>
          <Stack direction="row" spacing={1}>
            <Button variant={mode === "archive" ? "danger" : "primary"} disabled={busy} onClick={submit}>
              تأیید
            </Button>
            <Button variant="secondary" onClick={close}>انصراف</Button>
          </Stack>
        </Box>
      </Drawer>
    </>
  );
}
