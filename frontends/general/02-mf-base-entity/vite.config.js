import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
export default defineConfig({
    plugins: [react()],
    base: '/base-entity/',
    server: {
        port: 5182,
        proxy: {
            '/api': { target: 'http://127.0.0.1:4000', changeOrigin: true },
        },
    },
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src'),
            '@integrated-systems/shared-ui': path.resolve(__dirname, '../../../packages/shared-ui/src'),
        },
        dedupe: ['react', 'react-dom', '@mui/material', '@emotion/react', '@emotion/styled'],
    },
    optimizeDeps: {
        include: ['@mui/material', 'react', 'react-dom'],
    },
});
