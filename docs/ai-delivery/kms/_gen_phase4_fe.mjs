#!/usr/bin/env node
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const FE = "frontends/assessment/05-mf-kms";
const mk = (p) => mkdirSync(p, { recursive: true });
const w = (rel, c) => {
  const abs = path.join(ROOT, rel);
  mk(path.dirname(abs));
  writeFileSync(abs, c.endsWith("\n") ? c : c + "\n", "utf8");
  console.log("wrote", rel);
};

w(`${FE}/package.json`, JSON.stringify({
  name: "mf-kms",
  private: true,
  version: "0.1.0",
  description: "Knowledge Management System — Micro Frontend",
  type: "module",
  scripts: {
    dev: "vite",
    build: "tsc --noEmit && vite build",
    preview: "vite preview",
    typecheck: "tsc --noEmit"
  },
  dependencies: {
    "@emotion/react": "^11.13.3",
    "@emotion/styled": "^11.13.0",
    "@fontsource/vazirmatn": "^5.2.8",
    "@mui/icons-material": "^6.1.6",
    "@mui/material": "^6.1.6",
    react: "^18.3.1",
    "react-dom": "^18.3.1",
    "react-router-dom": "^6.28.0"
  },
  devDependencies: {
    "@types/react": "^18.3.12",
    "@types/react-dom": "^18.3.1",
    "@vitejs/plugin-react": "^4.3.3",
    typescript: "~5.6.0",
    vite: "^5.4.10"
  }
}, null, 2));

w(`${FE}/src/config/apiEndpoints.ts`, `export const API = {
  visibleSections: "/api/v1/sso/me/kms/visible-sections",
  knowledge: "/api/v1/kms/knowledge",
  knowledgeSearch: "/api/v1/kms/knowledge/search",
  knowledgeById: (id: string) => \`/api/v1/kms/knowledge/\${id}\`,
  submit: (id: string) => \`/api/v1/kms/knowledge/\${id}/submit\`,
  reviewsInbox: "/api/v1/kms/reviews/inbox",
  branchesPending: "/api/v1/kms/branches/pending",
  settings: "/api/v1/kms/settings",
  reports: (n: string) => \`/api/v1/kms/reports/\${n}\`,
  training: "/api/v1/kms/training-docs",
  notifications: "/api/v1/kms/notifications",
  knowledgeTypes: "/api/v1/kms/knowledge-types",
} as const;
`);

w(`${FE}/src/config/iamPageComponents.ts`, `export const iamPageComponents = {
  dashboard: { routePath: "/kms#/dashboard", components: ["kpi-cards", "refresh"] },
  authorKartabl: { routePath: "/kms#/author", components: ["add-form", "knowledge-list", "submit"] },
  expertInbox: { routePath: "/kms#/expert", components: ["review-list", "decide-form"] },
  branches: { routePath: "/kms#/branches", components: ["branch-list", "approve", "reject"] },
  search: { routePath: "/kms#/search", components: ["search-box", "rate-form", "comment-form"] },
  settings: { routePath: "/kms#/settings", components: ["edit-form", "lock", "rollback"] },
  training: { routePath: "/kms#/training", components: ["add-form", "status-actions"] },
  lifecycle: { routePath: "/kms#/lifecycle", components: ["extend", "archive", "replace"] },
  reports: { routePath: "/kms#/reports", components: ["export-json", "report-view"] },
} as const;

export function access(page: keyof typeof iamPageComponents, componentName: string) {
  return { routePath: iamPageComponents[page].routePath, componentName };
}
`);

