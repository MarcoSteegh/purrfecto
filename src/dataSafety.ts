import { flushInsights, getInsights, replaceInsights, type LocalInsights } from './insights';
import { readSessionStateRaw, writeSessionStateRaw } from './sessionState';
import { state } from './state';
import * as storage from './storage';
import { jsonBytes, MAX_UNDO_BYTES, toSrEntry, type SrEntry } from './storageFootprint';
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
  imported: storage.ImportedData;
  summary: DataSummary;
  exportedAt: string | null;
}

interface SnapshotData {
  settings: UserSettings;
  cards: SrEntry[];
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

function readUndoMetaRaw(): string | null {
  try {
    return localStorage.getItem(UNDO_META_KEY);
  } catch {
    return null;
  }
}

function writeUndoMeta(meta: UndoMeta): boolean {
  try {
    const json = JSON.stringify(meta);
    localStorage.setItem(UNDO_META_KEY, json);
    return localStorage.getItem(UNDO_META_KEY) === json;
  } catch (err) {
    storage.reportStorageError('Undo-metadata opslaan mislukt', err, 'localstorage');
    return false;
  }
}

function restoreUndoMetaRaw(raw: string | null): void {
  try {
    if (raw === null) localStorage.removeItem(UNDO_META_KEY);
    else localStorage.setItem(UNDO_META_KEY, raw);
  } catch {
    // Best-effort: de caller meldt al dat het herstelpunt niet bruikbaar is.
  }
}

/** Samenvatting van de huidige voortgang, voor de preview van een reset. */
export function currentSummary(): DataSummary {
  flushInsights();
  return summarize([...state.cards.values()], state.settings);
}

/** Valideer een backup en bereken de preview vóór de import wordt toegepast. */
export function previewBackup(json: string): ImportPreview {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Het bestand bevat geen geldige JSON.');
  }
  // Eén parse voor preview én import; geen tweede JSON-parse van een grote backup.
  // Eerst valideren: pas daarna weten we dat `parsed` een object is en mogen we
  // de optionele datum uitlezen (bij `null` gaf die lees direct een TypeError).
  const imported = storage.parseBackup(parsed);
  const raw = parsed as { exportedAt?: unknown };
  const exportedAt = typeof raw.exportedAt === 'string' ? raw.exportedAt : null;
  return {
    imported,
    summary: summarize([...imported.cards.values()], imported.settings),
    exportedAt,
  };
}

/**
 * Maak een herstelpunt van de huidige staat, vóór import of reset.
 * Gooit bij elke fout: de caller mag de huidige voortgang dan niet wissen.
 */
export async function createUndoSnapshot(reason: UndoReason): Promise<UndoMeta> {
  flushInsights();
  const cards = [...state.cards.values()].map(toSrEntry);
  const meta: UndoMeta = {
    savedAt: Date.now(),
    reason,
    cardCount: cards.length,
  };
  const data: SnapshotData = {
    settings: { ...state.settings, enabledTenseIds: [...state.settings.enabledTenseIds] },
    cards,
    insights: getInsights(),
    sessionState: readSessionStateRaw(),
  };

  if (jsonBytes(data) > MAX_UNDO_BYTES) {
    throw new Error('Herstelpunt kon niet worden gemaakt (te veel gegevens).');
  }

  let serialized: string;
  try {
    serialized = JSON.stringify(data);
  } catch (err) {
    storage.reportStorageError('Herstelpunt serialiseren mislukt', err, 'unknown');
    throw new Error('Herstelpunt kon niet worden gemaakt (te veel gegevens).');
  }

  // Eerst de lichte metadata, daarna het grote record. Als het record mislukt,
  // herstellen we de vorige metadata; zo wijst de knop nooit naar een verkeerd
  // herstelpunt en blokkeren we de destructieve actie.
  const previousMetaRaw = readUndoMetaRaw();
  try {
    if (!writeUndoMeta(meta)) {
      throw new Error('de herstelmetadata konden niet worden opgeslagen');
    }
    const saved = await storage.saveUndoRecord({
      id: 'latest',
      savedAt: meta.savedAt,
      reason,
      data: serialized,
    });
    if (!saved) throw new Error('het herstelpunt kon niet worden weggeschreven');
    return meta;
  } catch (err) {
    restoreUndoMetaRaw(previousMetaRaw);
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(`Herstelpunt kon niet worden gemaakt: ${detail}`);
  }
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
      typeof meta.cardCount !== 'number' ||
      !Number.isFinite(meta.cardCount) ||
      meta.cardCount < 0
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
    // Zie createUndoSnapshot(): opslagfouten mogen de app niet breken.
  }
}

/**
 * Zet de opgeslagen staat terug in het geheugen. Het herstelpunt wordt bewust
 * nóg niet gewist: de caller moet eerst buildCards() én de oefenstaat laten
 * slagen en daarna finalizeUndoSnapshot() aanroepen.
 */
export async function restoreUndoSnapshot(): Promise<DataSummary | null> {
  const meta = getUndoMeta();
  const record = await storage.loadUndoRecord();
  if (!record || typeof record.data !== 'string') {
    await storage.clearUndoRecord();
    clearUndoMeta();
    return null;
  }
  // Metadata en record horen altijd bij hetzelfde moment. Ook ontbrekende of
  // corrupte metadata is een inconsistentie: zonder betrouwbare preview mag de
  // oude staat niet stilzwijgend worden teruggezet.
  if (!meta || meta.savedAt !== record.savedAt || meta.reason !== record.reason) {
    storage.reportStorageError(
      meta
        ? 'Herstelmetadata komt niet overeen met het opgeslagen herstelpunt'
        : 'Herstelpunt zonder geldige metadata',
      new Error('Ongeldige undo-metadata'),
      'unknown'
    );
    await storage.clearUndoRecord();
    clearUndoMeta();
    return null;
  }

  try {
    const parsed = JSON.parse(record.data) as SnapshotData;
    const imported = storage.parseBackup({
      version: 2,
      settings: parsed.settings,
      cards: parsed.cards,
    });
    state.settings = imported.settings;
    state.queueFilter = state.settings.queueFilter;
    state.cards = imported.cards;
    if (parsed.insights) replaceInsights(parsed.insights);
    writeSessionStateRaw(parsed.sessionState ?? null);
    return summarize([...imported.cards.values()], imported.settings);
  } catch {
    // Corrupt herstelpunt: verwijderen zodat de knop niet blijft hangen.
    await storage.clearUndoRecord();
    clearUndoMeta();
    return null;
  }
}

/** Ruim het herstelpunt pas op ná een geslaagde herstelactie. */
export async function finalizeUndoSnapshot(): Promise<boolean> {
  const cleared = await storage.clearUndoRecord();
  if (cleared) clearUndoMeta();
  return cleared;
}
