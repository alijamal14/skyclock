import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { ALL_LOCALES } from './src/i18n/locales';

/**
 * Self-contained browser CDN bundle (IIFE) exposing `window.SkyClock`
 * and automatically registering the `<sky-clock>` custom element.
 */
export default defineConfig({
  plugins: [{
    name: 'standalone-language-packs',
    generateBundle() {
      for (const pack of ALL_LOCALES) {
        if (pack.code === 'en') continue;
        this.emitFile({
          type: 'asset',
          fileName: `locales/${pack.code}.global.js`,
          source: `/* SkyClock · Unicode CLDR. See THIRD_PARTY_NOTICES.md */\nwindow.SkyClock.registerLocale(${JSON.stringify(pack)});\n`,
        });
      }
    },
  }],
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
          '/* skyclock (MIT): includes bundled SunCalc (BSD-2-Clause) & d3-geo/topojson-client/world-atlas (ISC). See THIRD_PARTY_NOTICES.md */',
      },
    },
  },
});
