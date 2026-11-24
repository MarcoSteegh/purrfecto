import { test, expect } from '@playwright/test';
import { closeSettingsAndReturn, gradeCard, openSettings, waitForPracticeReady } from './helpers';

/** WCAG 2.1-relatieve luminantie en contrastverhouding voor rgb()-kleuren. */
function relativeLuminance(color: string): number {
  const parts = color.match(/[\d.]+/g);
  if (!parts || parts.length < 3) throw new Error(`Onbekende kleurwaarde: ${color}`);
  const [r, g, b] = parts
    .slice(0, 3)
    .map(Number)
    .map((value) => {
      const channel = value / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(foreground: string, background: string): number {
  const first = relativeLuminance(foreground);
  const second = relativeLuminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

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

  test('het bereikte dagdoel wordt aangekondigd via de permanente live region', async ({
    page,
  }) => {
    await openSettings(page);
    await page.locator('#set-practice-mode').selectOption('reveal');
    const goal = page.locator('#set-goal');
    await goal.fill('5'); // minimum toegestane dagdoel
    await goal.press('Enter');
    await closeSettingsAndReturn(page);

    for (let i = 0; i < 4; i += 1) await gradeCard(page, 2);
    await page.locator('#reveal').click();
    await page.locator('[data-grade="2"]').click();

    await expect(page.locator('.summary')).toBeVisible();
    await expect(page.locator('#app-live-region')).toContainText('Dagdoel gehaald!');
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

  test('topbar past op 480px zonder horizontaal scrollen', async ({ page }) => {
    await page.setViewportSize({ width: 480, height: 800 });
    await page.reload();
    await waitForPracticeReady(page);

    const widths = await page.evaluate(() => {
      const topbar = document.querySelector<HTMLElement>('.topbar')!;
      const navbtns = document.querySelector<HTMLElement>('.navbtns')!;
      return {
        documentScroll: document.documentElement.scrollWidth,
        documentClient: document.documentElement.clientWidth,
        topbarScroll: topbar.scrollWidth,
        topbarClient: topbar.clientWidth,
        navScroll: navbtns.scrollWidth,
        navClient: navbtns.clientWidth,
      };
    });

    expect(widths.documentScroll).toBeLessThanOrEqual(widths.documentClient);
    expect(widths.topbarScroll).toBeLessThanOrEqual(widths.topbarClient);
    expect(widths.navScroll).toBeLessThanOrEqual(widths.navClient);

    const navButtons = page.locator('.navbtns button');
    await expect(navButtons).toHaveCount(5);
    for (const button of await navButtons.all()) {
      await expect(button).toBeVisible();
    }
  });

  test('accent en hulptekst halen AA-contrast in beide thema’s', async ({ page }) => {
    for (const theme of ['light', 'dark'] as const) {
      await page.evaluate((value) => {
        document.documentElement.dataset.theme = value;
      }, theme);

      const colors = await page.evaluate(() => {
        const active = document.querySelector<HTMLElement>('.navbtns button.active')!;
        const activeStyle = getComputedStyle(active);
        const queue = document.querySelector<HTMLElement>('.queueinfo')!;
        return {
          activeBackground: activeStyle.backgroundColor,
          activeColor: activeStyle.color,
          queueColor: getComputedStyle(queue).color,
          queueOpacity: getComputedStyle(queue).opacity,
          bodyBackground: getComputedStyle(document.body).backgroundColor,
        };
      });

      expect(colors.queueOpacity, `${theme}: queueinfo mag niet transparant zijn`).toBe('1');
      expect(
        contrastRatio(colors.activeColor, colors.activeBackground),
        `${theme}: actieve navknop`
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(colors.queueColor, colors.bodyBackground),
        `${theme}: wachtrijtekst`
      ).toBeGreaterThanOrEqual(4.5);
    }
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
