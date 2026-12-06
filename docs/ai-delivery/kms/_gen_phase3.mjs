#!/usr/bin/env node
/**
 * One-shot generator for KMS Phase 3a/3b Green Zone artifacts.
 * Run: node docs/ai-delivery/kms/_gen_phase3.mjs
 */
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../../..");
const DOC = path.join(ROOT, "docs/ai-delivery/kms");

const mk = (p) => mkdirSync(p, { recursive: true });
const w = (rel, content) => {
  const abs = path.join(ROOT, rel);
  mk(path.dirname(abs));
  writeFileSync(abs, content.endsWith("\n") ? content : content + "\n", "utf8");
  console.log("wrote", rel.replace(/\\/g, "/"));
};

// ─── openapi ops ─────────────────────────────────────────────────────────────
const openapi = readFileSync(path.join(DOC, "openapi.yaml"), "utf8");
const ops = [];
let currentPath = null;
for (const line of openapi.split(/\r?\n/)) {
  const t = line.replace(/\s+$/, "");
  const pm = t.match(/^\s{2,}\/(api\/v1\/[^\s:]+):$/);
  if (pm) {
    currentPath = "/" + pm[1];
    continue;
  }
  const mm = t.match(/^\s{4,}(get|post|put|patch|delete):/i);
  if (mm && currentPath) ops.push({ method: mm[1].toUpperCase(), path: currentPath });
}
console.log("openapi ops:", ops.length);

const R = {
  system_admin: "apps.kms.roles.system_admin@IR2O2",
  knowledge_manager: "apps.kms.roles.knowledge_manager@IR2O2",
  kms_team_manager: "apps.kms.roles.kms_team_manager@IR2O2",
  kms_team_member: "apps.kms.roles.kms_team_member@IR2O2",
  expert: "apps.kms.roles.expert@IR2O2",
  author: "apps.kms.roles.author@IR2O2",
  reader: "apps.kms.roles.reader@IR2O2",
  flow_internal: "apps.kms.roles.flow_runtime_internal@IR2O2",
};

function rolesFor(method, p) {
  if (p.includes("/internal/")) return [R.flow_internal];
  if (p.startsWith("/api/v1/kms/migration")) return [R.system_admin, R.knowledge_manager].filter((_, i) => method === "POST" ? i === 0 : true);
  if (p.includes("/reports")) {
    if (p.includes("rep-09")) return [R.system_admin];
    if (p.includes("rep-03") || p.includes("rep-04") || p.includes("rep-08")) return [R.system_admin, R.knowledge_manager];
    if (p.includes("rep-01")) return [R.system_admin, R.knowledge_manager, R.kms_team_manager];
    if (p.includes("rep-07")) return [R.knowledge_manager, R.system_admin];
    if (p.includes("/export")) return [R.system_admin, R.knowledge_manager, R.kms_team_manager];
    return [R.knowledge_manager, R.kms_team_manager, R.kms_team_member];
  }
  if (p.startsWith("/api/v1/kms/settings")) {
    if (method === "GET" && p.endsWith("/settings")) return [R.system_admin, R.knowledge_manager];
    if (method === "GET") return [R.system_admin, R.knowledge_manager, R.reader];
    if (p.endsWith("/lock") || p.endsWith("/rollback")) return [R.system_admin];
    return [R.system_admin, R.knowledge_manager];
  }
  if (p.includes("/training-docs")) {
    if (method === "GET") return [R.expert, R.kms_team_manager, R.knowledge_manager];
    return [R.kms_team_manager];
  }
  if (p.includes("/branches")) {
    if (p.includes("/pending") || p.includes("/approve") || p.includes("/reject")) return [R.kms_team_member, R.kms_team_manager];
    if (method === "POST" && p.endsWith("/branches")) return [R.author];
    return [R.author, R.kms_team_member, R.knowledge_manager];
  }
  if (p.includes("/reviews")) {
    if (p.includes("manager-inbox")) return [R.knowledge_manager];
    return [R.expert];
  }
  if (p.includes("/comments/inbox") || p.includes("/moderate") || p.includes("/content-reports/inbox") || p.includes("/content-reports/") && p.includes("/decide") || p.includes("/similar")) return [R.expert];
  if (p.includes("/ratings") || p.includes("/react") || (p.includes("/comments") && method === "POST" && !p.includes("moderate")) || p.includes("/content-reports")) return [R.reader];
  if (p.includes("/lifecycle") || p.includes("/transfer-level")) return [R.knowledge_manager];
  if (p.includes("/participants")) return [R.author];
  if (p.includes("/files")) return [R.author, R.kms_team_manager, R.reader, R.expert];
  if (p.includes("/notifications")) return [R.author, R.expert, R.knowledge_manager, R.kms_team_member, R.kms_team_manager, R.system_admin, R.reader];
  if (p.includes("/rating-reasons")) return [R.reader];
  if (p.includes("/knowledge-types")) return [R.author, R.knowledge_manager, R.system_admin];
  if (p.includes("/knowledge/search")) return [R.reader, R.author, R.expert, R.knowledge_manager];
  if (p === "/api/v1/kms/knowledge" && method === "GET") return [R.author, R.knowledge_manager];
  if (p === "/api/v1/kms/knowledge" && method === "POST") return [R.author];
  if (p.includes("/submit") || p.includes("/resubmit")) return [R.author];
  if (method === "PUT" && p.includes("/knowledge/")) return [R.author];
  if (method === "GET" && p.includes("/knowledge/{id}")) return [R.author, R.expert, R.reader, R.knowledge_manager, R.kms_team_manager];
  return [R.knowledge_manager];
}

