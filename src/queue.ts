import { isDue } from './engine/spacedRepetition';
import { Grade } from './types';
import { state } from './state';
import { recordGrade } from './session';
import { showSummary } from './session';
import { renderSafe } from './renderer';
import { updateSr } from './engine/spacedRepetition';
import * as storage from './storage';

export function refillQueue(): void {
  const now = Date.now();
  let candidates = [...state.cards.values()];
  if (state.queueFilter === 'due') {
    candidates = candidates.filter((c) => isDue(c, now));
  } else if (state.queueFilter === 'hard') {
    candidates = candidates.filter((c) => c.totalIncorrect > 0);
  }
  // 'all' gebruikt alle kaarten zonder filter
  candidates.sort((a, b) => {
    // laagste frequentie-rank = vaker gebruikt = eerst
    const fr = a.verb.frequency_rank - b.verb.frequency_rank;
    if (fr !== 0) return fr;
    return a.nextReview - b.nextReview;
  });
  state.queue = candidates.slice(0, state.settings.dailyGoal * 3);
}

export function nextCard(): void {
  if (state.queue.length === 0) refillQueue();
  state.current = state.queue.shift() ?? null;
  state.revealed = false;
  state.typedAnswer = '';
  state.typingFeedback = 'none';
  // Dagdoel gehaald? → toon samenvatting
  if (
    state.session &&
    state.session.answered >= state.settings.dailyGoal &&
    state.view === 'practice'
  ) {
    showSummary();
    return;
  }
  renderSafe();
  if (state.settings.typingMode && state.current) {
    state.app.querySelector<HTMLInputElement>('#type-input')?.focus();
  }
}

export function gradeCurrent(grade: Grade, wasTypedCorrect = false): void {
  if (!state.current) return;
  recordGrade(grade, wasTypedCorrect);
  state.cards.set(state.current.key, updateSr(state.current, grade));
  storage.saveCards(state.cards);
  // feedback-animatie op de huidige kaart vóór de wissel
  state.feedbackAnim = grade === Grade.Again ? 'shake' : 'flash-ok';
  const cardEl = state.app.querySelector('.card');
  if (cardEl) {
    cardEl.classList.add(state.feedbackAnim);
    setTimeout(() => {
      state.feedbackAnim = '';
      nextCard();
    }, 220);
    return;
  }
  nextCard();
}
