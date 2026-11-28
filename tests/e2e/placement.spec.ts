import { test, expect, type Page } from '@playwright/test';
import { PLACEMENT_QUESTIONS } from '../../src/placement';
import { resetApp, openSettings } from './helpers';

/** Beantwoord alle negen vragen; `correct` bepaalt of het juiste antwoord wordt geklikt. */
async function answerAll(page: Page, correct: boolean): Promise<void> {
  await page.locator('#btn-placement-start').click();
  for (const question of PLACEMENT_QUESTIONS) {
    await expect(page.locator('#placement-question-title')).toBeVisible();
    const option =
      question.options.find((candidate) => (candidate === question.correct) === correct) ?? '';
    await page
      .locator('#placement-test')
      .getByRole('button', { name: option, exact: true })
      .click();
    await expect(page.locator('.placement-feedback')).toBeVisible();
    await page.locator('#btn-placement-next').click();
  }
}

test.describe('Plaatsingstest (alleen advies)', () => {
  test.beforeEach(async ({ page }) => {
    await resetApp(page);
    await openSettings(page);
  });

  test('negen vragen, feedback per vraag en een B1-advies bij alles goed', async ({ page }) => {
    await page.locator('#btn-placement-start').click();
    await expect(page.locator('[data-placement-option]')).toHaveCount(4);
    await expect(page.locator('[data-placement-option]').first()).toBeFocused();

    for (const question of PLACEMENT_QUESTIONS) {
      await expect(page.locator('#placement-question-title')).toBeVisible();
      await page
        .locator('#placement-test')
        .getByRole('button', { name: question.correct, exact: true })
        .click();
      await expect(page.locator('.placement-feedback.correct')).toBeVisible();
      await expect(page.locator('#btn-placement-next')).toBeFocused();
      await page.locator('#btn-placement-next').click();
    }

    await expect(page.locator('#placement-result')).toContainText('Advies: B1');
    await expect(page.locator('#placement-result')).toContainText('9 van 9 goed (100%)');
    await expect(page.locator('#placement-result')).toContainText('Geen specifieke zwakke tijd');
    await expect(page.locator('#btn-placement-restart')).toBeFocused();

    await page.locator('#btn-placement-restart').click();
    await expect(page.locator('#placement-test .placement-card > p')).toContainText(
      'Vraag 1 van 9'
    );

    await page.locator('#btn-placement-cancel').click();
    await expect(page.locator('#btn-placement-start')).toBeVisible();
    await expect(page.locator('#btn-placement-start')).toBeFocused();
  });

  test('wijzigt noch de tijdenkeuze noch de opgeslagen instellingen', async ({ page }) => {
    // Regressie: de preset mag geen onverwerkte insertBefore-afwijzing geven
    // doordat de eerste <h3> nu in de plaatsingstest staat.
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    // Een afwijkende selectie maakt zichtbaar dat de test niets terugzet.
    await page.locator('[data-tense-preset="none"]').click();
    await expect(page.locator('[data-tense]:checked')).toHaveCount(0, { timeout: 30_000 });
    const settingsBefore = await page.evaluate(() => localStorage.getItem('conjugato.settings'));

    await answerAll(page, false);
    await expect(page.locator('#placement-result')).toContainText('Advies: A1');
    await expect(page.locator('#placement-result')).toContainText('0 van 9 goed (0%)');

    await expect(page.locator('[data-tense]:checked')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('conjugato.settings'))).toBe(
      settingsBefore
    );
    expect(errors).toEqual([]);
  });

  test('kopieert het advies zonder de tijdenkeuze of instellingen te wijzigen', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const settingsBefore = await page.evaluate(() => localStorage.getItem('conjugato.settings'));

    await answerAll(page, false);
    await expect(page.locator('#placement-result')).toContainText('Advies: A1');
    await page.locator('#btn-placement-copy').click();
    await expect(page.locator('#placement-copy-status')).toHaveText('Advies gekopieerd.');

    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toContain('Purrfecto plaatsingsadvies: A1');
    expect(copied).toContain('0 van 9 goed (0%).');
    expect(copied).toContain('Extra oefenen:');
    expect(await page.evaluate(() => localStorage.getItem('conjugato.settings'))).toBe(
      settingsBefore
    );
    await expect(page.locator('#btn-placement-restart')).toBeVisible();
  });
});
