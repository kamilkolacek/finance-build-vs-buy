import { defineConfig } from 'vite';

// Relative base so the built site works from any static host or a GitHub Pages subpath.
export default defineConfig({
  base: './',
  build: { outDir: 'dist', sourcemap: true },
});