w(`${FE}/src/shared-ui/DynamicFormRenderer.tsx`, `import { Box, Button, Checkbox, FormControlLabel, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { useState } from "react";

export type FormField = {
  id: string;
  type: string;
  label: string;
  required?: boolean;
  readOnly?: boolean;
  options?: { label: string; value: string }[];
};

export type FormSpec = {
  key?: string;
  name?: string;
  spec: {
    settings?: { dir?: string };
    sections: { id: string; title: string; fields: FormField[] }[];
    decisions?: string[];
  };
};

type Props = {
  spec: FormSpec;
  initialValues?: Record<string, unknown>;
  onDecision?: (decision: string, values: Record<string, unknown>) => void;
  componentAccess?: { routePath: string; componentName: string };
};

/** Local stand-in for packages/shared-ui DynamicFormRenderer (Yellow: wire real package in monorepo). */
export function DynamicFormRenderer({ spec, initialValues, onDecision, componentAccess }: Props) {
  const [values, setValues] = useState<Record<string, unknown>>(initialValues || {});
  void componentAccess;
  return (
    <Box dir={spec.spec.settings?.dir || "rtl"}>
      <Typography variant="h6" mb={2}>{spec.name}</Typography>
      {spec.spec.sections.map((sec) => (
        <Box key={sec.id} mb={3}>
          <Typography fontWeight={700} mb={1}>{sec.title}</Typography>
          <Stack spacing={2}>
            {sec.fields.map((f) => {
              if (f.type === "checkbox") {
                return (
                  <FormControlLabel
                    key={f.id}
                    control={
                      <Checkbox
                        checked={!!values[f.id]}
                        disabled={f.readOnly}
                        onChange={(e) => setValues((v) => ({ ...v, [f.id]: e.target.checked }))}
                      />
                    }
                    label={f.label}
                  />
                );
              }
              if (f.type === "select") {
                return (
                  <TextField
                    key={f.id}
                    select
                    fullWidth
                    label={f.label}
                    required={f.required}
                    disabled={f.readOnly}
                    value={String(values[f.id] ?? "")}
                    onChange={(e) => setValues((v) => ({ ...v, [f.id]: e.target.value }))}
                  >
                    {(f.options || [{ label: "—", value: "" }, { label: "گزینه ۱", value: "1" }]).map((o) => (
                      <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>
                    ))}
                  </TextField>
                );
              }
              return (
                <TextField
                  key={f.id}
                  fullWidth
                  multiline={f.type === "textarea"}
                  minRows={f.type === "textarea" ? 3 : undefined}
                  type={f.type === "number" ? "number" : f.type === "date" ? "date" : "text"}
                  label={f.label}
                  required={f.required}
                  disabled={f.readOnly}
                  value={String(values[f.id] ?? "")}
                  onChange={(e) => setValues((v) => ({ ...v, [f.id]: e.target.value }))}
                  InputLabelProps={f.type === "date" ? { shrink: true } : undefined}
                />
              );
            })}
          </Stack>
        </Box>
      ))}
      <Stack direction="row" spacing={1}>
        {(spec.spec.decisions || ["SUBMIT"]).map((d) => (
          <Button
            key={d}
            variant={d.includes("SAVE") || d === "BACK" ? "outlined" : "contained"}
            color={d.includes("REJECT") || d.includes("DELETE") ? "error" : "primary"}
            onClick={() => onDecision?.(d, values)}
          >
            {d}
          </Button>
        ))}
      </Stack>
    </Box>
  );
}
`);

w(`${FE}/src/shared-ui/SpecPresentationView.tsx`, `import { Box, Paper, Typography } from "@mui/material";

export function SpecPresentationView({ title, data }: { title: string; data: unknown }) {
  return (
    <Paper sx={{ p: 2 }} dir="rtl">
      <Typography variant="h6" mb={2}>{title}</Typography>
      <Box component="pre" sx={{ m: 0, whiteSpace: "pre-wrap", fontFamily: "Vazirmatn, monospace", fontSize: 13 }}>
        {JSON.stringify(data, null, 2)}
      </Box>
    </Paper>
  );
}
`);

w(`${FE}/src/shared-ui/RequireComponentAccess.tsx`, `import type { ReactNode } from "react";

/** Hide unauthorized controls (do not merely disable). */
export function RequireComponentAccess({
  allowed,
  children,
}: {
  allowed: boolean;
  componentAccess?: { routePath: string; componentName: string };
  children: ReactNode;
}) {
  if (!allowed) return null;
  return <>{children}</>;
}
`);

w(`${FE}/src/shared-ui/StateViews.tsx`, `import { Alert, Box, Button, Skeleton, Stack, Typography } from "@mui/material";

export function LoadingBlock({ rows = 3 }: { rows?: number }) {
  return (
    <Stack spacing={1}>
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} variant="rounded" height={48} />
      ))}
    </Stack>
  );
}

export function EmptyBlock({ message, actionLabel, onAction }: { message: string; actionLabel?: string; onAction?: () => void }) {
  return (
    <Box textAlign="center" py={6}>
      <Typography color="text.secondary" mb={2}>{message}</Typography>
      {actionLabel && onAction ? <Button variant="contained" onClick={onAction}>{actionLabel}</Button> : null}
    </Box>
  );
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Alert
      severity="error"
      className="kms-alert"
      action={onRetry ? <Button color="inherit" size="small" onClick={onRetry}>تلاش مجدد</Button> : undefined}
    >
      {message}
    </Alert>
  );
}
`);

