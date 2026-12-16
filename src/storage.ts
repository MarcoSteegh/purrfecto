import {
  Card,
  UserSettings,
  DEFAULT_SETTINGS,
  QueueFilter,
  STORAGE_VERSION,
  normalizePracticeMode,
} from './types';
import { normalizeVoiceChoice } from './speechVoices';
import { errorCategory } from './data';
import { isDue } from './engine/spacedRepetition';
import {
  jsonBytes,
  LOCAL_CACHE_LIMIT_BYTES,
  MAX_IMPORT_BYTES,
  MAX_IMPORT_CARDS,
  MAX_IMPORT_KEY_LENGTH,
  MAX_IMPORT_TENSE_IDS,
  toSrEntry,
} from './storageFootprint';
import { flushInsights, getInsights, parseInsights, type LocalInsights } from './insights';
import { markLocalWrite, type WriteReason } from './tabSync';

const SETTINGS_KEY = 'conjugato.settings';
const CARDS_KEY = 'conjugato.cards';
const QUEUE_FILTERS: QueueFilter[] = ['due', 'all', 'hard', 'hardest'];

// ── Centrale opslagfoutmelding ──
// De handler staat in een eigen module zodat ook inzichten en oefenstaat hem
// kunnen gebruiken. Hier opnieuw geëxporteerd voor de bestaande callers.
import { reportStorageError } from './storageErrors';
export {
  reportStorageError,
  setStorageErrorHandler,
  resetStorageErrorHandler,
  type StorageErrorHandler,
  type StorageErrorKind,
} from './storageErrors';

// ── IndexedDB configuratie (primaire opslag) ──
const IDB_NAME = 'purrfecto-backup';
const IDB_VERSION = 2;
const IDB_STORE_SETTINGS = 'settings';
const IDB_STORE_CARDS = 'cards';
const IDB_STORE_UNDO = 'undo';
const IDB_SETTINGS_ID = 'current';
const IDB_META_ID = 'meta';
const IDB_UNDO_ID = 'latest';
/** Fallback als IndexedDB niet beschikbaar is (grote snapshots passen niet altijd in localStorage). */
const UNDO_FALLBACK_KEY = 'conjugato.undoBackup';

export interface UndoRecord {
  id: typeof IDB_UNDO_ID;
  savedAt: number;
  reason: 'import' | 'reset';
  /** JSON met settings, kaarten, inzichten en oefenstaat. */
  data: string;
}

interface StorageMeta {
  id: typeof IDB_META_ID;
  primaryMigrationDone: boolean;
  migratedAt: number;
  storageVersion: number;
}

type StorageMode = 'indexeddb' | 'localstorage';

let storageMode: StorageMode = 'localstorage';
/** Pas ná een echte controle weten we of de primaire opslag bruikbaar is. */
let primaryStorageChecked = false;
let migrationDone = false;
let lastKnownCardCount = 0;
let lastGradeWriteMs: number | null = null;

function markPrimaryStorageAvailable(): void {
  storageMode = 'indexeddb';
  primaryStorageChecked = true;
}

function markFallbackStorage(): void {
  storageMode = 'localstorage';
  primaryStorageChecked = true;
}

/** Waar als IndexedDB is gecontroleerd én beschikbaar (ook voor foutmeldingen). */
export function isPrimaryStorageSafe(): boolean {
  return primaryStorageChecked && storageMode === 'indexeddb';
}

/**
 * Product-veilig gezondheidssignaal voor de UI. Vóór de eerste controle is dit
 * false, zodat de app tijdens het laden niet ten onrechte waarschuwt.
 */
export function isFallbackStorage(): boolean {
  return primaryStorageChecked && storageMode === 'localstorage';
}

/**
 * Alle IndexedDB-schrijfopdrachten lopen serieel. Een oude kaart- of settings-
 * write mag nooit ná een nieuwere (of ná een volledige snapshot) landen.
 */
let idbWriteChain: Promise<unknown> = Promise.resolve();

function cloneSettings(settings: UserSettings): UserSettings {
  return {
    ...settings,
    enabledTenseIds: [...(Array.isArray(settings.enabledTenseIds) ? settings.enabledTenseIds : [])],
  };
}

function enqueueIdbWrite<T>(write: () => Promise<T>): Promise<T> {
  const result = idbWriteChain.then(write, write);
  idbWriteChain = result.then(
    () => undefined,
    () => undefined
  );
  return result;
}

/** Wacht tot alle ingeplande IndexedDB-writes zijn afgerond. */
export function waitForIdbWrites(): Promise<void> {
  return idbWriteChain.then(
    () => undefined,
    () => undefined
  );
}

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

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
      if (!db.objectStoreNames.contains(IDB_STORE_UNDO)) {
        db.createObjectStore(IDB_STORE_UNDO, { keyPath: 'id' });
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
    // Een abort kan alleen via het eventmodel; niet alle mocks ondersteunen dit.
    const reqWithAdd = req as unknown as {
      addEventListener?: (type: string, listener: () => void) => void;
    };
    if (typeof reqWithAdd.addEventListener === 'function') {
      reqWithAdd.addEventListener('abort', () => reject(req.error));
    }
  });
}

