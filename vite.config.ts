import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

function copyPreloadPlugin(): Plugin {
  return {
    name: 'copy-utools-preload',
    closeBundle() {
      const src = resolve(__dirname, 'bridge/preload.js');
      const outDir = resolve(__dirname, 'dist');
      const dest = resolve(outDir, 'preload.js');
      if (!existsSync(outDir)) {
        mkdirSync(outDir, { recursive: true });
      }
      copyFileSync(src, dest);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), copyPreloadPlugin()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    target: 'es2022',
  },
});
