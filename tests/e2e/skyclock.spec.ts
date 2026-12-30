import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

test.describe('SkyClock interactive playground E2E', () => {
  test('renders trigger, hover tooltip, Sky & theme scrubber, World Map, and Liquid Glass with zero console errors', async ({
    page,
  }) => {
    const errors: string[] = [];
    const failedResponses: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('response', (res) => {
      if (res.status() >= 400) failedResponses.push(`${res.status()} ${res.url()}`);
    });

    await page.addInitScript(() => {
      (window as unknown as { __cls: number }).__cls = 0;
      if (typeof PerformanceObserver !== 'undefined') {
        try {
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries() as Array<
              PerformanceEntry & { value?: number; hadRecentInput?: boolean }
            >) {
              if (!entry.hadRecentInput) {
                (window as unknown as { __cls: number }).__cls += entry.value || 0;
              }
            }
          }).observe({ type: 'layout-shift', buffered: true });
        } catch {
          /* ignore unsupported entry type */
        }
      }
    });

    await page.goto('/');

    const heroBtn = page.locator('#hero-clock .sc-btn');
    await expect(heroBtn).toBeVisible();
    await expect(heroBtn.locator('.sc-sky-svg')).toBeVisible();

    // Verify zero layout shift, valid heading order, and WCAG 2.5.3 trigger naming
    const audit = await page.evaluate(() => {
      const headings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) =>
        Number(h.tagName.slice(1)),
      );
      let skippedHeading = false;
      for (let i = 1; i < headings.length; i++) {
        if (headings[i]! - headings[i - 1]! > 1) skippedHeading = true;
      }
      const btn = document.querySelector<HTMLButtonElement>('#hero-clock .sc-btn')!;
      const hm = btn.querySelector<HTMLElement>('.sc-hm')!;
      return {
        cls: (window as unknown as { __cls: number }).__cls,
        skippedHeading,
        hasAriaLabel: btn.hasAttribute('aria-label'),
        hmInnerText: hm.innerText,
        btnText: btn.textContent?.trim() || '',
      };
    });
    expect(audit.cls).toBe(0);
    expect(audit.skippedHeading).toBe(false);
    expect(audit.hasAriaLabel).toBe(false);
    expect(audit.hmInnerText).toMatch(/^\d{1,2}:\d{2}$/);
    expect(audit.btnText).toContain(audit.hmInnerText);

    // Hover tooltip card appears with local time & pinned world clocks
    await heroBtn.hover();
    const hoverCard = page.locator('.sc-hover:not([hidden])');
    await expect(hoverCard).toBeVisible({ timeout: 3000 });
    await expect(hoverCard.locator('.sc-h-row')).toHaveCount(3);

    // Click to open Sky & theme popover
    await heroBtn.click();
    const pop = page.locator('.sc-popover:not([hidden])');
    await expect(pop).toBeVisible();
    await expect(pop.locator('.sc-stage .sc-sky-svg')).toBeVisible();

    // Switch to Light theme explicitly and capture Light Sky screenshot
    await pop.locator('[data-theme-mode="light"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    // Scrub to golden hour (17:30) and verify Preview chip + Back to now
    if (await pop.locator('.sc-more').isHidden()) await pop.locator('.sc-disclose').click();
    const scrubber = pop.locator('.sc-scrub input[type="range"]');
    await scrubber.fill('1050');
    await scrubber.dispatchEvent('input');
    await expect(pop.locator('.sc-prev')).toBeVisible();
    await expect(pop.locator('[data-sky-now]')).toBeVisible();

    const SHOTS_DIR = test.info().outputPath("screenshots");
    mkdirSync(SHOTS_DIR, { recursive: true });
    await pop.screenshot({ path: resolve(SHOTS_DIR, 'sky-light.png'), animations: 'disabled' });

    // Back to now resets preview chip
    await pop.locator('[data-sky-now]').click();
    await expect(pop.locator('.sc-prev')).toBeHidden();

    // Switch to Dark theme, scrub to bright midday (12:30), and capture Dark Sky screenshot
    await pop.locator('[data-theme-mode="dark"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await expect(page.locator('#demo-glass .sc-root')).toHaveAttribute('data-sc-theme', 'dark');
    await expect(page.locator('#playground-clock .sc-root')).toHaveAttribute('data-sc-theme', 'dark');
    await scrubber.fill('750');
    await scrubber.dispatchEvent('input');
    await pop.screenshot({ path: resolve(SHOTS_DIR, 'sky-dark.png'), animations: 'disabled' });

    // Switch to World Clock tab (lazy-loads Natural Earth SVG map)
    await pop.locator('[data-sktab="world"]').click();
    const mapSvg = pop.locator('.sc-wm-svg');
    await expect(mapSvg).toBeVisible({ timeout: 5000 });
    await expect(pop.locator('.sc-wc-row')).toHaveCount(4); // Here + 3 default cities

    // Shift time by +4 hours and verify label + Back to now button
    const shiftSlider = pop.locator('.sc-wm-shift input[type="range"]');
    await shiftSlider.fill('240');
    await shiftSlider.dispatchEvent('input');
    await expect(pop.locator('.sc-wm-shv')).toContainText(/(\+4h|Preview)/);
    await expect(pop.locator('[data-wc-now]')).toBeVisible();

    // Capture World Map screenshot
    await pop.screenshot({ path: resolve(SHOTS_DIR, 'world-map.png'), animations: 'disabled' });

    // Reset shift and add a city via search
    await pop.locator('[data-wc-now]').click();
    const search = pop.locator('.sc-wc-search input');
    await search.fill('Paris');
    const firstSuggestion = pop.locator('.sc-wc-sug li').first();
    await expect(firstSuggestion).toContainText('Paris');
    await firstSuggestion.click();
    await expect(pop.locator('.sc-wc-row')).toHaveCount(5);

    // Close hero popover via Escape
    await page.keyboard.press('Escape');
    await expect(pop).toBeHidden();

    // Open Liquid Glass variant, scrub to starry night (22:00), and capture screenshot
    const glassBtn = page.locator('#demo-glass .sc-btn');
    await glassBtn.scrollIntoViewIfNeeded();
    await glassBtn.click();
    const glassPop = page.locator('.sc-popover.sc-glass:not([hidden])');
    await expect(glassPop).toBeVisible();
    await glassPop.locator('[data-sktab="sky"]').click();
    if (await glassPop.locator('.sc-more').isHidden()) await glassPop.locator('.sc-disclose').click();
    const glassScrubber = glassPop.locator('.sc-scrub input[type="range"]');
    await glassScrubber.fill('1320');
    await glassScrubber.dispatchEvent('input');
    await glassPop.screenshot({ path: resolve(SHOTS_DIR, 'sky-glass.png'), animations: 'disabled' });
    await page.keyboard.press('Escape');

    // Interactive playground controls: starts on adaptive "auto", switch to clear/ocean/frost, 24h, and world-clock toggle
    await expect(page.locator('#playground-clock .sc-root')).toHaveAttribute('data-sc-tint', 'auto');
    await expect(page.locator('#pg-code-out')).toContainText('<sky-clock variant="glass" calendar calendar-feeds planner weather="open-meteo"></sky-clock>');
    await expect(page.locator('#pg-code-out')).toContainText('skyclock/style.css');

    await page.locator('[data-pg-tint="clear"]').click();
    await expect(page.locator('#playground-clock .sc-root')).toHaveAttribute('data-sc-tint', 'clear');
    await expect(page.locator('#pg-code-out')).toContainText('tint="clear"');

    await page.locator('[data-pg-tint="ocean"]').click();
    await expect(page.locator('#playground-clock .sc-root')).toHaveAttribute('data-sc-tint', 'ocean');
    await expect(page.locator('#pg-code-out')).toContainText('tint="ocean"');

    await page.locator('[data-pg-tint="frost"]').click();
    await expect(page.locator('#playground-clock .sc-root')).toHaveAttribute('data-sc-tint', 'frost');
    await expect(page.locator('#pg-code-out')).toContainText('tint="frost"');

    await page.locator('[data-pg-fmt="24"]').click();
    await expect(page.locator('#pg-code-out')).toContainText('clock-format="24"');

    await page.locator('#pg-world-clock').uncheck();
    await expect(page.locator('#pg-world-map')).toBeDisabled();
    await expect(page.locator('#pg-code-out')).toContainText('world-clock="false"');

    await page.locator('[data-pg-code="js"]').click();
    await expect(page.locator('#pg-code-out')).toContainText('mountSkyClock');
    await expect(page.locator('#pg-code-out')).toContainText('worldClock: false');

    // Liquid Glass card quick-tint swatch updates #demo-glass independently
    await page.locator('[data-card-tint="amethyst"]').click();
    await expect(page.locator('#demo-glass .sc-root')).toHaveAttribute('data-sc-tint', 'amethyst');
    await expect(page.locator('#card-glass-tag')).toHaveText('tint="amethyst"');

    // Verify dark-mode reload applies data-theme="dark" before first paint (zero FOUC)
    await page.evaluate(() => {
      localStorage.setItem('skyclock:theme', 'dark');
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    const preHydrationTheme = await page.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      hasDarkClass: document.documentElement.classList.contains('dark'),
      primaryBtnBg: getComputedStyle(document.getElementById('open-sky-btn')!).backgroundColor,
    }));
    expect(preHydrationTheme.theme).toBe('dark');
    expect(preHydrationTheme.hasDarkClass).toBe(true);
    expect(preHydrationTheme.primaryBtnBg).toBe('rgb(37, 99, 235)');

    expect(errors).toEqual([]);
    expect(failedResponses).toEqual([]);
  });

  test('verifies Karachi 9:15 AM alignment, short screen fit, 320px chips, and Urdu RTL layout', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    const ARTIFACT_SHOTS_DIR = test.info().outputPath("screenshots");
    mkdirSync(ARTIFACT_SHOTS_DIR, { recursive: true });

    // 1. Karachi 9:15 AM winter morning
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.clock.setFixedTime(new Date('2026-12-27T09:15:00+05:00'));
    await page.goto('/');
    await page.locator('[data-pg-loc="karachi"]').click();
    await page.locator('#pg-open-sky').click();
    const pop = page.locator('.sc-popover:not([hidden])');
    await expect(pop).toBeVisible();

    const karachiMetrics = await pop.evaluate((p) => {
      const sun = p.querySelector('.sc-sun')!;
      const moon = p.querySelector('.sc-moon')!;
      const parseY = (el: Element) => {
        const m = (el.getAttribute('transform') || '').match(/translate\(([-\d.]+)\s+([-\d.]+)\)/);
        return m ? { x: Number(m[1]), y: Number(m[2]) } : null;
      };
      return {
        sun: parseY(sun),
        moon: parseY(moon),
        focusedInside: p.contains(document.activeElement),
      };
    });
    expect(karachiMetrics.focusedInside).toBe(true);
    expect(karachiMetrics.sun!.y).toBeLessThan(95);
    expect(karachiMetrics.moon!.y).toBeLessThan(105);
    await pop.screenshot({
      path: resolve(ARTIFACT_SHOTS_DIR, 'karachi-915.png'),
      animations: 'disabled',
    });

    // 2. Urdu RTL layout and tab pill alignment (lazy-loads Urdu chunk)
    await page.keyboard.press('Escape');
    await page.locator('#pg-locale').selectOption('ur');
    await expect(page.locator('#playground-clock .sc-root')).toHaveAttribute('dir', 'rtl');
    await page.locator('#pg-open-sky').click();
    await expect(pop).toHaveAttribute('dir', 'rtl');
    const rtlMetrics = await pop.evaluate((p) => {
      const odoDir = getComputedStyle(p.querySelector('.sc-odo')!).direction;
      const svgDir = getComputedStyle(p.querySelector('.sc-sky-svg')!).direction;
      const pill = p.querySelector<HTMLElement>('.sc-pill')!.getBoundingClientRect();
      const tab = p.querySelector<HTMLElement>('.sc-tab[aria-selected="true"]')!.getBoundingClientRect();
      return {
        odoDir,
        svgDir,
        pillLeftDelta: Math.abs(pill.left - tab.left),
        pillWidthDelta: Math.abs(pill.width - tab.width),
      };
    });
    expect(rtlMetrics.odoDir).toBe('ltr');
    expect(rtlMetrics.svgDir).toBe('ltr');
    expect(rtlMetrics.pillLeftDelta).toBeLessThan(2);
    expect(rtlMetrics.pillWidthDelta).toBeLessThan(2);
    await pop.screenshot({
      path: resolve(ARTIFACT_SHOTS_DIR, 'urdu-rtl.png'),
      animations: 'disabled',
    });
    await page.keyboard.press('Escape');

    // 3. Narrow phone 320x640 (English)
    await page.locator('#pg-locale').selectOption('en');
    await page.setViewportSize({ width: 320, height: 640 });
    await page.locator('#pg-open-sky').click();
    const chipGap = await pop.evaluate((p) => {
      const l = p.querySelector('.sc-chip-l')!.getBoundingClientRect();
      const r = p.querySelector('.sc-chip-r')!.getBoundingClientRect();
      return r.left - l.right;
    });
    expect(chipGap).toBeGreaterThanOrEqual(4);
    await pop.screenshot({
      path: resolve(ARTIFACT_SHOTS_DIR, 'narrow-320.png'),
      animations: 'disabled',
    });
    await page.keyboard.press('Escape');

    // 4. Short desktop viewport 1280x650 summer noon
    await page.setViewportSize({ width: 1280, height: 650 });
    await page.clock.setFixedTime(new Date('2026-06-21T12:32:00+05:00'));
    await page.goto('/');
    await page.locator('[data-pg-loc="karachi"]').click();
    await page.locator('#pg-open-sky').click();
    const summerBounds = await pop.evaluate((p) => {
      const stage = p.querySelector('.sc-stage')!.getBoundingClientRect();
      const sun = p.querySelector('.sc-sdisc')!.getBoundingClientRect();
      return {
        stageTop: stage.top,
        stageBottom: stage.bottom,
        sunTop: sun.top,
        sunBottom: sun.bottom,
      };
    });
    expect(summerBounds.sunTop).toBeGreaterThanOrEqual(summerBounds.stageTop - 2);
    expect(summerBounds.sunBottom).toBeLessThanOrEqual(summerBounds.stageBottom + 2);
    await pop.screenshot({
      path: resolve(ARTIFACT_SHOTS_DIR, 'short-1280x650.png'),
      animations: 'disabled',
    });

    expect(errors).toEqual([]);
  });
});