async function getMeta(db: IDBDatabase): Promise<StorageMeta | null> {
  const tx = db.transaction(IDB_STORE_SETTINGS, 'readonly');
  const req = tx.objectStore(IDB_STORE_SETTINGS).get(IDB_META_ID);
  const meta = (await reqDone(req)) as StorageMeta | undefined;
  await txDone(tx);
  return meta ?? null;
}

function metaRecord(done: boolean): StorageMeta {
  return {
    id: IDB_META_ID,
    primaryMigrationDone: done,
    migratedAt: Date.now(),
    storageVersion: STORAGE_VERSION,
  };
}

async function readAllCards(db: IDBDatabase): Promise<Map<string, Card>> {
  const tx = db.transaction(IDB_STORE_CARDS, 'readonly');
  const req = tx.objectStore(IDB_STORE_CARDS).getAll();
  const raw = (await reqDone(req)) as Record<string, unknown>[];
  await txDone(tx);
  const cards = new Map<string, Card>();
  for (const entry of raw) {
    const card = makeSrCard(entry);
    cards.set(card.key, card);
  }
  return cards;
}

/** Vervang de volledige card-store door de huidige SR-state (migratie/import/reset). */
/**
 * Schrijf kaarten, settings en migratiemetadata in één transactie. Een onderbroken
 * migratie/import mag niet eindigen met nieuwe kaarten naast oude settings (of
 * omgekeerd), en de metadata mag niet pas achteraf "klaar" worden gezet.
 */
async function writeFullSnapshot(
  db: IDBDatabase,
  cards: Map<string, Card>,
  settings: UserSettings
): Promise<void> {
  const tx = db.transaction([IDB_STORE_CARDS, IDB_STORE_SETTINGS], 'readwrite');
  const cardStore = tx.objectStore(IDB_STORE_CARDS);
  cardStore.clear();
  for (const card of cards.values()) cardStore.put(toSrEntry(card));
  const settingsStore = tx.objectStore(IDB_STORE_SETTINGS);
  settingsStore.put({ id: IDB_SETTINGS_ID, ...cloneSettings(settings) });
  settingsStore.put(metaRecord(true));
  await txDone(tx);
}

async function readSettingsFromIDB(db: IDBDatabase): Promise<UserSettings | null> {
  const tx = db.transaction(IDB_STORE_SETTINGS, 'readonly');
  const req = tx.objectStore(IDB_STORE_SETTINGS).get(IDB_SETTINGS_ID);
  const raw = (await reqDone(req)) as UserSettings | undefined;
  await txDone(tx);
  return raw ? migrateSettings(raw) : null;
}

async function writeSettingsToIDB(db: IDBDatabase, settings: UserSettings): Promise<void> {
  const tx = db.transaction(IDB_STORE_SETTINGS, 'readwrite');
  const store = tx.objectStore(IDB_STORE_SETTINGS);
  store.put({ id: IDB_SETTINGS_ID, ...cloneSettings(settings) });
  store.put(metaRecord(true));
  await txDone(tx);
}

function safeCount(value: unknown, fallback: number, max: number): number {
  const number = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.max(0, Math.min(max, Math.floor(number)));
}

function safeNumber(value: unknown, fallback: number, min: number, max: number): number {
  const number = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.max(min, Math.min(max, number));
}

/** Migreer settings van elke eerdere versie naar STORAGE_VERSION. */
function migrateSettings(raw: UserSettings): UserSettings {
  const legacy = raw as UserSettings & { typingMode?: unknown };
  // Alert backups hebben een boolean `typingMode` in plaats van `practiceMode`.
  // Die moet vóór de defaults-merge worden gelezen, anders wint 'type' altijd.
  const hasPracticeMode = Object.prototype.hasOwnProperty.call(raw, 'practiceMode');
  const settings: UserSettings = { ...DEFAULT_SETTINGS, ...raw };
  settings.practiceMode = normalizePracticeMode(
    hasPracticeMode ? settings.practiceMode : legacy.typingMode,
    DEFAULT_SETTINGS.practiceMode
  );

  // Ook imports gaan door dit pad: een corrupt of extreem veld mag niet tot een
  // oneindige rebuild-loop of een onbruikbare UI leiden.
  const ids = Array.isArray(settings.enabledTenseIds)
    ? settings.enabledTenseIds
    : DEFAULT_SETTINGS.enabledTenseIds;
  settings.enabledTenseIds = [
    ...new Set(
      ids
        .filter((id): id is number => typeof id === 'number' && Number.isInteger(id) && id > 0)
        .slice(0, MAX_IMPORT_TENSE_IDS)
    ),
  ];
  settings.dailyGoal = Math.max(
    1,
    safeCount(settings.dailyGoal, DEFAULT_SETTINGS.dailyGoal, 100_000)
  );
  settings.transitionMs = safeCount(settings.transitionMs, DEFAULT_SETTINGS.transitionMs, 5_000);
  settings.queueRotation = safeCount(
    settings.queueRotation,
    DEFAULT_SETTINGS.queueRotation,
    1_000_000_000
  );
  settings.currentStreak = safeCount(settings.currentStreak, 0, 1_000_000);
  settings.longestStreak = safeCount(settings.longestStreak, 0, 1_000_000);
  settings.lastPracticeDate =
    typeof settings.lastPracticeDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(settings.lastPracticeDate)
      ? settings.lastPracticeDate
      : '';
  // Nieuwe/default waarden die in oudere backups ontbreken of corrupt zijn.
  if (!QUEUE_FILTERS.includes(settings.queueFilter)) settings.queueFilter = 'due';
  if (typeof settings.autoSpeakOnReveal !== 'boolean') settings.autoSpeakOnReveal = true;
  if (typeof settings.listenSubtitles !== 'boolean') {
    settings.listenSubtitles = DEFAULT_SETTINGS.listenSubtitles;
  }
  settings.speechVoice = normalizeVoiceChoice(settings.speechVoice);

  if (settings.storageVersion === STORAGE_VERSION) return settings;

  // v0 → v1: nieuwe tense-ids (9–26) staan standaard uit voor bestaande gebruikers.
  if (settings.storageVersion < 1) {
    settings.enabledTenseIds = settings.enabledTenseIds.filter((id) => id < 9);
  }
  // v1 → v2: storageVersion wordt gezet op STORAGE_VERSION.
  // v2 → v3: speechVoice is nieuw; normalizeVoiceChoice() gaf old backups 'auto'.
  // v3 → v4: practiceMode vervangt typingMode; listenSubtitles is nieuw.
  settings.storageVersion = STORAGE_VERSION;

  return settings;
}

