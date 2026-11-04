import 'dotenv/config'
import express from 'express';
import cors from 'cors';
import { initSequelize } from './db/sequelize.js';
import { query } from './db/index.js';

// Sequelize-based routes
import flowSpecsRouter from './routes/flowSpecs.routes.js';
import formSpecsRouter from './routes/formSpecs.routes.js';

// Legacy routes (raw SQL) - برای سازگاری با فرانت‌اند فعلی
import ruleSpecsRouter from './routes/ruleSpecs.js';
import taskSpecsRouter from './routes/taskSpecs.js';
import instancesRouter from './routes/instances.js';
import tasksRouter from './routes/tasks.js';
import domainsRouter from './routes/domains.routes.js';
import workspacesRouter from './routes/workspaces.routes.js';

import './models/index.js';

import {
  flowSpecRepository,
  formSpecRepository,
  ruleSpecRepository,
} from './repositories/index.js';
import { userFromGatewayHeaders } from './middleware/userFromGateway.js';
import { bootstrapWorkspaces } from './workspaces/bootstrap.js';
import { setDefaultWorkspaceId } from './workspaces/context.js';
import { resolveWorkspaceId } from './workspaces/resolveWorkspace.js';

const app = express();
const PORT = process.env.FLOW_ADMIN_PORT || 4022;
const API_PREFIX = '/api/v1/flow-admin';

app.use(cors());
app.use(express.json());

// Health check (بدون نیاز به کاربر)
app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'flow-admin' });
});

// کاربر از هدرهای Gateway (X-User-Id, X-User-Roles) — سرویس پارامتریک است
app.use(API_PREFIX, userFromGatewayHeaders);

// =============================================================================
// Admin/Studio Routes - مدیریت تعاریف فلو، فرم، قوانین و تسک
// =============================================================================
app.use(`${API_PREFIX}/domains`, domainsRouter);
app.use(`${API_PREFIX}/workspaces`, workspacesRouter);
app.use(`${API_PREFIX}/flow-specs`, flowSpecsRouter);
app.use(`${API_PREFIX}/form-specs`, formSpecsRouter);
app.use(`${API_PREFIX}/rule-specs`, ruleSpecsRouter);
app.use(`${API_PREFIX}/task-specs`, taskSpecsRouter);

// Instance and Task management for admin view
app.use(`${API_PREFIX}/instances`, instancesRouter);
app.use(`${API_PREFIX}/tasks`, tasksRouter);

// Dashboard stats
app.get(`${API_PREFIX}/stats`, async (_req, res) => {

  try {
    const workspaceId = resolveWorkspaceId(_req);
    const [flowsRaw, formsRaw, rulesRaw, instancesRaw, taskInstancesRaw] = await Promise.all([
      flowSpecRepository.countByStatus(undefined, workspaceId),
      formSpecRepository.countByStatus(undefined, workspaceId),
      ruleSpecRepository.countByStatus(workspaceId),
      query<{ status: string; count: string }>(
        `SELECT fi.status, COUNT(*)::text AS count
         FROM flow_instances fi
         JOIN flow_specs fs ON fi.flow_key = fs.key AND fi.flow_version = fs.version
         WHERE fs.workspace_id = $1
         GROUP BY fi.status`,
        [workspaceId]
      ).then((r) => r.rows),
      query<{ status: string; count: string }>(
        `SELECT ti.status, COUNT(*)::text AS count
         FROM task_instances ti
         JOIN flow_instances fi ON ti.instance_id = fi.id
         JOIN flow_specs fs ON fi.flow_key = fs.key AND fi.flow_version = fs.version
         WHERE fs.workspace_id = $1
         GROUP BY ti.status`,
        [workspaceId]
      ).then((r) => r.rows),
    ]);

    // Map count to total for frontend compatibility
    const mapToTotal = (arr: { status: string; count: string | number }[]) =>
      arr.map(item => ({ status: item.status, total: String(item.count) }));

    res.json({
      flows: mapToTotal(flowsRaw),
      forms: mapToTotal(formsRaw),
      rules: mapToTotal(rulesRaw),
      tasks: mapToTotal(taskInstancesRaw), // Use taskInstances for tasks stat
      instances: mapToTotal(instancesRaw),
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ error: 'خطا در دریافت آمار' });
  }
});

async function startServer() {
  try {
    await initSequelize();
    const defaultWorkspaceId = await bootstrapWorkspaces();
    setDefaultWorkspaceId(defaultWorkspaceId);
    
    app.listen(PORT, () => {
      console.log(`🚀 Flow Admin Service is running on http://localhost:${PORT}`);
      console.log(`   Routes: /workspaces, /domains, /flow-specs, /form-specs, /rule-specs, /task-specs, /instances, /tasks, /stats`);
    });
  } catch (error) {
    console.error('Failed to initialize database:', error);
    process.exit(1);
  }
}

startServer();
