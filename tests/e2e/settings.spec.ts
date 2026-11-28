import { test, expect, type Page } from '@playwright/test';
import {
  resetApp,
  openSettings,
  closeSettingsAndReturn,
  waitForPracticeReady,
  stubSpeech,
  lastSpoken,
} from './helpers';

interface LayoutBox {
  x: number;
  y: number;
  right: number;
  bottom: number;
}

/** Meet de tijdsopties van één wijs om kolom- en rijuitlijning te bewaren. */
async function tenseOptionBoxes(page: Page, group: string): Promise<LayoutBox[]> {
  return page
    .locator(`.tense-group:has(legend:text-is("${group}")) .tense-option`)
    .evaluateAll((elements) =>
      elements.map((el) => {
        const rect = el.getBoundingClientRect();
        return { x: rect.x, y: rect.y, right: rect.right, bottom: rect.bottom };
      })
    );
}

test.describe('Instellingen en persistatie (localStorage)', () => {
  test.beforeEach(async ({ page }) => {
    await resetApp(page);
  });

  test('thema en dagdoel blijven behouden na refresh', async ({ page }) => {
    await openSettings(page);

    await page.selectOption('#set-theme', 'dark');

    const goalInput = page.locator('#set-goal');
    await goalInput.fill('25');
    await goalInput.press('Enter');

    await closeSettingsAndReturn(page);

    await page.reload();
    await openSettings(page);

    await expect(page.locator('#set-theme')).toHaveValue('dark');
    await expect(page.locator('#set-goal')).toHaveValue('25');

    await closeSettingsAndReturn(page);
  });

  test('een hoog dagdoel (300) wordt niet afgekapt', async ({ page }) => {
    await openSettings(page);
    const goalInput = page.locator('#set-goal');
    expect(await goalInput.getAttribute('max')).toBeNull();
    await goalInput.fill('300');
    await goalInput.press('Enter');
    await closeSettingsAndReturn(page);

    await page.reload();
    await openSettings(page);
    await expect(page.locator('#set-goal')).toHaveValue('300');
    await closeSettingsAndReturn(page);
  });

  test('overgangssnelheid blijft behouden na refresh', async ({ page }) => {
    await openSettings(page);

    await page.selectOption('#set-speed', '0');
    await closeSettingsAndReturn(page);

    await page.reload();
    await openSettings(page);

    await expect(page.locator('#set-speed')).toHaveValue('0');

    await closeSettingsAndReturn(page);
  });

  test('reflexieve werkwoorden aan/uit werkt', async ({ page }) => {
    await openSettings(page);

    await page.locator('#set-reflexive').uncheck();

    await closeSettingsAndReturn(page);

    await page.reload();
    await openSettings(page);

    await expect(page.locator('#set-reflexive')).not.toBeChecked();

    await closeSettingsAndReturn(page);
  });

  test('snelknoppen Standaard A1–B1 / Alles aan / Alles uit werken', async ({ page }) => {
    // Elke preset bouwt alle kaarten opnieuw; onder suite-belasting duurt dat langer.
    test.setTimeout(60_000);
    await openSettings(page);

    // Startpositie = standaard A1–B1 (de 9 basis-tijden, geen PRO-tijden).
    await expect(page.locator('#set-tense-1')).toBeChecked();
    await expect(page.locator('#set-tense-2')).toBeChecked();
    await expect(page.locator('#set-tense-3')).toBeChecked();
    await expect(page.locator('#set-tense-4')).toBeChecked();
    await expect(page.locator('#set-tense-5')).toBeChecked();
    await expect(page.locator('#set-tense-6')).toBeChecked();
    await expect(page.locator('#set-tense-8')).toBeChecked();
    await expect(page.locator('#set-tense-9')).toBeChecked();
    await expect(page.locator('#set-tense-34')).toBeChecked();

    await page.getByRole('button', { name: 'Alles uit' }).click();
    await expect(page.locator('[data-tense]:checked')).toHaveCount(0, { timeout: 30_000 });

    await page.getByRole('button', { name: 'Alles aan' }).click();
    // 34 tijden, waarvan 15 PRO-only en dus disabled zolang PRO uit staat.
    await expect(page.locator('[data-tense]:checked')).toHaveCount(19, { timeout: 30_000 });
    await expect(page.locator('#set-tense-3')).toBeChecked();
    await expect(page.locator('#set-tense-7')).toBeDisabled();
    await expect(page.locator('#set-tense-7')).not.toBeChecked();

    await page.getByRole('button', { name: 'Standaard A1–B1' }).click();
    await expect(page.locator('[data-tense]:checked')).toHaveCount(9, { timeout: 30_000 });
    await expect(page.locator('#set-tense-1')).toBeChecked();
    await expect(page.locator('#set-tense-2')).toBeChecked();
    await expect(page.locator('#set-tense-3')).toBeChecked();
    await expect(page.locator('#set-tense-34')).toBeChecked();
    await expect(page.locator('#set-tense-10')).not.toBeChecked();

    await closeSettingsAndReturn(page);
    await page.reload();
    await openSettings(page);
    await expect(page.locator('[data-tense]:checked')).toHaveCount(9, { timeout: 30_000 });
    await closeSettingsAndReturn(page);
  });

  test('tijden tonen ERK-niveau en literair register', async ({ page }) => {
    await openSettings(page);

    await expect(page.locator('label[for="set-tense-1"] .level-badge')).toHaveText('A1');
    await expect(page.locator('label[for="set-tense-6"] .level-badge')).toHaveText('B1');
    await expect(page.locator('label[for="set-tense-25"] .level-badge')).toHaveText(
      'C2 · literair'
    );
    await expect(page.locator('label[for="set-tense-25"] .level-badge')).toHaveAttribute(
      'title',
      'niveau C2, introductie C2, beheersing C2, literair'
    );
    await expect(page.locator('#set-tense-25')).toHaveAttribute(
      'aria-label',
      /niveau C2, introductie C2, beheersing C2, literair, geavanceerd/
    );
    // Zichtbare badge blijft het ERK-niveau; de toelichting voegt introductie
    // en beheersing toe (id 19: A2-badge, maar A1 als introductiefase).
    await expect(page.locator('label[for="set-tense-19"] .level-badge')).toHaveText('A2');
    await expect(page.locator('label[for="set-tense-19"] .level-badge')).toHaveAttribute(
      'title',
      'niveau A2, introductie A1, beheersing A2'
    );

    await closeSettingsAndReturn(page);
  });

  test('PRO-schakelaar ontgrendelt geavanceerde tijden', async ({ page }) => {
    // Meerdere buildCards()-runs (PRO aan, Alles aan, PRO uit) maken deze test
    // zwaarder dan de rest; onder volle suite-belasting is 30 s te krap.
    test.setTimeout(60_000);
    await openSettings(page);

    // Tijd 7 is PRO-only: zichtbaar met badge, maar uitgeschakeld zolang PRO uit staat.
    const proTense = page.locator('#set-tense-7');
    await expect(proTense).toBeDisabled();
    await expect(page.locator('label[for="set-tense-7"] .pro-badge')).toBeVisible();

    await page.locator('#set-pro').check();
    await expect(proTense).toBeEnabled();

    // "Alles aan" neemt nu ook PRO-tijden mee.
    await page.getByRole('button', { name: 'Alles aan' }).click();
    await expect(proTense).toBeChecked({ timeout: 30_000 });

    await page.locator('#set-pro').uncheck();
    await expect(proTense).toBeDisabled();
    await expect(proTense).not.toBeChecked();

    await closeSettingsAndReturn(page);

    await page.reload();
    await openSettings(page);
    await expect(page.locator('#set-pro')).not.toBeChecked();

    await closeSettingsAndReturn(page);
  });

  test('snelle opeenvolgende tijdskeuzes blijven bewaard', async ({ page }) => {
    // Drie niet-PRO tijden die standaard uitstaan, direct na elkaar aanvinken.
    // De rebuilds moeten tot één run worden gecoalesceerd, maar geen keuze mag verloren gaan.
    test.setTimeout(60_000);
    await openSettings(page);

    for (const id of [10, 11, 12]) {
      await page.locator(`#set-tense-${id}`).check();
    }

    await expect(page.locator('#settings-status')).toBeHidden({ timeout: 30_000 });
    await expect(page.locator('#set-tense-10')).toBeChecked();
    await expect(page.locator('#set-tense-11')).toBeChecked();
    await expect(page.locator('#set-tense-12')).toBeChecked();

    await closeSettingsAndReturn(page);
    await page.reload();
    await openSettings(page);
    await expect(page.locator('#set-tense-10')).toBeChecked();
    await expect(page.locator('#set-tense-11')).toBeChecked();
    await expect(page.locator('#set-tense-12')).toBeChecked();
    await closeSettingsAndReturn(page);
  });

  test('oefenmodus schakelt tussen type-veld en reveal-modus en blijft bewaard', async ({
    page,
  }) => {
    await openSettings(page);

    await page.locator('#set-practice-mode').selectOption('reveal');
    await closeSettingsAndReturn(page);

    await expect(page.locator('#reveal')).toBeVisible();
    await expect(page.locator('#type-input')).toHaveCount(0);

    await page.reload();
    await waitForPracticeReady(page);
    await expect(page.locator('#reveal')).toBeVisible();

    await openSettings(page);
    await expect(page.locator('#set-practice-mode')).toHaveValue('reveal');
    await page.locator('#set-practice-mode').selectOption('type');
    await closeSettingsAndReturn(page);

    await expect(page.locator('#type-input')).toBeVisible();
  });

  test('automatische uitspraak bij onthullen blijft behouden na herladen', async ({ page }) => {
    await openSettings(page);
    await expect(page.locator('#set-autospeak')).toBeChecked();

    await page.locator('#set-autospeak').uncheck();
    await closeSettingsAndReturn(page);

    await page.reload();
    await openSettings(page);
    await expect(page.locator('#set-autospeak')).not.toBeChecked();

    await closeSettingsAndReturn(page);
  });

  test('Spaanse stem kiezen, beluisteren en bewaren na herladen', async ({ page }) => {
    // Browsers in CI hebben vaak geen stemmen; lever een vaste lijst zodat de
    // keuzelijst én de voice-toewijzing op de utterance testbaar zijn.
    await stubSpeech(page);
    await resetApp(page);
    await openSettings(page);

    const select = page.locator('#set-voice');
    await expect(select.locator('option')).toHaveCount(4);
    await select.selectOption({ label: 'Microsoft Elvira (es-ES)' });

    await page.locator('#btn-voice-sample').click();
    const spoken = await lastSpoken(page);
    expect(spoken).toEqual({
      text: 'Hola, ¿cómo estás?',
      voice: 'Microsoft Elvira',
      lang: 'es-ES',
    });

    await closeSettingsAndReturn(page);
    await page.reload();
    await openSettings(page);
    await expect(page.locator('#set-voice option:checked')).toHaveText('Microsoft Elvira (es-ES)');
    await closeSettingsAndReturn(page);
  });

  test('acties onderaan Instellingen houden afstand bij smal scherm', async ({ page }) => {
    await page.setViewportSize({ width: 480, height: 900 });
    await openSettings(page);

    const actions = page.locator('.settings-actions');
    await expect(actions).toHaveCSS('row-gap', '8px');

    const exportBox = (await page.locator('#btn-export').boundingBox())!;
    const resetBox = (await page.locator('#btn-reset').boundingBox())!;
    // Als de knoppen afbreken, mag Reset niet tegen Exporteer aan plakken.
    if (resetBox.y >= exportBox.y + exportBox.height) {
      expect(resetBox.y - (exportBox.y + exportBox.height)).toBeGreaterThanOrEqual(4);
    }
  });

  test('tijdenlijst staat in leervolgorde en uitgelijnde rijen', async ({ page }) => {
    await openSettings(page);

    const ids = await page
      .locator('.tense-group:has(legend:text-is("Indicativo")) input[data-tense]')
      .evaluateAll((elements) => elements.map((el) => (el as HTMLInputElement).dataset.tense));
    expect(ids.slice(0, 3)).toEqual(['1', '19', '34']);
    expect(ids.indexOf('4')).toBeLessThan(ids.indexOf('11'));

    const boxes = await tenseOptionBoxes(page, 'Indicativo');
    expect(boxes).toHaveLength(17);
    expect(new Set(boxes.map((box) => Math.round(box.x))).size).toBe(1);
    for (let i = 1; i < boxes.length; i += 1) {
      expect(boxes[i]!.y).toBeGreaterThanOrEqual(boxes[i - 1]!.bottom - 1);
    }

    const badgeRights = await page
      .locator('.tense-group:has(legend:text-is("Indicativo")) .level-badge')
      .evaluateAll((elements) =>
        elements.map((el) => Math.round(el.getBoundingClientRect().right))
      );
    expect(new Set(badgeRights).size).toBe(1);
  });

  test('tijdenlijst blijft op 480px binnen het scherm en overloopt niet', async ({ page }) => {
    await page.setViewportSize({ width: 480, height: 900 });
    await openSettings(page);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow).toBeLessThanOrEqual(1);

    for (const group of ['Indicativo', 'Subjuntivo', 'Imperativo']) {
      const boxes = await tenseOptionBoxes(page, group);
      expect(boxes.length).toBeGreaterThan(1);
      expect(new Set(boxes.map((box) => Math.round(box.x))).size).toBe(1);
      for (let i = 1; i < boxes.length; i += 1) {
        expect(boxes[i]!.y).toBeGreaterThanOrEqual(boxes[i - 1]!.bottom - 1);
      }
      for (const box of boxes) {
        expect(box.right).toBeLessThanOrEqual(481);
      }
    }
  });
});
