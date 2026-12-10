import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api/rfq-meta': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        rewrite: () => '/api/v1/public/rfq-meta',
      },
      '/api/submit-rfq': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        rewrite: () => '/api/v1/public/leads/website',
      },
      '/api/send-sample-email': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        rewrite: () => '/api/v1/public/send-sample-email',
      },
    },
  },
});
