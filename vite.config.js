import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  base: './',
  build: {
    chunkSizeWarningLimit: 750,
    rolldownOptions: {
      input: {
        index: resolve(import.meta.dirname, 'index.html'),
        models: resolve(import.meta.dirname, 'models.html'),
      },
    },
  },
});
