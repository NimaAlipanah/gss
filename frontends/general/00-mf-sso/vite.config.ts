import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import * as path from 'path'

export default defineConfig({
  plugins: [react()],
  base: '/login/',
  server: {
    host: '0.0.0.0',
    port: 5176,
    strictPort: true,
    proxy: {
      '/api': { target: 'http://127.0.0.1:4000', changeOrigin: true },
    },
  },
  optimizeDeps: {
    include: ['@mui/material', '@mui/material/TextField', '@emotion/react', '@emotion/styled'],
  },
  resolve: {
    dedupe: ['react', 'react-dom', '@mui/material', '@emotion/react', '@emotion/styled'],
    alias: {
      '@integrated-systems/shared-ui': path.resolve(__dirname, '../../../packages/shared-ui/src'),
    },
  },

});
