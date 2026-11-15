import { Card, UserSettings, DEFAULT_SETTINGS, STORAGE_VERSION } from './types';

const SETTINGS_KEY = 'conjugato.settings';
const CARDS_KEY = 'conjugato.cards';

/** Migreer settings van elke eerdere versie naar STORAGE_VERSION. */
function migrateSettings(raw: UserSettings): UserSettings {
  const settings: UserSettings = { ...DEFAULT_SETTINGS, ...raw };

  if (settings.storageVersion === STORAGE_VERSION) return settings;

  // v0 → v1: nieuwe tense-ids (9–16) staan standaard uit voor bestaande gebruikers.
  // storageVersion wordt gezet op STORAGE_VERSION.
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
  s.storageVersion = STORAGE_VERSION;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

/** Migreer cards van elke eerdere versie naar STORAGE_VERSION. */
function migrateCards(rawCards: Card[]): Card[] {
  // De Card-structuur is sinds de eerste release ongewijzigd.
  // Toekomstige migraties worden hier toegevoegd, bijvoorbeeld:
  //
  // if (rawCard.storageVersion < 2) {
  //   rawCard.newField = defaultValue;
  //   rawCard.storageVersion = STORAGE_VERSION;
  // }
  return rawCards.map((c) => ({ ...c }));
}

export function loadCards(): Map<string, Card> {
  try {
    const raw = localStorage.getItem(CARDS_KEY);
    if (!raw) return new Map();
    const arr = JSON.parse(raw) as Card[];
    const migrated = migrateCards(arr);
    return new Map(migrated.map((c) => [c.key, c]));
  } catch {
    return new Map();
  }
}

export function saveCards(cards: Map<string, Card>): void {
  localStorage.setItem(CARDS_KEY, JSON.stringify([...cards.values()]));
}

export function exportData(cards: Map<string, Card>, settings: UserSettings): string {
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      settings,
      cards: [...cards.values()],
    },
    null,
    2
  );
}
