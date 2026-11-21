import { isDue } from './engine/spacedRepetition';
import { Card, Grade } from './types';
import { dailyGoalTarget, state } from './state';
import { recordGrade } from './session';
import { showSummary } from './session';
import { renderPracticeCardSafe } from './renderer';
import { updateSr } from './engine/spacedRepetition';
import * as storage from './storage';
import { saveSessionState } from './sessionState';
import { hasRemoteChange } from './tabSync';
import { announce } from './liveRegion';
import {
  beginGradeTransition,
  cancelGradeTransition,
  isGradeTransitionActive,
  scheduleGradeTransition,
} from './transition';

/**
 * Werkbuffer voor de wachtrij. Onafhankelijk van het dagdoel: bij een hoog
 * doel (bijv. 300) zou `dailyGoal * 3` anders direct duizenden kaarten laden.
 */
export const QUEUE_REFILL_SIZE = 200;

/**
 * Kies een roterende selectie uit `candidates`: één kaart per werkwoord per
 * passage, zodat een refillet niet uitgaat van steeds dezelfde handvol
 * frequentste werkwoorden. De cursor leeft in `state.settings` maar wordt
 * weggeschreven via de lokale oefenstaat (`sessionState.ts`), niet via de
 * settings: een rotatie is geen gedeelde voortgang en mag andere tabbladen
 * niet als "verouderd" markeren.
 */
function rotatedSelection(candidates: Card[], limit: number): Card[] {
  if (candidates.length === 0 || limit <= 0) return [];
  const span = candidates.reduce((m, c) => Math.max(m, c.verb.frequency_rank), 0) + 1;
  const offset = state.settings.queueRotation % span;

  const groups = new Map<number, Card[]>();
  for (const c of candidates) {
    const list = groups.get(c.verb.id);
    if (list) list.push(c);
    else groups.set(c.verb.id, [c]);
  }
  const ordered = [...groups.values()]
    .map((cards) => cards.sort((a, b) => a.nextReview - b.nextReview))
    .sort((a, b) => {
      const ra = (a[0].verb.frequency_rank + offset) % span;
      const rb = (b[0].verb.frequency_rank + offset) % span;
      if (ra !== rb) return ra - rb;
      // Bij gelijke rank de CSV-volgorde (verb-id) aanhouden, zoals voorheen.
      return a[0].verb.id - b[0].verb.id;
    });

  const result: Card[] = [];
  for (let pass = 0; result.length < limit; pass++) {
    let added = false;
    for (const cards of ordered) {
      const next = cards[pass];
      if (!next) continue;
      result.push(next);
      added = true;
      if (result.length >= limit) break;
    }
    if (!added) break;
  }
  if (result.length > 0) {
    state.settings.queueRotation = (offset + Math.min(limit, ordered.length)) % span;
    // Bewust géén storage.persistSettings(): dat zou een settings-broadcast
    // uitsturen en een ander tabblad onnodig verouderd verklaren. nextCard()
    // schrijft de bijgewerkte cursor mee in saveSessionState().
  }
  return result;
}

