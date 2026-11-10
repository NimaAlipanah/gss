import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';
var __dirname = path.dirname(fileURLToPath(import.meta.url));
var repoRoot = path.resolve(__dirname, '../../..');
var reactDir = path.join(repoRoot, 'node_modules/react');
var reactDomDir = path.join(repoRoot, 'node_modules/react-dom');
export default defineConfig({
    plugins: [react()],
    base: '/lims/',
    server: {
        port: 3024,
        strictPort: true,
        hmr: {
            protocol: 'ws',
            host: 'localhost',
            port: 3024,
            clientPort: 3024,
            path: '/lims/',
        },
        proxy: {
            '/api': { target: 'http://127.0.0.1:4000', changeOrigin: true },
        },
    },
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src'),
            react: reactDir,
            'react-dom': reactDomDir,
            'react/jsx-runtime': path.join(reactDir, 'jsx-runtime.js'),
            'react/jsx-dev-runtime': path.join(reactDir, 'jsx-dev-runtime.js'),
        },
        dedupe: ['react', 'react-dom', 'react-router', 'react-router-dom'],
    },
    optimizeDeps: {
        include: ['react', 'react-dom', 'react-router-dom'],
    },
});
