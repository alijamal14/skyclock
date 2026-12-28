import { chromium } from '@playwright/test';
import { preview } from 'vite';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const directory = resolve('docs/screenshots');
const server = await preview({
  configFile: 'vite.config.demo.ts',
  preview: { host: '127.0.0.1', port: 4297, strictPort: false },
});
let browser;
try {
  browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
    timezoneId: 'Asia/Karachi',
    locale: 'en-US',
    reducedMotion: 'reduce',
    colorScheme: 'light',
  });
  const panel = page.locator('.sc-popover:visible');
  const screenshots = new Map();
  const capture = async name => {
    screenshots.set(name, await panel.screenshot({ animations: 'disabled' }));
  };

  await page.clock.setFixedTime(new Date('2026-12-27T09:15:00+05:00'));
  await page.goto(server.resolvedUrls.local[0]);
  await page.locator('#hero-clock .sc-btn').click();
  await panel.locator('[data-theme-mode=dynamic]').click();
  await capture('sky-light');
  await page.keyboard.press('Escape');

  await page.clock.setFixedTime(new Date('2026-12-27T23:15:00+05:00'));
  await page.reload();
  await page.locator('#hero-clock .sc-btn').click();
  await capture('sky-dark');
  await panel.locator('[data-sktab=world]').click();
  await panel.locator('.sc-wm-svg').waitFor();
  await capture('world-map');
  await page.keyboard.press('Escape');
  await page.locator('#demo-glass .sc-btn').click();
  await panel.locator('[data-sktab=sky]').click();
  await capture('sky-glass');

  await mkdir(directory, { recursive: true });
  for (const [name, image] of screenshots) {
    await writeFile(resolve(directory, name + '.png'), image);
  }
} finally {
  await browser?.close();
  server.httpServer.close();
}
