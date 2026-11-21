import type { Card } from './types';

/** Alleen deze velden worden per kaart bewaard; verb/tense/vorm komen uit de data. */
export interface SrEntry {
  key: string;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lastReviewed: number | null;
  nextReview: number;
  totalCorrect: number;
  totalIncorrect: number;
  streakCorrect: number;
}

/** Aantal personen per tijd (exclusief de uitzonderingen van de engine). */
export const PERSON_COUNT = 6;

/** Begrensde localStorage-cache. Alles daarboven gaat uitsluitend naar IndexedDB. */
export const LOCAL_CACHE_LIMIT_BYTES = 2 * 1024 * 1024;

/** Auditdrempel voor de totale localStorage-footprint (settings + cache). */
export const STORAGE_AUDIT_BUDGET_BYTES = 4 * 1024 * 1024;

/** Typische localStorage-limiet per origin in browsers. */
export const LOCAL_STORAGE_TYPICAL_LIMIT_BYTES = 5 * 1024 * 1024;

/** Ruime IndexedDB-budgetcheck voor de worst-case dataset. */
export const IDB_BUDGET_BYTES = 100 * 1024 * 1024;

/** Acceptatiecriterium: één grade-write mag maximaal 50 ms duren. */
export const GRADE_WRITE_BUDGET_MS = 50;

/**
 * Importlimieten. De huidige worst-case is ~132.000 kaarten; 300.000 laat ruimte
 * voor groei en voorkomt dat een kwaadaardige of corrupte backup het tabblad
 * laat vastlopen. 128 MiB past ook op oude, uitgebreide backups met volledige
 * kaartobjecten; nieuwe exports zijn compact (SR-state only).
 */
export const MAX_IMPORT_BYTES = 128 * 1024 * 1024;
export const MAX_IMPORT_CARDS = 300_000;
export const MAX_IMPORT_KEY_LENGTH = 64;
export const MAX_IMPORT_TENSE_IDS = 64;
export const MAX_UNDO_BYTES = 64 * 1024 * 1024;

/** Controleer de bestandsgrootte vóór file.text(), zodat er geen GB aan string wordt gemaakt. */
export function assertImportSize(bytes: number): void {
  if (!Number.isFinite(bytes) || bytes < 0 || bytes > MAX_IMPORT_BYTES) {
    throw new Error(
      `Backup is te groot (maximaal ${Math.round(MAX_IMPORT_BYTES / (1024 * 1024))} MB).`
    );
  }
}

/** Maak van een kaart de compacte SR-state die we opslaan. */
export function toSrEntry(card: Card): SrEntry {
  return {
    key: card.key,
    easeFactor: card.easeFactor,
    intervalDays: card.intervalDays,
    repetitions: card.repetitions,
    lastReviewed: card.lastReviewed,
    nextReview: card.nextReview,
    totalCorrect: card.totalCorrect,
    totalIncorrect: card.totalIncorrect,
    streakCorrect: card.streakCorrect,
  };
}

/** UTF-8 byte-grootte, ook bruikbaar in Node (audit) en de browser (diagnose). */
export function jsonBytes(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).length;
}

/** Worst-case aantal kaarten: alle werkwoorden × alle tijden × zes personen. */
export function worstCaseCardCount(verbCount: number, tenseCount: number): number {
  return verbCount * tenseCount * PERSON_COUNT;
}

/** Representatieve entry met de langst mogelijke key voor een realistische schatting. */
export function representativeSrEntry(): SrEntry {
  return {
    key: '637:29:6',
    easeFactor: 2.5,
    intervalDays: 14,
    repetitions: 5,
    lastReviewed: 1_731_936_000_000,
    nextReview: 1_733_145_600_000,
    totalCorrect: 12,
    totalIncorrect: 3,
    streakCorrect: 4,
  };
}

/** Geschatte worst-case SR-state in bytes (zonder array-overhead, die verwaarloosbaar is). */
export function estimateWorstCaseBytes(verbCount: number, tenseCount: number): number {
  return worstCaseCardCount(verbCount, tenseCount) * jsonBytes(representativeSrEntry());
}
