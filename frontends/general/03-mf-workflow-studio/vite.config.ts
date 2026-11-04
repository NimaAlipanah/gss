import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

/**
 * پیش‌فرض پیشوند URL استاتیک (قبل از اورراید env).
 * فقط اینجا نگه دارید — اپ از `import.meta.env.BASE_URL` (خروجی همان `base` در بیلد) استفاده می‌کند.
 */
const WORKFLOW_PUBLIC_BASE = {
  /** `npm run dev` — مثال: http://localhost:3020/workflow/ */
  development: '/workflow/',
  /** `vite build` — باید با مسیر nginx یکی باشد */
  production: '/_workflow/',
} as const;

/** یکسان با آخرین کاراکتر `/` که Vite برای `base` انتظار دارد. */
function normalizePublicBase(raw: string): string {
  const s = raw.trim();
  if (!s) return '/';
  const withSlash = s.startsWith('/') ? s : `/${s}`;
  return withSlash.endsWith('/') ? withSlash : `${withSlash}/`;
}

/**
 * مقدار نهایی `base`: اولویت با `VITE_WORKFLOW_PUBLIC_BASE` در فایل env همان mode،
 * وگرنه از `WORKFLOW_PUBLIC_BASE` بالا.
 */
function resolveWorkflowPublicBase(command: 'build' | 'serve', mode: string): string {
  const env = loadEnv(mode, path.resolve(__dirname), '');
  const fallback =
    command === 'build' ? WORKFLOW_PUBLIC_BASE.production : WORKFLOW_PUBLIC_BASE.development;
  const fromEnv = (env.VITE_WORKFLOW_PUBLIC_BASE || '').trim();
  return normalizePublicBase(fromEnv || fallback);
}

/** در dev، درخواست بدون اسلش انتهایی را به همان base با اسلش برمی‌گرداند. */
function workflowTrailingSlashRedirect(publicBase: string): Plugin {
  const root = publicBase.replace(/\/$/, '');
  return {
    name: 'workflow-trailing-slash-redirect',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathOnly = req.url?.split('?')[0] ?? '';
        if (root && pathOnly === root) {
          res.statusCode = 302;
          res.setHeader('Location', publicBase);
          res.end();
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig(({ command, mode }) => {
  const base = resolveWorkflowPublicBase(command, mode);

  return {
    plugins: [react(), workflowTrailingSlashRedirect(base)],
    base,
    server: {
      port: 3020,
      open: base,
      proxy: {
        '/api': { target: 'http://127.0.0.1:4000', changeOrigin: true },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
        '@medu/shared-ui': path.resolve(__dirname, '../../../packages/shared-ui-ii/src'),
      },
      dedupe: ['react', 'react-dom', '@mui/material', '@emotion/react', '@emotion/styled'],
    },
    optimizeDeps: {
      include: ['@mui/material', 'react', 'react-dom'],
    },
  };
});
