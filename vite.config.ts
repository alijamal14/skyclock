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
        locales: resolve(__dirname, 'src/i18n/locales/index.ts'),
        'locales/ur': resolve(__dirname, 'src/i18n/locales/ur.ts'),
        'locales/ar': resolve(__dirname, 'src/i18n/locales/ar.ts'),
        'locales/es': resolve(__dirname, 'src/i18n/locales/es.ts'),
        'locales/fr': resolve(__dirname, 'src/i18n/locales/fr.ts'),
        'locales/de': resolve(__dirname, 'src/i18n/locales/de.ts'),
        'locales/pt': resolve(__dirname, 'src/i18n/locales/pt.ts'),
        'locales/zh': resolve(__dirname, 'src/i18n/locales/zh.ts'),
        'locales/ja': resolve(__dirname, 'src/i18n/locales/ja.ts'),
        'locales/hi': resolve(__dirname, 'src/i18n/locales/hi.ts'),
        'locales/tr': resolve(__dirname, 'src/i18n/locales/tr.ts'),
        'locales/bn': resolve(__dirname, 'src/i18n/locales/bn.ts'),
      },
      formats: ['es'],
      cssFileName: 'skyclock',
    },
    rollupOptions: {
      output: {
        chunkFileNames: 'chunks/[name]-[hash].js',
        banner:
          '/* skyclock (MIT): includes bundled SunCalc (BSD-2-Clause) & d3-geo/topojson-client/world-atlas (ISC). See THIRD_PARTY_NOTICES.md */',
      },
    },
  },
});
