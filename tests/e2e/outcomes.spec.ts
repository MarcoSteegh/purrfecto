import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { parseVerbs, TENSES } from '../../src/data';
import { ConjugationEngine, tenseKey } from '../../src/engine/conjugation';
import { Person } from '../../src/types';
import {
  closeSettingsAndReturn,
  gradeCard,
  openSettings,
  resetApp,
  waitForPracticeReady,
} from './helpers';

const verbs = parseVerbs(readFileSync('public/content/verbs_new.csv', 'utf8'));
const engine = new ConjugationEngine();
const PERSON_BY_LABEL: Record<string, Person> = {
  yo: Person.Yo,
  tú: Person.Tu,
  'él/ella': Person.El,
  nosotros: Person.Nosotros,
  vosotros: Person.Vosotros,
  'ellos/ellas': Person.Ellos,
};

/** Verwachte vorm voor de kaart die op dat moment in beeld is. */
function expectedForm(tenseText: string, infinitive: string, personLabel: string): string {
  const [nameEs, nameNl] = tenseText.split('·').map((part) => part.trim());
  const tense = TENSES.find((t) => t.name_es === nameEs && t.name_nl === nameNl);
  if (!tense) throw new Error(`Onbekende tijd: ${tenseText}`);
  const verb = verbs.find((v) => v.infinitive === infinitive);
  if (!verb) throw new Error(`Onbekend werkwoord: ${infinitive}`);
  const person = PERSON_BY_LABEL[personLabel];
  if (person === undefined) throw new Error(`Onbekende persoon: ${personLabel}`);
  const form = engine.conjugate(verb, tenseKey(tense.mood, tense.name_es), person)?.form;
  if (!form) throw new Error(`Geen vorm voor ${infinitive}/${nameEs}/${personLabel}`);
  return form;
}

