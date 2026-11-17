import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

const repoRoot = path.resolve(__dirname, "../../..");

export default defineConfig({
  plugins: [react()],
  base: "/legal-inquiry/",
  server: {
    port: 3024,
    strictPort: true,
    host: "127.0.0.1",
    proxy: {
      "/api": { target: "http://127.0.0.1:4000", changeOrigin: true },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname),
      "@lims/shared": path.resolve(repoRoot, "packages/lims-shared/src/index.ts"),
      "next/link": path.resolve(__dirname, "src/shims/link.tsx"),
      "next/navigation": path.resolve(__dirname, "src/shims/navigation.ts"),
      "@integrated-systems/shared-ui": path.resolve(repoRoot, "packages/shared-ui/src"),
      react: path.join(repoRoot, "node_modules/react"),
      "react-dom": path.join(repoRoot, "node_modules/react-dom"),
    },
    dedupe: ["react", "react-dom"],
  },
});
