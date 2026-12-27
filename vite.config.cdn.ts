import { resolve } from 'node:path';
import { defineConfig } from 'vite';

/**
 * Self-contained browser CDN bundle (IIFE) exposing `window.SkyClock`
 * and automatically registering the `<sky-clock>` custom element.
 */
export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    sourcemap: true,
    minify: 'esbuild',
    cssCodeSplit: false,
    lib: {
      entry: resolve(__dirname, 'src/cdn.ts'),
      name: 'SkyClock',
      formats: ['iife'],
      fileName: () => 'skyclock.global.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
        banner:
          '/* skyclock (MIT) — includes bundled SunCalc (BSD-2-Clause) & d3-geo/topojson-client/world-atlas (ISC). See THIRD_PARTY_NOTICES.md */',
      },
    },
  },
});
