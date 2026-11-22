import { localDateKey } from './insights';
import { reportStorageError, reportStorageErrorOnce } from './storageErrors';
import { dailyGoalTarget, state, type SessionStats } from './state';
import type { TypingFeedback } from './types';

// Oefenstaat (wachtrij, tellers, huidige kaart) is locale UI-state. We sturen
// daar geen broadcast voor uit: een andere tab mag door het openen of bladeren
// niet als "verouderd" worden gemarkeerd. Alleen echte gedeelde voortgang
// (kaarten, instellingen, herstelpunten) telt als remote change.

/**
 * Herstelbare oefenstaat. Dit is bewust gescheiden van de SR-kaarten: wachtrij,
 * later-bucket en sessietellers zijn UI-voortgang, geen leerstof. De data staat
 * in localStorage, is klein en wordt bij elke kaartwissel bijgewerkt.
 */
const SESSION_KEY = 'conjugato.sessionState';
const SESSION_VERSION = 1;

const FEEDBACK_STATES: TypingFeedback[] = ['none', 'correct', 'close', 'wrong', 'wrongMood'];

interface PersistedSession {
  version: number;
  savedAt: number;
  localDate: string;
  queue: string[];
  laterQueue: string[];
  currentKey: string | null;
  currentFromLater: boolean;
  revealed: boolean;
  typedAnswer: string;
  typingFeedback: TypingFeedback;
  session: SessionStats | null;
  showSummaryView: boolean;
  /** Cursor voor de round-robin-wachtrij; hoort bij de lokale oefenstaat. */
  queueRotation: number;
  /** Actieve gerichte selectie uit de statistieken (alleen geldige kaartsleutels). */
  focusCardKeys: string[] | null;
  /** Aantal normale kaarten sinds de laatste later-kaart. */
  sinceLaterCard: number;
}

function nonNegativeInt(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
}

function normalizeSession(value: unknown, now: number): SessionStats | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<SessionStats>;
  return {
    answered: nonNegativeInt(raw.answered),
    correct: nonNegativeInt(raw.correct),
    again: nonNegativeInt(raw.again),
    hard: nonNegativeInt(raw.hard),
    good: nonNegativeInt(raw.good),
    easy: nonNegativeInt(raw.easy),
    startedAt:
      typeof raw.startedAt === 'number' && Number.isFinite(raw.startedAt) ? raw.startedAt : now,
    activeMs: nonNegativeInt(raw.activeMs),
    goalExtensions: nonNegativeInt(raw.goalExtensions),
  };
}

function keyList(value: unknown, exclude: Set<string>): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const key of value) {
    if (typeof key !== 'string' || key.length === 0) continue;
    if (exclude.has(key) || seen.has(key) || !state.cards.has(key)) continue;
    seen.add(key);
    result.push(key);
  }
  return result;
}

/** Schrijf een compacte snapshot van de huidige oefenstaat weg. */
export function saveSessionState(): void {
  // Tijdens een grade-transitie is de huidige kaart al beoordeeld. Door null te
  // bewaren voorkomen we dat die kaart na een reload een tweede keer verschijnt.
  const grading = state.transition === 'grading';
  const snapshot: PersistedSession = {
    version: SESSION_VERSION,
    savedAt: Date.now(),
    localDate: localDateKey(),
    queue: state.queue.map((c) => c.key),
    laterQueue: state.laterQueue.map((c) => c.key),
    currentKey: grading ? null : (state.current?.key ?? null),
    currentFromLater: !grading && state.currentFromLater,
    revealed: !grading && state.revealed,
    typedAnswer: grading ? '' : state.typedAnswer,
    typingFeedback: grading ? 'none' : state.typingFeedback,
    session: state.session ? { ...state.session } : null,
    showSummaryView: state.showSummaryView,
    queueRotation: state.settings.queueRotation,
    focusCardKeys: state.focusCardKeys ? [...state.focusCardKeys] : null,
    sinceLaterCard: state.sinceLaterCard,
  };
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(snapshot));
  } catch (err) {
    // Oefenstaat is niet-kritiek voor de app, maar een volle opslag moet wél
    // zichtbaar worden: anders denkt de gebruiker dat alles is bewaard.
    reportStorageErrorOnce('Oefenstaat opslaan mislukt (quota?)', err, 'localstorage');
  }
}

