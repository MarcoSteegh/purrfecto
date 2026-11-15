import { state } from './state';
import { Grade } from './types';
import { nextCard } from './queue';
import { renderSafe } from './renderer';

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
}

export function showSummary(): void {
  state.showSummaryView = true;
  renderSafe();
}

export function continueSession(): void {
  startSession();
  nextCard();
}