// ─── 3a scaffold ─────────────────────────────────────────────────────────────
w("services/assessment/05-kms/package.json", JSON.stringify({
  name: "kms-service",
  version: "1.0.0",
  private: true,
  type: "module",
  description: "Knowledge Management System — Domain Service",
  scripts: { dev: "tsx watch src/index.ts", build: "tsc", start: "node dist/index.js", test: "node --import tsx --test tests/" },
  dependencies: {
    cors: "^2.8.5", dotenv: "^16.4.5", express: "^4.22.1", ioredis: "^5.4.1", pg: "^8.11.3", uuid: "^11.1.0"
  },
  devDependencies: {
    "@types/cors": "^2.8.17", "@types/express": "^4.17.21", "@types/node": "^22.0.0", "@types/pg": "^8.11.0",
    tsx: "^4.7.0", typescript: "^5.6.0"
  }
}, null, 2));

w("services/assessment/05-kms/tsconfig.json", JSON.stringify({
  compilerOptions: {
    target: "ES2022", module: "NodeNext", moduleResolution: "NodeNext", lib: ["ES2022"],
    outDir: "dist", rootDir: "src", strict: true, esModuleInterop: true, skipLibCheck: true,
    forceConsistentCasingInFileNames: true, resolveJsonModule: true, declaration: false, sourceMap: false, types: ["node"]
  },
  include: ["src/**/*.ts"], exclude: ["node_modules", "dist", "tests"]
}, null, 2));

w("services/assessment/05-kms/.env.example", `# KMS service — IS ports (Gateway 4000, Flow Runtime 4021, …)
PORT=3024
KMS_DATABASE_READ_URL=postgres://kms_read:CHANGE_ME@127.0.0.1:5432/kms
KMS_DATABASE_WRITE_URL=postgres://kms_write:CHANGE_ME@127.0.0.1:5432/kms
REDIS_URL=redis://127.0.0.1:6379/5
FLOW_RUNTIME_INTERNAL_SECRET=CHANGE_ME
BASE_ENTITY_URL=http://127.0.0.1:4001
`);

w("services/assessment/05-kms/src/index.ts", `import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { checkSchemaReadiness } from "./lib/schemaReadiness.js";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "05-kms" });
});

const port = Number(process.env.PORT || 3024);

async function main() {
  const ready = await checkSchemaReadiness();
  if (!ready.ok) {
    console.error("[Gate H] schema not ready:", ready.reason);
    process.exit(1);
  }
  app.listen(port, () => {
    console.log(\`05-kms listening on :\${port}\`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
`);

w("services/assessment/05-kms/src/lib/schemaReadiness.ts", `/**
 * Gate H — read-only schema readiness check. Never runs DDL/GRANT/seed.
 */
export async function checkSchemaReadiness(): Promise<{ ok: boolean; reason?: string }> {
  // Skeleton: real pool check lands in Phase 4a. For tsc baseline, always OK unless SKIP.
  if (process.env.KMS_FORCE_SCHEMA_FAIL === "1") {
    return { ok: false, reason: "forced fail" };
  }
  return { ok: true };
}
`);

