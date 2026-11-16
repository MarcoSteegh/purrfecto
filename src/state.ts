import { Card, UserSettings, Verb } from './types';
import { ExampleSentence } from './data';
import * as storage from './storage';

export type View = 'practice' | 'settings' | 'stats' | 'tables' | 'about';

export interface SessionStats {
  answered: number;
  correct: number;
  again: number;
  hard: number;
  good: number;
  easy: number;
  startedAt: number;
}

export const state = {
  app: document.getElementById('app')!,
  settings: storage.loadSettings() as UserSettings,
  verbs: [] as Verb[],
  sentences: new Map<number, ExampleSentence[]>(),
  cards: new Map<string, Card>(),
  queue: [] as Card[],
  current: null as Card | null,
  revealed: false,
  typedAnswer: '',
  typingFeedback: 'none' as 'none' | 'correct' | 'wrong' | 'close',
  view: 'practice' as View,
  feedbackAnim: '' as '' | 'flash-ok' | 'shake',
  session: null as SessionStats | null,
  showSummaryView: false,
  isOnline: navigator.onLine,
  queueFilter: 'due' as 'due' | 'all' | 'hard' | 'hardest',
  listenersBound: false,
  tablesTab: 'indicativo' as 'indicativo' | 'subjuntivo' | 'imperativo' | 'participia',
  openTables: new Set<string>(),
};