interface ParsedSettings {
  raw: Partial<UserSettings>;
  settings: UserSettings;
}

/** Parse én valideer localStorage-settings; null betekent: niet bruikbaar. */
function parseSettings(json: string): ParsedSettings | null {
  try {
    const raw = JSON.parse(json) as Partial<UserSettings> | null;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    // Een corrupt veld mag niet tot een half-gemigreerd settings-object leiden.
    if (raw.enabledTenseIds !== undefined && !Array.isArray(raw.enabledTenseIds)) return null;
    return { raw, settings: migrateSettings(raw as UserSettings) };
  } catch {
    return null;
  }
}

function settingsNeedSave(parsed: Partial<UserSettings>): boolean {
  return (
    parsed.storageVersion !== STORAGE_VERSION ||
    parsed.currentStreak === undefined ||
    parsed.longestStreak === undefined ||
    parsed.lastPracticeDate === undefined ||
    parsed.transitionMs === undefined ||
    parsed.queueRotation === undefined ||
    parsed.queueFilter === undefined ||
    parsed.practiceMode === undefined ||
    parsed.listenSubtitles === undefined ||
    parsed.speechVoice === undefined
  );
}

function readSettingsJson(): string | null {
  try {
    return localStorage.getItem(SETTINGS_KEY);
  } catch (err) {
    reportStorageError('Instellingen lezen uit localStorage mislukt', err, 'localstorage');
    return null;
  }
}

export function loadSettings(): UserSettings {
  const json = readSettingsJson();
  if (!json) return { ...DEFAULT_SETTINGS };
  const parsed = parseSettings(json);
  if (!parsed) return { ...DEFAULT_SETTINGS };
  // Persisteer gemigreerde/genormaliseerde data zodat volgende load direct goed is
  if (settingsNeedSave(parsed.raw)) restoreSettingsCache(parsed.settings);
  return parsed.settings;
}

/** Herstel settings uit IndexedDB als localStorage leeg, onleesbaar of corrupt is. */
export async function loadSettingsWithFallback(): Promise<UserSettings> {
  const json = readSettingsJson();
  if (json) {
    const parsed = parseSettings(json);
    if (parsed) {
      if (settingsNeedSave(parsed.raw)) restoreSettingsCache(parsed.settings);
      return parsed.settings;
    }
    reportStorageError(
      'Corrupte instellingen in localStorage; herstel uit IndexedDB',
      new Error('Ongeldige settings-JSON'),
      'localstorage'
    );
  }

  try {
    const db = await openIDB();
    let restored: UserSettings | null = null;
    try {
      restored = await readSettingsFromIDB(db);
    } finally {
      db.close();
    }
    if (restored) {
      // Zet de herstelde settings terug in de snelle laag, anders blijft elke
      // volgende start opnieuw afhankelijk van IndexedDB. Dit is cache-hydratie,
      // geen gedeelde wijziging: geen broadcast naar andere tabbladen.
      restoreSettingsCache(restored);
      return restored;
    }
  } catch (err) {
    markFallbackStorage();
    reportStorageError('Instellingen herstellen uit IndexedDB mislukt', err, 'indexeddb');
  }
  return { ...DEFAULT_SETTINGS };
}

function writeSettingsCache(s: UserSettings, reason: WriteReason): void {
  try {
    s.storageVersion = STORAGE_VERSION;
    // Zorg dat streak-velden altijd geldige waarden hebben
    s.currentStreak = typeof s.currentStreak === 'number' ? s.currentStreak : 0;
    s.longestStreak = typeof s.longestStreak === 'number' ? s.longestStreak : 0;
    s.lastPracticeDate = typeof s.lastPracticeDate === 'string' ? s.lastPracticeDate : '';
    if (!QUEUE_FILTERS.includes(s.queueFilter)) s.queueFilter = 'due';
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
    markLocalWrite(reason);
  } catch (err) {
    reportStorageError('Instellingen opslaan mislukt (quota?)', err, 'localstorage');
  }
}

