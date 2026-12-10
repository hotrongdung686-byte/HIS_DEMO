import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  optimizeDeps: { force: true },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ["react", "react-dom"],
          antd: ["antd", "@ant-design/icons"],
          query: ["@tanstack/react-query"],
        },
      },
    },
  },
  server: {
    allowedHosts: [".trycloudflare.com"],
    proxy: {
      "/api": { target: "http://127.0.0.1:8090", changeOrigin: true },
      "/grafana": { target: "http://127.0.0.1:8090", changeOrigin: true },
      "/v3": { target: "http://127.0.0.1:8090" },
      "/swagger-ui": { target: "http://127.0.0.1:8090" },
    },
  },
});
