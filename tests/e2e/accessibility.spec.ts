import { test, expect } from '@playwright/test';
import { waitForPracticeReady } from './helpers';

test.describe('Toegankelijkheid (WCAG 2.1 AA)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    // De statische laadstatus in index.html maakt #app direct zichtbaar; wacht
    // tot de echte app is gerenderd voordat we elementen inspecteren.
    await waitForPracticeReady(page);
  });

  test('interactieve elementen hebben aria-label of zichtbare tekst', async ({ page }) => {
    const buttons = page.locator('button');
    const count = await buttons.count();
    let checked = 0;

    for (let i = 0; i < Math.min(count, 10); i++) {
      const btn = buttons.nth(i);
      const label =
        (await btn.getAttribute('aria-label')) ||
        (await btn.getAttribute('aria-labelledby')) ||
        (await btn.textContent());
      if (label && label.trim().length > 0) checked++;
    }

    expect(checked).toBeGreaterThan(0);
  });

  test('geen focus-verlies bij view-wisseling', async ({ page }) => {
    await page.click('[data-view="settings"]');
    await page.waitForTimeout(300);
    await page.click('[data-view="tables"]');
    await page.waitForTimeout(300);
    await page.click('[data-view="practice"]');
    await page.waitForTimeout(300);

    await expect(page.locator('#app')).toBeVisible();
  });

  test('offline-banner heeft aria-live="assertive"', async ({ page }) => {
    const banner = page.locator('.offline-banner');
    if ((await banner.count()) > 0) {
      const ariaLive = await banner.first().getAttribute('aria-live');
      expect(ariaLive).toBe('assertive');
    }
  });

  test('de actieve navknop heeft aria-current="page"', async ({ page }) => {
    const current = page.locator('.navbtns [aria-current="page"]');
    await expect(current).toHaveCount(1);
    await expect(current).toHaveAttribute('data-view', 'practice');

    await page.locator('[data-view="settings"]').click();
    await expect(current).toHaveAttribute('data-view', 'settings');
    await expect(page.locator('.navbtns [aria-current="page"]')).toHaveCount(1);
  });

  test('focus na een view-wissel gaat naar <main>, niet naar de eerste navknop', async ({
    page,
  }) => {
    await page.locator('[data-view="settings"]').click();
    await expect(page.locator('#main-content')).toBeFocused();
    await expect(page.locator('.navbtns button').first()).not.toBeFocused();
  });

  test('een permanente live region meldt typfeedback en kaartwissel', async ({ page }) => {
    const live = page.locator('#app-live-region');
    await expect(live).toHaveAttribute('aria-live', 'polite');
    await expect(live).toHaveAttribute('role', 'status');

    const input = page.locator('#type-input');
    await input.fill('definitelywrong');
    await input.press('Enter');
    await expect(live).toContainText('Niet goed');

    await page.locator('[data-grade="3"]').click();
    await expect(live).toContainText('Nieuwe kaart');
  });

  test('de bevestigingsdialog is gekoppeld aan titel en beschrijving', async ({ page }) => {
    await page.locator('[data-view="settings"]').click();
    await page.locator('#btn-reset').click();

    const dialog = page.locator('#confirm-dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-labelledby', 'confirm-title');
    await expect(dialog).toHaveAttribute('aria-describedby', 'confirm-description confirm-details');

    await page.locator('#btn-cancel-action').click();
  });

  test('beweging wordt uitgeschakeld bij prefers-reduced-motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await waitForPracticeReady(page);

    const duration = await page
      .locator('#main-content')
      .evaluate((el) => getComputedStyle(el).animationDuration);
    expect(parseFloat(duration)).toBeLessThan(0.01);
  });
});