/** Echte instellingswijziging: waarschuw andere tabbladen. */
export function saveSettings(s: UserSettings): void {
  writeSettingsCache(s, 'settings');
}

/**
 * Vul de lokale localStorage-cache opnieuw uit IDB (of normaliseer migratie-
 * data). Dat is geen gedeelde voortgang: andere tabbladen mogen niet verouderd
 * worden door het openen van een tab dat zijn cache aan het herstellen is.
 */
export function restoreSettingsCache(s: UserSettings): void {
  writeSettingsCache(s, 'cache');
}

/** Spiegel settings naar IndexedDB, zodat ze ook na verlies van localStorage kloppen. */
export function saveSettingsToIDB(settings: UserSettings): Promise<void> {
  const snapshot = cloneSettings(settings);
  return enqueueIdbWrite(async () => {
    let db: IDBDatabase | null = null;
    try {
      db = await openIDB();
      await writeSettingsToIDB(db, snapshot);
      markPrimaryStorageAvailable();
    } catch (err) {
      markFallbackStorage();
      reportStorageError('Instellingen in IndexedDB opslaan mislukt', err, 'indexeddb');
      throw err;
    } finally {
      db?.close();
    }
  });
}

/**
 * Bewaar settings direct in localStorage en serieel in IndexedDB. De promise
 * resolved als beide schrijfopdrachten klaar zijn; callers die niet wachten
 * krijgen nog steeds dezelfde gegarandeerde volgorde.
 */
export function persistSettings(settings: UserSettings): Promise<void> {
  saveSettings(settings);
  return saveSettingsToIDB(settings);
}

/** Maak een Card-object met alleen SR-state (verb/tense/form/explanation worden in buildCards ingevuld). */
function makeSrCard(raw: Record<string, unknown>): Card {
  const key = typeof raw.key === 'string' ? raw.key.slice(0, MAX_IMPORT_KEY_LENGTH) : '';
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
    tense: {
      id: 0,
      mood: '',
      name_es: '',
      name_nl: '',
      sort_order: 0,
      is_pro_only: false,
      level: 'A1',
      register: 'algemeen',
    },
    person:
      personFromKey >= 1 && personFromKey <= 6
        ? (personFromKey as Card['person'])
        : (0 as Card['person']),
    form: '',
    explanation: '',
    easeFactor: safeNumber(raw.easeFactor, 2.5, 1.3, 5),
    intervalDays: safeCount(raw.intervalDays, 0, 100_000),
    repetitions: safeCount(raw.repetitions, 0, 1_000_000),
    lastReviewed:
      typeof raw.lastReviewed === 'number' && Number.isFinite(raw.lastReviewed)
        ? Math.max(0, raw.lastReviewed)
        : null,
    nextReview: safeCount(raw.nextReview, 0, Number.MAX_SAFE_INTEGER),
    totalCorrect: safeCount(raw.totalCorrect, 0, 1_000_000_000),
    totalIncorrect: safeCount(raw.totalIncorrect, 0, 1_000_000_000),
    streakCorrect: safeCount(raw.streakCorrect, 0, 1_000_000),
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

/**
 * Lees de localStorage-cache. Dit is géén source of truth meer: alleen bruikbaar
 * als fallback wanneer IndexedDB niet beschikbaar is.
 */
export function loadCards(): Map<string, Card> {
  let parsed: unknown;
  try {
    const raw = localStorage.getItem(CARDS_KEY);
    if (!raw) return new Map();
    parsed = JSON.parse(raw);
  } catch (err) {
    reportStorageError('LocalStorage-cache lezen mislukt', err, 'localstorage');
    return new Map();
  }

  if (!Array.isArray(parsed)) {
    reportStorageError(
      'LocalStorage-cache bevat geen lijst met kaarten',
      new Error('Ongeldig cards-formaat'),
      'localstorage'
    );
    return new Map();
  }

  // Eén defect element mag niet de hele cache onleesbaar maken; dezelfde
  // bescherming gebruikt parseBackup() voor geïmporteerde backups.
  const entries = parsed.filter(
    (entry): entry is Record<string, unknown> =>
      entry !== null && typeof entry === 'object' && !Array.isArray(entry)
  );
  if (entries.length === 0) return new Map();

  const cards = new Map<string, Card>();
  const addCard = (entry: Record<string, unknown>): void => {
    if (typeof entry.key !== 'string' || entry.key.length === 0) return;
    const card = makeSrCard(entry);
    cards.set(card.key, card);
  };

  // Detecteer formaat: v1 (volledige kaarten met verb/tense) vs v2 (SR-state only)
  const isV1 = 'verb' in entries[0] && 'tense' in entries[0];

  if (isV1) {
    // Migreer v1 → v2: converteer naar SR-state only en sla op
    const migrated = migrateCards(entries);
    try {
      localStorage.setItem(CARDS_KEY, JSON.stringify(migrated));
    } catch (err) {
      reportStorageError('Cards-migratie opslaan mislukt (quota?)', err, 'localstorage');
    }
    for (const entry of migrated) addCard(entry);
    return cards;
  }

  // v2: laad SR-state entries
  for (const entry of entries) addCard(entry);
  return cards;
}

/** Vergelijk voortgang: meer antwoorden, dan recentere review, dan latere nextReview. */
function compareProgress(a: Card, b: Card): number {
  const answersA = a.totalCorrect + a.totalIncorrect;
  const answersB = b.totalCorrect + b.totalIncorrect;
  if (answersA !== answersB) return answersA - answersB;
  const reviewedA = a.lastReviewed ?? 0;
  const reviewedB = b.lastReviewed ?? 0;
  if (reviewedA !== reviewedB) return reviewedA - reviewedB;
  return a.nextReview - b.nextReview;
}

/** Voeg kaarten samen zonder voortgang te verliezen (gebruikt bij v2→IDB-migratie). */
export function mergeCardMaps(...maps: Map<string, Card>[]): Map<string, Card> {
  const merged = new Map<string, Card>();
  for (const map of maps) {
    for (const [key, card] of map) {
      const previous = merged.get(key);
      if (!previous || compareProgress(card, previous) > 0) merged.set(key, card);
    }
  }
  return merged;
}

/** Schrijf de begrensde cache; te grote datasets blijven uitsluitend in IndexedDB. */
function writeCache(cards: Map<string, Card>, enabled: boolean): void {
  try {
    if (!enabled) {
      localStorage.removeItem(CARDS_KEY);
      return;
    }
    const json = JSON.stringify([...cards.values()].map(toSrEntry));
    if (new TextEncoder().encode(json).length > LOCAL_CACHE_LIMIT_BYTES) {
      localStorage.removeItem(CARDS_KEY);
      return;
    }
    localStorage.setItem(CARDS_KEY, json);
  } catch (err) {
    reportStorageError('LocalStorage-cache opslaan mislukt', err, 'localstorage');
  }
}

/** Werk één kaart bij in de cache (begrensd, dus geen whole-Map-write van 100k kaarten). */
function updateCache(card: Card, enabled: boolean): void {
  if (!enabled) {
    clearLocalCache();
    return;
  }
  // Bij grote datasets is de cache afwezig. Die dan per grade opnieuw opbouwen
  // zou O(n) zijn en concurrent cache-schrijven veroorzaken; IDB is source of truth.
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(CARDS_KEY);
  } catch (err) {
    reportStorageError('LocalStorage-cache lezen mislukt', err, 'localstorage');
    return;
  }
  if (!raw) return;
  const cached = loadCards();
  cached.set(card.key, card);
  writeCache(cached, true);
}

