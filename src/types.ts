// Domain types — ported from conjugato-rs core/src/domain/types.rs

/** Person IDs: 1=yo, 2=tú, 3=él/ella, 4=nosotros, 5=vosotros, 6=ellos/ellas */
export enum Person {
  Yo = 1,
  Tu = 2,
  El = 3,
  Nosotros = 4,
  Vosotros = 5,
  Ellos = 6,
}

export const ALL_PERSONS: Person[] = [
  Person.Yo,
  Person.Tu,
  Person.El,
  Person.Nosotros,
  Person.Vosotros,
  Person.Ellos,
];

/** Korte Nederlandse persoonsnaam, ook gebruikt in de uitspraaktekst. */
export function personEs(p: Person): string {
  return {
    [Person.Yo]: 'yo',
    [Person.Tu]: 'tú',
    [Person.El]: 'él/ella',
    [Person.Nosotros]: 'nosotros',
    [Person.Vosotros]: 'vosotros',
    [Person.Ellos]: 'ellos/ellas',
  }[p];
}

/** 1=-ar, 2=-er, 3=-ir, 4=irregular/reflexive */
export interface Verb {
  id: number;
  infinitive: string;
  translation_nl: string;
  group: number;
  irregularity_type: string | null;
  frequency_rank: number;
  is_pro: boolean;
}

export type TenseLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export type TenseRegister = 'algemeen' | 'formeel' | 'literair';

export const TENSE_LEVELS: readonly TenseLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
export const TENSE_REGISTERS: readonly TenseRegister[] = ['algemeen', 'formeel', 'literair'];

export interface Tense {
  id: number;
  mood: string;
  name_es: string;
  name_nl: string;
  sort_order: number;
  is_pro_only: boolean;
  /** ERK-niveau; maakt van de tijdkeuze een leerlijn in plaats van een lange lijst. */
  level: TenseLevel;
  /** 'literair' markeert archaïsche/formele vormen die vooral in teksten voorkomen. */
  register: TenseRegister;
  /** Didactische introductiefase; optioneel voor oude/legacy Tense-objecten. */
  stage?: TenseLevel;
  /** Niveau waarop beheersing verwacht wordt; optioneel voor legacy-objecten. */
  mastery?: TenseLevel;
}

/** De kleine kernset die als standaard wordt aangeboden (A1–B1, geen PRO-tijden). */
export const STANDARD_TENSE_IDS: readonly number[] = [1, 2, 3, 4, 5, 6, 8, 9, 34];

/** Herkomst van een voorbeeldzin: handmatig of gegenereerd uit een frame. */
export type SentenceOrigin = 'curated' | 'generated';

/** A concrete verb×tense×person form with its spaced-repetition state */
export interface Card {
  key: string; // `${verbId}:${tenseId}:${person}`
  verb: Verb;
  tense: Tense;
  person: Person;
  form: string; // correct answer
  explanation: string;
  formalExplanation?: string; // formele grammaticale uitleg
  sentence_es?: string; // example sentence in Spanish
  sentence_nl?: string; // Dutch translation of the example sentence
  is_cloze?: boolean; // true if the verb form is blanked out in the sentence
  cloze_answer?: string; // the correct verb form to fill in
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lastReviewed: number | null; // epoch ms
  nextReview: number; // epoch ms
  totalCorrect: number;
  totalIncorrect: number;
  streakCorrect: number;
}

export enum Grade {
  Again = 0,
  Hard = 1,
  Good = 2,
  Easy = 3,
}

export type Theme = 'light' | 'dark' | 'system';

/**
 * Keuze voor de Spaanse uitspraakstem. `auto` pakt de eerste beschikbare
 * es-ES-/es-stem, `fallback` forceert espeak-ng en `named` bewaren we als
 * naam + taal (een stemindex verschilt per apparaat en browser).
 */
export type SpeechVoiceChoice =
  { kind: 'auto' } | { kind: 'fallback' } | { kind: 'named'; name: string; lang: string };

/**
 * Hoe de leerling op een kaart antwoordt:
 * `reveal` toont het antwoord, `type` typt het, `listen` luistert en onthult,
 * `dictate` luistert en typt het gehoorde antwoord.
 */
