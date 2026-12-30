import { expect, test } from '@playwright/test';

test.describe('Language controls', () => {
  test.use({ locale: 'en-US', reducedMotion: 'reduce' });

  test('searches by name and code, persists site choice and isolates the preview', async ({ page }) => {
    await page.goto('/');
    const site = page.locator('.site-picker .lang-trigger');
    const menu = page.locator('#site-language-menu');
    const query = menu.getByRole('combobox');
    const widget = page.locator('#playground-clock .sc-root');
    await site.click();
    await query.fill('francais');
    await expect(menu.getByRole('option')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(site).toBeFocused();

    await site.click();
    await query.fill('Urdu');
    await page.keyboard.press('Enter');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ur');
    await expect(widget).toHaveAttribute('dir', 'rtl');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ur');

    await page.locator('.pg-controls .lang-trigger').click();
    await page.locator('#pg-locale-menu input').fill('日本語');
    await page.keyboard.press('Enter');
    await expect(widget).toHaveAttribute('lang', 'ja');
    await expect(page.locator('#pg-code-out')).toContainText("import 'skyclock/locales/ja'");
    await expect(page.locator('html')).toHaveAttribute('lang', 'ur');

    await site.click();
    await query.fill('de');
    await page.keyboard.press('Enter');
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    await expect(widget).toHaveAttribute('lang', 'ja');
    await page.locator('#pg-locale').selectOption('auto');
    await expect(widget).toHaveAttribute('lang', 'de');

    await page.setViewportSize({ width: 320, height: 640 });
    await expect(site).toBeHidden();
    await page.locator('#site-language').selectOption('auto');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(widget).toHaveAttribute('lang', 'en');
    await expect(page.locator('#hero-scene svg')).toBeVisible();
    expect(await page.locator('#hero-scene').evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
  });

  test('keeps code snippets consistent with the optional modules', async ({ page }) => {
    await page.goto('/');
    const snippet = page.locator('#pg-code-out');
    await page.locator('#pg-calendar').uncheck();
    await expect(page.locator('#pg-planner')).not.toBeChecked();
    await expect(snippet).not.toContainText('planner');
    await page.locator('#pg-weather').uncheck();
    await expect(snippet).not.toContainText('weather');
    await page.locator('#pg-planner').check();
    await expect(page.locator('#pg-calendar')).toBeChecked();
    await page.locator('#pg-save').uncheck();
    await expect(snippet).toContainText('calendar calendar-feeds planner storage-prefix="none"');
    await page.locator('[data-pg-code="js"]').click();
    await expect(snippet).toContainText('calendar: true');
    await expect(snippet).toContainText('planner: true');
    await expect(snippet).toContainText('storagePrefix: null');
    await page.locator('#pg-weather').check();
    await expect(snippet).toContainText("weather: 'open-meteo'");
  });
});