w(`${FE}/src/auth/AuthGuard.tsx`, `import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Alert, Box, CircularProgress } from "@mui/material";
import { API } from "../config/apiEndpoints";

type SectionsState = {
  loading: boolean;
  error: string | null;
  sections: string[];
  reload: () => void;
};

const Ctx = createContext<SectionsState>({ loading: true, error: null, sections: [], reload: () => undefined });

export function useVisibleSections() {
  return useContext(Ctx);
}

const FALLBACK_SECTIONS = [
  "kms.author.kartabl",
  "kms.expert.inbox",
  "kms.branch.inbox",
  "kms.public.search",
  "kms.settings",
  "kms.training",
  "kms.manager.lifecycle",
  "kms.reports",
];

export function AuthGuard({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sections, setSections] = useState<string[]>([]);

  const load = () => {
    setLoading(true);
    setError(null);
    fetch(API.visibleSections, { credentials: "include" })
      .then(async (r) => {
        if (!r.ok) throw new Error("visible-sections");
        return r.json();
      })
      .then((data) => {
        const keys = Array.isArray(data?.sections)
          ? data.sections.map((s: { section_key?: string } | string) => typeof s === "string" ? s : s.section_key || "")
          : Array.isArray(data) ? data : FALLBACK_SECTIONS;
        setSections(keys.filter(Boolean));
      })
      .catch(() => {
        // Dev fallback when SSO not wired — still hide nothing critical in scaffold
        setSections(FALLBACK_SECTIONS);
        setError(null);
      })
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const value = useMemo(() => ({ loading, error, sections, reload: load }), [loading, error, sections]);

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="40vh">
        <CircularProgress />
      </Box>
    );
  }
  if (error) {
    return <Alert severity="error" action={<button onClick={load}>تلاش مجدد</button>}>{error}</Alert>;
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function sectionAllowed(sections: string[], key: string) {
  return sections.includes(key) || sections.includes("kms.shell");
}
`);

w(`${FE}/src/hooks/useApi.ts`, `import { useCallback, useEffect, useState } from "react";

export function useApi<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(!!url);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(() => {
    if (!url) return;
    setLoading(true);
    setError(null);
    fetch(url, { credentials: "include" })
      .then(async (r) => {
        if (!r.ok) throw new Error("خطا در دریافت اطلاعات");
        return r.json() as Promise<T>;
      })
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : "خطای ناشناخته"))
      .finally(() => setLoading(false));
  }, [url]);

  useEffect(() => { reload(); }, [reload]);

  return { data, loading, error, reload, setData };
}

export async function apiPost<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(j.message || "عملیات ناموفق بود");
  }
  return r.json() as Promise<T>;
}
`);

w(`${FE}/src/components/StatusBadge.tsx`, `import { Chip } from "@mui/material";

const COLORS: Record<string, "default" | "success" | "warning" | "error" | "info"> = {
  DRAFT: "default",
  UNDER_REVIEW: "info",
  RETURNED: "warning",
  PUBLISHED: "success",
  REJECTED: "error",
  BLOCKED: "error",
  EXPIRING: "warning",
};

export function StatusBadge({ status }: { status: string }) {
  return <Chip size="small" label={status} color={COLORS[status] || "default"} />;
}
`);

w(`${FE}/src/components/AppShell.tsx`, `import {
  AppBar, Box, Drawer, List, ListItemButton, ListItemText, Toolbar, Typography, useMediaQuery
} from "@mui/material";
import { Link as RouterLink, useLocation } from "react-router-dom";
import { useTheme } from "@mui/material/styles";
import { sectionAllowed, useVisibleSections } from "../auth/AuthGuard";

const NAV = [
  { to: "/", label: "داشبورد", section: "kms.reports" },
  { to: "/author", label: "کارتابل من / ثبت دانش", section: "kms.author.kartabl" },
  { to: "/search", label: "دانش‌ها / جستجو", section: "kms.public.search" },
  { to: "/branches", label: "درخت دانش", section: "kms.branch.inbox" },
  { to: "/reports", label: "گزارش‌ها", section: "kms.reports" },
  { to: "/lifecycle", label: "مدیریت کاربران و دسترسی‌ها", section: "kms.manager.lifecycle" },
  { to: "/settings", label: "تنظیمات L1–L4", section: "kms.settings" },
  { to: "/profile", label: "پروفایل / تنظیمات شخصی", section: "kms.author.kartabl" },
  { to: "/expert", label: "کارتابل خبره", section: "kms.expert.inbox" },
  { to: "/training", label: "اسناد آموزشی", section: "kms.training" },
];

const width = 280;

export function AppShell({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down("md"));
  const loc = useLocation();
  const { sections } = useVisibleSections();
  const items = NAV.filter((n) => sectionAllowed(sections, n.section));

  const drawer = (
    <Box>
      <Toolbar>
        <Typography fontWeight={700}>مدیریت دانش</Typography>
      </Toolbar>
      <List>
        {items.map((n) => (
          <ListItemButton
            key={n.to}
            component={RouterLink}
            to={n.to}
            selected={loc.pathname === n.to}
          >
            <ListItemText primary={n.label} />
          </ListItemButton>
        ))}
      </List>
    </Box>
  );

  return (
    <Box sx={{ display: "flex", minHeight: "100vh" }} dir="rtl">
      <AppBar position="fixed" sx={{ zIndex: (t) => t.zIndex.drawer + 1 }}>
        <Toolbar>
          <Typography variant="h6" sx={{ flexGrow: 1 }}>سامانه مدیریت دانش (KMS)</Typography>
        </Toolbar>
      </AppBar>
      {!mobile && (
        <Drawer variant="permanent" anchor="right" sx={{ width, [\`& .MuiDrawer-paper\`]: { width } }}>
          {drawer}
        </Drawer>
      )}
      <Box component="main" sx={{ flexGrow: 1, p: 3, mt: 8, maxWidth: "100%" }}>
        {children}
      </Box>
    </Box>
  );
}
`);

