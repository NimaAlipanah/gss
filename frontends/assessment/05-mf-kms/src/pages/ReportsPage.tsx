import { useCallback, useEffect, useRef, useState } from "react";
import {
  Box, Paper, Stack, Tab, Tabs, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography,
} from "@mui/material";
import { Button } from "@integrated-systems/shared-ui";
import { SpecPresentationView } from "../adapters/SpecPresentationView";
import { LoadingSpinner, EmptyBlock, ErrorBlock } from "../shared-ui/StateViews";
import { PageHeader } from "../components/PageHeader";
import { StatTile } from "../components/StatTile";
import { StatusBadge } from "../components/StatusBadge";
import { STATUS_META } from "../config/statusMeta";
import { RequireComponentAccess } from "../adapters/RequireComponentAccess";
import { access } from "../config/iamPageComponents";
import { API } from "../config/apiEndpoints";
import {
  BG_SUBTLE, BG_SURFACE, BORDER_HAIRLINE, BRAND_PRIMARY, SHADOW_CARD, TEXT_PRIMARY,
} from "../theme/kmsColors";

const DEFAULT_REPORT = "rep-01";

const REPORTS: { code: string; title: string }[] = [
  { code: "rep-01", title: "خلاصه وضعیت دانش‌ها" },
  { code: "rep-02", title: "توزیع بر اساس شاخه" },
  { code: "rep-03", title: "توزیع بر اساس نوع" },
  { code: "rep-04", title: "کارکرد داوران" },
  { code: "rep-05", title: "دانش‌های بازگشتی" },
  { code: "rep-06", title: "مشارکت مخاطبان" },
  { code: "rep-07", title: "گزارش‌های محتوا" },
  { code: "rep-08", title: "چرخه عمر و انقضا" },
  { code: "rep-09", title: "اسناد آموزشی" },
];

function asRows(data: unknown): { key: string; value: string }[] {
  if (!data || typeof data !== "object") return [];
  const o = data as Record<string, unknown>;
  if (Array.isArray(o.items)) {
    return (o.items as Record<string, unknown>[]).map((it, i) => ({
      key: String(it.id ?? it.code ?? i),
      value: String(it.title ?? it.name ?? JSON.stringify(it)),
    }));
  }
  if (o.byStatus && typeof o.byStatus === "object") {
    return Object.entries(o.byStatus as Record<string, number>).map(([k, v]) => ({
      key: k,
      value: String(v),
    }));
  }
  return Object.entries(o)
    .filter(([, v]) => typeof v !== "object")
    .map(([k, v]) => ({ key: k, value: String(v) }));
}

