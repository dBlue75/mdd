import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    host: '0.0.0.0',
    proxy: {
      '/api': {
        // Inside Docker, use the service name. Outside Docker (native dev), use localhost:5001
        target:      process.env.VITE_BACKEND_URL || 'http://ds-auth-backend:5000',
        changeOrigin: true,
      },
    },
  },
});
