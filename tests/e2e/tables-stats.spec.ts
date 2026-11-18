import { test, expect } from '@playwright/test';

test.describe('Tabellen- en stats-view', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('#app', { state: 'visible', timeout: 60_000 });
  });

  test('tables-view schakelt tussen tabs en vouwt accordions uit/in', async ({ page }) => {
    await page.click('[data-view="tables"]');
    await page.waitForTimeout(300);

    await expect(page.locator('[data-table-tab="indicativo"]')).toBeVisible();
    await expect(page.locator('[data-table-tab="subjuntivo"]')).toBeVisible();
    await expect(page.locator('[data-table-tab="imperativo"]')).toBeVisible();
    await expect(page.locator('[data-table-tab="participia"]')).toBeVisible();

    // Schakel naar subjuntivo
    await page.click('[data-table-tab="subjuntivo"]');
    await expect(page.locator('[data-table-tab="subjuntivo"]')).toHaveClass(/active/);

    // Vouw een accordion uit en weer in
    const toggle = page.locator('[data-table-toggle]').first();
    if ((await toggle.count()) > 0) {
      await toggle.click();
      await toggle.click();
    }

    await page.click('[data-view="practice"]');
    await expect(page.locator('#app')).toBeVisible();
  });

  test('stats-view renderen zonder fouten', async ({ page }) => {
    await page.click('[data-view="stats"]');
    await page.waitForTimeout(300);

    await expect(page.locator('#app')).toBeVisible();
    await expect(page.locator('#app')).toContainText('Lokale inzichten');
    await expect(page.locator('#app')).toContainText('sessies gestart');
    await expect(page.locator('#app')).toContainText('Bezoeken');

    await page.click('[data-view="practice"]');
  });

  test('about-view toont versie en credits', async ({ page }) => {
    await page.click('[data-view="about"]');
    await page.waitForTimeout(300);

    await expect(page.locator('#app')).toContainText('Purrfecto');
    await expect(page.locator('#app')).toContainText('0.2.0');

    await page.click('[data-view="practice"]');
  });
});