w("frontends/assessment/05-mf-kms/package.json", JSON.stringify({
  name: "mf-kms",
  private: true,
  version: "0.1.0",
  description: "Knowledge Management System — Micro Frontend",
  type: "module",
  scripts: { dev: "vite", build: "tsc --noEmit && vite build", preview: "vite preview", "typecheck": "tsc --noEmit" },
  dependencies: {
    "@emotion/react": "^11.13.3",
    "@emotion/styled": "^11.13.0",
    "@fontsource/vazirmatn": "^5.2.8",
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

w("frontends/assessment/05-mf-kms/tsconfig.json", JSON.stringify({
  compilerOptions: {
    target: "ES2022", module: "ESNext", moduleResolution: "Bundler",
    lib: ["ES2022", "DOM", "DOM.Iterable"], jsx: "react-jsx", outDir: "dist", rootDir: "src",
    strict: true, esModuleInterop: true, skipLibCheck: true, forceConsistentCasingInFileNames: true,
    resolveJsonModule: true, isolatedModules: true, noEmit: true, types: ["vite/client"]
  },
  include: ["src"]
}, null, 2));

w("frontends/assessment/05-mf-kms/vite.config.ts", `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// ALL /api traffic proxies to Gateway :4000 — never to the service directly.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5183,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:4000",
        changeOrigin: true
      }
    }
  },
  build: { outDir: "dist", sourcemap: false }
});
`);

w("frontends/assessment/05-mf-kms/.env.example", `VITE_API_BASE_URL=http://127.0.0.1:4000
`);

w("frontends/assessment/05-mf-kms/index.html", `<!doctype html>
<html lang="fa" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>سامانه مدیریت دانش</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`);

w("frontends/assessment/05-mf-kms/src/main.tsx", `import React from "react";
import ReactDOM from "react-dom/client";
import { CssBaseline, ThemeProvider, createTheme } from "@mui/material";
import "@fontsource/vazirmatn/400.css";
import "@fontsource/vazirmatn/700.css";
import App from "./App";

const theme = createTheme({
  direction: "rtl",
  typography: { fontFamily: "Vazirmatn, Tahoma, sans-serif" }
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

w("frontends/assessment/05-mf-kms/src/App.tsx", `import { Box, Typography } from "@mui/material";

export default function App() {
  return (
    <Box p={3}>
      <Typography variant="h4" component="h1">
        سامانه مدیریت دانش (KMS)
      </Typography>
      <Typography color="text.secondary" mt={1}>
        اسکلت میکروفرانت — فاز ۳الف
      </Typography>
    </Box>
  );
}
`);

w("frontends/assessment/05-mf-kms/src/vite-env.d.ts", `/// <reference types="vite/client" />
`);

for (const d of [
  "databases/assessment/05-kms/migration",
  "databases/assessment/05-kms/sso-parts",
  "databases/assessment/05-kms/flow-data",
  "databases/assessment/05-kms/seed",
  "specs/medu-apps/education/kms/runtime/entity-core-specs",
  "specs/medu-apps/education/kms/runtime/flow-specs",
  "specs/medu-apps/education/kms/runtime/form-specs",
  "specs/medu-apps/education/kms/runtime/presentation-specs",
  "docs/ai-delivery/kms/yellow-patches"
]) {
  mk(path.join(ROOT, d));
  w(`${d}/.gitkeep`, "");
}

w("docs/ai-delivery/kms/yellow-patches/workspace-patch.md", `# Yellow Zone — workspace wiring (do not apply in product PR)

Proposed separate \`platform/*\` patches:

1. Root \`package.json\` workspaces entries for \`services/assessment/05-kms\` and \`frontends/assessment/05-mf-kms\`
2. \`apps/gateway/src/config/services.ts\` — proxy \`/api/v1/kms\` → \`05-kms:3024\`
3. \`apps/shell\` — tile / frontendUrls for \`05-mf-kms\` on \`:5183\`
4. Apply \`databases/assessment/05-kms/sso-parts/*.sql\` on SSO/IAM DB

No Red Zone touch.
`);

// ─── schema ──────────────────────────────────────────────────────────────────
const schemaSql = `-- KMS product schema (Gate H: applied by provisioning, never by service startup)
CREATE SCHEMA IF NOT EXISTS kms;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$ BEGIN
  CREATE TYPE kms.knowledge_status AS ENUM (
    'DRAFT','PENDING_BRANCH','UNDER_REVIEW','RETURNED','RE_REVIEW','REJECTED',
    'PENDING_MERGE','MERGED','PUBLISHED','EXPIRING','REVIEWING','ARCHIVED','BLOCKED',
    'RETURN_DEADLINE_EXPIRED','AUTO_REJECTED','AUTO_BLOCKED_REPORTS','COMMERCIAL_PENDING'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS kms.knowledge_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  default_expiry_period TEXT,
  archive_policy TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS kms.knowledge_branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID REFERENCES kms.knowledge_branches(id),
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','proposed','rejected')),
  proposer_id UUID,
  decision_by UUID,
  decision_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS kms.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  national_id TEXT,
  full_name TEXT,
  organization_path TEXT,
  role_set JSONB NOT NULL DEFAULT '[]'::jsonb,
  hrm_employment_status TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS kms.knowledge (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  summary TEXT,
  body TEXT NOT NULL,
  type_id UUID REFERENCES kms.knowledge_types(id),
  area_id UUID,
  branch_id UUID REFERENCES kms.knowledge_branches(id),
  status kms.knowledge_status NOT NULL DEFAULT 'DRAFT',
  version INTEGER NOT NULL DEFAULT 1,
  expiry_date DATE,
  final_score NUMERIC,
  created_by UUID REFERENCES kms.users(id),
  organization_level TEXT,
  organ_path TEXT,
  is_commercial BOOLEAN NOT NULL DEFAULT FALSE,
  search_vector tsvector,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,
  archived_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS kms.attached_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  knowledge_id UUID REFERENCES kms.knowledge(id),
  storage_key TEXT NOT NULL,
  file_name TEXT,
  mime_type TEXT,
  purpose TEXT,
  uploaded_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS kms.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  knowledge_id UUID NOT NULL REFERENCES kms.knowledge(id),
  reviewer_id UUID NOT NULL REFERENCES kms.users(id),
  decision TEXT CHECK (decision IN ('approve','reject','return','propose_merge')),
  score NUMERIC,
  reason TEXT,
  decision_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kms.comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  knowledge_id UUID NOT NULL REFERENCES kms.knowledge(id),
  user_id UUID NOT NULL REFERENCES kms.users(id),
  body TEXT NOT NULL,
  attached_doc UUID REFERENCES kms.attached_files(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  reviewed_by UUID,
  reviewed_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS kms.rating_reasons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  score_range TEXT,
  reason_text TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS kms.user_ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  knowledge_id UUID NOT NULL REFERENCES kms.knowledge(id),
  user_id UUID NOT NULL REFERENCES kms.users(id),
  score NUMERIC NOT NULL,
  rating_reason_id UUID REFERENCES kms.rating_reasons(id),
  rated_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (knowledge_id, user_id)
);

CREATE TABLE IF NOT EXISTS kms.content_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  knowledge_id UUID NOT NULL REFERENCES kms.knowledge(id),
  reporter_id UUID NOT NULL REFERENCES kms.users(id),
  reason TEXT NOT NULL,
  decision TEXT CHECK (decision IN ('approve','reject')),
  decision_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kms.knowledge_merges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_knowledge_id UUID NOT NULL REFERENCES kms.knowledge(id),
  target_knowledge_id UUID NOT NULL REFERENCES kms.knowledge(id),
  decided_by UUID,
  decision_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kms.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  operation TEXT NOT NULL,
  old_value JSONB,
  new_value JSONB,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  trace_id TEXT
);

CREATE TABLE IF NOT EXISTS kms.system_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL,
  layer TEXT NOT NULL CHECK (layer IN ('L1','L2','L3','L4')),
  value JSONB NOT NULL,
  value_type TEXT,
  is_locked BOOLEAN NOT NULL DEFAULT FALSE,
  last_modified_by UUID,
  history JSONB NOT NULL DEFAULT '[]'::jsonb,
  organ_path TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (key, layer, organ_path)
);

CREATE TABLE IF NOT EXISTS kms.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES kms.users(id),
  knowledge_id UUID REFERENCES kms.knowledge(id),
  type TEXT NOT NULL,
  content TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'internal' CHECK (channel IN ('internal','messenger')),
  status TEXT NOT NULL DEFAULT 'pending',
  sent_date TIMESTAMPTZ,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kms.migration_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id TEXT NOT NULL,
  target_knowledge_id UUID REFERENCES kms.knowledge(id),
  status TEXT NOT NULL CHECK (status IN ('success','partial','failed')),
  error_reason TEXT,
  payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kms.incentive_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  knowledge_id UUID NOT NULL REFERENCES kms.knowledge(id),
  destination_system TEXT,
  payload JSONB,
  status TEXT NOT NULL DEFAULT 'pending',
  attempt_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kms.expert_workload_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expert_id UUID NOT NULL REFERENCES kms.users(id),
  area_id UUID,
  max_open_items INTEGER NOT NULL DEFAULT 10,
  current_open_items INTEGER NOT NULL DEFAULT 0,
  routing_priority INTEGER NOT NULL DEFAULT 100,
  UNIQUE (expert_id, area_id)
);

CREATE TABLE IF NOT EXISTS kms.correction_deadlines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  knowledge_id UUID NOT NULL REFERENCES kms.knowledge(id),
  return_count INTEGER NOT NULL DEFAULT 0,
  deadline_at TIMESTAMPTZ,
  reminder_sent_at TIMESTAMPTZ,
  auto_decision_status TEXT,
  UNIQUE (knowledge_id)
);

CREATE TABLE IF NOT EXISTS kms.report_escalations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  knowledge_id UUID NOT NULL REFERENCES kms.knowledge(id),
  open_report_count INTEGER NOT NULL DEFAULT 0,
  threshold INTEGER NOT NULL DEFAULT 3,
  sla_due_at TIMESTAMPTZ,
  auto_blocked_at TIMESTAMPTZ,
  UNIQUE (knowledge_id)
);

CREATE TABLE IF NOT EXISTS kms.comment_reactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  comment_id UUID NOT NULL REFERENCES kms.comments(id),
  user_id UUID NOT NULL REFERENCES kms.users(id),
  reaction_type TEXT NOT NULL CHECK (reaction_type IN ('like','dislike')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (comment_id, user_id)
);

CREATE TABLE IF NOT EXISTS kms.expert_training_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  file_id UUID REFERENCES kms.attached_files(id),
  area_id UUID,
  knowledge_type_id UUID REFERENCES kms.knowledge_types(id),
  role_scope TEXT,
  version TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','inactive','archived','soft_deleted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS kms.group_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  knowledge_id UUID NOT NULL REFERENCES kms.knowledge(id),
  participant_type TEXT NOT NULL CHECK (participant_type IN ('teacher','student')),
  inquiry_source TEXT,
  validation_status TEXT,
  confirmed_by UUID,
  national_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kms.feature_flags (
  key TEXT PRIMARY KEY,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kms.messenger_outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id UUID REFERENCES kms.notifications(id),
  channel TEXT NOT NULL DEFAULT 'bale',
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sent_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_knowledge_status ON kms.knowledge(status);
CREATE INDEX IF NOT EXISTS idx_knowledge_organ_path ON kms.knowledge(organ_path);
CREATE INDEX IF NOT EXISTS idx_knowledge_created_by ON kms.knowledge(created_by);
CREATE INDEX IF NOT EXISTS idx_knowledge_search_vector ON kms.knowledge USING GIN (search_vector);
CREATE INDEX IF NOT EXISTS idx_reviews_knowledge ON kms.reviews(knowledge_id);
CREATE INDEX IF NOT EXISTS idx_comments_knowledge ON kms.comments(knowledge_id);
CREATE INDEX IF NOT EXISTS idx_content_reports_knowledge ON kms.content_reports(knowledge_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON kms.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON kms.audit_logs(entity_type, entity_id);

CREATE OR REPLACE FUNCTION kms.knowledge_search_vector_update() RETURNS trigger AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('simple', coalesce(NEW.title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(NEW.summary, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(NEW.body, '')), 'C');
  RETURN NEW;
END
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_knowledge_search_vector ON kms.knowledge;
CREATE TRIGGER trg_knowledge_search_vector
BEFORE INSERT OR UPDATE OF title, summary, body ON kms.knowledge
FOR EACH ROW EXECUTE FUNCTION kms.knowledge_search_vector_update();

INSERT INTO kms.feature_flags (key, enabled) VALUES
  ('kms.org-levels.enabled', FALSE),
  ('kms.commercial.enabled', FALSE),
  ('kms.incentives.enabled', FALSE),
  ('kms.external-harvest.enabled', FALSE),
  ('kms.messenger.bale.enabled', FALSE)
ON CONFLICT (key) DO NOTHING;
`;

w("databases/assessment/05-kms/kms.schema.sql", schemaSql);

const ts = "20261202091500";
w(`databases/assessment/05-kms/migration/kms.initial.${ts}.sql`, `-- Idempotent initial migration mirroring kms.schema.sql
\\i ../kms.schema.sql
`);

// Better: embed full schema in migration without \\i (psql-specific). Duplicate content.
w(`databases/assessment/05-kms/migration/kms.initial.${ts}.sql`, `-- kms.initial.${ts}.sql — idempotent initial schema (Gate H provisioning only)
` + schemaSql);

// ─── IAM 01 ──────────────────────────────────────────────────────────────────
const sections = [
  ["kms.shell", "/kms", "پوسته سامانه مدیریت دانش", 10, [R.system_admin, R.knowledge_manager, R.kms_team_manager, R.kms_team_member, R.expert, R.author, R.reader]],
  ["kms.author.kartabl", "/kms#/author", "کارتابل ثبت‌کننده / ثبت دانش", 100, [R.author]],
  ["kms.expert.inbox", "/kms#/expert", "کارتابل داوری خبره", 200, [R.expert]],
  ["kms.branch.inbox", "/kms#/branches", "بررسی شاخه‌های پیشنهادی", 300, [R.kms_team_member, R.kms_team_manager]],
  ["kms.public.search", "/kms#/search", "جستجو و مشاهده دانش", 400, [R.reader, R.author, R.expert, R.knowledge_manager]],
  ["kms.settings", "/kms#/settings", "تنظیمات فرایندی L1–L4", 500, [R.system_admin, R.knowledge_manager]],
  ["kms.training", "/kms#/training", "اسناد آموزشی خبرگان", 600, [R.kms_team_manager, R.expert, R.knowledge_manager]],
  ["kms.manager.lifecycle", "/kms#/lifecycle", "چرخه عمر و کارتابل مدیر دانش", 700, [R.knowledge_manager, R.kms_team_manager]],
  ["kms.reports", "/kms#/reports", "گزارش‌های مدیریتی", 800, [R.system_admin, R.knowledge_manager, R.kms_team_manager]],
];

// User asked for 8-section menu — shell + 8 content? Or 8 including shell?
// "منوی ۸ بخشی" — use 8 content sections without counting shell separately, or 8 total.
// I'll use exactly 8 sections (no separate shell row in the 8):
const eightSections = sections.slice(1); // 8 items

let iamApp = `-- 01-iam-app.sql — register kms app + frontend_access_sections (8 menu sections)
INSERT INTO iam_apps (name, title, description, related_roles, created_at, updated_at)
VALUES (
  'kms',
  'سامانه مدیریت دانش',
  'بانک دانش سازمانی — ثبت، داوری، انتشار، مشارکت و چرخه عمر',
  '[
    "apps.kms.roles.system_admin",
    "apps.kms.roles.knowledge_manager",
    "apps.kms.roles.kms_team_manager",
    "apps.kms.roles.kms_team_member",
    "apps.kms.roles.expert",
    "apps.kms.roles.author",
    "apps.kms.roles.reader"
  ]'::jsonb,
  NOW(), NOW()
)
ON CONFLICT (name) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  related_roles = EXCLUDED.related_roles,
  updated_at = NOW();

`;

for (const [key, pathFull, label, sort, roles] of eightSections) {
  const rolesJson = JSON.stringify(roles.map((r) => r.replace(/@IR2O2$/, "@*")));
  iamApp += `INSERT INTO public.frontend_access_sections (
  frontend_slug, section_key, path_full, label, sort_order, allowed_roles
)
SELECT 'kms', '${key}', '${pathFull}', '${label}', ${sort}, '${rolesJson}'::jsonb
WHERE NOT EXISTS (
  SELECT 1 FROM public.frontend_access_sections
  WHERE frontend_slug = 'kms' AND section_key = '${key}'
);

`;
}
w("databases/assessment/05-kms/sso-parts/01-iam-app.sql", iamApp);

// ─── IAM 02 — roles + 66 api_access_rules ────────────────────────────────────
let iam2 = `-- 02-iam-roles-and-api-access.sql
-- 7 user roles @IR2O2 + flow_runtime_internal for /internal/* (not user-facing)
-- api_access_rules: exactly one INSERT per openapi operation (default-deny 403)

`;

const roleDefs = [
  ["apps.kms.roles.system_admin", "مدیر سیستم KMS"],
  ["apps.kms.roles.knowledge_manager", "مدیر دانش"],
  ["apps.kms.roles.kms_team_manager", "مدیر تیم مدیریت دانش ستاد"],
  ["apps.kms.roles.kms_team_member", "عضو تیم مدیریت دانش"],
  ["apps.kms.roles.expert", "خبره / داور"],
  ["apps.kms.roles.author", "ثبت‌کننده دانش"],
  ["apps.kms.roles.reader", "مخاطب دانش"],
  ["apps.kms.roles.flow_runtime_internal", "نقش سیستمی کال‌بک Flow Runtime (غیرقابل تخصیص به کاربر عادی)"],
];

for (const [name, title] of roleDefs) {
  iam2 += `INSERT INTO roles (name, title, description, created_at, updated_at)
SELECT '${name}', '${title}', '${title}', NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = '${name}');

`;
}

for (const op of ops) {
  const allowed = rolesFor(op.method, op.path);
  const rolesJson = JSON.stringify(allowed);
  // note: path kept with {param} placeholders to match openapi for validate-contracts coverage
  iam2 += `INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '${op.path}', '${op.method}', '${rolesJson}'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '${op.path}' AND method = '${op.method}'
);

`;
}

w("databases/assessment/05-kms/sso-parts/02-iam-roles-and-api-access.sql", iam2);

// ─── Specs ───────────────────────────────────────────────────────────────────
const forms = [
  { key: "kms.f01.submit.form.v1", name: "F01 — ثبت دانش", decisions: ["SAVE_DRAFT", "SUBMIT"], fields: [
    { id: "title", type: "text", label: "عنوان", required: true },
    { id: "summary", type: "textarea", label: "خلاصه" },
    { id: "body", type: "textarea", label: "متن دانش", required: true },
    { id: "type_id", type: "select", label: "نوع دانش", required: true },
    { id: "branch_id", type: "select", label: "شاخه" },
    { id: "is_group", type: "checkbox", label: "ثبت گروهی" }
  ]},
  { key: "kms.f02.branch.form.v1", name: "F02 — بررسی شاخه پیشنهادی", decisions: ["APPROVE_BRANCH", "REJECT_BRANCH"], fields: [
    { id: "proposed_name", type: "text", label: "شاخه پیشنهادی", readOnly: true },
    { id: "reason", type: "textarea", label: "توضیح" }
  ]},
  { key: "kms.f03.review.form.v1", name: "F03 — داوری دانش", decisions: ["APPROVE", "RETURN", "REJECT_FINAL", "PROPOSE_MERGE"], fields: [
    { id: "score", type: "number", label: "امتیاز", required: true },
    { id: "reason", type: "textarea", label: "علت", required: true },
    { id: "merge_target_id", type: "text", label: "دانش هدف ادغام" }
  ]},
  { key: "kms.f04.engage.form.v1", name: "F04 — مشاهده و امتیازدهی", decisions: ["SUBMIT_RATING", "SUBMIT_COMMENT", "REPORT_CONTENT"], fields: [
    { id: "score", type: "number", label: "امتیاز" },
    { id: "rating_reason_id", type: "select", label: "علت امتیاز (اختیاری)" },
    { id: "comment_body", type: "textarea", label: "نظر" },
    { id: "report_reason", type: "textarea", label: "گزارش محتوا" }
  ]},
  { key: "kms.f05.settings.form.v1", name: "F05 — تنظیمات فرایندی", decisions: ["SAVE", "LOCK", "ROLLBACK"], fields: [
    { id: "key", type: "text", label: "کلید پارامتر", required: true },
    { id: "layer", type: "select", label: "لایه", required: true },
    { id: "value", type: "textarea", label: "مقدار", required: true }
  ]},
  { key: "kms.f06.training.form.v1", name: "F06 — اسناد آموزشی خبرگان", decisions: ["ACTIVATE", "DEACTIVATE", "ARCHIVE", "SOFT_DELETE"], fields: [
    { id: "title", type: "text", label: "عنوان", required: true },
    { id: "file_id", type: "text", label: "شناسه فایل", required: true },
    { id: "area_id", type: "text", label: "حوزه" },
    { id: "version", type: "text", label: "نسخه" }
  ]},
  { key: "kms.f07.lifecycle.form.v1", name: "F07 — چرخه عمر و آرشیو", decisions: ["EXTEND", "ARCHIVE", "REPLACE"], fields: [
    { id: "new_expiry_date", type: "date", label: "تاریخ اعتبار جدید" },
    { id: "replacement_knowledge_id", type: "text", label: "دانش جایگزین" },
    { id: "reason", type: "textarea", label: "توضیح" }
  ]},
];

for (const f of forms) {
  const spec = {
    key: f.key,
    name: f.name,
    description: f.name,
    domain: "kms",
    version: 1,
    spec: {
      settings: { dir: "rtl" },
      sections: [{
        id: "main",
        title: f.name,
        columns: 2,
        fields: f.fields
      }],
      decisions: f.decisions
    }
  };
  w(`specs/medu-apps/education/kms/runtime/form-specs/${f.key}.json`, JSON.stringify(spec, null, 2));
}

function simpleFlow(key, name, formKey, role, decisions) {
  return {
    key,
    name,
    description: name,
    domain: "kms",
    version: 1,
    initialNode: "start",
    terminalNodes: ["end_ok", "end_cancel"],
    nodes: {
      start: { id: "start", type: "task.start", name: "شروع", next: "form_main" },
      form_main: {
        id: "form_main",
        type: "task.form",
        name: "فرم",
        formKey,
        assignedRole: role,
        decisions,
        next: { default: "send_cb", ...Object.fromEntries(decisions.map((d) => [d, d === "CANCEL" ? "end_cancel" : "send_cb"])) }
      },
      send_cb: {
        id: "send_cb",
        type: "task.send",
        name: "callback",
        config: {
          method: "POST",
          url: "/api/v1/kms/internal/flow/knowledge-submitted",
          headers: { "x-internal-secret": "${FLOW_RUNTIME_INTERNAL_SECRET}" }
        },
        next: "end_ok"
      },
      end_ok: { id: "end_ok", type: "task.end", name: "پایان موفق" },
      end_cancel: { id: "end_cancel", type: "task.end", name: "انصراف" }
    }
  };
}

const flows = [
  simpleFlow("kms.knowledge.submit-review.v1", "ثبت و داوری دانش ۱۷ حالته", "kms.f01.submit.form.v1", "apps.kms.roles.author@IR2O2", ["SAVE_DRAFT", "SUBMIT", "CANCEL"]),
  simpleFlow("kms.branch.review.v1", "بررسی شاخه پیشنهادی F02", "kms.f02.branch.form.v1", "apps.kms.roles.kms_team_member@IR2O2", ["APPROVE_BRANCH", "REJECT_BRANCH"]),
  {
    ...simpleFlow("kms.content.moderation.v1", "بررسی نظر و گزارش محتوا", "kms.f04.engage.form.v1", "apps.kms.roles.expert@IR2O2", ["SUBMIT_COMMENT", "REPORT_CONTENT"]),
    nodes: undefined
  },
];

// rewrite content moderation properly
const flowDefs = [
  {
    key: "kms.knowledge.submit-review.v1",
    name: "ثبت و داوری دانش (۱۷ حالته)",
    formKey: "kms.f01.submit.form.v1",
    role: "apps.kms.roles.author@IR2O2",
    decisions: ["SAVE_DRAFT", "SUBMIT"],
    callback: "/api/v1/kms/internal/flow/knowledge-submitted"
  },
  {
    key: "kms.branch.review.v1",
    name: "بررسی شاخه پیشنهادی F02",
    formKey: "kms.f02.branch.form.v1",
    role: "apps.kms.roles.kms_team_member@IR2O2",
    decisions: ["APPROVE_BRANCH", "REJECT_BRANCH"],
    callback: "/api/v1/kms/internal/flow/branch-decided"
  },
  {
    key: "kms.expert.review.v1",
    name: "داوری خبره F03",
    formKey: "kms.f03.review.form.v1",
    role: "apps.kms.roles.expert@IR2O2",
    decisions: ["APPROVE", "RETURN", "REJECT_FINAL", "PROPOSE_MERGE"],
    callback: "/api/v1/kms/internal/flow/review-decided"
  },
  {
    key: "kms.content.moderation.v1",
    name: "بررسی نظر و گزارش محتوای نامناسب",
    formKey: "kms.f04.engage.form.v1",
    role: "apps.kms.roles.expert@IR2O2",
    decisions: ["SUBMIT_COMMENT", "REPORT_CONTENT"],
    callback: "/api/v1/kms/internal/flow/content-report-decided"
  },
  {
    key: "kms.lifecycle.v1",
    name: "چرخه عمر دانش F07",
    formKey: "kms.f07.lifecycle.form.v1",
    role: "apps.kms.roles.knowledge_manager@IR2O2",
    decisions: ["EXTEND", "ARCHIVE", "REPLACE"],
    callback: "/api/v1/kms/internal/flow/lifecycle-transition"
  },
  {
    key: "kms.training-docs.v1",
    name: "اسناد آموزشی خبرگان F06",
    formKey: "kms.f06.training.form.v1",
    role: "apps.kms.roles.kms_team_manager@IR2O2",
    decisions: ["ACTIVATE", "DEACTIVATE", "ARCHIVE", "SOFT_DELETE"],
    callback: "/api/v1/kms/internal/flow/training-doc-status"
  },
];

for (const f of flowDefs) {
  const flow = {
    key: f.key,
    name: f.name,
    description: f.name,
    domain: "kms",
    version: 1,
    initialNode: "start",
    terminalNodes: ["end_ok"],
    nodes: {
      start: { id: "start", type: "task.start", name: "شروع", next: "form_main" },
      form_main: {
        id: "form_main",
        type: "task.form",
        name: f.name,
        formKey: f.formKey,
        assignedRole: f.role,
        decisions: f.decisions,
        next: "send_cb"
      },
      send_cb: {
        id: "send_cb",
        type: "task.send",
        name: "task.send callback",
        config: {
          method: "POST",
          url: f.callback,
          headers: { "x-internal-secret": "${FLOW_RUNTIME_INTERNAL_SECRET}" }
        },
        next: "end_ok"
      },
      end_ok: { id: "end_ok", type: "task.end", name: "پایان" }
    }
  };
  w(`specs/medu-apps/education/kms/runtime/flow-specs/${f.key}.json`, JSON.stringify(flow, null, 2));
}

// entity-core
const entityCore = {
  key: "kms.entity-core.v1",
  name: "KMS Entity Core",
  domain: "kms",
  version: 1,
  tables: {
    knowledge: { schema: "kms", table: "knowledge", pk: "id", statusField: "status" },
    knowledge_types: { schema: "kms", table: "knowledge_types", pk: "id" },
    knowledge_branches: { schema: "kms", table: "knowledge_branches", pk: "id" },
    users: { schema: "kms", table: "users", pk: "id" },
    reviews: { schema: "kms", table: "reviews", pk: "id" },
    comments: { schema: "kms", table: "comments", pk: "id" },
    user_ratings: { schema: "kms", table: "user_ratings", pk: "id" },
    content_reports: { schema: "kms", table: "content_reports", pk: "id" },
    knowledge_merges: { schema: "kms", table: "knowledge_merges", pk: "id" },
    audit_logs: { schema: "kms", table: "audit_logs", pk: "id" },
    system_settings: { schema: "kms", table: "system_settings", pk: "id" },
    notifications: { schema: "kms", table: "notifications", pk: "id" },
    migration_records: { schema: "kms", table: "migration_records", pk: "id" },
    incentive_submissions: { schema: "kms", table: "incentive_submissions", pk: "id" },
    expert_workload_policies: { schema: "kms", table: "expert_workload_policies", pk: "id" },
    correction_deadlines: { schema: "kms", table: "correction_deadlines", pk: "id" },
    report_escalations: { schema: "kms", table: "report_escalations", pk: "id" },
    rating_reasons: { schema: "kms", table: "rating_reasons", pk: "id" },
    comment_reactions: { schema: "kms", table: "comment_reactions", pk: "id" },
    expert_training_documents: { schema: "kms", table: "expert_training_documents", pk: "id" },
    group_participants: { schema: "kms", table: "group_participants", pk: "id" },
    attached_files: { schema: "kms", table: "attached_files", pk: "id" }
  }
};
w("specs/medu-apps/education/kms/runtime/entity-core-specs/kms.entity-core.v1.json", JSON.stringify(entityCore, null, 2));
w("specs/medu-apps/education/kms/runtime/entity-core-specs/kms.data-tables.v1.json", JSON.stringify({
  key: "kms.data-tables.v1",
  name: "KMS data tables",
  domain: "kms",
  version: 1,
  tables: Object.keys(entityCore.tables)
}, null, 2));

for (let i = 1; i <= 9; i++) {
  const id = String(i).padStart(2, "0");
  const pres = {
    key: `kms.rep-${id}.presentation.v1`,
    name: `REP-${id}`,
    description: `گزارش REP-${id}`,
    settings: { dir: "rtl" },
    slides: [
      {
        id: "main",
        name: `REP-${id}`,
        type: "section",
        content: [{ id: "title", type: "text", name: `REP-${id}` }]
      }
    ]
  };
  w(`specs/medu-apps/education/kms/runtime/presentation-specs/${pres.key}.json`, JSON.stringify(pres, null, 2));
}

const indexSpec = {
  version: 1,
  specFolder: "kms",
  runtimeRoot: "runtime",
  documentationRoot: "documentation",
  entityCore: {
    knowledge: { table: "kms.knowledge", description: "رکورد دانش با ماشین وضعیت ۱۷ حالته" },
    systemSettings: { table: "kms.system_settings", description: "تنظیمات ۴ لایه L1–L4" },
    migrationRecords: { table: "kms.migration_records", description: "آماده‌سازی مهاجرت D7" }
  },
  flows: flowDefs.map((f) => ({ key: f.key, path: `runtime/flow-specs/${f.key}.json` })),
  forms: forms.map((f) => ({ key: f.key, path: `runtime/form-specs/${f.key}.json` })),
  presentations: Array.from({ length: 9 }, (_, i) => {
    const id = String(i + 1).padStart(2, "0");
    return { key: `kms.rep-${id}.presentation.v1`, path: `runtime/presentation-specs/kms.rep-${id}.presentation.v1.json` };
  }),
  integrationContracts: [],
  flowVersions: Object.fromEntries(flowDefs.map((f) => [f.key, 1])),
  formVersions: Object.fromEntries(forms.map((f) => [f.key, 1]))
};
w("specs/medu-apps/education/kms/index.spec.json", JSON.stringify(indexSpec, null, 2));

// flow-data seed
const seedParts = [];
for (const f of flowDefs) {
  const flowJson = readFileSync(path.join(ROOT, `specs/medu-apps/education/kms/runtime/flow-specs/${f.key}.json`), "utf8");
  const formJson = readFileSync(path.join(ROOT, `specs/medu-apps/education/kms/runtime/form-specs/${f.formKey}.json`), "utf8");
  const tag = `kms_seed_${f.key.replace(/[^a-z0-9]/gi, "_")}`;
  const formTag = `kms_form_${f.formKey.replace(/[^a-z0-9]/gi, "_")}`;
  const formName = forms.find((x) => x.key === f.formKey).name;
  const formBody = JSON.stringify(JSON.parse(formJson).spec);
  seedParts.push(`
-- ${f.key}
UPDATE flow_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = '${f.key}' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM flow_specs
WHERE key = '${f.key}' AND version = 1
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), '${f.key}', 1, 'PUBLISHED',
  $${tag}_n$${f.name}$${tag}_n$,
  $${tag}_d$${f.name}$${tag}_d$,
  'kms',
  $${tag}_s$${flowJson}$${tag}_s$::jsonb,
  'seed:kms-phase3b', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

UPDATE form_specs SET status = 'ARCHIVED', updated_at = NOW()
WHERE key = '${f.formKey}' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM form_specs
WHERE key = '${f.formKey}' AND version = 1
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
VALUES (
  gen_random_uuid(), '${f.formKey}', 1, 'PUBLISHED',
  $${formTag}_n$${formName}$${formTag}_n$,
  $${formTag}_d$${formName}$${formTag}_d$,
  'kms',
  $${formTag}_s$${formBody}$${formTag}_s$::jsonb,
  'seed:kms-phase3b', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);
`);
}

w("databases/assessment/05-kms/flow-data/seed-workflow-kms.sql", `-- Seed KMS workflows into flow_orchestrator (status = PUBLISHED)
BEGIN;
${seedParts.join("\n")}
COMMIT;
`);

w("databases/assessment/05-kms/seed/010-feature-flags.sql", `-- already in schema; keep empty seed marker
SELECT 1;
`);

console.log("DONE. ops=", ops.length);
