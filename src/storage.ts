import { Card, UserSettings, DEFAULT_SETTINGS } from './types';

const SETTINGS_KEY = 'conjugato.settings';
const CARDS_KEY = 'conjugato.cards';

export function loadSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: UserSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

export function loadCards(): Map<string, Card> {
  try {
    const raw = localStorage.getItem(CARDS_KEY);
    if (!raw) return new Map();
    const arr = JSON.parse(raw) as Card[];
    return new Map(arr.map((c) => [c.key, c]));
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
