import { Page, expect } from '@playwright/test';

/**
 * Wacht tot de app volledig geladen is en de eerste oefenkaart zichtbaar is.
 * CSV's worden asynchroon geladen, daarom een ruime timeout.
 */
export async function waitForPracticeReady(page: Page): Promise<void> {
  await page.waitForSelector('#app', { state: 'visible', timeout: 60_000 });
  await page.waitForSelector('#type-input, #reveal, [data-grade]', {
    state: 'visible',
    timeout: 30_000,
  });
}

export interface SpokenUtterance {
  text: string;
  voice: string | null;
  lang?: string;
}

/**
 * Vervang Web Speech door een vaste Spaanse stem en bewaar de laatste utterance
 * op `window.__spoken`. Browsers in CI hebben vaak helemaal geen stemmen.
 */
export async function stubSpeech(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const voices = [
      { name: 'Microsoft Helvia', lang: 'es-ES', voiceURI: 'helvia', localService: true },
      { name: 'Microsoft Elvira', lang: 'es-ES', voiceURI: 'elvira', localService: true },
      { name: 'English US', lang: 'en-US', voiceURI: 'en', localService: true },
    ];
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => voices,
        cancel: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        speak: (utterance: { text: string; voice?: { name?: string }; lang?: string }) => {
          const target = window as unknown as {
            __spoken?: { text: string; voice: string | null; lang?: string };
          };
          target.__spoken = {
            text: utterance.text,
            voice: utterance.voice?.name ?? null,
            lang: utterance.lang,
          };
        },
      },
    });
    class FakeUtterance {
      text: string;
      voice: unknown = null;
      lang = '';
      rate = 1;
      constructor(text: string) {
        this.text = text;
      }
    }
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      configurable: true,
      value: FakeUtterance,
    });
  });
}

/** De laatst uitgesproken tekst, of undefined als er nog niets is uitgesproken. */
export async function lastSpoken(page: Page): Promise<SpokenUtterance | undefined> {
  return page.evaluate(
    () => (window as unknown as { __spoken?: SpokenUtterance }).__spoken ?? undefined
  );
}

/** Wis localStorage en reload de pagina voor een schone teststatus. */
export async function resetApp(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForSelector('#app', { state: 'visible', timeout: 60_000 });

  await page.evaluate(async () => {
    localStorage.removeItem('conjugato.settings');
    localStorage.removeItem('conjugato.cards');
    localStorage.removeItem('conjugato.insights');
    localStorage.removeItem('conjugato.sessionState');
    localStorage.removeItem('conjugato.undoMeta');
    localStorage.removeItem('conjugato.undoBackup');
    localStorage.removeItem('conjugato.tabSync');
    localStorage.removeItem('conjugato.installDismissedUntil');
    // Wis ook IndexedDB voor een schone slate per test. Belangrijk: wacht op
    // afronding, anders kan een achterstallige delete de pas opgeslagen data
    // van de volgende test weer weggooien.
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase('purrfecto-backup');
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      // Voorkom een hangende test als een oude verbinding het wissen blokkeert.
      setTimeout(() => resolve(), 5000);
    });
  });

  await page.reload();
  await waitForPracticeReady(page);
}

/** Navigeer naar een view via de data-view knoppen en wacht tot de view actief is. */
export async function goToView(page: Page, view: string): Promise<void> {
  const button = page.locator(`[data-view="${view}"]`);
  await button.click();
  await expect(button).toHaveClass(/active/);
}

/** Open de instellingenpagina. */
export async function openSettings(page: Page): Promise<void> {
  await goToView(page, 'settings');
}

/** Keer terug naar de oefen-view en wacht tot deze klaar is. */
export async function closeSettingsAndReturn(page: Page): Promise<void> {
  await goToView(page, 'practice');
  await waitForPracticeReady(page);
}

/**
 * Beoordeel de huidige kaart met een grade (0=Again, 1=Hard, 2=Good, 3=Easy).
 * De grade-knoppen zijn pas zichtbaar nadat het antwoord onthuld is.
 */
