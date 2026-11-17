import { state } from './state';
import { Grade } from './types';
import { nextCard } from './queue';
import { renderSafe } from './renderer';
import * as storage from './storage';

export function startSession(): void {
  state.session = {
    answered: 0,
    correct: 0,
    again: 0,
    hard: 0,
    good: 0,
    easy: 0,
    startedAt: Date.now(),
  };
  state.showSummaryView = false;
}

export function recordGrade(grade: Grade, wasTypedCorrect: boolean): void {
  if (!state.session) startSession();
  state.session!.answered += 1;
  if (wasTypedCorrect) state.session!.correct += 1;
  switch (grade) {
    case Grade.Again:
      state.session!.again += 1;
      break;
    case Grade.Hard:
      state.session!.hard += 1;
      break;
    case Grade.Good:
      state.session!.good += 1;
      break;
    case Grade.Easy:
      state.session!.easy += 1;
      break;
  }
  updateStreak();
}

/** Update de daily streak (niet-opdringerig — geen straf bij missen). */
function updateStreak(): void {
  const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  if (state.settings.lastPracticeDate === today) return; // al geteld vandaag

  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  if (state.settings.lastPracticeDate === yesterday) {
    state.settings.currentStreak += 1;
  } else {
    state.settings.currentStreak = 1; // nieuwe streak (geen straf, gewoon opnieuw beginnen)
  }
  state.settings.lastPracticeDate = today;
  if (state.settings.currentStreak > state.settings.longestStreak) {
    state.settings.longestStreak = state.settings.currentStreak;
  }
  storage.saveSettings(state.settings);
}

export function showSummary(): void {
  state.showSummaryView = true;
  renderSafe();
}

export function continueSession(): void {
  startSession();
  nextCard();
}
