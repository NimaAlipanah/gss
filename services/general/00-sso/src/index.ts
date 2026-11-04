/**
 * نقطهٔ ورود سرویس SSO.
 * APIها: /api/v1/sso/login, /refresh, /logout, /me, /auth-config
 */
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { ssoSequelize, baseEntitySequelize } from './config/database';
import { sessionMiddleware } from './config/session';
import models from './models';
import apiRouter from './routes';

const app = express();
const PORT = Number(process.env.PORT) || 3002;
const API_PREFIX = '/api/v1/sso';

/** پشت nginx/Gateway: req.secure از X-Forwarded-Proto — وگرنه در production کوکی _lsr (Secure) روی /start ست نمی‌شود. */
app.set('trust proxy', 1);

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(cookieParser());
app.use(sessionMiddleware);

app.get('/health', async (_req, res) => {
  try {
    await ssoSequelize.authenticate();
    await baseEntitySequelize.authenticate();
    res.json({ status: 'ok', service: 'sso', db: 'connected' });
  } catch (err) {
    res.status(503).json({ status: 'error', service: 'sso', db: 'disconnected' });
  }
});

app.use(API_PREFIX, apiRouter);

async function start() {
  await ssoSequelize.authenticate();
  await baseEntitySequelize.authenticate();
  void models;
  app.listen(PORT, () => {
    console.log(`SSO service listening on http://localhost:${PORT}`);
    console.log(`  Health: http://localhost:${PORT}/health`);
    console.log(`  API:    http://localhost:${PORT}${API_PREFIX}/...`);
  });
}

start().catch((err) => {
  console.error('Startup error:', err);
  process.exit(1);
});
