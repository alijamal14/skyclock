import { expect, test } from '@playwright/test';
import type { SkyClockElement } from '../../src/element';

test.use({ reducedMotion: 'reduce', timezoneId: 'Europe/London' });

test('the classic embed stays offline and glass selection labels remain legible', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', r => { if (r.url().includes('open-meteo.com')) requests.push(r.url()); });
  await page.goto('/');
  const panel = page.locator('.sc-popover:visible');
  await page.locator('#hero-clock .sc-btn').click();
  await expect(panel.getByRole('tab')).toHaveCount(4);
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

test('calendar navigation, enhanced fields and World search', async ({page})=>{
 await page.clock.setFixedTime(new Date('2027-01-31T12:00:00Z'));
 await page.setViewportSize({width:375,height:667});
 await page.goto('/');
 await page.locator('#playground-clock').evaluate(node=>{
   const el=node as SkyClockElement;
   el.options={planner:true,calendarFeeds:true,variant:'glass',storagePrefix:null,manageDocument:false,worldMap:false};
   el.open('calendar');
 });
 const panel=page.locator('.sc-popover:visible');
 await panel.locator('[data-jump]').click();
 await panel.locator('.sc-jump input').fill('2028');
 await panel.locator('[data-month="1"]').click();
 await expect(panel.locator('[data-cal-date="2028-02-29"]')).toHaveAttribute('aria-pressed','true');
 await panel.locator('[data-week]').click();
 await expect(panel.locator('[data-cal-date]')).toHaveCount(7);
 await panel.locator('.sc-view .ts-control').click();
 await panel.locator('.sc-view .ts-dropdown .option[data-value="persian"]').click();
 await expect(panel.locator('[data-cal-date] small')).toHaveCount(7);
 await panel.locator('[data-cal-date][aria-pressed=true]').focus();
 await panel.locator('.sc-cal-grid').evaluate(el=>{for(let i=0;i<5;i++)el.dispatchEvent(new WheelEvent('wheel',{deltaY:40,cancelable:true}))});
 await expect(panel.locator('[data-cal-date="2028-03-07"]')).toHaveAttribute('aria-pressed','true');
 await panel.locator('.sc-time-open').click();
 await panel.locator('.flatpickr-calendar.open .flatpickr-minute').fill('57');
 await panel.locator('.flatpickr-calendar.open .flatpickr-minute').press('Enter');
 await expect(panel.locator('[data-cal-time]')).toHaveValue(/:57$/);
 await panel.locator('.sc-cal-controls .ts-control').click();
 await page.keyboard.type('Karachi');
 await panel.locator('.sc-cal-controls .ts-dropdown .option').filter({hasText:'Karachi'}).first().click();
 await expect(panel.locator('[data-cal-zone]')).toHaveValue('Asia/Karachi');
 await panel.locator('[data-sktab=world]').click();
 const search=panel.locator('.sc-wc-search input');
 await search.fill('sa');
 await expect(panel.locator('.sc-wc-list')).toBeHidden();
 await search.press('ArrowUp');
 await expect(panel.locator('.sc-wc-sug [aria-selected=true]')).toBeInViewport();
 await search.press('Shift+Tab');
 await expect(panel.locator('.sc-wc-sug')).toBeHidden();
});

test('public feeds require confirmation and remain separate from local events',async({page})=>{
 const url='https://holidays.example/test.ics';
 let requests=0;
 await page.route(url,route=>{
   requests++;
   return route.fulfill({headers:{'access-control-allow-origin':'*'},contentType:'text/calendar',body:[
     'BEGIN:VCALENDAR','VERSION:2.0','BEGIN:VEVENT','UID:sample','SUMMARY:Sample holiday','DTSTART;VALUE=DATE:20270115','END:VEVENT','END:VCALENDAR'
   ].join('\r\n')});
 });
 await page.clock.setFixedTime(new Date('2027-01-15T09:00:00Z'));
 await page.goto('/');
 await page.locator('#hero-clock .sc-btn').click();
 const panel=page.locator('.sc-popover:visible');
 await panel.locator('[data-sktab=calendar]').click();
 const sources=panel.locator('[data-sources]');
 await sources.locator('summary').click();
 await sources.locator('input[type=url]').fill(url);
 expect(requests).toBe(0);
 await sources.locator('[data-src=subscribe]').click();
 await sources.locator('[role=status] button').click();
 await expect(sources).toContainText('Sample holiday');
 expect(requests).toBe(1);
 await sources.locator('summary').click();
 page.once('dialog',d=>d.accept());
 await sources.locator('[data-src=delete]').click();
 await expect(sources).not.toContainText('Sample holiday');
});
