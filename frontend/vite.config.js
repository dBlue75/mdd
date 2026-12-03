import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true, // lets Testing Library clean up between tests
    include: ['src/**/*.test.{js,jsx}'],
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
    // Vite refuses unknown Host headers. Allow the free Cloudflare quick-tunnel domain and the
    // ngrok static domain so a demo link works; any other public hostname must be added here.
    allowedHosts: ['.trycloudflare.com', 'constrict-huff-crease.ngrok-free.dev'],
    // File events do not cross from Windows into the Docker bind mount, so poll.
    watch: { usePolling: true, interval: 300 },
    proxy: {
      '/api': {
        // Inside Docker, use the service name. Outside Docker (native dev), use localhost:5001
        target:      process.env.VITE_BACKEND_URL || 'http://mdd-backend:5000',
        changeOrigin: true,
      },
    },
  },
});
