import { Card, QueueFilter, Verb, DEFAULT_SETTINGS, TypingFeedback } from './types';
import { ExampleSentence } from './data';
import type { PlacementSession } from './placement';
import * as storage from './storage';

export type View = 'practice' | 'settings' | 'stats' | 'tables' | 'about';

/** Expliciete UI-transitie tijdens het beoordelen van een kaart. */
export type GradeTransition = 'idle' | 'grading';

export interface SessionStats {
  answered: number;
  correct: number;
  again: number;
  hard: number;
  good: number;
  easy: number;
  startedAt: number;
  /** Actieve oefentijd in ms (pauzes en een verborgen tab tellen niet mee). */
  activeMs: number;
  /** Aantal extra doel-rondes na "Verder oefenen"; tellers blijven behouden. */
  goalExtensions: number;
}

/** Vaste top-up per "Verder oefenen" — geen vermenigvuldiging van het doel. */
export const GOAL_EXTENSION_SIZE = 10;

/**
 * Effectief dagdoel: het ingestelde doel plus een korte, vaste top-up per
 * "Verder oefenen". Bij een hoog doel (bijv. 300) zou vermenigvuldigen het
 * doel direct naar 600/900/1200 tillen; nu blijft het beheerst (310/320/330).
 */
export function dailyGoalTarget(): number {
  const base =
    Number.isFinite(state.settings.dailyGoal) && state.settings.dailyGoal > 0
      ? Math.max(1, Math.floor(state.settings.dailyGoal))
      : 10;
  const extensions = Math.max(0, state.session?.goalExtensions ?? 0);
  return base + extensions * GOAL_EXTENSION_SIZE;
}

/**
 * Juistheidspercentage voor de sessiesamenvatting.
 *
 * `answered` telt alléén antwoorden die voor het dagdoel meetellen, terwijl
 * `correct` ook geslaagde herhalingen uit de later-bucket bevat. Delen door
 * `answered` kan daardoor boven de 100% uitkomen. De noemer is hier het totaal
 * aantal beoordelingen: `correct + again` (Hard/Good/Easy tegenover Again).
 */
export function sessionAccuracyPercent(correct: number, again: number): number {
  const total = correct + again;
  return total > 0 ? Math.round((correct / total) * 100) : 0;
}

export const state = {
  app: document.getElementById('app')!,
  settings: { ...DEFAULT_SETTINGS },
  verbs: [] as Verb[],
  sentences: new Map<number, ExampleSentence[]>(),
  cards: new Map<string, Card>(),
  queue: [] as Card[],
  /** Kaarten die met "Opnieuw" zijn beoordeeld: apart van de normale wachtrij. */
  laterQueue: [] as Card[],
  /** Komt de huidige kaart uit de later-bucket? (telt niet mee voor het dagdoel) */
  currentFromLater: false,
  /** Aantal normale kaarten sinds de laatste later-kaart (interleave-teller). */
  sinceLaterCard: 0,
  /**
   * Actieve expliciete selectie voor "oefen zwakke kaarten". Deze blijft voor
   * de hele gerichte sessie staan (ook na herladen) en wordt niet afgekapt tot
   * de standaard wachtrijbuffer.
   */
  focusCardKeys: null as Set<string> | null,
  current: null as Card | null,
  revealed: false,
  typedAnswer: '',
  typingFeedback: 'none' as TypingFeedback,
  view: 'practice' as View,
  session: null as SessionStats | null,
  showSummaryView: false,
  isOnline: navigator.onLine,
  queueFilter: 'due' as QueueFilter,
  transition: 'idle' as GradeTransition,
  gradeTimer: null as ReturnType<typeof setTimeout> | null,
  listenersBound: false,
  /** True terwijl instellingen worden weggeschreven en/of kaarten worden herbouwd. */
  settingsRebuilding: false,
  tablesTab: 'indicativo' as 'indicativo' | 'subjuntivo' | 'imperativo' | 'participia',
  openTables: new Set<string>(),
  /** Diagnostische plaatsingstest: UI-state, nooit gepersisteerd. */
  placement: null as PlacementSession | null,
  /** Zoekterm en selectie voor naslag per werkwoord (UI-state, niet gepersisteerd). */
  tableQuery: '',
  selectedLookupVerbId: null as number | null,
  lookupIndex: 0,
};

/**
 * Initialiseer state uit localStorage met IndexedDB fallback fallback.
 * Roep dit aan vóór buildCards() in main.ts init().
 */
export async function initState(): Promise<void> {
  state.settings = await storage.loadSettingsWithFallback();
  state.queueFilter = state.settings.queueFilter;
  state.cards = await storage.loadCardsWithFallback();
}