export function clearLocalCache(): void {
  try {
    localStorage.removeItem(CARDS_KEY);
  } catch (err) {
    reportStorageError('LocalStorage-cache wissen mislukt', err, 'localstorage');
  }
}

/**
 * Laad kaarten: IndexedDB is primair. Bij de eerste start na deze versie worden
 * bestaande v2-gegevens uit localStorage (en een eventuele oude IDB-backup)
 * samengevoegd naar IndexedDB gemigreerd. Alleen als IDB onbereikbaar is blijven
 * we op de localStorage-cache terugvallen.
 */
export async function loadCardsWithFallback(): Promise<Map<string, Card>> {
  let db: IDBDatabase;
  try {
    db = await openIDB();
  } catch (err) {
    markFallbackStorage();
    reportStorageError('IndexedDB openen mislukt', err, 'indexeddb');
    return loadCards();
  }

  try {
    const meta = await getMeta(db);
    if (!meta?.primaryMigrationDone) {
      const legacy = loadCards();
      const idbCards = await readAllCards(db);
      const merged = mergeCardMaps(legacy, idbCards);
      const settings = loadSettings();
      const migrated = await enqueueIdbWrite(async () => {
        // Een tweede tabblad kan de migratie intussen hebben afgerond; lees
        // opnieuw vóór de schrijfopdracht zodat we diens werk niet overschrijven.
        const currentMeta = await getMeta(db);
        const cards = currentMeta?.primaryMigrationDone ? await readAllCards(db) : merged;
        await writeFullSnapshot(db, cards, settings);
        writeCache(cards, settings.autoBackupEnabled);
        markPrimaryStorageAvailable();
        migrationDone = true;
        lastKnownCardCount = cards.size;
        markLocalWrite('snapshot');
        return cards;
      });
      return migrated;
    }

    const cards = await readAllCards(db);
    markPrimaryStorageAvailable();
    migrationDone = true;
    lastKnownCardCount = cards.size;

    // IDB leeg terwijl de cache nog data heeft: opnieuw vullen (herstelpad).
    if (cards.size === 0) {
      const cached = loadCards();
      if (cached.size > 0) {
        const settings = loadSettings();
        await enqueueIdbWrite(async () => {
          await writeFullSnapshot(db, cached, settings);
          markPrimaryStorageAvailable();
          migrationDone = true;
          writeCache(cached, settings.autoBackupEnabled);
          lastKnownCardCount = cached.size;
          markLocalWrite('snapshot');
        });
        return cached;
      }
    }
    return cards;
  } catch (err) {
    markFallbackStorage();
    reportStorageError('Voortgang laden uit IndexedDB mislukt', err, 'indexeddb');
    return loadCards();
  } finally {
    db.close();
  }
}

