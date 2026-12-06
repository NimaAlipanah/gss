import { useState } from "react";
import {
  Box, Drawer, Paper, Stack, TextField, Typography, useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { Button } from "@integrated-systems/shared-ui";
import { DynamicFormRenderer, type FormSpec } from "../adapters/DynamicFormRenderer";
import { LoadingBlock, EmptyBlock, ErrorBlock } from "../shared-ui/StateViews";
import { PageHeader } from "../components/PageHeader";
import { KnowledgeCaseCard } from "../components/KnowledgeCaseCard";
import { apiPost } from "../hooks/useApi";
import { access } from "../config/iamPageComponents";
import {
  BG_CANVAS, BG_SURFACE, BORDER_HAIRLINE, BRAND_PRIMARY, SHADOW_CARD,
} from "../theme/kmsColors";

const engage: FormSpec = {
  name: "امتیاز و نظر",
  spec: {
    settings: { dir: "rtl" },
    sections: [{
      id: "main",
      title: "مشارکت",
      fields: [
        { id: "score", type: "number", label: "امتیاز" },
        { id: "rating_reason_id", type: "select", label: "علت امتیاز (اختیاری)" },
        { id: "comment_body", type: "textarea", label: "نظر" },
      ],
    }],
    decisions: ["SUBMIT_RATING", "SUBMIT_COMMENT", "REPORT_CONTENT"],
  },
};

type SearchItem = {
  id: string;
  title: string;
  final_score?: number;
  status?: string;
  summary?: string;
  branch_id?: string;
};

export function SearchPage() {
  const theme = useTheme();
  const isMd = useMediaQuery(theme.breakpoints.up("md"));
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<SearchItem[]>([]);
  const [selected, setSelected] = useState<SearchItem | null>(null);

  const search = async () => {
    setLoading(true); setError(null); setSearched(true);
    try {
      const r = await fetch(`/api/v1/kms/knowledge/search?q=${encodeURIComponent(q)}`, { credentials: "include" });
      if (!r.ok) {
        if (r.status === 403) throw new Error("شما با نقش فعلی به این بخش دسترسی ندارید.");
        if (r.status === 502 || r.status === 503) throw new Error("سرویس مدیریت دانش موقتاً در دسترس نیست.");
        throw new Error("جستجو ناموفق بود");
      }
      const j = await r.json();
      setItems(j.items || []);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "خطا";
      if (/Failed to fetch|NetworkError/i.test(msg)) {
        setError("ارتباط با شبکه برقرار نشد. اتصال اینترنت خود را بررسی کنید.");
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box>
      <PageHeader title="جستجو و مشاهده دانش" subtitle="جستجو در دانش‌های منتشرشده" />

      <Paper
        elevation={0}
        sx={{
          p: 2,
          mb: 2,
          borderRadius: 2,
          bgcolor: BG_SURFACE,
          border: `1px solid ${BORDER_HAIRLINE}`,
          boxShadow: SHADOW_CARD,
        }}
      >
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
          <TextField
            fullWidth
            label="عبارت جستجو"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") search(); }}
          />
          <Button variant="primary" onClick={search} sx={{ minWidth: 120 }}>جستجو</Button>
        </Stack>
      </Paper>

      {loading && <LoadingBlock rows={3} variant="cards" />}
      {error && <ErrorBlock message={error} onRetry={search} />}
      {!loading && !error && !searched && (
        <EmptyBlock message="عبارت جستجو را وارد کنید." helper="عنوان یا بخشی از متن دانش را جستجو کنید." />
      )}
      {!loading && !error && searched && items.length === 0 && (
        <EmptyBlock message="نتیجه‌ای یافت نشد." helper="عبارت دیگری را امتحان کنید یا فیلترها را ساده‌تر کنید." />
      )}
      <Stack spacing={1.5} mb={3}>
        {items.map((it) => (
          <KnowledgeCaseCard
            key={it.id}
            id={it.id}
            title={it.title}
            status={it.status || "PUBLISHED"}
            meta={[
              ...(it.summary ? [{ label: "خلاصه", value: it.summary }] : []),
              ...(it.branch_id ? [{ label: "شاخه", value: String(it.branch_id) }] : []),
              {
                label: "امتیاز نهایی",
                value: typeof it.final_score === "number" ? String(it.final_score) : "—",
              },
            ]}
            primaryAction={
              <Button variant="secondary" size="small" onClick={() => setSelected(it)}>
                امتیاز / نظر
              </Button>
            }
          />
        ))}
      </Stack>

      <Drawer
        anchor="right"
        open={!!selected}
        onClose={() => setSelected(null)}
        PaperProps={{ sx: { width: isMd ? 480 : "100vw", maxWidth: "100vw" } }}
      >
        {selected && (
          <Box>
            <Box sx={{ bgcolor: BRAND_PRIMARY, color: "#fff", px: 2, py: 1.5 }}>
              <Typography variant="h6" noWrap>{selected.title}</Typography>
              <Typography variant="caption" sx={{ opacity: 0.85, fontFeatureSettings: '"tnum"' }}>
                {selected.id}
              </Typography>
            </Box>
            <Box sx={{ p: 2, bgcolor: BG_CANVAS }}>
              <DynamicFormRenderer
                spec={engage}
                componentAccess={access("search", "rate-form")}
                onDecision={async (d, values) => {
                  if (d === "SUBMIT_RATING") await apiPost(`/api/v1/kms/knowledge/${selected.id}/ratings`, values);
                  if (d === "SUBMIT_COMMENT") await apiPost(`/api/v1/kms/knowledge/${selected.id}/comments`, { body: values.comment_body });
                  if (d === "REPORT_CONTENT") await apiPost(`/api/v1/kms/knowledge/${selected.id}/content-reports`, { reason: values.comment_body || "گزارش" });
                  setSelected(null);
                }}
              />
            </Box>
          </Box>
        )}
      </Drawer>
    </Box>
  );
}
