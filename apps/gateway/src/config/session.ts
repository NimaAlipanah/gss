/**
 * پیکربندی express-session با Redis store.
 * باید با سرویس SSO یکسان باشد: SESSION_SECRET، SESSION_REDIS_URL، نام کوکی (_lsr)
 * تا Gateway بتواند session کاربر را از همان Redis بخواند.
 */
import session from 'express-session';
import RedisStore from 'connect-redis';
import Redis from 'ioredis';

function resolveSessionRedisUrl(): string {
  const url = String(process.env.SESSION_REDIS_URL ?? '').trim();
  if (url) return url;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('SESSION_REDIS_URL is required when NODE_ENV=production');
  }
  return 'redis://localhost:6379';
}

const REDIS_URL = resolveSessionRedisUrl();
const SESSION_SECRET = process.env.SESSION_SECRET || 'change-me-in-production';
if (process.env.NODE_ENV === 'production' && SESSION_SECRET === 'change-me-in-production') {
  throw new Error('SESSION_SECRET must be set when NODE_ENV=production');
}
const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 روز
const isProduction = process.env.NODE_ENV === 'production';

const redisClient = new Redis(REDIS_URL, {
  maxRetriesPerRequest: null,
});

redisClient.on('error', (err) => {
  console.error('Redis session store error:', err);
});

export const sessionStore = new RedisStore({
  client: redisClient,
  prefix: 'sess:',
});

export const SESSION_COOKIE_NAME = '_lsr';

export const sessionMiddleware = session({
  store: sessionStore,
  secret: SESSION_SECRET,
  name: SESSION_COOKIE_NAME,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    maxAge: SESSION_MAX_AGE_MS,
    path: '/',
  },
});

export { redisClient };