/** Bewaar één gewijzigde kaart incrementeel in IndexedDB (O(1) per grade). */
export async function saveCard(card: Card, settings: UserSettings): Promise<void> {
  const started = nowMs();
  // Snapshots vóór het enqueuen: de caller mag state.objects daarna muteren,
  // dus ook de geneste verb/tense-objecten mogen niet gedeeld blijven.
  const cardSnapshot: Card = {
    ...card,
    verb: { ...card.verb },
    tense: { ...card.tense },
  };
  const settingsSnapshot = cloneSettings(settings);

  await enqueueIdbWrite(async () => {
    let db: IDBDatabase | null = null;
    try {
      db = await openIDB();
      // Settings en kaart gaan in dezelfde transactie, en alle writes lopen
      // serieel: een oudere grade kan zo niet ná een nieuwere landen.
      const tx = db.transaction([IDB_STORE_SETTINGS, IDB_STORE_CARDS], 'readwrite');
      tx.objectStore(IDB_STORE_SETTINGS).put({ id: IDB_SETTINGS_ID, ...settingsSnapshot });
      tx.objectStore(IDB_STORE_CARDS).put(toSrEntry(cardSnapshot));
      await txDone(tx);
      lastGradeWriteMs = nowMs() - started;
      markPrimaryStorageAvailable();
      updateCache(cardSnapshot, settingsSnapshot.autoBackupEnabled);
      markLocalWrite('cards');
    } catch (err) {
      markFallbackStorage();
      reportStorageError('Kaart opslaan in IndexedDB mislukt', err, 'indexeddb');
      throw err;
    } finally {
      db?.close();
    }
  });
}

/** Schrijf de cache (sync API voor bestaande callers/tests). */
export function saveCards(cards: Map<string, Card>): void {
  writeCache(cards, true);
  lastKnownCardCount = cards.size;
}

/**
 * Volledige sync na kaartopbouw, import of reset — niet bij elke grade.
 * Met `strict = true` wordt een IDB-fout doorgegooid, zodat destructieve
 * acties niet "geslaagd" kunnen melden terwijl de primaire opslag faalde.
 */
export async function saveCardsWithBackup(
  cards: Map<string, Card>,
  settings: UserSettings,
  strict = false
): Promise<void> {
  const cardSnapshot = new Map<string, Card>();
  for (const [key, card] of cards) cardSnapshot.set(key, { ...card });
  const settingsSnapshot = cloneSettings(settings);

  // Uitzetten van de cache moet direct merkbaar zijn, ook als de IDB-snapshot
  // nog in de wachtrij staat. IDB blijft hoe dan ook de source of truth.
  if (!settingsSnapshot.autoBackupEnabled) clearLocalCache();

  await enqueueIdbWrite(async () => {
    let db: IDBDatabase | null = null;
    let persisted = false;
    try {
      db = await openIDB();
      await writeFullSnapshot(db, cardSnapshot, settingsSnapshot);
      markPrimaryStorageAvailable();
      migrationDone = true;
      persisted = true;
    } catch (err) {
      markFallbackStorage();
      reportStorageError('Voortgang opslaan in IndexedDB mislukt', err, 'indexeddb');
      if (strict) throw err;
    } finally {
      db?.close();
    }
    // Bij strikte opslag mag localStorage niet voorlopen op een mislukte
    // IDB-write; anders staan nieuwe settings naast oude kaarten na herlading.
    if (persisted || !strict) {
      saveSettings(settingsSnapshot);
      writeCache(cardSnapshot, settingsSnapshot.autoBackupEnabled);
      lastKnownCardCount = cardSnapshot.size;
    }
    if (persisted) markLocalWrite('snapshot');
  });
}

/** @deprecated IndexedDB is nu primair; gebruik saveCardsWithBackup(). */
export async function backupToIDB(cards: Map<string, Card>, settings: UserSettings): Promise<void> {
  await saveCardsWithBackup(cards, settings);
}

/** Herstel settings en cards uit IndexedDB (ook als er nog geen cards zijn). */
export async function restoreFromIDB(): Promise<{
  settings: UserSettings;
  cards: Map<string, Card>;
} | null> {
  let db: IDBDatabase | null = null;
  try {
    db = await openIDB();
    const settings = await readSettingsFromIDB(db);
    const cards = await readAllCards(db);
    if (!settings) return null;
    markPrimaryStorageAvailable();
    lastKnownCardCount = cards.size;
    return { settings, cards };
  } catch (err) {
    markFallbackStorage();
    reportStorageError('IndexedDB restore mislukt', err, 'indexeddb');
    return null;
  } finally {
    db?.close();
  }
}

export interface StorageDiagnostics {
  mode: StorageMode;
  migrated: boolean;
  cards: number;
  localStorageBytes: number;
  cacheBytes: number;
  lastGradeWriteMs: number | null;
  cacheLimitBytes: number;
}