export async function gradeCard(page: Page, grade: 0 | 1 | 2 | 3): Promise<void> {
  const gradeBtn = page.locator(`[data-grade="${grade}"]`);
  const revealBtn = page.locator('#reveal');

  // Wacht met auto-retry op een stabiele kaart: ofwel al grade-knoppen (bijv. na
  // een correct getypt antwoord), ofwel de reveal-knop van een nieuwe kaart.
  // Dit voorkomt dat we klikken terwijl de grade-transitie van de vorige kaart
  // nog loopt (de app wacht op de feedback-animatie vóór nextCard()).
  await expect(gradeBtn.or(revealBtn).first()).toBeVisible({ timeout: 30_000 });

  // Onthul het antwoord alleen als de grade-knoppen nog niet zichtbaar zijn.
  if (!(await gradeBtn.isVisible())) {
    await revealBtn.click();
    await expect(gradeBtn).toBeVisible({ timeout: 15_000 });
  }
  await gradeBtn.click();

  // Wacht tot de grade-transitie is afgelopen én de volgende kaart volledig
  // gerenderd is (reveal-knop weer zichtbaar). Zonder deze synchronisatie kan een
  // volgende aanroep op een oude kaart klikken, die door nextCard() wordt vervangen
  // waardoor de grade-knoppen verdwijnen en de test timeout krijgt.
  await expect(gradeBtn).toBeHidden({ timeout: 15_000 });
  // Na het laatste cijfer van het dagdoel verschijnt de samenvatting in plaats
  // van een nieuwe kaart; beide zijn geldige uitkomsten van een beoordeling.
  await expect(revealBtn.or(page.locator('.summary'))).toBeVisible({ timeout: 15_000 });
}

/** Typ een antwoord in het typing-veld en dien het in. */
export async function typeAnswer(page: Page, answer: string): Promise<void> {
  const input = page.locator('#type-input');
  if ((await input.count()) === 0) return;
  await input.fill(answer);
  await input.press('Enter');
  await page.waitForTimeout(400);
}

/** Accepteer een confirm-dialoog (bijv. reset). */
export async function acceptDialog(page: Page): Promise<void> {
  page.on('dialog', (dialog) => dialog.accept());
}

export interface StorageDiagnosticsSnapshot {
  mode: string;
  cards: number;
  localStorageBytes: number;
  cacheBytes: number;
  lastGradeWriteMs: number | null;
}

/** Dev-diagnose van de app (alleen beschikbaar op de Vite dev-server). */
export async function storageDiagnostics(page: Page): Promise<StorageDiagnosticsSnapshot | null> {
  return page.evaluate(
    () =>
      (
        window as unknown as { __purrfectoStorage?: () => StorageDiagnosticsSnapshot }
      ).__purrfectoStorage?.() ?? null
  );
}

/** Tel de SR-state-records in de primaire IndexedDB-store (zonder alles te laden). */
export async function countStoredCards(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const open = indexedDB.open('purrfecto-backup');
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('cards', 'readonly');
          const count = tx.objectStore('cards').count();
          count.onsuccess = () => resolve(count.result);
          count.onerror = () => reject(count.error);
          tx.oncomplete = () => db.close();
        };
        open.onerror = () => reject(open.error);
      })
  );
}

/** Lees de opgeslagen settings rechtstreeks uit de primaire IndexedDB-store. */
export async function readStoredSettings(page: Page): Promise<Record<string, unknown> | null> {
  return page.evaluate(
    () =>
      new Promise<Record<string, unknown> | null>((resolve, reject) => {
        const open = indexedDB.open('purrfecto-backup');
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('settings', 'readonly');
          const req = tx.objectStore('settings').get('current');
          req.onsuccess = () => resolve((req.result as Record<string, unknown>) ?? null);
          req.onerror = () => reject(req.error);
          tx.oncomplete = () => db.close();
        };
        open.onerror = () => reject(open.error);
      })
  );
}

/** Lees de SR-state rechtstreeks uit de primaire IndexedDB-store. */
export async function readStoredCards(page: Page): Promise<Record<string, unknown>[]> {
  return page.evaluate(
    () =>
      new Promise<Record<string, unknown>[]>((resolve, reject) => {
        const open = indexedDB.open('purrfecto-backup');
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('cards', 'readonly');
          const all = tx.objectStore('cards').getAll();
          all.onsuccess = () => resolve(all.result as Record<string, unknown>[]);
          all.onerror = () => reject(all.error);
          tx.oncomplete = () => db.close();
        };
        open.onerror = () => reject(open.error);
      })
  );
}