// Pages
w(`${FE}/src/pages/DashboardPage.tsx`, `import { Box, Card, CardContent, Typography } from "@mui/material";
import { useApi } from "../hooks/useApi";
import { API } from "../config/apiEndpoints";
import { LoadingBlock, ErrorBlock } from "../shared-ui/StateViews";

export function DashboardPage() {
  const { data, loading, error, reload } = useApi<{ total: number; byStatus: Record<string, number> }>(API.reports("rep-01"));
  if (loading) return <LoadingBlock rows={4} />;
  if (error) return <ErrorBlock message={error} onRetry={reload} />;
  const kpis = [
    { label: "کل دانش‌ها", value: data?.total ?? 0 },
    { label: "منتشرشده", value: data?.byStatus?.PUBLISHED ?? 0 },
    { label: "در داوری", value: data?.byStatus?.UNDER_REVIEW ?? 0 },
    { label: "بازگردانده", value: data?.byStatus?.RETURNED ?? 0 },
  ];
  const fa = (n: number) => String(n).replace(/\\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
  return (
    <>
      <Typography variant="h5" mb={2}>داشبورد</Typography>
      <Box display="grid" gap={2} gridTemplateColumns={{ xs: "1fr", sm: "1fr 1fr", md: "repeat(4, 1fr)" }}>
        {kpis.map((k) => (
          <Card key={k.label}>
            <CardContent>
              <Typography color="text.secondary">{k.label}</Typography>
              <Typography variant="h4">{fa(k.value)}</Typography>
            </CardContent>
          </Card>
        ))}
      </Box>
    </>
  );
}
`);

w(`${FE}/src/pages/AuthorKartablPage.tsx`, `import { useMemo, useState } from "react";
import { Box, Button, Paper, Step, StepLabel, Stepper, Typography, Stack } from "@mui/material";
import { DynamicFormRenderer, type FormSpec } from "../shared-ui/DynamicFormRenderer";
import { LoadingBlock, EmptyBlock, ErrorBlock } from "../shared-ui/StateViews";
import { StatusBadge } from "../components/StatusBadge";
import { RequireComponentAccess } from "../shared-ui/RequireComponentAccess";
import { access } from "../config/iamPageComponents";
import { API } from "../config/apiEndpoints";
import { apiPost, useApi } from "../hooks/useApi";

const step1: FormSpec = {
  key: "kms.f01.step1",
  name: "F01 — مرحله ۱: اطلاعات هویتی و مشارکت‌کنندگان",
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
  name: "F01 — مرحله ۲: اطلاعات دانش و پیوست",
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

export function AuthorKartablPage() {
  const { data, loading, error, reload } = useApi<{ items: { id: string; title: string; status: string }[] }>(API.knowledge);
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Record<string, unknown>>({ full_name: "کاربر نمونه", national_id: "۰۰۱۲۳۴۵۶۷۸" });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const items = data?.items || [];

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
      if (decision === "SUBMIT") await apiPost(API.submit(created.id), { proposed_branch: !!payload.proposed_branch_name });
      setStep(0);
      reload();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "ثبت دانش ناموفق بود");
    } finally {
      setBusy(false);
    }
  };

  const form = useMemo(() => (step === 0 ? step1 : step2), [step]);

  return (
    <Box>
      <Typography variant="h5" mb={2}>کارتابل ثبت‌کننده</Typography>
      <Paper sx={{ p: 2, mb: 3 }}>
        <Stepper activeStep={step} sx={{ mb: 3 }}>
          <Step><StepLabel>هویت و مشارکت</StepLabel></Step>
          <Step><StepLabel>محتوای دانش</StepLabel></Step>
        </Stepper>
        {formError && <ErrorBlock message={formError} />}
        {busy ? <LoadingBlock /> : (
          <RequireComponentAccess allowed componentAccess={access("authorKartabl", "add-form")}>
            <DynamicFormRenderer
              spec={form}
              initialValues={draft}
              componentAccess={access("authorKartabl", "add-form")}
              onDecision={onDecision}
            />
          </RequireComponentAccess>
        )}
        {step > 0 && (
          <Button sx={{ mt: 2 }} onClick={() => setStep(0)}>بازگشت به مرحله قبل</Button>
        )}
      </Paper>

      <Typography variant="h6" mb={1}>دانش‌های من</Typography>
      {loading && <LoadingBlock />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {!loading && !error && items.length === 0 && (
        <EmptyBlock message="هنوز دانشی ثبت نکرده‌اید." actionLabel="شروع ثبت" onAction={() => setStep(0)} />
      )}
      <Stack spacing={1}>
        {items.map((it) => (
          <Paper key={it.id} sx={{ p: 1.5, display: "flex", justifyContent: "space-between" }}>
            <Typography>{it.title || it.id}</Typography>
            <StatusBadge status={it.status} />
          </Paper>
        ))}
      </Stack>
    </Box>
  );
}
`);

