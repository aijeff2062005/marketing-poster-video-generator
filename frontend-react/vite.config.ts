import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '..', ['API_PORT', 'PUBLIC_APP_URL']);
  const port = process.env.API_PORT || env.API_PORT;
  const base = process.env.PUBLIC_APP_URL || env.PUBLIC_APP_URL;
  if (!base && !port) throw new Error('Set PUBLIC_APP_URL or API_PORT for Campaign');
  return {
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/v1': {
        target: base || `http://127.0.0.1:${port}`,
        changeOrigin: true,
      },
    },
  },
  };
});
