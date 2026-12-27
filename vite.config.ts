import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import dts from 'vite-plugin-dts';

export default defineConfig({
  plugins: [
    dts({
      include: ['src'],
      exclude: ['src/**/*.test.ts'],
      rollupTypes: false,
      insertTypesEntry: false,
    }),
  ],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
    minify: 'esbuild',
    cssCodeSplit: false,
    lib: {
      entry: {
        skyclock: resolve(__dirname, 'src/index.ts'),
        element: resolve(__dirname, 'src/element.ts'),
      },
      formats: ['es'],
      cssFileName: 'skyclock',
    },
    rollupOptions: {
      output: {
        chunkFileNames: 'chunks/[name]-[hash].js',
        banner:
          '/* skyclock (MIT) — includes bundled SunCalc (BSD-2-Clause) & d3-geo/topojson-client/world-atlas (ISC). See THIRD_PARTY_NOTICES.md */',
      },
    },
  },
});
