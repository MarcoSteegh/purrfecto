import { state } from './state';
import { Grade } from './types';
import { nextCard } from './queue';
import { renderSafe } from './renderer';
import * as storage from './storage';
import { recordSessionStart } from './insights';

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
  recordSessionStart();
}

/**
 * Registreer een beoordeling. `Again` en herhalingen uit de later-bucket tellen
 * niet mee voor het dagdoel (`answered`), maar blijven wel zichtbaar in de
 * sessiecijfers (`again`) en de SR-update.
 */
export function recordGrade(grade: Grade, countsTowardGoal = grade !== Grade.Again): void {
  if (!state.session) startSession();
  if (countsTowardGoal) state.session!.answered += 1;
  // "Vlot juist" = de antwoorden die als goed/makkelijk zijn beoordeeld.
  // Geldt voor zowel typmodus als reveal-modus (daar beoordeelt de gebruiker zichzelf).
  if (grade === Grade.Good || grade === Grade.Easy) state.session!.correct += 1;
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

/** Lokale datum als YYYY-MM-DD (zomertijd-vriendelijk, in tegenstelling tot toISOString). */
function isoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Update de daily streak (niet-opdringerig — geen straf bij missen). */
function updateStreak(): void {
  const today = isoDate(new Date());
  if (state.settings.lastPracticeDate === today) return; // al geteld vandaag

  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = isoDate(yesterdayDate);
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
