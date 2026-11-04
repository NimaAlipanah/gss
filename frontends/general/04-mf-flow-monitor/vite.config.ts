import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  base: '/flow-monitor/',
  server: {
    port: 3023,
    proxy: {
      '/api': { target: 'http://127.0.0.1:4000', changeOrigin: true },
    },
  },
  resolve: {
    alias: {
      '@medu/shared-ui': path.resolve(__dirname, '../../../packages/shared-ui-ii/src'),
    },
    dedupe: ['react', 'react-dom', '@mui/material', '@emotion/react', '@emotion/styled'],
  },
});
