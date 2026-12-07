import { useMemo, useState } from "react";
import { Box, Button, Paper, Step, StepLabel, Stepper, Typography, Stack, Tab, Tabs } from "@mui/material";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import { DynamicFormRenderer, type FormSpec } from "../adapters/DynamicFormRenderer";
import { useAuth } from "@integrated-systems/shared-ui";
import { LoadingBlock, EmptyBlock, ErrorBlock } from "../shared-ui/StateViews";
import { PageHeader } from "../components/PageHeader";
import { KnowledgeCaseCard } from "../components/KnowledgeCaseCard";
import { KartablFilterBar } from "../components/KartablFilterBar";
import { RequireComponentAccess } from "../adapters/RequireComponentAccess";
import { access } from "../config/iamPageComponents";
import { API } from "../config/apiEndpoints";
import { apiPost, useApi } from "../hooks/useApi";
import {
  BG_CANVAS, BG_SURFACE, BORDER_HAIRLINE, BRAND_PRIMARY, SHADOW_CARD,
} from "../theme/kmsColors";

type AuthorItem = {
  id: string;
  title: string;
  status: string;
  return_reason?: string | null;
  correction_deadline_at?: string | null;
  final_score?: number | null;
  branch_id?: string | null;
};

const step1: FormSpec = {
  key: "kms.f01.step1",
  name: "مرحله ۱: اطلاعات هویتی و مشارکت‌کنندگان",
  spec: {
    settings: { dir: "rtl" },
    sections: [{
      id: "identity",
      title: "هویت (روخوانی از HRM)",
      fields: [
        { id: "full_name", type: "text", label: "نام و نام خانوادگی", readOnly: true },
        { id: "national_id", type: "text", label: "کد ملی", readOnly: true },
        { id: "is_group", type: "checkbox", label: "ثبت گروهی" },
        { id: "participant_national_id", type: "text", label: "کد ملی مشارکت‌کننده (استعلام سیدا)" },
      ],
    }],
    decisions: ["CONTINUE"],
  },
};

const step2: FormSpec = {
  key: "kms.f01.step2",
  name: "مرحله ۲: اطلاعات دانش و پیوست",
  spec: {
    settings: { dir: "rtl" },
    sections: [{
      id: "content",
      title: "محتوای دانش",
      fields: [
        { id: "title", type: "text", label: "عنوان", required: true },
        { id: "summary", type: "textarea", label: "خلاصه" },
        { id: "body", type: "textarea", label: "متن دانش", required: true },
        { id: "type_id", type: "select", label: "نوع دانش", required: true },
        { id: "branch_id", type: "select", label: "شاخه درخت دانش" },
        { id: "proposed_branch_name", type: "text", label: "پیشنهاد شاخه جدید" },
      ],
    }],
    decisions: ["SAVE_DRAFT", "SUBMIT"],
  },
};

const LIST_TABS = [
  { key: "ALL", label: "همه" },
  { key: "DRAFT", label: "پیش‌نویس" },
  { key: "RETURNED", label: "بازگشتی" },
  { key: "UNDER_REVIEW", label: "در جریان" },
  { key: "PUBLISHED", label: "منتشر" },
];

