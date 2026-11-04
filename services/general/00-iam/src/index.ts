/**
 * نقطهٔ ورود سرویس IAM.
 * APIها: /api/v1/iam/rules, /api/v1/iam/roles
 * دیتا در دیتابیس SSO ذخیره می‌شود؛ احراز هویت و کنترل دسترسی از طریق Gateway اعمال می‌شود.
 */
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { sequelize } from './config/database';
import apiRouter from './routes';

const app = express();
const PORT = Number(process.env.PORT) || 3003;
const API_PREFIX = '/api/v1/iam';

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

app.get('/health', async (_req, res) => {
  try {
    await sequelize.authenticate();
    res.json({ status: 'ok', service: 'iam', db: 'connected' });
  } catch (err) {
    res.status(503).json({ status: 'error', service: 'iam', db: 'disconnected' });
  }
});

app.use(API_PREFIX, apiRouter);

async function start() {
  await sequelize.authenticate();
  app.listen(PORT, () => {
    console.log(`IAM service listening on http://localhost:${PORT}`);
    console.log(`  Health: http://localhost:${PORT}/health`);
    console.log(`  API:    http://localhost:${PORT}${API_PREFIX}/rules, ${API_PREFIX}/roles`);
  });
}

start().catch((err) => {
  console.error('Startup error:', err);
  process.exit(1);
});
