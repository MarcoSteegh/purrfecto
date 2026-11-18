import { Card, UserSettings, DEFAULT_SETTINGS, STORAGE_VERSION } from './types';
import { errorCategory } from './data';
import { isDue } from './engine/spacedRepetition';

const SETTINGS_KEY = 'conjugato.settings';
const CARDS_KEY = 'conjugato.cards';

// ── Centrale opslagfoutmelding ──
// Alle vangsten in deze module melden via dezelfde handler. De app kan die
// handler vervangen door een UI-toast; tests kunnen hem resetten.
type StorageErrorHandler = (context: string, err: unknown) => void;

const defaultStorageErrorHandler: StorageErrorHandler = (context, err) => {
  console.error(`[Purrfecto] ${context}:`, err);
};

let storageErrorHandler: StorageErrorHandler = defaultStorageErrorHandler;

export function setStorageErrorHandler(handler: StorageErrorHandler): void {
  storageErrorHandler = handler;
}

export function resetStorageErrorHandler(): void {
  storageErrorHandler = defaultStorageErrorHandler;
}

export function reportStorageError(context: string, err: unknown): void {
  storageErrorHandler(context, err);
}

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

/** Wacht tot een IndexedDB-transactie is voltooid (of afgebroken). */
function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

/** Wacht op het resultaat van een IndexedDB-request. */
function reqDone<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Schrijf settings en cards naar IndexedDB (alleen als autoBackupEnabled). */
export async function backupToIDB(cards: Map<string, Card>, settings: UserSettings): Promise<void> {
  if (!settings.autoBackupEnabled) return;
  try {
    const db = await openIDB();
    const tx = db.transaction([IDB_STORE_SETTINGS, IDB_STORE_CARDS], 'readwrite');
    tx.objectStore(IDB_STORE_SETTINGS).put({ id: 'current', ...settings });
    for (const c of cards.values()) {
      tx.objectStore(IDB_STORE_CARDS).put(c);
    }
    await txDone(tx);
    db.close();
  } catch (err) {
    reportStorageError('IndexedDB backup mislukt', err);
  }
}

/** Herstel settings en cards uit IndexedDB. Retourneert null bij fout of leeg. */
export async function restoreFromIDB(): Promise<{
  settings: UserSettings;
  cards: Map<string, Card>;
} | null> {
  try {
    const db = await openIDB();
    const tx = db.transaction([IDB_STORE_SETTINGS, IDB_STORE_CARDS], 'readonly');
    const settingsReq = tx.objectStore(IDB_STORE_SETTINGS).get('current');
    const cardsReq = tx.objectStore(IDB_STORE_CARDS).getAll();
    // Handlers vóór het wachten zetten: de success-events kunnen al zijn afgevuurd.
    const settingsRaw = (await reqDone(settingsReq)) as UserSettings | undefined;
    const cardsRaw = (await reqDone(cardsReq)) as Record<string, unknown>[];
    await txDone(tx);
    db.close();

    if (!settingsRaw || !cardsRaw || cardsRaw.length === 0) return null;

    const cards = new Map<string, Card>();
    for (const entry of cardsRaw) {
      const card = makeSrCard(entry);
      cards.set(card.key, card);
    }

    // Migreer settings uit IDB ook
    const migrated = migrateSettings(settingsRaw as UserSettings);
    return { settings: migrated, cards };
  } catch (err) {
    reportStorageError('IndexedDB restore mislukt', err);
    return null;
  }
}

