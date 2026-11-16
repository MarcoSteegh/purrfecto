import { Card, UserSettings, DEFAULT_SETTINGS, STORAGE_VERSION } from './types';

const SETTINGS_KEY = 'conjugato.settings';
const CARDS_KEY = 'conjugato.cards';

/** Migreer settings van elke eerdere versie naar STORAGE_VERSION. */
function migrateSettings(raw: UserSettings): UserSettings {
  const settings: UserSettings = { ...DEFAULT_SETTINGS, ...raw };

  if (settings.storageVersion === STORAGE_VERSION) return settings;

  // v0 → v1: nieuwe tense-ids (9–26) staan standaard uit voor bestaande gebruikers.
  if (settings.storageVersion < 1) {
    settings.enabledTenseIds = settings.enabledTenseIds.filter((id) => id < 9);
  }
  // v1 → v2: storageVersion wordt gezet op STORAGE_VERSION.
  settings.storageVersion = STORAGE_VERSION;

  return settings;
}

export function loadSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    const migrated = migrateSettings(parsed as UserSettings);
    // Persisteer gemigreerde data zodat volgende load direct goed is
    if (parsed.storageVersion !== STORAGE_VERSION) {
      saveSettings(migrated);
    }
    return migrated;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: UserSettings): void {
  try {
    s.storageVersion = STORAGE_VERSION;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch (err) {
    console.error('[Purrfecto] Instellingen opslaan mislukt (quota?):', err);
  }
}

/** Maak een Card-object met alleen SR-state (verb/tense/form/explanation worden in buildCards ingevuld). */
function makeSrCard(raw: Record<string, unknown>): Card {
  return {
    key: (raw.key as string) ?? '',
    verb: {
      id: 0,
      infinitive: '',
      translation_nl: '',
      group: 0,
      irregularity_type: null,
      frequency_rank: 9999,
      is_pro: false,
    },
    tense: { id: 0, mood: '', name_es: '', name_nl: '', sort_order: 0, is_pro_only: false },
    person: 0 as Card['person'],
    form: '',
    explanation: '',
    easeFactor: (raw.easeFactor as number) ?? 2.5,
    intervalDays: (raw.intervalDays as number) ?? 0,
    repetitions: (raw.repetitions as number) ?? 0,
    lastReviewed: (raw.lastReviewed as number | null) ?? null,
    nextReview: (raw.nextReview as number) ?? 0,
    totalCorrect: (raw.totalCorrect as number) ?? 0,
    totalIncorrect: (raw.totalIncorrect as number) ?? 0,
    streakCorrect: (raw.streakCorrect as number) ?? 0,
  };
}

/** Migreer cards van v1 (volledige kaarten) naar v2 (SR-state only). */
function migrateCards(rawCards: Record<string, unknown>[]): Record<string, unknown>[] {
  // v1 → v2: alleen SR-state velden behouden, rest weggooien om quota te besparen
  return rawCards.map((raw) => ({
    key: raw.key,
    easeFactor: raw.easeFactor ?? 2.5,
    intervalDays: raw.intervalDays ?? 0,
    repetitions: raw.repetitions ?? 0,
    lastReviewed: raw.lastReviewed ?? null,
    nextReview: raw.nextReview ?? 0,
    totalCorrect: raw.totalCorrect ?? 0,
    totalIncorrect: raw.totalIncorrect ?? 0,
    streakCorrect: raw.streakCorrect ?? 0,
  }));
}

export function loadCards(): Map<string, Card> {
  try {
    const raw = localStorage.getItem(CARDS_KEY);
    if (!raw) return new Map();
    const arr = JSON.parse(raw) as Record<string, unknown>[];
    if (arr.length === 0) return new Map();

    // Detecteer formaat: v1 (volledige kaarten met verb/tense) vs v2 (SR-state only)
    const isV1 = arr[0] && 'verb' in arr[0] && 'tense' in arr[0];

    if (isV1) {
      // Migreer v1 → v2: converteer naar SR-state only en sla op
      const migrated = migrateCards(arr);
      try {
        localStorage.setItem(CARDS_KEY, JSON.stringify(migrated));
      } catch (err) {
        console.error('[Purrfecto] Cards-migratie opslaan mislukt (quota?):', err);
      }
      const cards = new Map<string, Card>();
      for (const entry of migrated) {
        cards.set(entry.key as string, makeSrCard(entry));
      }
      return cards;
    }

    // v2: laad SR-state entries
    const cards = new Map<string, Card>();
    for (const entry of arr) {
      cards.set(entry.key as string, makeSrCard(entry));
    }
    return cards;
  } catch {
    return new Map();
  }
}

export function saveCards(cards: Map<string, Card>): void {
  // Sla alleen SR-state op (geen verb/tense/form/explanation) om quota te besparen
  const srEntries = [...cards.values()].map((c) => ({
    key: c.key,
    easeFactor: c.easeFactor,
    intervalDays: c.intervalDays,
    repetitions: c.repetitions,
    lastReviewed: c.lastReviewed,
    nextReview: c.nextReview,
    totalCorrect: c.totalCorrect,
    totalIncorrect: c.totalIncorrect,
    streakCorrect: c.streakCorrect,
  }));
  try {
    localStorage.setItem(CARDS_KEY, JSON.stringify(srEntries));
  } catch (err) {
    console.error('[Purrfecto] Voortgang opslaan mislukt (quota?):', err);
  }
}

export function exportData(cards: Map<string, Card>, settings: UserSettings): string {
  return JSON.stringify(
    {
      version: 2,
      exportedAt: new Date().toISOString(),
      settings,
      cards: [...cards.values()],
    },
    null,
    2
  );
}
