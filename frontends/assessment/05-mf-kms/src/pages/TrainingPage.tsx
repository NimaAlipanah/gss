import { useState } from "react";
import { Box, Paper, Stack, Typography } from "@mui/material";
import { Button } from "@integrated-systems/shared-ui";
import { DynamicFormRenderer, type FormSpec } from "../adapters/DynamicFormRenderer";
import { API } from "../config/apiEndpoints";
import { apiPost, useApi } from "../hooks/useApi";
import { LoadingSpinner, EmptyBlock, ErrorBlock } from "../shared-ui/StateViews";
import { PageHeader } from "../components/PageHeader";
import { KnowledgeCaseCard } from "../components/KnowledgeCaseCard";
import { access } from "../config/iamPageComponents";
import {
  BG_SURFACE, BORDER_HAIRLINE, SHADOW_CARD, TEXT_PRIMARY,
} from "../theme/kmsColors";

const form: FormSpec = {
  name: "اسناد آموزشی خبرگان",
  spec: {
    settings: { dir: "rtl" },
    sections: [{
      id: "main",
      title: "سند",
      fields: [
        { id: "title", type: "text", label: "عنوان", required: true },
        { id: "file_id", type: "text", label: "شناسه فایل", required: true },
        { id: "version", type: "text", label: "نسخه" },
      ],
    }],
    decisions: ["ACTIVATE", "DEACTIVATE", "ARCHIVE", "SOFT_DELETE"],
  },
};

const STATUS_MAP: Record<string, string> = {
  active: "PUBLISHED",
  inactive: "DRAFT",
  archived: "ARCHIVED",
  soft_deleted: "REJECTED",
  draft: "DRAFT",
};

export function TrainingPage() {
  const { data, loading, error, reload } = useApi<{ items: { id: string; title: string; status: string; version?: string }[] }>(API.training);
  const [showForm, setShowForm] = useState(false);
  const items = data?.items || [];

  return (
    <>
      <PageHeader title="اسناد آموزشی" subtitle="فعال‌سازی و آرشیو اسناد آموزشی خبرگان" />

      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 1,
          bgcolor: BG_SURFACE,
          borderRadius: 2,
          px: 2,
          py: 1.5,
          mb: 2,
          border: `1px solid ${BORDER_HAIRLINE}`,
          boxShadow: SHADOW_CARD,
        }}
      >
        <Typography fontWeight={700} sx={{ color: TEXT_PRIMARY }}>فهرست اسناد</Typography>
        <Button variant="primary" size="small" onClick={() => setShowForm((v) => !v)}>
          {showForm ? "بستن فرم" : "بارگذاری سند"}
        </Button>
      </Box>

      {showForm && (
        <Paper
          elevation={0}
          sx={{ p: 2, mb: 3, borderRadius: 2, bgcolor: BG_SURFACE, border: `1px solid ${BORDER_HAIRLINE}`, boxShadow: SHADOW_CARD }}
        >
          <Typography fontWeight={700} mb={1.5} sx={{ color: TEXT_PRIMARY }}>ایجاد سند جدید</Typography>
          <Paper elevation={0} sx={{ p: 2, bgcolor: BG_SURFACE, borderRadius: 2, border: `1px solid ${BORDER_HAIRLINE}` }}>
            <DynamicFormRenderer
              spec={form}
              componentAccess={access("training", "add-form")}
              onDecision={async (d, values) => {
                const created = await apiPost<{ id: string }>(API.training, values);
                const statusMap: Record<string, string> = { ACTIVATE: "active", DEACTIVATE: "inactive", ARCHIVE: "archived", SOFT_DELETE: "soft_deleted" };
                await apiPost(`${API.training}/${created.id}/status`, { status: statusMap[d] || "draft" });
                setShowForm(false);
                reload();
              }}
            />
          </Paper>
        </Paper>
      )}

      {loading && <LoadingSpinner />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {!loading && !error && !items.length && (
        <EmptyBlock
          message="سندی ثبت نشده است"
          helper="با بارگذاری سند آموزشی جدید، فهرست اینجا پر می‌شود."
          actionLabel="بارگذاری سند"
          onAction={() => setShowForm(true)}
        />
      )}
      <Stack spacing={1.5}>
        {items.map((t) => (
          <KnowledgeCaseCard
            key={t.id}
            id={t.id}
            title={t.title}
            status={STATUS_MAP[t.status] || t.status}
            meta={t.version ? [{ label: "نسخه", value: String(t.version) }] : undefined}
          />
        ))}
      </Stack>
    </>
  );
}
