import { flushInsights, getInsights, replaceInsights, type LocalInsights } from './insights';
import { readSessionStateRaw, writeSessionStateRaw } from './sessionState';
import { state } from './state';
import * as storage from './storage';
import type { Card, UserSettings } from './types';

/**
 * Herstelpunt vóór destructieve acties (import/reset). De metadata staat in
 * localStorage zodat de undo-knop synchroon gerenderd kan worden; de volledige
 * snapshot (kaarten kunnen MB's groot zijn) staat in IndexedDB.
 */
const UNDO_META_KEY = 'conjugato.undoMeta';

export type UndoReason = 'import' | 'reset';

export interface UndoMeta {
  savedAt: number;
  reason: UndoReason;
  cardCount: number;
}

export interface DataSummary {
  cardCount: number;
  reviewedCards: number;
  answers: number;
  tenseCount: number;
  dailyGoal: number;
}

export interface ImportPreview {
  imported: { settings: UserSettings; cards: Map<string, Card> };
  summary: DataSummary;
  exportedAt: string | null;
}

interface SnapshotData {
  settings: UserSettings;
  cards: Card[];
  insights: LocalInsights;
  sessionState: string | null;
}

function summarize(cards: Card[], settings: UserSettings): DataSummary {
  return {
    cardCount: cards.length,
    reviewedCards: cards.filter((c) => c.lastReviewed !== null).length,
    answers: cards.reduce((sum, c) => sum + c.totalCorrect + c.totalIncorrect, 0),
    tenseCount: settings.enabledTenseIds.length,
    dailyGoal: settings.dailyGoal,
  };
}

/** Samenvatting van de huidige voortgang, voor de preview van een reset. */
export function currentSummary(): DataSummary {
  flushInsights();
  return summarize([...state.cards.values()], state.settings);
}

/** Valideer een backup en bereken de preview vóór de import wordt toegepast. */
export function previewBackup(json: string): ImportPreview {
  let exportedAt: string | null = null;
  try {
    const raw = JSON.parse(json) as { exportedAt?: unknown };
    exportedAt = typeof raw.exportedAt === 'string' ? raw.exportedAt : null;
  } catch {
    // importData() geeft de vriendelijke foutmelding.
  }
  const imported = storage.importData(json);
  return {
    imported,
    summary: summarize([...imported.cards.values()], imported.settings),
    exportedAt,
  };
}

/** Maak een herstelpunt van de huidige staat, vóór import of reset. */
export async function createUndoSnapshot(reason: UndoReason): Promise<UndoMeta> {
  flushInsights();
  const cards = [...state.cards.values()].map((card) => ({ ...card }));
  const meta: UndoMeta = {
    savedAt: Date.now(),
    reason,
    cardCount: cards.length,
  };
  const data: SnapshotData = {
    settings: { ...state.settings },
    cards,
    insights: getInsights(),
    sessionState: readSessionStateRaw(),
  };
  await storage.saveUndoRecord({
    id: 'latest',
    savedAt: meta.savedAt,
    reason,
    data: JSON.stringify(data),
  });
  try {
    localStorage.setItem(UNDO_META_KEY, JSON.stringify(meta));
  } catch {
    // Zonder metadata is het herstelpunt nog steeds via IDB bereikbaar.
  }
  return meta;
}

/** Metadata voor de undo-knop; null als er geen herstelpunt is. */
export function getUndoMeta(): UndoMeta | null {
  try {
    const raw = localStorage.getItem(UNDO_META_KEY);
    if (!raw) return null;
    const meta = JSON.parse(raw) as Partial<UndoMeta>;
    if (
      (meta.reason !== 'import' && meta.reason !== 'reset') ||
      typeof meta.savedAt !== 'number' ||
      !Number.isFinite(meta.savedAt) ||
      typeof meta.cardCount !== 'number'
    ) {
      clearUndoMeta();
      return null;
    }
    return meta as UndoMeta;
  } catch {
    clearUndoMeta();
    return null;
  }
}

export function clearUndoMeta(): void {
  try {
    localStorage.removeItem(UNDO_META_KEY);
  } catch {
    // Zie createUndoSnapshot().
  }
}

/**
 * Zet de opgeslagen staat terug in het geheugen. De caller bouwt daarna de
 * kaarten opnieuw op en render de app.
 */
export async function restoreUndoSnapshot(): Promise<DataSummary | null> {
  const record = await storage.loadUndoRecord();
  if (!record || typeof record.data !== 'string') {
    clearUndoMeta();
    return null;
  }
  try {
    const parsed = JSON.parse(record.data) as SnapshotData;
    const imported = storage.importData(
      JSON.stringify({ version: 2, settings: parsed.settings, cards: parsed.cards })
    );
    state.settings = imported.settings;
    state.queueFilter = state.settings.queueFilter;
    storage.persistSettings(state.settings);
    state.cards = imported.cards;
    if (parsed.insights) replaceInsights(parsed.insights);
    writeSessionStateRaw(parsed.sessionState ?? null);
    const summary = summarize([...imported.cards.values()], imported.settings);
    await storage.clearUndoRecord();
    clearUndoMeta();
    return summary;
  } catch {
    // Corrupt herstelpunt: verwijderen zodat de knop niet blijft hangen.
    await storage.clearUndoRecord();
    clearUndoMeta();
    return null;
  }
}
