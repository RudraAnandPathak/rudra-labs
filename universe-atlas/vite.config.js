import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Default build: code-split output in dist/ (the 3D engine and each feature view load on demand).
// `npm run build:single` (SINGLE=1) builds one self-contained index.html instead.
export default defineConfig({
  base: './',
  plugins: process.env.SINGLE ? [viteSingleFile()] : [],
  build: { chunkSizeWarningLimit: 800 },
});
