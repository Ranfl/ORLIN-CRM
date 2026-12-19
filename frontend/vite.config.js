import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const apiProxy = {
  '/api': {
    target: 'http://localhost:3000',
    // Preserve the browser's Host/Origin; backend origin checks remain authoritative.
    changeOrigin: false,
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, host: 'localhost', strictPort: true, proxy: apiProxy },
  preview: { port: 5173, host: 'localhost', strictPort: true, proxy: apiProxy },
});
