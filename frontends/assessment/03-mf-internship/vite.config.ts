import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';
import type { ClientRequest, IncomingMessage } from 'http';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** در dev: جایگزینی `_lsr` مرورگر با سشن fava (کوکی localhost معمولاً SSO است نه fava) */
function applyFavaDevSessionCookie(proxyReq: ClientRequest, req: IncomingMessage, favaLsr: string) {
  const raw = String(req.headers.cookie ?? '');
  const parts = raw
    .split(';')
    .map((s) => s.trim())
    .filter((p) => p && !p.startsWith('_lsr='));
  parts.push(`_lsr=${favaLsr}`);
  proxyReq.setHeader('cookie', parts.join('; '));
}

/** ریشهٔ monorepo — یک نمونهٔ react/react-dom برای کل اپ (جلوگیری از Invalid hook call) */
const repoRoot = path.resolve(__dirname, '../../..');
const reactDir = path.join(repoRoot, 'node_modules/react');
const reactDomDir = path.join(repoRoot, 'node_modules/react-dom');
const emotionReactDir = path.join(repoRoot, 'node_modules/@emotion/react');
const emotionStyledDir = path.join(repoRoot, 'node_modules/@emotion/styled');

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, '');
  const favaDevLsr = String(env.FAVA_DEV_LSR ?? '').trim();

  return {
    plugins: [react()],
    base: '/internship/',
    server: {
      port: 3022,
      strictPort: true,
      hmr: {
        protocol: 'ws',
        host: 'localhost',
        port: 3022,
        clientPort: 3022,
        path: '/internship/',
      },
      proxy: {
        '/api': { target: 'http://127.0.0.1:4000', changeOrigin: true },
        /** آپلود/حذف/دانلود fava — همان پروکسی پیش‌ثبت‌نام */
        '/core-api': {
          target: 'https://fava.edus.ir',
          changeOrigin: true,
          secure: true,
          cookieDomainRewrite: { 'fava.edus.ir': 'localhost' },
          configure: (proxy) => {
            if (!favaDevLsr) return;
            proxy.on('proxyReq', (proxyReq, req) => {
              applyFavaDevSessionCookie(proxyReq, req, favaDevLsr);
            });
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
        '@integrated-systems/shared-ui': path.resolve(__dirname, '../../../packages/shared-ui/src'),
        react: reactDir,
        'react-dom': reactDomDir,
        'react/jsx-runtime': path.join(reactDir, 'jsx-runtime.js'),
        'react/jsx-dev-runtime': path.join(reactDir, 'jsx-dev-runtime.js'),
        '@emotion/react': emotionReactDir,
        '@emotion/styled': emotionStyledDir,
      },
      dedupe: [
        'react',
        'react-dom',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'react-router',
        'react-router-dom',
        '@mui/material',
        '@emotion/react',
        '@emotion/styled',
      ],
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        '@mui/material',
        '@emotion/react',
        '@emotion/styled',
        'react-router-dom',
      ],
    },
  };
});