function localStorageBytes(): { total: number; cache: number } {
  let total = 0;
  let cache = 0;
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i) ?? '';
      const value = localStorage.getItem(key) ?? '';
      const bytes = jsonBytes(key) + new TextEncoder().encode(value).length;
      total += bytes;
      if (key === CARDS_KEY) cache = bytes;
    }
  } catch (err) {
    reportStorageError('Opslagdiagnose mislukt', err, 'localstorage');
  }
  return { total, cache };
}

/** Dev-diagnose: kaartaantal, localStorage-grootte en laatste schrijftijd. */
export function getStorageDiagnostics(cardCount?: number): StorageDiagnostics {
  const bytes = localStorageBytes();
  return {
    mode: storageMode,
    migrated: migrationDone,
    cards: cardCount ?? lastKnownCardCount,
    localStorageBytes: bytes.total,
    cacheBytes: bytes.cache,
    lastGradeWriteMs,
    cacheLimitBytes: LOCAL_CACHE_LIMIT_BYTES,
  };
}

// ── Herstelpunt voor import/reset ──
// De volledige snapshot staat in IndexedDB (kan MB's groot zijn); localStorage
// bevat alleen de lichte metadata voor de undo-knop. Bij afwezige IDB gebruiken
// we de localStorage-fallback.

function writeUndoFallback(record: UndoRecord): boolean {
  const json = JSON.stringify(record);
  try {
    localStorage.setItem(UNDO_FALLBACK_KEY, json);
    return localStorage.getItem(UNDO_FALLBACK_KEY) === json;
  } catch (err) {
    reportStorageError('Herstelpunt opslaan in localStorage mislukt', err, 'localstorage');
    return false;
  }
}

function removeUndoFallback(): boolean {
  try {
    localStorage.removeItem(UNDO_FALLBACK_KEY);
    return localStorage.getItem(UNDO_FALLBACK_KEY) === null;
  } catch {
    return false;
  }
}

function validUndoRecord(record: unknown): record is UndoRecord {
  if (!record || typeof record !== 'object') return false;
  const candidate = record as Partial<UndoRecord>;
  return (
    typeof candidate.data === 'string' &&
    (candidate.reason === 'import' || candidate.reason === 'reset') &&
    typeof candidate.savedAt === 'number' &&
    Number.isFinite(candidate.savedAt)
  );
}

/**
 * Sla het volledige herstelpunt op. Geeft alleen true terug als het record
 * écht bereikbaar is; destructieve acties mogen niet doorgaan zonder herstelpunt.
 */
export async function saveUndoRecord(record: UndoRecord): Promise<boolean> {
  if (typeof indexedDB !== 'undefined') {
    let db: IDBDatabase | null = null;
    try {
      db = await openIDB();
      const tx = db.transaction(IDB_STORE_UNDO, 'readwrite');
      tx.objectStore(IDB_STORE_UNDO).put(record);
      await txDone(tx);
      removeUndoFallback();
      markLocalWrite('undo');
      return true;
    } catch (err) {
      reportStorageError('Herstelpunt opslaan mislukt', err, 'indexeddb');
    } finally {
      db?.close();
    }
  }
  return writeUndoFallback(record);
}

export async function loadUndoRecord(): Promise<UndoRecord | null> {
  if (typeof indexedDB !== 'undefined') {
    let db: IDBDatabase | null = null;
    try {
      db = await openIDB();
      const tx = db.transaction(IDB_STORE_UNDO, 'readonly');
      const req = tx.objectStore(IDB_STORE_UNDO).get(IDB_UNDO_ID);
      const record = (await reqDone(req)) as UndoRecord | undefined;
      await txDone(tx);
      if (validUndoRecord(record)) return record;
    } catch (err) {
      reportStorageError('Herstelpunt laden mislukt', err, 'indexeddb');
    } finally {
      db?.close();
    }
  }
  try {
    const raw = localStorage.getItem(UNDO_FALLBACK_KEY);
    if (!raw) return null;
    const record: unknown = JSON.parse(raw);
    return validUndoRecord(record) ? record : null;
  } catch {
    return null;
  }
}

/** Verwijder het herstelpunt en meld of dat daadwerkelijk gelukt is. */
export async function clearUndoRecord(): Promise<boolean> {
  const hasIdb = typeof indexedDB !== 'undefined';
  let idbCleared = !hasIdb;
  if (hasIdb) {
    let db: IDBDatabase | null = null;
    try {
      db = await openIDB();
      const tx = db.transaction(IDB_STORE_UNDO, 'readwrite');
      tx.objectStore(IDB_STORE_UNDO).delete(IDB_UNDO_ID);
      await txDone(tx);
      idbCleared = true;
    } catch (err) {
      reportStorageError('Herstelpunt wissen mislukt', err, 'indexeddb');
    } finally {
      db?.close();
    }
  }
  // Beide locaties moeten leeg zijn; een achtergebleven fallback zou anders bij
  // de volgende load wél weer als herstelpunt tevoorschijn komen.
  const cleared = idbCleared && removeUndoFallback();
  if (cleared) markLocalWrite('undo');
  return cleared;
}