/** Migreer settings van elke eerdere versie naar STORAGE_VERSION. */
function migrateSettings(raw: UserSettings): UserSettings {
  const settings: UserSettings = { ...DEFAULT_SETTINGS, ...raw };

  // Zorg dat streak-velden altijd geldige waarden hebben (oude data kan undefined bevatten)
  settings.currentStreak = typeof settings.currentStreak === 'number' ? settings.currentStreak : 0;
  settings.longestStreak = typeof settings.longestStreak === 'number' ? settings.longestStreak : 0;
  settings.lastPracticeDate =
    typeof settings.lastPracticeDate === 'string' ? settings.lastPracticeDate : '';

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
    // Persisteer gemigreerde/genormaliseerde data zodat volgende load direct goed is
    if (
      parsed.storageVersion !== STORAGE_VERSION ||
      parsed.currentStreak === undefined ||
      parsed.longestStreak === undefined ||
      parsed.lastPracticeDate === undefined
    ) {
      saveSettings(migrated);
    }
    return migrated;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/** Herstel settings uit IndexedDB als localStorage leeg of corrupte is. */
export async function loadSettingsWithFallback(): Promise<UserSettings> {
  const raw = localStorage.getItem(SETTINGS_KEY);
  // Als localStorage leeg of corrupt is, probeer van IndexedDB te herstellen
  if (!raw) {
    const restored = await restoreFromIDB();
    if (restored) return restored.settings;
    return { ...DEFAULT_SETTINGS };
  }
  const local = loadSettings();
  return local;
}

export function saveSettings(s: UserSettings): void {
  try {
    s.storageVersion = STORAGE_VERSION;
    // Zorg dat streak-velden altijd geldige waarden hebben
    s.currentStreak = typeof s.currentStreak === 'number' ? s.currentStreak : 0;
    s.longestStreak = typeof s.longestStreak === 'number' ? s.longestStreak : 0;
    s.lastPracticeDate = typeof s.lastPracticeDate === 'string' ? s.lastPracticeDate : '';
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch (err) {
    reportStorageError('Instellingen opslaan mislukt (quota?)', err);
  }
}

/** Schrijf settings naar localStorage én (optioneel) IndexedDB. */
export async function saveSettingsWithBackup(s: UserSettings): Promise<void> {
  saveSettings(s);
  // backupToIDB wordt aangeroepen door de aanroepende code samen met saveCards
}

/** Maak een Card-object met alleen SR-state (verb/tense/form/explanation worden in buildCards ingevuld). */
function makeSrCard(raw: Record<string, unknown>): Card {
  const key = (raw.key as string) ?? '';
  // person staat niet in de SR-state; haal het uit de key (${verbId}:${tenseId}:${person})
  const personFromKey = Number(key.split(':')[2]);
  return {
    key,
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
    person:
      personFromKey >= 1 && personFromKey <= 6
        ? (personFromKey as Card['person'])
        : (0 as Card['person']),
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
        reportStorageError('Cards-migratie opslaan mislukt (quota?)', err);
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
    reportStorageError('Voortgang opslaan mislukt (quota?)', err);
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

/**
 * Lees een JSON-backup (zoals door exportData gemaakt) en return de SR-state.
 * Valideert het formaat zodat een willekeurig JSON-bestand de app niet corrumpeert.
 */
export function importData(json: string): { settings: UserSettings; cards: Map<string, Card> } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Het bestand bevat geen geldige JSON.');
  }
  if (!parsed || typeof parsed !== 'object') throw new Error('Onbekend backupformaat.');
  const data = parsed as {
    version?: number;
    settings?: Partial<UserSettings>;
    cards?: Record<string, unknown>[];
  };
  if (!Array.isArray(data.cards)) throw new Error('Geen kaarten gevonden in het bestand.');
  if (data.version !== undefined && data.version > STORAGE_VERSION) {
    throw new Error(`Backupversie ${data.version} wordt niet ondersteund.`);
  }

  const settings = migrateSettings({
    ...DEFAULT_SETTINGS,
    ...(data.settings ?? {}),
  } as UserSettings);
  const cards = new Map<string, Card>();
  for (const raw of data.cards) {
    if (!raw || typeof raw.key !== 'string' || raw.key.length === 0) continue;
    cards.set(raw.key, makeSrCard(raw));
  }
  return { settings, cards };
}

const PERSON_LABEL_NL: Record<number, string> = {
  1: 'ik',
  2: 'jij',
  3: 'hij/zij',
  4: 'wij',
  5: 'jullie',
  6: 'zij',
};

/** Exporteer alle statistieken als JSON: kaarten, sessie-stats, en aggregaties. */
export function exportStats(cards: Map<string, Card>, settings: UserSettings): string {
  const now = Date.now();
  const all = [...cards.values()];
  const reviewed = all.filter((c) => c.lastReviewed !== null);
  const due = all.filter((c) => isDue(c, now));
  const correct = reviewed.reduce((s, c) => s + c.totalCorrect, 0);
  const incorrect = reviewed.reduce((s, c) => s + c.totalIncorrect, 0);
  const totalAnswered = correct + incorrect;
  const accuracy = totalAnswered > 0 ? correct / totalAnswered : 0;

  const hardest = all
    .filter((c) => c.totalIncorrect > 0)
    .sort((a, b) => {
      const accA =
        a.totalCorrect + a.totalIncorrect > 0
          ? a.totalCorrect / (a.totalCorrect + a.totalIncorrect)
          : 1;
      const accB =
        b.totalCorrect + b.totalIncorrect > 0
          ? b.totalCorrect / (b.totalCorrect + b.totalIncorrect)
          : 1;
      if (accA !== accB) return accA - accB;
      return b.totalIncorrect - a.totalIncorrect;
    })
    .slice(0, 10)
    .map((c) => ({
      verb: c.verb.infinitive,
      tense: c.tense.name_es,
      tense_nl: c.tense.name_nl,
      person: PERSON_LABEL_NL[c.person],
      correct: c.totalCorrect,
      incorrect: c.totalIncorrect,
      accuracy:
        c.totalCorrect + c.totalIncorrect > 0
          ? Math.round((c.totalCorrect / (c.totalCorrect + c.totalIncorrect)) * 100)
          : 100,
    }));

  const byVerb: Map<string, { verb: string; correct: number; incorrect: number }> = new Map();
  for (const c of reviewed) {
    const name = c.verb.infinitive;
    const entry = byVerb.get(name) ?? { verb: name, correct: 0, incorrect: 0 };
    entry.correct += c.totalCorrect;
    entry.incorrect += c.totalIncorrect;
    byVerb.set(name, entry);
  }
  const verbStats = [...byVerb.values()]
    .filter((v) => v.incorrect > 0)
    .sort((a, b) => {
      const accA = a.correct + a.incorrect > 0 ? a.correct / (a.correct + a.incorrect) : 1;
      const accB = b.correct + b.incorrect > 0 ? b.correct / (b.correct + b.incorrect) : 1;
      return accA - accB;
    })
    .slice(0, 10)
    .map((v) => ({
      verb: v.verb,
      correct: v.correct,
      incorrect: v.incorrect,
      accuracy:
        v.correct + v.incorrect > 0
          ? Math.round((v.correct / (v.correct + v.incorrect)) * 100)
          : 100,
    }));

  const errorCategories: Map<
    string,
    { category: string; cards: number; correct: number; incorrect: number }
  > = new Map();
  for (const c of reviewed) {
    const category = errorCategory(c.verb.irregularity_type, c.tense.id);

    const entry = errorCategories.get(category) ?? { category, cards: 0, correct: 0, incorrect: 0 };
    entry.cards += 1;
    entry.correct += c.totalCorrect;
    entry.incorrect += c.totalIncorrect;
    errorCategories.set(category, entry);
  }
  const categoryStats = [...errorCategories.values()]
    .filter((e) => e.incorrect > 0)
    .sort((a, b) => {
      const accA = a.correct + a.incorrect > 0 ? a.correct / (a.correct + a.incorrect) : 1;
      const accB = b.correct + b.incorrect > 0 ? b.correct / (b.correct + b.incorrect) : 1;
      return accA - accB;
    })
    .map((e) => ({
      category: e.category,
      cards: e.cards,
      correct: e.correct,
      incorrect: e.incorrect,
      accuracy:
        e.correct + e.incorrect > 0
          ? Math.round((e.correct / (e.correct + e.incorrect)) * 100)
          : 100,
    }));

  return JSON.stringify(
    {
      version: 2,
      exportedAt: new Date().toISOString(),
      summary: {
        totalCards: all.length,
        dueCards: due.length,
        reviewedCards: reviewed.length,
        correct,
        incorrect,
        accuracy: Math.round(accuracy * 100),
        streakCurrent: settings.currentStreak,
        streakLongest: settings.longestStreak,
        dailyGoal: settings.dailyGoal,
      },
      hardestCards: hardest,
      hardestVerbs: verbStats,
      errorCategories: categoryStats,
    },
    null,
    2
  );
}
