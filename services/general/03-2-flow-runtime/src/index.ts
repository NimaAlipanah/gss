import 'dotenv/config'
import express from 'express';
import cors from 'cors';
import { initSequelize } from './db/sequelize.js';
import { initDB } from './db/index.js';

// Sequelize-based routes
import businessRouter from './routes/business.routes.js';
import internalFlowRouter from './routes/internal-flow.routes.js';

// Legacy routes (raw SQL) - برای بیزینس exam-centers
import examCentersRouter from './routes/exam-centers.js';

// API سازگار با flow-orchestrator (برای مهاجرت exam-centers)
import legacyApiRouter from './routes/legacy-api.routes.js';

import { userFromGatewayHeaders } from './middleware/userFromGateway.js';
import './models/index.js';

const app = express();
const PORT = process.env.FLOW_RUNTIME_PORT || 4021;
const API_PREFIX = '/api/v1/flow-runtime';
const LEGACY_FLOW_API_ENABLED = String(process.env.LEGACY_FLOW_API_ENABLED || 'true').trim().toLowerCase() !== 'false';
app.use(cors());
app.use(express.json());

// Health check (بدون نیاز به کاربر)
app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'flow-runtime' });
});

/** فقط با X-Internal-Secret — قبل از middleware کاربر */
app.use(`${API_PREFIX}/internal-flow`, internalFlowRouter);

// کاربر از هدرهای Gateway (X-User-Id, X-User-Roles) — سرویس پارامتریک است
app.use(API_PREFIX, userFromGatewayHeaders);

// =============================================================================
// Business/Runtime Routes - API های عمومی برای همه بیزینس‌ها
// =============================================================================
app.use(`${API_PREFIX}/business`, businessRouter);

// =============================================================================
// Exam Centers Routes - API های مخصوص بیزینس exam-centers
// =============================================================================
app.use(`${API_PREFIX}/exam-centers`, examCentersRouter);

// =============================================================================
// Legacy API - سازگار با flow-orchestrator (exam-centers تا مهاجرت کامل)
// =============================================================================
if (LEGACY_FLOW_API_ENABLED) {
  app.use(`${API_PREFIX}/api`, legacyApiRouter);
}

async function startServer() {
  try {
    await initSequelize();
    await initDB();

    app.listen(PORT, () => {
      console.log(`🚀 Flow Runtime Service is running on http://localhost:${PORT}`);
      console.log(`   Routes: /business/forms, /business/flows, /business/instances, /business/tasks`);
      console.log(`   Business: /exam-centers/*`);
      console.log(
        `   Legacy compatibility API: ${LEGACY_FLOW_API_ENABLED ? 'enabled at /api (deprecated)' : 'disabled'}`,
      );
    });
  } catch (error) {
    console.error('Failed to initialize database:', error);
    process.exit(1);
  }
}

startServer();
