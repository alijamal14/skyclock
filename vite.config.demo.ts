import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  root: resolve(__dirname, 'demo'),
  base: './',
  plugins: [
    {
      name: 'cf-no-rocket-loader',
      transformIndexHtml(html) {
        return html.replace(/<script type="module"/g, '<script data-cfasync="false" type="module"');
      },
    },
  ],
  build: {
    outDir: resolve(__dirname, 'demo-dist'),
    emptyOutDir: true,
    sourcemap: true,
  },
  server: {
    port: 4173,
    strictPort: true,
  },
});