test.describe('Premium panel', () => {
  test.use({ timezoneId: 'Asia/Karachi', reducedMotion: 'reduce' });

  test('keeps the city, device and meeting times independent', async ({page}) => {
    await page.clock.setFixedTime(new Date('2026-12-27T09:15:00+05:00'));
    await page.goto('/');
    await page.locator('#hero-clock .sc-btn').click();
    const panel = page.locator('.sc-popover:visible');
    await panel.locator('[data-theme-mode=dynamic]').click();
    await panel.locator('.sc-chip-l').click();
    await panel.locator('.sc-location input').fill('New York');
    await page.keyboard.press('Enter');
    await expect(panel.locator('.sc-clock-time')).toContainText('9:15');
    await expect(panel.locator('.sc-place-date')).toContainText('26');
    await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
    await panel.locator('[data-sktab=world]').click();
    await panel.locator('.sc-wm-shift input').focus();
    await page.keyboard.press('Tab');
    await expect(panel.locator('.sc-wc-search input')).toBeFocused();
    await panel.locator('.sc-wm-shift input').fill('240');
    await expect(panel.locator('.sc-wc-here')).toContainText('Karachi');
    await expect(panel.locator('.sc-wc-here')).toContainText('1:15');
    await panel.locator('.sc-wc-search input').fill('Paris');
    await expect(panel.locator('.sc-wc-sug')).toContainText('9:15');
    await panel.locator('[data-sktab=sky]').click();
    await expect(panel.locator('.sc-chip-l')).toContainText('New York');
    await panel.locator('.sc-chip-l').click();
    await panel.locator('[data-sky-forget]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme','light');
    await expect(panel.locator('.sc-chip-l')).toContainText('Karachi');
    if (await panel.locator('.sc-more').isHidden()) await panel.locator('.sc-disclose').click();
    const range = panel.locator('.sc-scrub input');
    await range.fill('1050');
    await panel.locator('[data-fmt="24"]').click();
    await expect(range).toHaveAttribute('aria-valuetext','17:30');
    await expect(panel.locator('.sc-prev')).toContainText('17:30');
  });

  test('keeps labels clear of the sun and translates the site and search', async ({page}) => {
    await page.setViewportSize({width:320,height:650});
    await page.clock.setFixedTime(new Date('2026-06-21T14:00:00+05:00'));
    await page.goto('/');
    const panel = page.locator('.sc-popover:visible');
    for (const lang of ['en','ur','ar','es','fr','de','pt','zh','ja','hi','tr','bn']) {
      await page.locator('#site-language').selectOption(lang);
      await expect(page.locator('html')).toHaveAttribute('lang',lang);
      await page.locator('#open-sky-btn').click();
      await expect(panel).toHaveAttribute('lang',lang);
      expect(await panel.evaluate(p=>{
        const sun = p.querySelector('.sc-sdisc')!.getBoundingClientRect();
        return document.documentElement.scrollWidth <= innerWidth && p.scrollWidth <= p.clientWidth &&
          [...p.querySelectorAll('.sc-chip')].every(c => c.getBoundingClientRect().bottom <= sun.top);
      }),lang).toBe(true);
      await page.keyboard.press('Escape');
    }
    await page.locator('#site-language').selectOption('ar');
    await page.locator('#open-world-btn').click();
    await panel.locator('.sc-wc-search input').fill('باريس');
    await expect(panel.locator('.sc-wc-sug')).toContainText('باريس');
    await page.setViewportSize({width:1280,height:650});
    await panel.locator('.sc-wm-svg').waitFor();
    expect(await panel.evaluate(p => p.querySelector('.sc-wm-leg')!.getBoundingClientRect().top >=
      p.querySelector('.sc-wm-chip')!.getBoundingClientRect().bottom)).toBe(true);
  });
});
