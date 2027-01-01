import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One self-contained HTML file: double-click dist/index.html and play.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [viteSingleFile()],
  // `--mode prototype` builds the practice yard on its own, leaving dist/ alone.
  build: { chunkSizeWarningLimit: 5500, outDir: mode === 'prototype' ? 'dist-prototype' : 'dist' },
}));