export type PracticeMode = 'reveal' | 'type' | 'listen' | 'dictate';

export const PRACTICE_MODES: PracticeMode[] = ['reveal', 'type', 'listen', 'dictate'];

export function isListeningMode(mode: PracticeMode): boolean {
  return mode === 'listen' || mode === 'dictate';
}

/** Accepteert ook de oude `typingMode`-boolean uit backups (true → type, false → reveal). */
export function normalizePracticeMode(
  value: unknown,
  fallback: PracticeMode = 'type'
): PracticeMode {
  if (value === true) return 'type';
  if (value === false) return 'reveal';
  return typeof value === 'string' && PRACTICE_MODES.includes(value as PracticeMode)
    ? (value as PracticeMode)
    : fallback;
}

/** Feedback op een getypt antwoord; `wrongMood` = juiste vorm in de verkeerde wijs. */
export type TypingFeedback = 'none' | 'correct' | 'close' | 'wrong' | 'wrongMood';

/** Naam van de app — gebruikt in de topbar, document-titel en metadata. */
export const APP_NAME = 'Purrfecto';

/** Versie-nummer van de app — wordt getoond op de "Over"-pagina. */
export const APP_VERSION = '0.4.3';

/** Verhoog dit telkens wanneer de structuur van UserSettings of Card verandert.
 *  Migratiefuncties in storage.ts converteren oude localStorage-data naar de nieuwe versie. */
export const STORAGE_VERSION = 4;

export interface UserSettings {
  enabledTenseIds: number[];
  includeReflexive: boolean;
  proOnly: boolean;
  dailyGoal: number;
  theme: Theme;
  /** Antwoordvorm: onthullen, typen, luisteren of dictee. */
  practiceMode: PracticeMode;
  /** Toon de uitgesproken opdracht als ondertitel (nooit het antwoord). */
  listenSubtitles: boolean;
  audioEnabled: boolean;
  /** Spreek de correcte vorm automatisch uit bij het onthullen van een antwoord. */
  autoSpeakOnReveal: boolean;
  /** Gekozen Web Speech-stem (of expliciete fallback). */
  speechVoice: SpeechVoiceChoice;
  showSentences: boolean;
  clozeMode: boolean;
  /** Automatische backup naar IndexedDB bij wijziging (valveiligheid bij localStorage-verlies). */
  autoBackupEnabled: boolean;
  /** Feedback-animatie vóór de volgende kaart (ms). 0 = direct doorschakelen. */
  transitionMs: number;
  /** Cursor voor de roterende wachtrij, zodat niet steeds dezelfde werkwoorden komen. */
  queueRotation: number;
  /** Actieve wachtrijfilter; blijft bewaard bij herladen. */
  queueFilter: QueueFilter;
  // Gamification (niet-opdringerig)
  currentStreak: number; // huidige streak (dagen op rij)
  longestStreak: number; // beste streak ooit
  lastPracticeDate: string; // ISO datum (YYYY-MM-DD) van laatste oefendag
  storageVersion: number;
}

export type QueueFilter = 'due' | 'all' | 'hard' | 'hardest';

export const DEFAULT_SETTINGS: UserSettings = {
  // De kernset A1–B1 (Presente, Pretérito indefinido/imperfecto, Futuro,
  // Condicional, subjuntivo presente, imperativo afirmativo, pretérito
  // perfecto en futuro próximo). Allemaal niet-PRO; bestaande gebruikers
  // houden hun eigen keuze.
  enabledTenseIds: [...STANDARD_TENSE_IDS],
  includeReflexive: true,
  proOnly: false,
  dailyGoal: 10,
  theme: 'system',
  practiceMode: 'type',
  listenSubtitles: true,
  audioEnabled: true,
  autoSpeakOnReveal: true,
  speechVoice: { kind: 'auto' },
  showSentences: true,
  clozeMode: false,
  autoBackupEnabled: true,
  transitionMs: 220,
  queueRotation: 0,
  queueFilter: 'due',
  currentStreak: 0,
  longestStreak: 0,
  lastPracticeDate: '',
  storageVersion: STORAGE_VERSION,
};