export function ReportsPage() {
  const [data, setData] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(DEFAULT_REPORT);
  const [loaded, setLoaded] = useState(false);
  const requestSeq = useRef(0);

  const load = useCallback(async (code: string, signal?: AbortSignal) => {
    const seq = ++requestSeq.current;
    setActive(code);
    setLoading(true);
    setError(null);
    try {
      const r = await fetch(API.reports(code), { credentials: "include", signal });
      if (seq !== requestSeq.current) return;
      if (!r.ok) {
        if (r.status === 403) throw new Error("شما با نقش فعلی به این بخش دسترسی ندارید.");
        if (r.status === 502 || r.status === 503) throw new Error("سرویس مدیریت دانش موقتاً در دسترس نیست.");
        throw new Error("دریافت گزارش ناموفق بود");
      }
      const json = await r.json();
      if (seq !== requestSeq.current) return;
      setData(json);
      setLoaded(true);
    } catch (e) {
      if (signal?.aborted || (e instanceof DOMException && e.name === "AbortError")) return;
      if (seq !== requestSeq.current) return;
      const msg = e instanceof Error ? e.message : "خطا";
      if (/Failed to fetch|NetworkError/i.test(msg)) {
        setError("ارتباط با شبکه برقرار نشد. اتصال اینترنت خود را بررسی کنید.");
      } else {
        setError(msg);
      }
      setData(null);
      setLoaded(true);
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const ac = new AbortController();
    void load(DEFAULT_REPORT, ac.signal);
    return () => {
      ac.abort();
      requestSeq.current += 1;
    };
  }, [load]);

  const rows = asRows(data);
  const activeMeta = REPORTS.find((r) => r.code === active);
  const rep01 = active === "rep-01" && data && typeof data === "object"
    ? (data as { total?: number; byStatus?: Record<string, number> })
    : null;

  return (
    <>
      <PageHeader title="گزارش‌ها" subtitle="شاخص‌ها و جداول مدیریتی دانش" />

      <Paper
        elevation={0}
        sx={{
          mb: 2,
          borderRadius: 2,
          bgcolor: BG_SURFACE,
          border: `1px solid ${BORDER_HAIRLINE}`,
          boxShadow: SHADOW_CARD,
          overflow: "hidden",
        }}
      >
        <Tabs
          value={active}
          onChange={(_, v) => { void load(String(v)); }}
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            minHeight: 48,
            "& .MuiTab-root": { minHeight: 48, textTransform: "none", alignItems: "flex-start" },
            "& .Mui-selected": { color: `${BRAND_PRIMARY} !important`, fontWeight: 700 },
            "& .MuiTabs-indicator": { bgcolor: BRAND_PRIMARY, height: 2 },
          }}
        >
          {REPORTS.map((r) => (
            <Tab
              key={r.code}
              value={r.code}
              label={
                <Box textAlign="right">
                  <Typography variant="body2" fontWeight="inherit">{r.title}</Typography>
                </Box>
              }
            />
          ))}
        </Tabs>
      </Paper>

      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gap={1}>
        <Typography fontWeight={700} sx={{ color: TEXT_PRIMARY }}>
          {activeMeta?.title || active}
        </Typography>
        <RequireComponentAccess componentAccess={access("reports", "refresh")}>
          <Button variant="secondary" size="small" onClick={() => { void load(active); }}>
            نوسازی
          </Button>
        </RequireComponentAccess>
      </Stack>

      {loading && <LoadingSpinner />}
      {!loading && error && <ErrorBlock message={error} onRetry={() => { void load(active); }} />}
      {!loading && !error && loaded && !data && (
        <EmptyBlock message="داده‌ای برای این گزارش نیست." helper="هنوز ردیفی برای نمایش در این گزارش ثبت نشده است." />
      )}
      {!loading && !error && data && (
        <>
          {rep01 && (
            <Box display="grid" gap={2} gridTemplateColumns={{ xs: "1fr", sm: "1fr 1fr", md: "repeat(4, minmax(0, 1fr))" }} mb={2}>
              <StatTile label="کل" value={rep01.total ?? 0} accent="primary" />
              <StatTile label="منتشر" value={rep01.byStatus?.PUBLISHED ?? 0} accent="success" />
              <StatTile label="در داوری" value={rep01.byStatus?.UNDER_REVIEW ?? 0} accent="info" />
              <StatTile label="بازگشتی" value={rep01.byStatus?.RETURNED ?? 0} accent="warning" />
            </Box>
          )}
          {rows.length > 0 ? (
            <TableContainer
              component={Paper}
              elevation={0}
              sx={{ maxHeight: 480, borderRadius: 2, border: `1px solid ${BORDER_HAIRLINE}`, boxShadow: SHADOW_CARD }}
            >
              <Table size="small" stickyHeader sx={{ fontFeatureSettings: '"tnum"' }}>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ bgcolor: BG_SUBTLE, fontWeight: 700, color: TEXT_PRIMARY }}>کلید / عنوان</TableCell>
                    <TableCell sx={{ bgcolor: BG_SUBTLE, fontWeight: 700, color: TEXT_PRIMARY }}>مقدار</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.key} hover>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        {STATUS_META[r.key] ? <StatusBadge status={r.key} /> : r.key}
                      </TableCell>
                      <TableCell>{r.value}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          ) : (
            <SpecPresentationView title={activeMeta?.title || active} data={data} />
          )}
        </>
      )}
    </>
  );
}
