import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const apiProxy = {
  "/api": {
    target: "http://localhost:3000",
    changeOrigin: false,
  },
};

const allowedHosts = ["paving-obtain-bouncy.ngrok-free.dev"];

export default defineConfig({
  plugins: [react(), tailwindcss()],

  server: {
    port: 5173,
    host: "localhost",
    strictPort: true,
    allowedHosts,
    proxy: apiProxy,
  },

  preview: {
    port: 5173,
    host: "localhost",
    strictPort: true,
    allowedHosts,
    proxy: apiProxy,
  },
});