test.describe('Uitkomsten voor de gebruiker', () => {
  test.beforeEach(async ({ page }) => {
    // De app eert prefers-reduced-motion: feedback-animaties van 0,25–0,3 s
    // maken grade-knoppen anders tijdelijk instabiel voor Playwright.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await resetApp(page);
  });

  test('verkeerd antwoord toont uitleg en een Again-kaart komt terug', async ({ page }) => {
    test.setTimeout(120_000);
    await openSettings(page);
    await page.locator('#set-goal').fill('20'); // geen samenvatting tijdens deze test
    await page.locator('#set-goal').press('Enter');
    await closeSettingsAndReturn(page);

    const identity = {
      prompt: (await page.locator('.prompt').innerText()).trim(),
      tense: (await page.locator('.tense').innerText()).trim(),
    };

    const input = page.locator('#type-input');
    await input.fill('duidelijk-verkeerd');
    await input.press('Enter');

    await expect(page.locator('.feedback.wrong')).toContainText('duidelijk-verkeerd');
    const correctForm = (await page.locator('.answer.ok').innerText()).trim();
    expect(correctForm.length).toBeGreaterThan(0);
    await expect(page.locator('.explanation')).not.toBeEmpty();
    await expect(page.locator('#app-live-region')).toContainText(`Juist is: ${correctForm}.`);

    await page.click('[data-grade="0"]'); // Again
    await expect(page.locator('[data-grade="0"]')).toBeHidden();
    await expect(page.locator('#reveal')).toBeVisible();
    await expect(page.locator('.progress-label')).toHaveText('0 / 20 kaarten');

    // Again-kaarten komen gemiddeld elke vijfde kaart terug: na vier gewone
    // antwoorden is de oorspronkelijke kaart weer actueel.
    for (let i = 0; i < 4; i++) await gradeCard(page, 3);
    expect((await page.locator('.prompt').innerText()).trim()).toBe(identity.prompt);
    expect((await page.locator('.tense').innerText()).trim()).toBe(identity.tense);
    await expect(page.locator('.progress-label')).toHaveText('4 / 20 kaarten');
  });

  test('correct getypt antwoord telt mee en de samenvatting toont 100%', async ({ page }) => {
    test.setTimeout(120_000);
    await openSettings(page);
    await page.locator('#set-goal').fill('5');
    await page.locator('#set-goal').press('Enter');
    await closeSettingsAndReturn(page);

    // De kaart in beeld bepaalt zelf welke tijd en persoon verwacht worden;
    // geen tijdenselectie wijzigen, want dat bouwt kaarten asynchroon op.
    const tenseText = (await page.locator('.tense').textContent())?.trim() ?? '';
    const verb = (await page.locator('.prompt b').innerText()).trim();
    const person = (await page.locator('.person').innerText()).trim();
    const form = expectedForm(tenseText, verb, person);
    await page.locator('#type-input').fill(form);
    await page.locator('#type-input').press('Enter');

    await expect(page.locator('.feedback.correct')).toContainText('Correct!');
    // Het cijfer bepaalt de voortgang, niet het getypte antwoord op zich.
    await gradeCard(page, 3);
    await expect(page.locator('.progress-label')).toContainText('1 / 5 kaarten');

    for (let i = 0; i < 4; i++) await gradeCard(page, 3);
    await expect(page.locator('.summary')).toBeVisible();
    await expect(page.locator('.summary .stat b').nth(0)).toHaveText('5');
    await expect(page.locator('.summary .stat b').nth(1)).toHaveText('100%');

    await page.click('#btn-continue');
    await waitForPracticeReady(page);
    await expect(page.locator('.progress-label')).toContainText('5 / 15 kaarten');
  });

  test('tijdkeuze en voortgang blijven behouden na herladen', async ({ page }) => {
    test.setTimeout(120_000);
    await openSettings(page);
    await page.getByRole('button', { name: 'Alles uit' }).click();
    await expect(page.locator('[data-tense]:checked')).toHaveCount(0, { timeout: 30_000 });
    await page.locator('#set-tense-4').check(); // Futuro simple
    await page.locator('#set-goal').fill('5');
    await page.locator('#set-goal').press('Enter');
    // De tijdenselectie bouwt kaarten asynchroon op. Het statuselement is
    // aanwezig zolang die opbouw (of het opslaan) loopt; pas daarna is de kaart
    // in beeld definitief en kunnen we veilig beoordelen.
    await expect(page.locator('#settings-status')).toBeHidden({ timeout: 30_000 });
    await closeSettingsAndReturn(page);

    await expect(page.locator('.tense')).toContainText('Futuro simple');
    await gradeCard(page, 3);
    await expect(page.locator('.progress-label')).toContainText('1 / 5 kaarten');

    await page.reload();
    await waitForPracticeReady(page);
    await expect(page.locator('.tense')).toContainText('Futuro simple');
    await expect(page.locator('.progress-label')).toContainText('1 / 5 kaarten');

    await openSettings(page);
    await expect(page.locator('#set-tense-4')).toBeChecked();
    await expect(page.locator('[data-tense]:checked')).toHaveCount(1);
  });

  test('futuro próximo toont de verwachte ir + infinitief-vorm', async ({ page }) => {
    test.setTimeout(120_000);
    await openSettings(page);
    await page.getByRole('button', { name: 'Alles uit' }).click();
    await expect(page.locator('[data-tense]:checked')).toHaveCount(0, { timeout: 30_000 });
    await page.locator('#set-tense-34').check();
    // Wacht tot de asynchrone kaartopbouw klaar is voordat we de kaart lezen.
    await expect(page.locator('#settings-status')).toBeHidden({ timeout: 30_000 });
    await closeSettingsAndReturn(page);

    await expect(page.locator('.tense')).toContainText('Futuro próximo');
    const tenseText = (await page.locator('.tense').textContent())?.trim() ?? '';
    const verb = (await page.locator('.prompt b').innerText()).trim();
    const person = (await page.locator('.person').innerText()).trim();
    const form = expectedForm(tenseText, verb, person);

    await page.locator('#type-input').fill(form);
    await page.locator('#type-input').press('Enter');

    await expect(page.locator('.feedback.correct')).toContainText('Correct!');
    await expect(page.locator('.answer.ok')).toContainText(form);
    await expect(page.locator('.explanation')).toContainText('Futuro próximo');
  });
});
