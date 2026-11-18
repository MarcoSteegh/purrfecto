import { isDue } from './engine/spacedRepetition';
import { Grade } from './types';
import { state } from './state';
import { recordGrade } from './session';
import { showSummary } from './session';
import { renderSafe } from './renderer';
import { updateSr } from './engine/spacedRepetition';
import * as storage from './storage';
import {
  beginGradeTransition,
  cancelGradeTransition,
  isGradeTransitionActive,
  scheduleGradeTransition,
} from './transition';

export function refillQueue(): void {
  const now = Date.now();
  // Filter ongeldige kaarten (bijv. SR-state entries zonder verb/tense data)
  let candidates = [...state.cards.values()].filter(
    (c) => c.verb.id > 0 && c.tense.id > 0 && c.person >= 1 && c.person <= 6
  );
  if (state.queueFilter === 'due') {
    candidates = candidates.filter((c) => isDue(c, now));
  } else if (state.queueFilter === 'hard') {
    candidates = candidates.filter((c) => c.totalIncorrect > 0);
  } else if (state.queueFilter === 'hardest') {
    // Alleen kaarten die minstens 1 fout hebben, gesorteerd op accuracy (laagste eerst)
    candidates = candidates.filter((c) => c.totalIncorrect > 0);
  }
  // 'all' gebruikt alle kaarten zonder filter
  candidates.sort((a, b) => {
    if (state.queueFilter === 'hardest') {
      const accA =
        a.totalCorrect + a.totalIncorrect > 0
          ? a.totalCorrect / (a.totalCorrect + a.totalIncorrect)
          : 1;
      const accB =
        b.totalCorrect + b.totalIncorrect > 0
          ? b.totalCorrect / (b.totalCorrect + b.totalIncorrect)
          : 1;
      if (accA !== accB) return accA - accB;
      return b.totalIncorrect - a.totalIncorrect;
    }
    // laagste frequentie-rank = vaker gebruikt = eerst
    const fr = a.verb.frequency_rank - b.verb.frequency_rank;
    if (fr !== 0) return fr;
    return a.nextReview - b.nextReview;
  });
  state.queue = candidates.slice(0, state.settings.dailyGoal * 3);
}

export function nextCard(): void {
  // Dagdoel gehaald? → toon samenvatting (vóórdat een kaart uit de wachtrij wordt gepopt)
  if (
    state.session &&
    state.session.answered >= state.settings.dailyGoal &&
    state.view === 'practice'
  ) {
    state.current = null;
    showSummary();
    return;
  }
  if (state.queue.length === 0) refillQueue();
  state.current = state.queue.shift() ?? null;
  state.revealed = false;
  state.typedAnswer = '';
  state.typingFeedback = 'none';
  renderSafe();
  if (state.settings.typingMode && state.current) {
    state.app.querySelector<HTMLInputElement>('#type-input')?.focus();
  }
}

export async function gradeCurrent(grade: Grade): Promise<void> {
  if (!state.current || isGradeTransitionActive()) return; // dubbele klikken negeren
  beginGradeTransition();
  recordGrade(grade);
  const updated = updateSr(state.current, grade);
  state.cards.set(state.current.key, updated);
  // "Opnieuw" betekent: toon deze kaart meteen opnieuw (SR zet hem al due).
  if (grade === Grade.Again) state.queue.unshift(updated);
  storage
    .saveCardsWithBackup(state.cards, state.settings)
    .catch((err) => storage.reportStorageError('Voortgang opslaan mislukt', err));

  // Feedback-animatie op de huidige kaart vóór de wissel. De transitie staat in
  // `state`, zodat een render/view-wissel de pending timer kan annuleren.
  const cardEl = state.app.querySelector('.card');
  if (!cardEl) {
    cancelGradeTransition();
    nextCard();
    return;
  }
  cardEl.classList.add(grade === Grade.Again ? 'shake' : 'flash-ok');
  scheduleGradeTransition(() => nextCard());
}