/**
 * Herstel de oefenstaat ná buildCards(), zodat alle kaarten weer beschikbaar
 * zijn. Alleen sleutels worden opgeslagen; de kaarten zelf komen uit de SR-state.
 */
export function restoreSessionState(): void {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(SESSION_KEY);
  } catch (err) {
    reportStorageError('Oefenstaat lezen mislukt', err, 'localstorage');
    return;
  }
  if (!raw) return;

  try {
    const parsed = JSON.parse(raw) as Partial<PersistedSession>;
    if (parsed.version !== SESSION_VERSION || typeof parsed.savedAt !== 'number') {
      clearSessionState();
      return;
    }
    if (!Number.isFinite(parsed.savedAt)) {
      clearSessionState();
      return;
    }

    const now = Date.now();
    const sameDay = parsed.localDate === localDateKey();
    const currentKey =
      typeof parsed.currentKey === 'string' && state.cards.has(parsed.currentKey)
        ? parsed.currentKey
        : null;
    const excluded = new Set<string>(currentKey ? [currentKey] : []);

    state.queue = keyList(parsed.queue, excluded).map((key) => state.cards.get(key)!);
    state.laterQueue = keyList(parsed.laterQueue, excluded).map((key) => state.cards.get(key)!);
    state.current = currentKey ? (state.cards.get(currentKey) ?? null) : null;
    state.currentFromLater = currentKey !== null && parsed.currentFromLater === true;

    // De gerichte selectie hoort bij de wachtrij en overleeft dus een herladen.
    // Ongeldige sleutels (bijv. na een tijdfilterwijziging) vallen weg.
    const focusKeys = Array.isArray(parsed.focusCardKeys)
      ? keyList(parsed.focusCardKeys, new Set())
      : [];
    state.focusCardKeys = focusKeys.length > 0 ? new Set(focusKeys) : null;
    state.sinceLaterCard = sameDay ? nonNegativeInt(parsed.sinceLaterCard) : 0;

    // De rotatiecursor hoort bij de wachtrij en staat daarom in deze lokale
    // snapshot, niet bij de gedeelde settings: een rotatie is geen remote write
    // en mag een ander tabblad niet "verouderd" verklaren. Snapshots van vóór
    // dit veld behouden de waarde uit de settings (migratie).
    if (typeof parsed.queueRotation === 'number' && Number.isFinite(parsed.queueRotation)) {
      state.settings.queueRotation = nonNegativeInt(parsed.queueRotation);
    }

    // Tellers en antwoordtekst horen bij de oefendag van de snapshot. Op een
    // andere dag begint de sessie weer bij nul, maar de wachtrij blijft behouden.
    const session = sameDay ? normalizeSession(parsed.session, now) : null;
    state.session = session;
    state.showSummaryView =
      sameDay && parsed.showSummaryView === true && (session?.answered ?? 0) >= dailyGoalTarget();
    state.revealed = sameDay && currentKey !== null && parsed.revealed === true;
    state.typedAnswer = sameDay && typeof parsed.typedAnswer === 'string' ? parsed.typedAnswer : '';
    state.typingFeedback =
      sameDay && FEEDBACK_STATES.includes(parsed.typingFeedback as TypingFeedback)
        ? (parsed.typingFeedback as TypingFeedback)
        : 'none';
  } catch (err) {
    reportStorageError('Oefenstaat herstellen mislukt', err, 'localstorage');
    clearSessionState();
  }
}

/** Ruwe snapshot voor het herstelpunt van import/reset. */
export function readSessionStateRaw(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch (err) {
    reportStorageError('Oefenstaat herstelpunt lezen mislukt', err, 'localstorage');
    return null;
  }
}

/** Zet de oefenstaat terug uit een herstelpunt. */
export function writeSessionStateRaw(raw: string | null): void {
  try {
    if (raw) localStorage.setItem(SESSION_KEY, raw);
    else localStorage.removeItem(SESSION_KEY);
  } catch (err) {
    reportStorageError('Oefenstaat herstelpunt schrijven mislukt', err, 'localstorage');
  }
}

/** Verwijder de oefenstaat (reset, import of corrupte data). */
export function clearSessionState(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch (err) {
    reportStorageError('Oefenstaat wissen mislukt', err, 'localstorage');
  }
}