/** Download de huidige voortgang als JSON-backup (ook gebruikt als herstelactie). */
export function downloadBackup(cards: Map<string, Card>, settings: UserSettings): void {
  const blob = new Blob([exportData(cards, settings)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'conjugato-backup.json';
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportData(cards: Map<string, Card>, settings: UserSettings): string {
  flushInsights();
  // Alleen SR-state: de inhoud van kaarten is uit de data herleidbaar. Dat houdt
  // backups van 130k kaarten compact en voorkomt onnodige pieken in het geheugen.
  return JSON.stringify({
    version: 2,
    exportedAt: new Date().toISOString(),
    settings,
    cards: [...cards.values()].map(toSrEntry),
    // Lokale statistieken horen bij de voortgang: een backup moet ook na
    // wissing van localStorage de inzichten kunnen terugzetten.
    insights: getInsights(),
  });
}

export interface ImportedData {
  settings: UserSettings;
  cards: Map<string, Card>;
  insights?: LocalInsights;
}

/**
 * Valideer een reeds geparsde backup. Bewust gescheiden van JSON.parse, zodat
 * de preview het bestand maar één keer hoeft te parsen.
 */
export function parseBackup(parsed: unknown): ImportedData {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Onbekend backupformaat.');
  }
  const data = parsed as {
    version?: unknown;
    settings?: unknown;
    cards?: unknown;
    insights?: unknown;
  };
  if (!Array.isArray(data.cards)) throw new Error('Geen kaarten gevonden in het bestand.');
  if (data.cards.length > MAX_IMPORT_CARDS) {
    throw new Error(`Backup bevat te veel kaarten (maximaal ${MAX_IMPORT_CARDS}).`);
  }
  if (
    data.version !== undefined &&
    (typeof data.version !== 'number' ||
      !Number.isFinite(data.version) ||
      data.version > STORAGE_VERSION)
  ) {
    throw new Error(`Backupversie ${String(data.version)} wordt niet ondersteund.`);
  }

  const rawSettings: unknown = data.settings === undefined ? {} : data.settings;
  if (rawSettings === null || typeof rawSettings !== 'object' || Array.isArray(rawSettings)) {
    throw new Error('Instellingen in het backupbestand zijn ongeldig.');
  }
  const settingsInput = rawSettings as Partial<UserSettings>;
  if (
    Array.isArray(settingsInput.enabledTenseIds) &&
    settingsInput.enabledTenseIds.length > MAX_IMPORT_TENSE_IDS
  ) {
    throw new Error(`Backup bevat te veel tijden (maximaal ${MAX_IMPORT_TENSE_IDS}).`);
  }
  const settings = migrateSettings({
    ...DEFAULT_SETTINGS,
    ...settingsInput,
  } as UserSettings);

  const cards = new Map<string, Card>();
  for (const entry of data.cards) {
    if (!entry || typeof entry !== 'object') continue;
    const raw = entry as Record<string, unknown>;
    if (
      typeof raw.key !== 'string' ||
      raw.key.length === 0 ||
      raw.key.length > MAX_IMPORT_KEY_LENGTH
    ) {
      continue;
    }
    cards.set(raw.key, makeSrCard(raw));
  }
  // Oudere backups hebben geen inzichten; die mogen dan gewoon overslaan.
  const insights =
    data.insights === undefined ? undefined : (parseInsights(data.insights) ?? undefined);
  return { settings, cards, insights };
}

/**
 * Lees een JSON-backup (zoals door exportData gemaakt) en return de SR-state.
 * Valideert het formaat zodat een willekeurig JSON-bestand de app niet corrumpeert.
 */
export function importData(json: string): ImportedData {
  if (new TextEncoder().encode(json).length > MAX_IMPORT_BYTES) {
    throw new Error('Het bestand is te groot om te importeren.');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Het bestand bevat geen geldige JSON.');
  }
  return parseBackup(parsed);
}

const PERSON_LABEL_NL: Record<number, string> = {
  1: 'ik',
  2: 'jij',
  3: 'hij/zij',
  4: 'wij',
  5: 'jullie',
  6: 'zij',
};

/**
 * Exporteer alle statistieken als JSON: kaarten, sessie-stats, en aggregaties.
 * `correct` betekent overal "alles behalve Again" (Hard telt dus als juist),
 * zodat kaarttotalen, dagactiviteit en samenvatting dezelfde maat gebruiken.
 */
export function exportStats(cards: Map<string, Card>, settings: UserSettings): string {
  // Zorg dat ook de laatste, nog gebufferde beoordelingen in de export zitten.
  flushInsights();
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
      definities: {
        correct: 'Juist = alles behalve Again (dus ook Hard). Per kaart: SM-2 slagingsgrade q ≥ 3.',
        streak: 'Aantal oefendagen op rij uit de instellingen, niet de per-kaart-streak.',
      },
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
      insights: {
        ...getInsights(),
        collectedLocally: true,
        privacy:
          'Deze inzichten blijven op dit apparaat en worden niet verstuurd; ze zijn alléén opgenomen omdat je deze statistieken zelf exporteert.',
      },
    },
    null,
    2
  );
}
