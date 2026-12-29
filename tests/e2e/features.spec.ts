import { expect, test } from '@playwright/test';
import type { SkyClockElement } from '../../src/element';

test.use({ reducedMotion: 'reduce', timezoneId: 'Europe/London' });

test('the classic embed stays offline and glass selection labels remain legible', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', r => { if (r.url().includes('open-meteo.com')) requests.push(r.url()); });
  await page.goto('/');
  const panel = page.locator('.sc-popover:visible');
  await page.locator('#hero-clock .sc-btn').click();
  await expect(panel.getByRole('tab')).toHaveCount(2);
  expect(await page.locator('#hero-scene').evaluate(n =>
    n.getAnimations({subtree: true}).filter(a => a.playState === 'running').length)).toBe(0);
  await page.keyboard.press('Escape');
  const readings = await page.evaluate(() => {
    const el = document.createElement('sky-clock') as SkyClockElement;
    document.body.appendChild(el);
    const ctx = document.createElement('canvas').getContext('2d')!;
    function light(css: string) {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = css;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      if (a !== 255) throw Error('The selected surface needs an opaque backing for predictable contrast');
      const linear = (v: number) => v <= 10 ? v / 3294.6 : ((v / 255 + .055) / 1.055) ** 2.4;
      return .05 + .2126 * linear(r!) + .7152 * linear(g!) + .0722 * linear(b!);
    }
    const rows = [];
    for (const tint of ['auto','clear','frost','obsidian','emerald','ocean','amethyst','amber','rose'] as const) {
      for (const defaultMode of ['light','dark'] as const) {
        el.options = { tint, variant: 'glass', defaultMode, manageDocument: false, storagePrefix: null };
        el.open('sky');
        const selected = document.querySelector('.sc-popover:not([hidden]) .sc-mode[aria-checked=true]')!;
        const fg = light(getComputedStyle(selected.querySelector('b')!).color);
        const bg = light(getComputedStyle(selected).backgroundColor);
        rows.push({ tint, defaultMode, ratio: Math.max(fg, bg) / Math.min(fg, bg) });
      }
    }
    el.remove();
    return rows;
  });
  for (const row of readings) expect(row.ratio, JSON.stringify(row)).toBeGreaterThanOrEqual(4.5);
  expect(requests).toEqual([]);
});

test('a selected Karachi date drives the sky and London meeting preview without moving the real clock', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-10T12:00:00Z'));
  await page.goto('/');
  await page.locator('#playground-clock').evaluate(node => {
    const el = node as SkyClockElement;
    el.options = {
      calendar: true, planner: false, weather: false, storagePrefix: null, manageDocument: false,
      defaultMode: 'dynamic', worldMap: false, defaultClockFormat: '24',
      location: { name: 'Karachi', lat: 24.86, lng: 67.01, tz: 'Asia/Karachi' },
    };
    el.open('calendar');
  });
  const panel = page.locator('.sc-popover:visible');
  const button = page.locator('#playground-clock .sc-btn');
  const current = await button.innerText();
  await expect(panel.locator('[data-cal-add]')).toHaveCount(0);
  await expect(panel.locator('[data-cal-zone]')).toHaveValue('Asia/Karachi');
  await expect(panel.locator('.sc-cal-grid')).toHaveCSS('display','grid');
  await panel.locator('[data-cal-date="2027-01-15"]').click();
  await panel.locator('[data-cal-time]').fill('09:00');
  await panel.locator('[data-cal-preview]').click();
  await expect(panel.locator('.sc-place-date')).toContainText('Jan 15');
  await expect(panel.locator('.sc-scrub input')).toHaveValue('540');
  await panel.locator('[data-sktab=world]').click();
  await expect(panel.locator('.sc-wm-shv')).toContainText('Jan 15');
  await expect(panel.locator('.sc-wc-here .sc-odo')).toHaveAttribute('data-v', /^0?4:00$/);
  await panel.locator('[data-wc-now]').click();
  await expect(panel.locator('.sc-wc-here .sc-odo')).toHaveAttribute('data-v', '12:00');
  expect(await button.innerText()).toBe(current);
});

test('weather consent gates requests and disabling clears the illustrated weather', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-15T04:00Z'));
  const calls: URL[] = [];
  await page.route('https://api.open-meteo.com/**', async route => {
    calls.push(new URL(route.request().url()));
    await route.fulfill({ json: {
      current: { temperature_2m: 21, weather_code: 61, time: Date.parse('2027-01-15T04:00Z') / 1000 },
      hourly: { time: [] }, daily: { time: [] }, utc_offset_seconds: 18000,
    } });
  });
  await page.goto('/');
  await page.locator('#playground-clock').evaluate(node => {
    const el = node as SkyClockElement;
    el.options = {
      calendar: false, planner: false, worldClock: false, weather: 'open-meteo', storagePrefix: null,
      location: { name: 'Karachi', lat: 24.86, lng: 67.01, tz: 'Asia/Karachi' },
    };
    el.open('weather');
  });
  const panel = page.locator('.sc-popover:visible');
  await expect(panel.getByRole('tab')).toHaveCount(2);
  await expect(panel.locator('.sc-wx-intro')).toContainText('Karachi');
  expect(calls).toHaveLength(0);
  await panel.locator('[data-wx=allow]').click();
  await expect(panel.locator('.sc-wx-card')).toContainText('21');
  expect(calls[0]!.searchParams.get('latitude')).toBe('24.9');
  await panel.locator('[data-sktab=sky]').click();
  await expect(panel.locator('.sc-stage')).toHaveAttribute('data-clouds','rain');
  await panel.locator('[data-sktab=weather]').click();
  await panel.locator('[data-wx=stop]').click();
  await expect(panel.locator('.sc-stage')).not.toHaveAttribute('data-clouds','rain');
  expect(calls).toHaveLength(1);
});
