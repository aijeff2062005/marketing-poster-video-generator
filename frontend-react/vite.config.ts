import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '..', ['API_PORT', 'PUBLIC_APP_URL']);
  const port = process.env.API_PORT || env.API_PORT || '8111';
  const base = process.env.PUBLIC_APP_URL || env.PUBLIC_APP_URL;
  const target = base || `http://127.0.0.1:${port}`;

  return {
    base: './',
    plugins: [react()],
    server: {
      port: 5173,
      proxy: {
        '/v1': {
          target,
          changeOrigin: true,
        },
        '/static': {
          target,
          changeOrigin: true,
        },
      },
    },
  };
});
