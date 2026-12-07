import { useMemo, useState } from "react";
import {
  Box, Drawer, Paper, Stack, Typography, useMediaQuery, Dialog, DialogTitle,
  DialogContent, DialogActions, TextField,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { Button } from "@integrated-systems/shared-ui";
import { useNavigate } from "react-router-dom";
import { useApi, apiPost } from "../hooks/useApi";
import { API } from "../config/apiEndpoints";
import { LoadingBlock, EmptyBlock, ErrorBlock } from "../shared-ui/StateViews";
import { StatusBadge } from "../components/StatusBadge";
import { PageHeader } from "../components/PageHeader";
import { KnowledgeCaseCard } from "../components/KnowledgeCaseCard";
import { KartablFilterBar } from "../components/KartablFilterBar";
import { RequireComponentAccess } from "../adapters/RequireComponentAccess";
import { useCanAccessComponent } from "@integrated-systems/shared-ui";
import { access } from "../config/iamPageComponents";
import {
  BG_CANVAS, BG_SURFACE, BORDER_HAIRLINE, BRAND_PRIMARY, SHADOW_CARD, TEXT_PRIMARY,
  TEXT_SECONDARY,
} from "../theme/kmsColors";

type ReviewItem = {
  id: string;
  title: string;
  body?: string;
  status?: string;
  previous_body?: string;
  type_id?: string;
  area_id?: string;
  branch_id?: string;
  summary?: string;
  version?: string | number;
};

function DiffStub({ current, previous }: { current?: string; previous?: string }) {
  return (
    <Box display="grid" gridTemplateColumns={{ xs: "1fr", sm: "1fr 1fr" }} gap={2} mb={2}>
      <Paper elevation={0} sx={{ p: 1.5, border: `1px solid ${BORDER_HAIRLINE}` }}>
        <Typography variant="caption" color="text.secondary">نسخه قبلی</Typography>
        <Typography variant="body2" whiteSpace="pre-wrap">{previous || "—"}</Typography>
      </Paper>
      <Paper elevation={0} sx={{ p: 1.5, border: `1px solid ${BORDER_HAIRLINE}` }}>
        <Typography variant="caption" color="text.secondary">نسخه جدید</Typography>
        <Typography variant="body2" whiteSpace="pre-wrap">{current || "—"}</Typography>
      </Paper>
    </Box>
  );
}

const FILTER_TABS = [
  { key: "ALL", label: "همه" },
  { key: "UNDER_REVIEW", label: "در داوری" },
  { key: "RE_REVIEW", label: "داوری مجدد" },
  { key: "PENDING_MERGE", label: "ادغام" },
];

export function ExpertInboxPage() {
  const theme = useTheme();
  const navigate = useNavigate();
  const isLg = useMediaQuery(theme.breakpoints.up("lg"));
  const isMd = useMediaQuery(theme.breakpoints.up("md"));
  // B-38: role hint when the current role sees zero actionable controls (decide-form hidden).
  const canDecide = useCanAccessComponent(
    access("expertInbox", "decide-form").routePath,
    access("expertInbox", "decide-form").componentName
  );
  const { data, loading, error, reload } = useApi<{ items: ReviewItem[] }>(API.reviewsInbox);
  const [selected, setSelected] = useState<ReviewItem | null>(null);
  const [score, setScore] = useState("");
  const [reason, setReason] = useState("");
  const [rejectOpen, setRejectOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");

  const items = data?.items || [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (status !== "ALL" && it.status !== status) return false;
      if (!q) return true;
      return (it.title || "").toLowerCase().includes(q) || it.id.toLowerCase().includes(q);
    });
  }, [items, status, search]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { ALL: items.length };
    for (const t of FILTER_TABS) {
      if (t.key === "ALL") continue;
      c[t.key] = items.filter((i) => i.status === t.key).length;
    }
    return c;
  }, [items]);

  const drawerWidth = !isMd ? "100vw" : isLg ? 600 : "min(560px, calc(100vw - 280px))";

  const close = () => {
    setSelected(null);
    setScore("");
    setReason("");
    setRejectOpen(false);
  };

  const decide = async (decision: string) => {
    if (!selected) return;
    setBusy(true);
    try {
      await apiPost(`/api/v1/kms/reviews/${selected.id}/decide`, {
        decision,
        score: Number(score) || undefined,
        reason,
      });
      close();
      reload();
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingBlock rows={3} variant="cards" />;
  if (error) return <ErrorBlock message={error} onRetry={reload} />;

  const faN = (n: number) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);

  return (
    <>
      <PageHeader
        title="کارتابل خبره"
        subtitle={`${faN(items.length)} پرونده در صف بررسی`}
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
        <KartablFilterBar
          tabs={FILTER_TABS.map((t) => ({ ...t, count: counts[t.key] }))}
          status={status}
          onStatusChange={setStatus}
          search={search}
          onSearchChange={setSearch}
          onClear={() => { setStatus("ALL"); setSearch(""); }}
        />

        <Box sx={{ p: 2, minHeight: 280 }}>
          {!filtered.length ? (
            <EmptyBlock
              embedded
              message="کارتابل داوری در حال حاضر خالی است"
              helper="پرونده جدیدی برای بررسی وجود ندارد یا می‌توانید از فیلترهای دیگر استفاده کنید."
              actionLabel="+ ثبت پرونده جدید"
              onAction={() => navigate("/author")}
            />
          ) : (
            <Stack spacing={1.5}>
              {filtered.map((it) => (
                <KnowledgeCaseCard
                  key={it.id}
                  id={it.id}
                  title={it.title}
                  status={it.status}
                  meta={[
                    ...(it.branch_id ? [{ label: "شاخه", value: String(it.branch_id) }] : []),
                    ...(it.area_id ? [{ label: "حوزه", value: String(it.area_id) }] : []),
                    ...(it.type_id ? [{ label: "نوع", value: String(it.type_id) }] : []),
                    ...(it.summary ? [{ label: "خلاصه", value: String(it.summary) }] : []),
                  ]}
                  primaryAction={
                    <RequireComponentAccess componentAccess={access("expertInbox", "decide-form")}>
                      <Button variant="primary" size="small" onClick={() => setSelected(it)}>
                        باز کردن داوری
                      </Button>
                    </RequireComponentAccess>
                  }
                />
              ))}
              {/* B-38: no dead cards when the role sees zero actionable controls */}
              {!canDecide && (
                <Typography variant="body2" sx={{ color: TEXT_SECONDARY, textAlign: "center", pt: 1 }}>
                  با نقش فعلی شما امکان تصمیم‌گیری وجود ندارد.
                </Typography>
              )}
            </Stack>
          )}
        </Box>
      </Paper>

      <Drawer
        anchor="right"
        open={!!selected}
        onClose={close}
        PaperProps={{ sx: { width: drawerWidth, maxWidth: "100vw", display: "flex", flexDirection: "column" } }}
      >
        {selected && (
          <>
            <Box sx={{ bgcolor: BRAND_PRIMARY, color: "#fff", px: 2, py: 1.5, display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
              <Typography variant="h6" sx={{ flex: 1, minWidth: 0 }} noWrap>{selected.title}</Typography>
              {selected.status && <StatusBadge status={selected.status} />}
            </Box>
            <Box sx={{ p: 2, flex: 1, overflow: "auto", bgcolor: BG_CANVAS }}>
              {(selected.status === "RE_REVIEW" || selected.status === "PENDING_MERGE") && (
                <DiffStub current={selected.body} previous={selected.previous_body} />
              )}

              <Typography variant="body1" mb={2} whiteSpace="pre-wrap" sx={{ color: TEXT_PRIMARY }}>
                {selected.body || "متن دانش در دسترس نیست."}
              </Typography>

              <RequireComponentAccess componentAccess={access("expertInbox", "decide-form")}>
                <Box>
                  <TextField
                    fullWidth
                    type="number"
                    label="امتیاز"
                    value={score}
                    onChange={(e) => setScore(e.target.value)}
                    sx={{ mb: 2, bgcolor: BG_SURFACE }}
                    required
                  />
                  <TextField
                    fullWidth
                    multiline
                    minRows={3}
                    label="علت / توضیح"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    sx={{ mb: 2, bgcolor: BG_SURFACE }}
                    required
                  />
                </Box>
              </RequireComponentAccess>
            </Box>
            <RequireComponentAccess componentAccess={access("expertInbox", "decide-form")}>
            <Box sx={{ p: 2, borderTop: `1px solid ${BORDER_HAIRLINE}`, bgcolor: BG_SURFACE }}>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                <Button variant="primary" disabled={busy} onClick={() => decide("APPROVE")}>تأیید / انتشار</Button>
                <Button variant="secondary" disabled={busy} onClick={() => decide("RETURN")}>بازگردانی جهت اصلاح</Button>
                <Box sx={{ flexGrow: 1, minWidth: 24 }} />
                <Button variant="danger" disabled={busy} onClick={() => setRejectOpen(true)}>رد نهایی</Button>
              </Stack>
            </Box>
            </RequireComponentAccess>
          </>
        )}
      </Drawer>

      <RequireComponentAccess componentAccess={access("expertInbox", "decide-form")}>
      <Dialog open={rejectOpen} onClose={() => setRejectOpen(false)}>
        <DialogTitle>تأیید رد نهایی</DialogTitle>
        <DialogContent>
          <Typography variant="body2" mb={2}>این اقدام مخرب است. علت الزامی است.</Typography>
          <TextField
            fullWidth
            multiline
            minRows={2}
            label="علت رد"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
          />
        </DialogContent>
        <DialogActions>
          <Button variant="secondary" onClick={() => setRejectOpen(false)}>انصراف</Button>
          <Button variant="danger" disabled={!reason.trim() || busy} onClick={() => decide("REJECT_FINAL")}>
            رد نهایی
          </Button>
        </DialogActions>
      </Dialog>
      </RequireComponentAccess>
    </>
  );
}
