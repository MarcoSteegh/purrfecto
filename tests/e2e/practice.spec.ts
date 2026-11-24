import { test, expect } from '@playwright/test';
import {
  waitForPracticeReady,
  resetApp,
  gradeCard,
  openSettings,
  closeSettingsAndReturn,
} from './helpers';

test.describe('Oefensessie (happy path)', () => {
  test.beforeEach(async ({ page }) => {
    await resetApp(page);
    // Typing-mode uitschakelen zodat reveal en grade-knoppen zichtbaar zijn
    await openSettings(page);
    await page.locator('#set-practice-mode').selectOption('reveal');
    await closeSettingsAndReturn(page);
  });

  test('gebruiker ziet een kaart, onthult antwoord en beoordeelt', async ({ page }) => {
    await expect(page.locator('#app')).toBeVisible();

    // Het reveal-knop is aanwezig (typing-mode is uit)
    await expect(page.locator('#reveal')).toBeVisible();

    // Onthul het antwoord (reveal-knop verdwijnt nadat de kaart onthuld is)
    await page.click('#reveal');

    // Beoordeel de kaart (Good = 3) — grade knoppen zijn pas zichtbaar na reveal
    await gradeCard(page, 3);

    // Volgende kaart laadt
    await waitForPracticeReady(page);
  });

  test('geen console errors tijdens normale oefensessie', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await waitForPracticeReady(page);
    await page.click('#reveal');
    await gradeCard(page, 2);
    await gradeCard(page, 3);

    expect(errors).toHaveLength(0);
  });
});

test.describe('Toetsenbordsneltoetsen', () => {
  test.beforeEach(async ({ page }) => {
    await resetApp(page);
  });

  test('Escape onthult antwoord, 1-4 beoordeelt (typing-mode uit)', async ({ page }) => {
    // Zet typing-mode uit zodat Escape en cijfertoetsen globaal werken
    await openSettings(page);
    await page.locator('#set-practice-mode').selectOption('reveal');
    await closeSettingsAndReturn(page);

    // Escape → onthullen
    await page.press('body', 'Escape');
    await expect(page.locator('#reveal')).toBeVisible();

    // Cijfertoetsen beoordelen (grade-knoppen zijn nu zichtbaar na reveal)
    await page.press('body', '1'); // Again
    await page.waitForTimeout(400);
    await page.press('body', '2'); // Hard
    await page.waitForTimeout(400);
    await page.press('body', '3'); // Good
    await page.waitForTimeout(400);
    await page.press('body', '4'); // Easy
    await page.waitForTimeout(400);

    await expect(page.locator('#app')).toBeVisible();
  });

  test('Enter gaat direct verder na de samenvatting', async ({ page }) => {
    await openSettings(page);
    await page.locator('#set-practice-mode').selectOption('reveal');
    const goalInput = page.locator('#set-goal');
    await goalInput.fill('5');
    await goalInput.press('Enter');
    await closeSettingsAndReturn(page);

    // Vijf keer Good: het dagdoel is bereikt en de samenvatting verschijnt.
    for (let i = 0; i < 4; i++) await gradeCard(page, 3);
    await page.click('#reveal');
    await page.click('[data-grade="3"]');
    await expect(page.locator('.summary')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('#btn-continue')).toBeFocused();

    await page.keyboard.press('Enter');
    await waitForPracticeReady(page);
    await expect(page.locator('.summary')).toHaveCount(0);
    // De tellers blijven behouden; met een vaste top-up van 10 gaat het doel van 5 naar 15.
    await expect(page.locator('.progress-label')).toContainText('5 / 15 kaarten');
  });

  test('A-toets en accent-sneltoetsen tijdens het typen', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.press('body', 'a');
    await page.waitForTimeout(250);

    const input = page.locator('#type-input');
    await expect(input).toBeVisible();
    await input.fill('hab');
    await input.press('Alt+e');
    await input.press('Alt+Shift+u');
    await input.press('Alt+Shift+?');
    await expect(input).toHaveValue('habéü¿');

    // Klik op een accentknop met de caret midden in het woord: de positie blijft.
    await input.evaluate((el) => (el as HTMLInputElement).setSelectionRange(1, 1));
    await page.click('[data-accent="ñ"]');
    await expect(input).toHaveValue('hñabéü¿');
    await expect(input).toBeFocused();

    // Spatie hoort bij het antwoord; Enter controleert het formulier.
    await input.press('Space');
    await expect(input).toHaveValue('hñ abéü¿');
    await input.press('Enter');
    await expect(page.locator('[data-grade="3"]')).toBeVisible();

    expect(errors).toHaveLength(0);
  });

  test('de eerste kaarten variëren van tijd en persoon', async ({ page }) => {
    // Ruim dagdoel, anders verschijnt na 10 antwoorden de samenvatting.
    await openSettings(page);
    await page.locator('#set-goal').fill('50');
    await page.locator('#set-goal').press('Enter');
    await closeSettingsAndReturn(page);

    const tenses = new Set<string>();
    const persons = new Set<string>();
    for (let i = 0; i < 8; i += 1) {
      tenses.add((await page.locator('.tense').innerText()).trim());
      persons.add((await page.locator('.person').innerText()).trim());
      await gradeCard(page, 3);
    }

    expect(tenses.size).toBeGreaterThan(1);
    expect(persons.size).toBeGreaterThan(1);
  });
});

test.describe('Stress bij hoge doelen', () => {
  test('205 antwoorden met een doel van 300 blijven door de 200-kaartbuffer lopen', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await resetApp(page);
    await openSettings(page);
    await page.locator('#set-practice-mode').selectOption('reveal');
    await page.locator('#set-goal').fill('300');
    await page.locator('#set-goal').press('Enter');
    await page.locator('#set-speed').selectOption('0'); // directe overgang: 205 kaarten zijn anders traag
    await closeSettingsAndReturn(page);

    const graded = await page.evaluate(async (target) => {
      const waitFor = async (selector: string): Promise<HTMLElement> => {
        for (let i = 0; i < 300; i++) {
          const el = document.querySelector<HTMLElement>(selector);
          if (el) return el;
          await new Promise<void>((resolve) => setTimeout(resolve, 10));
        }
        throw new Error(`Timeout bij ${selector}`);
      };

      for (let i = 0; i < target; i++) {
        document.querySelector<HTMLElement>('#reveal')?.click();
        const grade = await waitFor('[data-grade="3"]');
        grade.click();
        // Wacht op de volgende kaart (of de samenvatting als het doel toch is bereikt).
        await waitFor('#reveal, .summary');
        if (document.querySelector('.summary')) return i + 1;
      }
      return target;
    }, 205);

    expect(graded).toBe(205);
    await expect(page.locator('.progress-label')).toContainText('205 / 300 kaarten');
    await expect(page.locator('#reveal')).toBeVisible();
    expect(errors).toEqual([]);
  });
});
