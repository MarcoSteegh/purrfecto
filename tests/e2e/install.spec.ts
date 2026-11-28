import { Page, expect, test } from '@playwright/test';
import { goToView, openSettings, resetApp } from './helpers';

type Outcome = 'accepted' | 'dismissed';

/** Simuleer het browser-event dat de PWA-installknop beschikbaar maakt. */
async function fireInstallPrompt(page: Page, outcome: Outcome): Promise<void> {
  await page.evaluate((choice: Outcome) => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    Object.assign(event, {
      prompt: () => Promise.resolve(),
      userChoice: Promise.resolve({ outcome: choice }),
    });
    window.dispatchEvent(event);
  }, outcome);
}

test.describe('Installeerbaarheid (PWA)', () => {
  test.beforeEach(async ({ page }) => {
    await resetApp(page);
  });

  test('installknop verschijnt na het browser-event en verdwijnt na installatie', async ({
    page,
  }) => {
    await fireInstallPrompt(page, 'accepted');
    await openSettings(page);

    const button = page.locator('#btn-install');
    await expect(button).toBeVisible();
    await button.click();

    await expect(page.getByText('Purrfecto wordt geïnstalleerd.')).toBeVisible();
    await expect(button).toHaveCount(0);

    await goToView(page, 'about');
    await expect(page.getByText('Purrfecto staat op je beginscherm.')).toBeVisible();
  });

  test('afwijzing verbergt de knop ook na herladen', async ({ page }) => {
    await fireInstallPrompt(page, 'dismissed');
    await openSettings(page);
    await page.locator('#btn-install').click();
    await expect(page.locator('#btn-install')).toHaveCount(0);

    const until = await page.evaluate(() =>
      Number(localStorage.getItem('conjugato.installDismissedUntil'))
    );
    expect(until).toBeGreaterThan(Date.now());

    await page.reload();
    await openSettings(page);
    await fireInstallPrompt(page, 'accepted');
    await expect(page.locator('#btn-install')).toHaveCount(0);
  });

  test('zonder browser-event is er geen installknop', async ({ page }) => {
    await openSettings(page);
    await expect(page.locator('#btn-install')).toHaveCount(0);
  });

  test('favicon en topbar-logo laden vanuit Purrfecto.ico', async ({ page }) => {
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', /Purrfecto\.ico$/);
    const logo = page.locator('.topbar img.logo');
    await expect(logo).toHaveAttribute('src', /Purrfecto\.ico$/);
    expect(await logo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  });
});

test.describe('Installeerbaarheid op iOS', () => {
  test.use({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  });

  test('toont Deel → Toe aan huisenscherm in plaats van een knop', async ({ page }) => {
    await resetApp(page);
    await fireInstallPrompt(page, 'accepted');
    await openSettings(page);

    await expect(page.locator('#btn-install')).toHaveCount(0);
    await expect(page.getByText('Toe aan huisenscherm')).toBeVisible();

    await goToView(page, 'about');
    await expect(page.getByText('Toe aan huisenscherm')).toBeVisible();
  });
});
