import { defineConfig } from 'vite';

import { classroomPlugin } from './scripts/local-api.mjs';

export default defineConfig({
  base: './',
  plugins: [classroomPlugin()],
  build: {
    outDir: '.build/client',
    target: 'es2020',
    assetsInlineLimit: () => true,
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
