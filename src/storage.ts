import { Card, UserSettings, DEFAULT_SETTINGS, STORAGE_VERSION } from './types';

const SETTINGS_KEY = 'conjugato.settings';
const CARDS_KEY = 'conjugato.cards';

// ── IndexedDB configuratie (automatische backup-valveiligheid) ──
const IDB_NAME = 'purrfecto-backup';
const IDB_VERSION = 1;
const IDB_STORE_SETTINGS = 'settings';
const IDB_STORE_CARDS = 'cards';

function openIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(IDB_NAME, IDB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE_SETTINGS)) {
        db.createObjectStore(IDB_STORE_SETTINGS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(IDB_STORE_CARDS)) {
        db.createObjectStore(IDB_STORE_CARDS, { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Schrijf settings en cards naar IndexedDB (alleen als autoBackupEnabled). */
export async function backupToIDB(cards: Map<string, Card>, settings: UserSettings): Promise<void> {
  if (!settings.autoBackupEnabled) return;
  try {
    const db = await openIDB();
    const tx = db.transaction(
      [IDB_STORE_SETTINGS, IDB_STORE_CARDS],
      'readwrite'
    ) as IDBTransaction & { done: Promise<void> };
    tx.objectStore(IDB_STORE_SETTINGS).put({ id: 'current', ...settings });
    for (const c of cards.values()) {
      tx.objectStore(IDB_STORE_CARDS).put(c);
    }
    await tx.done;
    db.close();
  } catch (err) {
    console.error('[Purrfecto] IndexedDB backup mislukt:', err);
  }
}

/** Herstel settings en cards uit IndexedDB. Retourneert null bij fout of leeg. */
export async function restoreFromIDB(): Promise<{
  settings: UserSettings;
  cards: Map<string, Card>;
} | null> {
  try {
    const db = await openIDB();
    const tx = db.transaction(
      [IDB_STORE_SETTINGS, IDB_STORE_CARDS],
      'readonly'
    ) as IDBTransaction & { done: Promise<void> };
    const settingsReq = tx.objectStore(IDB_STORE_SETTINGS).get('current');
    const cardsReq = tx.objectStore(IDB_STORE_CARDS).getAll();
    await tx.done;
    db.close();

    const settingsRaw = await new Promise<UserSettings | undefined>((resolve) => {
      settingsReq.onsuccess = () => resolve(settingsReq.result);
      settingsReq.onerror = () => resolve(undefined);
    });
    const cardsRaw = await new Promise<Record<string, unknown>[] | undefined>((resolve) => {
      cardsReq.onsuccess = () => resolve(cardsReq.result);
      cardsReq.onerror = () => resolve(undefined);
    });

    if (!settingsRaw || !cardsRaw || cardsRaw.length === 0) return null;

    const cards = new Map<string, Card>();
    for (const entry of cardsRaw) {
      const card = makeSrCard(entry);
      cards.set(card.key, card);
    }

    return { settings: settingsRaw as UserSettings, cards };
  } catch (err) {
    console.error('[Purrfecto] IndexedDB restore mislukt:', err);
    return null;
  }
}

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

/** Herstel settings uit IndexedDB als localStorage leeg of corrupte is. */
export async function loadSettingsWithFallback(): Promise<UserSettings> {
  const local = loadSettings();
  // Als localStorage standaardwaarden teruggeeft (dus niets opgeslagen), probeer IDB
  if (
    local.storageVersion === DEFAULT_SETTINGS.storageVersion &&
    JSON.stringify(local) === JSON.stringify(DEFAULT_SETTINGS)
  ) {
    const restored = await restoreFromIDB();
    if (restored) return restored.settings;
  }
  return local;
}

export function saveSettings(s: UserSettings): void {
  try {
    s.storageVersion = STORAGE_VERSION;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch (err) {
    console.error('[Purrfecto] Instellingen opslaan mislukt (quota?):', err);
  }
}

/** Schrijf settings naar localStorage én (optioneel) IndexedDB. */
export async function saveSettingsWithBackup(s: UserSettings): Promise<void> {
  saveSettings(s);
  // backupToIDB wordt aangeroepen door de aanroepende code samen met saveCards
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

/** Herstel cards uit IndexedDB als localStorage leeg is. */
export async function loadCardsWithFallback(): Promise<Map<string, Card>> {
  const local = loadCards();
  if (local.size === 0) {
    const restored = await restoreFromIDB();
    if (restored) return restored.cards;
  }
  return local;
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

/** Schrijf cards naar localStorage én (optioneel) IndexedDB. */
export async function saveCardsWithBackup(
  cards: Map<string, Card>,
  settings: UserSettings
): Promise<void> {
  saveCards(cards);
  await backupToIDB(cards, settings);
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