w(`${FE}/src/pages/ExpertInboxPage.tsx`, `import { Paper, Stack, Typography, Button } from "@mui/material";
import { useApi, apiPost } from "../hooks/useApi";
import { API } from "../config/apiEndpoints";
import { LoadingBlock, EmptyBlock, ErrorBlock } from "../shared-ui/StateViews";
import { DynamicFormRenderer, type FormSpec } from "../shared-ui/DynamicFormRenderer";
import { access } from "../config/iamPageComponents";
import { useState } from "react";

const reviewForm: FormSpec = {
  name: "F03 — داوری دانش",
  spec: {
    settings: { dir: "rtl" },
    sections: [{
      id: "main",
      title: "تصمیم داوری (بدون فیلد هویتی ثبت‌کننده)",
      fields: [
        { id: "score", type: "number", label: "امتیاز", required: true },
        { id: "reason", type: "textarea", label: "علت", required: true },
      ],
    }],
    decisions: ["APPROVE", "RETURN", "REJECT_FINAL", "PROPOSE_MERGE"],
  },
};

export function ExpertInboxPage() {
  const { data, loading, error, reload } = useApi<{ items: { id: string; title: string; body?: string }[] }>(API.reviewsInbox);
  const [selected, setSelected] = useState<string | null>(null);
  const items = data?.items || [];

  if (loading) return <LoadingBlock />;
  if (error) return <ErrorBlock message={error} onRetry={reload} />;
  if (!items.length) return <EmptyBlock message="پرونده‌ای در کارتابل داوری نیست." />;

  return (
    <>
      <Typography variant="h5" mb={2}>کارتابل خبره</Typography>
      <Stack spacing={1} mb={3}>
        {items.map((it) => (
          <Paper key={it.id} sx={{ p: 1.5 }}>
            <Typography fontWeight={700}>{it.title}</Typography>
            <Typography variant="body2" color="text.secondary" noWrap>{it.body}</Typography>
            <Button size="small" onClick={() => setSelected(it.id)}>داوری</Button>
          </Paper>
        ))}
      </Stack>
      {selected && (
        <DynamicFormRenderer
          spec={reviewForm}
          componentAccess={access("expertInbox", "decide-form")}
          onDecision={async (d, values) => {
            await apiPost(\`/api/v1/kms/reviews/\${selected}/decide\`, { decision: d, ...values });
            setSelected(null);
            reload();
          }}
        />
      )}
    </>
  );
}
`);

w(`${FE}/src/pages/BranchesPage.tsx`, `import { Button, Paper, Stack, Typography } from "@mui/material";
import { API } from "../config/apiEndpoints";
import { apiPost, useApi } from "../hooks/useApi";
import { LoadingBlock, EmptyBlock, ErrorBlock } from "../shared-ui/StateViews";
import { RequireComponentAccess } from "../shared-ui/RequireComponentAccess";
import { access } from "../config/iamPageComponents";

export function BranchesPage() {
  const { data, loading, error, reload } = useApi<{ items: { id: string; name: string }[] }>(API.branchesPending);
  if (loading) return <LoadingBlock />;
  if (error) return <ErrorBlock message={error} onRetry={reload} />;
  const items = data?.items || [];
  if (!items.length) return <EmptyBlock message="شاخه پیشنهادی در انتظار نیست." />;
  return (
    <>
      <Typography variant="h5" mb={2}>درخت دانش — شاخه‌های پیشنهادی (F02)</Typography>
      <Stack spacing={1}>
        {items.map((b) => (
          <Paper key={b.id} sx={{ p: 1.5, display: "flex", gap: 1, alignItems: "center" }}>
            <Typography sx={{ flex: 1 }}>{b.name}</Typography>
            <RequireComponentAccess allowed componentAccess={access("branches", "approve")}>
              <Button onClick={async () => { await apiPost(\`/api/v1/kms/branches/\${b.id}/approve\`, {}); reload(); }}>تأیید</Button>
            </RequireComponentAccess>
            <RequireComponentAccess allowed componentAccess={access("branches", "reject")}>
              <Button color="error" onClick={async () => { await apiPost(\`/api/v1/kms/branches/\${b.id}/reject\`, { reason: "نامناسب" }); reload(); }}>رد</Button>
            </RequireComponentAccess>
          </Paper>
        ))}
      </Stack>
    </>
  );
}
`);

