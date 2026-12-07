import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  build: { target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 900 },
  // In development, forward the answer API to a local `wrangler pages dev` instance if one is running.
  server: { proxy: { '/api': 'http://127.0.0.1:8788' } },
});