/** Zwakste kaarten eerst: laagste accuracy, dan meeste fouten. */
function byHardest(a: Card, b: Card): number {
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

export function refillQueue(): void {
  const now = Date.now();
  const laterKeys = new Set(state.laterQueue.map((c) => c.key));
  // Filter ongeldige kaarten (bijv. SR-state entries zonder verb/tense data)
  // en kaarten die al in de later-bucket zitten (voorkom dubbele presentatie).
  let candidates = [...state.cards.values()].filter(
    (c) =>
      c.verb.id > 0 && c.tense.id > 0 && c.person >= 1 && c.person <= 6 && !laterKeys.has(c.key)
  );

  // Expliciete focus-selectie vanuit de statistieken: alléén deze kaarten,
  // zwakste eerst, ongeacht de standaard queue-filter. De selectie is eenmalig.
  if (state.focusCardKeys) {
    const focus = state.focusCardKeys;
    const focused = candidates.filter((c) => focus.has(c.key)).sort(byHardest);
    state.focusCardKeys = null;
    if (focused.length > 0) {
      state.queue = focused.slice(0, QUEUE_REFILL_SIZE);
      return;
    }
  }

  if (state.queueFilter === 'due') {
    candidates = candidates.filter((c) => isDue(c, now));
  } else if (state.queueFilter === 'hard') {
    candidates = candidates.filter((c) => c.totalIncorrect > 0);
  } else if (state.queueFilter === 'hardest') {
    // Alleen kaarten die minstens 1 fout hebben, gesorteerd op accuracy (laagste eerst)
    candidates = candidates.filter((c) => c.totalIncorrect > 0);
  }
  const limit = QUEUE_REFILL_SIZE;

  // "hard"/"hardest" zijn expliciete rankings: die niet roteren.
  if (state.queueFilter === 'hard' || state.queueFilter === 'hardest') {
    candidates.sort(
      state.queueFilter === 'hardest' ? byHardest : (a, b) => a.nextReview - b.nextReview
    );
    state.queue = candidates.slice(0, limit);
    return;
  }

  // 'due' en 'all': roteer over de werkwoorden, geen vaste top-50.
  state.queue = rotatedSelection(candidates, limit);
}

export function nextCard(): void {
  // Een verouderd tabblad mag geen kaart meer poppen en de gedeelde sessiestaat
  // overschrijven. De reload-melding staat al in de status-toast.
  if (hasRemoteChange()) return;
  // Dagdoel gehaald? → toon samenvatting (vóórdat een kaart uit de wachtrij wordt gepopt)
  if (state.session && state.session.answered >= dailyGoalTarget() && state.view === 'practice') {
    state.current = null;
    saveSessionState();
    showSummary();
    return;
  }
  // Eerst de oude "Opnieuw"-kaarten afwerken; alleen daarna de normale wachtrij
  // (eventueel opnieuw vullen). Zo blijft een later-kaart niet dubbel in de queue.
  const fromLater = state.queue.length === 0 && state.laterQueue.length > 0;
  if (!fromLater && state.queue.length === 0) refillQueue();
  state.current = fromLater ? (state.laterQueue.shift() ?? null) : (state.queue.shift() ?? null);
  state.currentFromLater = fromLater;
  state.revealed = false;
  state.typedAnswer = '';
  state.typingFeedback = 'none';
  saveSessionState();
  renderPracticeCardSafe();
  // De kaart zelf wordt volledig opnieuw opgebouwd; meld de wissel daarom in
  // een live region die buiten #app staat en dus niet verdwijnt bij een render.
  if (state.current) {
    announce(`Nieuwe kaart: ${state.current.verb.infinitive} — ${state.current.tense.name_es}.`);
  } else {
    announce('Geen kaarten meer te doen.');
  }
  if (state.settings.typingMode && state.current) {
    state.app.querySelector<HTMLInputElement>('#type-input')?.focus();
  }
}

export async function gradeCurrent(grade: Grade): Promise<void> {
  if (!state.current || isGradeTransitionActive()) return; // dubbele klikken negeren
  if (hasRemoteChange()) return; // verouderd tabblad mag geen voortgang overschrijven
  beginGradeTransition();
  // Again en herhalingen uit de later-bucket tellen niet mee voor het dagdoel.
  recordGrade(grade, grade !== Grade.Again && !state.currentFromLater);
  const updated = updateSr(state.current, grade);
  state.cards.set(state.current.key, updated);
  // "Opnieuw" gaat naar een aparte later-bucket en wordt pas aangeboden als de
  // normale wachtrij leeg is. De SR-state is al reset door updateSr().
  if (grade === Grade.Again && !state.laterQueue.some((c) => c.key === updated.key)) {
    state.laterQueue.push(updated);
  }
  // Alleen de gewijzigde kaart incrementeel wegschrijven (O(1) i.p.v. de hele Map).
  void storage.saveCard(updated, state.settings);

  // De kaart is nu beoordeeld. Door state.current leeg te maken voorkomen we
  // dat een reload midden in de feedback-animatie dezelfde kaart opnieuw toont.
  state.current = null;
  state.currentFromLater = false;
  state.revealed = false;
  state.typedAnswer = '';
  state.typingFeedback = 'none';
  saveSessionState();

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