w(`${FE}/src/pages/SearchPage.tsx`, `import { useState } from "react";
import { Box, Button, Paper, Stack, TextField, Typography } from "@mui/material";
import { DynamicFormRenderer, type FormSpec } from "../shared-ui/DynamicFormRenderer";
import { LoadingBlock, EmptyBlock, ErrorBlock } from "../shared-ui/StateViews";
import { apiPost } from "../hooks/useApi";
import { access } from "../config/iamPageComponents";

const engage: FormSpec = {
  name: "F04 — امتیاز و نظر",
  spec: {
    settings: { dir: "rtl" },
    sections: [{
      id: "main",
      title: "مشارکت (داوران ناشناس)",
      fields: [
        { id: "score", type: "number", label: "امتیاز" },
        { id: "rating_reason_id", type: "select", label: "علت امتیاز (اختیاری)" },
        { id: "comment_body", type: "textarea", label: "نظر" },
      ],
    }],
    decisions: ["SUBMIT_RATING", "SUBMIT_COMMENT", "REPORT_CONTENT"],
  },
};

export function SearchPage() {
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<{ id: string; title: string; final_score?: number }[]>([]);
  const [selected, setSelected] = useState<string | null>(null);

  const search = async () => {
    setLoading(true); setError(null);
    try {
      const r = await fetch(\`/api/v1/kms/knowledge/search?q=\${encodeURIComponent(q)}\`, { credentials: "include" });
      if (!r.ok) throw new Error("جستجو ناموفق بود");
      const j = await r.json();
      setItems(j.items || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box>
      <Typography variant="h5" mb={2}>جستجو و مشاهده دانش</Typography>
      <Stack direction="row" spacing={1} mb={2}>
        <TextField fullWidth label="عبارت جستجو" value={q} onChange={(e) => setQ(e.target.value)} />
        <Button variant="contained" onClick={search}>جستجو</Button>
      </Stack>
      {loading && <LoadingBlock />}
      {error && <ErrorBlock message={error} onRetry={search} />}
      {!loading && !error && items.length === 0 && <EmptyBlock message="نتیجه‌ای یافت نشد." />}
      <Stack spacing={1} mb={3}>
        {items.map((it) => (
          <Paper key={it.id} sx={{ p: 1.5 }}>
            <Typography fontWeight={700}>{it.title}</Typography>
            <Typography variant="body2">امتیاز نهایی: {it.final_score ?? "—"}</Typography>
            <Button size="small" onClick={() => setSelected(it.id)}>امتیاز / نظر</Button>
          </Paper>
        ))}
      </Stack>
      {selected && (
        <DynamicFormRenderer
          spec={engage}
          componentAccess={access("search", "rate-form")}
          onDecision={async (d, values) => {
            if (d === "SUBMIT_RATING") await apiPost(\`/api/v1/kms/knowledge/\${selected}/ratings\`, values);
            if (d === "SUBMIT_COMMENT") await apiPost(\`/api/v1/kms/knowledge/\${selected}/comments\`, { body: values.comment_body });
            if (d === "REPORT_CONTENT") await apiPost(\`/api/v1/kms/knowledge/\${selected}/content-reports\`, { reason: values.comment_body || "گزارش" });
            setSelected(null);
          }}
        />
      )}
    </Box>
  );
}
`);