export function AuthorKartablPage() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useApi<{ items: AuthorItem[] }>(API.knowledge);
  const [pageTab, setPageTab] = useState(0);
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Record<string, unknown>>({
    // B-33: identity comes from the session user (SSO), never mock text.
    // The SSO session has no national id → pending placeholder "—".
    full_name: user?.displayName || user?.username || "—",
    national_id: "—",
  });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saveHint, setSaveHint] = useState<string | null>(null);
  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");

  const items = data?.items || [];
  const form = useMemo(() => (step === 0 ? step1 : step2), [step]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (status !== "ALL" && it.status !== status) return false;
      if (!q) return true;
      return it.title?.toLowerCase().includes(q) || it.id.toLowerCase().includes(q);
    });
  }, [items, status, search]);

  const onDecision = async (decision: string, values: Record<string, unknown>) => {
    setFormError(null);
    if (decision === "CONTINUE") {
      setDraft((d) => ({ ...d, ...values }));
      setStep(1);
      return;
    }
    setBusy(true);
    try {
      const payload = { ...draft, ...values };
      const created = await apiPost<{ id: string }>(API.knowledge, payload);
      if (decision === "SUBMIT") {
        await apiPost(API.submit(created.id), { proposed_branch: !!payload.proposed_branch_name });
        setSaveHint("ارسال نهایی شد.");
      } else {
        setSaveHint("پیش‌نویس ذخیره شد.");
      }
      setStep(0);
      setPageTab(1);
      reload();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "ثبت دانش ناموفق بود");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box>
      <PageHeader title="کارتابل ثبت‌کننده" subtitle="ثبت و پیگیری دانش‌های شخصی" />

      <Tabs
        value={pageTab}
        onChange={(_, v) => setPageTab(Number(v))}
        sx={{
          mb: 2,
          bgcolor: BG_SURFACE,
          borderRadius: 2,
          border: `1px solid ${BORDER_HAIRLINE}`,
          px: 1,
          boxShadow: SHADOW_CARD,
          "& .Mui-selected": { color: `${BRAND_PRIMARY} !important`, fontWeight: 700 },
          "& .MuiTabs-indicator": { bgcolor: BRAND_PRIMARY, height: 2 },
        }}
      >
        <Tab label="ثبت دانش" sx={{ textTransform: "none" }} />
        <Tab label="دانش‌های من" sx={{ textTransform: "none" }} />
      </Tabs>

      {pageTab === 0 && (
        <Paper
          elevation={0}
          sx={{
            p: 2,
            mb: 3,
            borderRadius: 2,
            border: `1px solid ${BORDER_HAIRLINE}`,
            bgcolor: BG_SURFACE,
            boxShadow: SHADOW_CARD,
          }}
        >
          <Stepper activeStep={step} sx={{ mb: 3 }}>
            <Step><StepLabel>هویت و مشارکت</StepLabel></Step>
            <Step><StepLabel>محتوای دانش</StepLabel></Step>
          </Stepper>
          {step === 0 && (
            <Stack direction="row" alignItems="center" spacing={1} mb={2} color="text.secondary">
              <LockOutlinedIcon fontSize="small" />
              <Typography variant="caption">اطلاعات هویتی فقط‌خواندنی از HRM</Typography>
            </Stack>
          )}
          {saveHint && (
            <Typography variant="body2" color="success.main" mb={1}>{saveHint}</Typography>
          )}
          {formError && <ErrorBlock message={formError} />}
          {busy ? <LoadingBlock /> : (
            <RequireComponentAccess componentAccess={access("authorKartabl", "add-form")}>
              <Paper elevation={0} sx={{ p: 2, bgcolor: BG_CANVAS, borderRadius: 2, border: `1px solid ${BORDER_HAIRLINE}` }}>
                <DynamicFormRenderer
                  spec={form}
                  initialValues={draft}
                  componentAccess={access("authorKartabl", "add-form")}
                  onDecision={onDecision}
                />
              </Paper>
            </RequireComponentAccess>
          )}
          {step > 0 && (
            <Button sx={{ mt: 2, textTransform: "none" }} onClick={() => setStep(0)}>بازگشت به مرحله قبل</Button>
          )}
        </Paper>
      )}

      {pageTab === 1 && (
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
            tabs={LIST_TABS}
            status={status}
            onStatusChange={setStatus}
            search={search}
            onSearchChange={setSearch}
            onClear={() => { setStatus("ALL"); setSearch(""); }}
            mode="chips"
          />
          <Box sx={{ p: 2 }}>
            {loading && <LoadingBlock rows={3} variant="cards" />}
            {error && <ErrorBlock message={error} onRetry={reload} />}
            {!loading && !error && filtered.length === 0 && (
              <EmptyBlock
                embedded
                message="هنوز دانشی ثبت نکرده‌اید"
                helper="با ثبت اولین سند، فهرست دانش‌های شما اینجا نمایش داده می‌شود."
                actionLabel="شروع ثبت"
                onAction={() => setPageTab(0)}
              />
            )}
            <Stack spacing={1.5}>
              {filtered.map((it) => (
                <KnowledgeCaseCard
                  key={it.id}
                  id={it.id}
                  title={it.title}
                  status={it.status}
                  correctionDeadlineAt={it.correction_deadline_at}
                  meta={[
                    ...(it.return_reason ? [{ label: "علت بازگشت", value: it.return_reason }] : []),
                    ...(typeof it.final_score === "number" ? [{ label: "امتیاز نهایی", value: String(it.final_score) }] : []),
                    ...(it.branch_id ? [{ label: "شاخه", value: it.branch_id }] : []),
                  ]}
                  primaryAction={
                    (it.status === "DRAFT" || it.status === "RETURNED") ? (
                      <Button size="small" sx={{ textTransform: "none", color: BRAND_PRIMARY }} onClick={() => setPageTab(0)}>
                        ادامه / ویرایش
                      </Button>
                    ) : null
                  }
                />
              ))}
            </Stack>
          </Box>
        </Paper>
      )}
    </Box>
  );
}
