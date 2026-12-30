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

  const fixedTime = '2026-12-27T09:15:00+05:00';
  const fixedMs = Date.parse(fixedTime);
  await page.clock.setFixedTime(new Date(fixedTime));
  await page.goto(server.resolvedUrls.local[0]);
  await page.locator('#hero-clock .sc-btn').click();
  await panel.locator('[data-theme-mode=dynamic]').click();
  await capture('sky-light');
  await page.keyboard.press('Escape');

  await page.evaluate((nowMs) => {
    const pgClock = document.getElementById('playground-clock');
    const codes = [1, 2, 1, 0, 2, 3, 61, 61, 2, 1, 0, 0];
    const hourly = [...codes, ...codes].map((code, i) => ({
      time: Math.floor(nowMs / 3_600_000) * 3_600_000 + (i + 1) * 3_600_000,
      temperature: 22 + Math.round(Math.sin((i / 12) * Math.PI) * 5),
      code,
      rain: code >= 51 ? 65 : 10,
      precipitation: code >= 51 ? 1.2 : 0,
      uv: Math.max(0, 5 - Math.abs(i - 3)),
    }));
    const daily = [
      { date: '2026-12-27', min: 15, max: 27, code: 1 },
      { date: '2026-12-28', min: 14, max: 26, code: 0 },
      { date: '2026-12-29', min: 16, max: 27, code: 2 },
      { date: '2026-12-30', min: 15, max: 25, code: 61 },
      { date: '2026-12-31', min: 14, max: 24, code: 3 },
      { date: '2027-01-01', min: 13, max: 25, code: 1 },
      { date: '2027-01-02', min: 14, max: 26, code: 0 },
    ];
    pgClock.options = {
      variant: 'default',
      location: { name: 'Karachi', lat: 24.86, lng: 67.01, tz: 'Asia/Karachi' },
      calendar: true,
      planner: true,
      storagePrefix: null,
      manageDocument: false,
      weather: {
        lat: 24.86,
        lng: 67.01,
        updatedAt: nowMs,
        current: { temperature: 24, code: 1, apparent: 25, humidity: 48, wind: 14 },
        hourly,
        daily,
        attribution: 'Sample forecast',
      },
    };
    pgClock.open('calendar');
  }, fixedMs);
  await panel.locator('.sc-cal-grid').waitFor();
  await panel.locator('[data-cal-facts]').waitFor();
  await panel.locator('.sc-cal-forecast').waitFor();
  await panel.locator('.ts-control').waitFor();
  await capture('calendar');
  await panel.locator('[data-jump]').click();
  await capture('month-picker');
  await panel.locator('[data-jump]').click();
  await panel.locator('[data-sktab=weather]').click();
  await panel.locator('.sc-wx-card').waitFor();
  await panel.locator('.sc-wx-days').waitFor();
  await capture('weather');
  await panel.locator('[data-wx="2026-12-28"]').click();
  await capture('forecast-day');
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