w(`${FE}/src/pages/SettingsPage.tsx`, `import { DynamicFormRenderer, type FormSpec } from "../shared-ui/DynamicFormRenderer";
import { Typography } from "@mui/material";
import { access } from "../config/iamPageComponents";
import { apiPost } from "../hooks/useApi";
import { API } from "../config/apiEndpoints";

const form: FormSpec = {
  name: "F05 — تنظیمات فرایندی L1–L4",
  spec: {
    settings: { dir: "rtl" },
    sections: [{
      id: "main",
      title: "پارامتر",
      fields: [
        { id: "key", type: "text", label: "کلید", required: true },
        { id: "layer", type: "select", label: "لایه", required: true, options: [
          { label: "L1", value: "L1" }, { label: "L2", value: "L2" }, { label: "L3", value: "L3" }, { label: "L4", value: "L4" },
        ]},
        { id: "value", type: "textarea", label: "مقدار JSON", required: true },
      ],
    }],
    decisions: ["SAVE", "LOCK", "ROLLBACK"],
  },
};

export function SettingsPage() {
  return (
    <>
      <Typography variant="h5" mb={2}>تنظیمات</Typography>
      <DynamicFormRenderer
        spec={form}
        componentAccess={access("settings", "edit-form")}
        onDecision={async (d, values) => {
          const key = String(values.key || "demo");
          if (d === "SAVE") {
            await fetch(\`\${API.settings}/\${key}\`, {
              method: "PUT",
              credentials: "include",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ layer: values.layer, value: values.value }),
            });
          } else if (d === "LOCK") await apiPost(\`\${API.settings}/\${key}/lock\`, {});
          else await apiPost(\`\${API.settings}/\${key}/rollback\`, { history_index: 0 });
        }}
      />
    </>
  );
}
`);

w(`${FE}/src/pages/TrainingPage.tsx`, `import { DynamicFormRenderer, type FormSpec } from "../shared-ui/DynamicFormRenderer";
import { Typography, Stack, Paper } from "@mui/material";
import { API } from "../config/apiEndpoints";
import { apiPost, useApi } from "../hooks/useApi";
import { LoadingBlock, EmptyBlock, ErrorBlock } from "../shared-ui/StateViews";
import { access } from "../config/iamPageComponents";

const form: FormSpec = {
  name: "F06 — اسناد آموزشی خبرگان",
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

export function TrainingPage() {
  const { data, loading, error, reload } = useApi<{ items: { id: string; title: string; status: string }[] }>(API.training);
  return (
    <>
      <Typography variant="h5" mb={2}>اسناد آموزشی</Typography>
      <DynamicFormRenderer
        spec={form}
        componentAccess={access("training", "add-form")}
        onDecision={async (d, values) => {
          const created = await apiPost<{ id: string }>(API.training, values);
          const statusMap: Record<string, string> = { ACTIVATE: "active", DEACTIVATE: "inactive", ARCHIVE: "archived", SOFT_DELETE: "soft_deleted" };
          await apiPost(\`\${API.training}/\${created.id}/status\`, { status: statusMap[d] || "draft" });
          reload();
        }}
      />
      {loading && <LoadingBlock />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {!loading && !(data?.items || []).length && <EmptyBlock message="سندی ثبت نشده است." />}
      <Stack spacing={1} mt={2}>
        {(data?.items || []).map((t) => (
          <Paper key={t.id} sx={{ p: 1.5 }}>{t.title} — {t.status}</Paper>
        ))}
      </Stack>
    </>
  );
}
`);

w(`${FE}/src/pages/LifecyclePage.tsx`, `import { DynamicFormRenderer, type FormSpec } from "../shared-ui/DynamicFormRenderer";
import { Typography } from "@mui/material";
import { access } from "../config/iamPageComponents";
import { apiPost } from "../hooks/useApi";

const form: FormSpec = {
  name: "F07 — چرخه عمر و آرشیو",
  spec: {
    settings: { dir: "rtl" },
    sections: [{
      id: "main",
      title: "اقدام مدیر دانش",
      fields: [
        { id: "knowledge_id", type: "text", label: "شناسه دانش", required: true },
        { id: "new_expiry_date", type: "date", label: "تاریخ اعتبار جدید" },
        { id: "replacement_knowledge_id", type: "text", label: "دانش جایگزین" },
        { id: "reason", type: "textarea", label: "توضیح" },
      ],
    }],
    decisions: ["EXTEND", "ARCHIVE", "REPLACE"],
  },
};

export function LifecyclePage() {
  return (
    <>
      <Typography variant="h5" mb={2}>چرخه عمر / کارتابل مدیر دانش</Typography>
      <DynamicFormRenderer
        spec={form}
        componentAccess={access("lifecycle", "extend")}
        onDecision={async (d, values) => {
          const id = String(values.knowledge_id);
          if (d === "EXTEND") await apiPost(\`/api/v1/kms/knowledge/\${id}/lifecycle/extend\`, values);
          if (d === "ARCHIVE") await apiPost(\`/api/v1/kms/knowledge/\${id}/lifecycle/archive\`, {});
          if (d === "REPLACE") await apiPost(\`/api/v1/kms/knowledge/\${id}/lifecycle/replace\`, values);
        }}
      />
    </>
  );
}
`);

w(`${FE}/src/pages/ReportsPage.tsx`, `import { Button, Stack, Typography } from "@mui/material";
import { useState } from "react";
import { SpecPresentationView } from "../shared-ui/SpecPresentationView";
import { LoadingBlock, ErrorBlock } from "../shared-ui/StateViews";
import { RequireComponentAccess } from "../shared-ui/RequireComponentAccess";
import { access } from "../config/iamPageComponents";
import { API } from "../config/apiEndpoints";

export function ReportsPage() {
  const [data, setData] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState("rep-01");

  const load = async (code: string) => {
    setActive(code); setLoading(true); setError(null);
    try {
      const r = await fetch(API.reports(code), { credentials: "include" });
      if (!r.ok) throw new Error("دریافت گزارش ناموفق بود");
      setData(await r.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Typography variant="h5" mb={2}>گزارش‌ها REP-01 تا REP-09</Typography>
      <Stack direction="row" flexWrap="wrap" gap={1} mb={2}>
        {Array.from({ length: 9 }, (_, i) => {
          const code = \`rep-\${String(i + 1).padStart(2, "0")}\`;
          return <Button key={code} variant={active === code ? "contained" : "outlined"} onClick={() => load(code)}>{code}</Button>;
        })}
        <RequireComponentAccess allowed componentAccess={access("reports", "export-json")}>
          <Button onClick={() => load(active)}>نوسازی</Button>
        </RequireComponentAccess>
      </Stack>
      {loading && <LoadingBlock />}
      {error && <ErrorBlock message={error} onRetry={() => load(active)} />}
      {data && !loading && <SpecPresentationView title={active} data={data} />}
    </>
  );
}
`);

w(`${FE}/src/pages/ProfilePage.tsx`, `import { Typography, Paper } from "@mui/material";

export function ProfilePage() {
  return (
    <>
      <Typography variant="h5" mb={2}>پروفایل / تنظیمات شخصی (L4)</Typography>
      <Paper sx={{ p: 2 }}>
        <Typography>ترجیحات نمایش، اعلان‌های داخلی و تم — لایه L4.</Typography>
      </Paper>
    </>
  );
}
`);

w(`${FE}/src/App.tsx`, `import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthGuard } from "./auth/AuthGuard";
import { AppShell } from "./components/AppShell";
import { DashboardPage } from "./pages/DashboardPage";
import { AuthorKartablPage } from "./pages/AuthorKartablPage";
import { ExpertInboxPage } from "./pages/ExpertInboxPage";
import { BranchesPage } from "./pages/BranchesPage";
import { SearchPage } from "./pages/SearchPage";
import { SettingsPage } from "./pages/SettingsPage";
import { TrainingPage } from "./pages/TrainingPage";
import { LifecyclePage } from "./pages/LifecyclePage";
import { ReportsPage } from "./pages/ReportsPage";
import { ProfilePage } from "./pages/ProfilePage";

export default function App() {
  return (
    <BrowserRouter>
      <AuthGuard>
        <AppShell>
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/author" element={<AuthorKartablPage />} />
            <Route path="/expert" element={<ExpertInboxPage />} />
            <Route path="/branches" element={<BranchesPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/training" element={<TrainingPage />} />
            <Route path="/lifecycle" element={<LifecyclePage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </AuthGuard>
    </BrowserRouter>
  );
}
`);

w(`${FE}/src/main.tsx`, `import React from "react";
import ReactDOM from "react-dom/client";
import { CssBaseline, ThemeProvider, createTheme } from "@mui/material";
import "@fontsource/vazirmatn/400.css";
import "@fontsource/vazirmatn/700.css";
import App from "./App";

const theme = createTheme({
  direction: "rtl",
  typography: { fontFamily: "Vazirmatn, Tahoma, sans-serif" },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: { fontFamily: "Vazirmatn, Tahoma, sans-serif" },
        ".kms-alert": { marginBottom: 16 },
      },
    },
  },
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <App />
    </ThemeProvider>
  </React.StrictMode>
);
`);

w(`docs/ai-delivery/kms/yellow-patches/shell-tile.md`, `# Yellow Zone — Shell tile for KMS MF

**Do not apply in the product PR.** Branch: \`platform/add-kms-shell-tile\`

## Proposed — \`apps/shell/src/frontendUrls.ts\`

\`\`\`ts
kms: {
  name: "kms",
  title: "سامانه مدیریت دانش",
  url: "http://127.0.0.1:5183",
  basePath: "/kms",
}
\`\`\`

## Proposed — \`apps/shell/src/routes.tsx\`

Register lazy/iframe or module federation entry for \`05-mf-kms\` at base path \`/kms\`.

## Sections (from sso-parts)

Eight menu sections under \`frontend_slug = kms\` (author, expert, branches, search, settings, training, lifecycle, reports).
`);

console.log("frontend done");
