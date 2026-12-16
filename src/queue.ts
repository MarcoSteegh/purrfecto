import { isDue } from './engine/spacedRepetition';
import { Card, Grade, isListeningMode } from './types';
import { dailyGoalTarget, state } from './state';
import { recordGrade } from './session';
import { showSummary } from './session';
import { renderPracticeCardSafe } from './renderer';
import { updateSr } from './engine/spacedRepetition';
import * as storage from './storage';
import { saveSessionState } from './sessionState';
import { isBlockedByRemoteChange } from './tabSync';
import { announce } from './liveRegion';
import { speakCardPrompt } from './listenSpeech';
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

/** Aantal normale kaarten tussen twee herhalingen uit de later-bucket. */
export const LATER_INTERLEAVE_EVERY = 5;

const byOldestFirst = (a: Card, b: Card): number => a.nextReview - b.nextReview;

/**
 * Roteer alléén de kaarten met de vroegste gelijke nextReview. Nieuwe kaarten
 * hebben allemaal dezelfde timestamp; zonder deze rotatie zou de eerste kaart
 * van elk werkwoord steeds dezelfde combinatie zijn (Presente/yo), zodat je
 * 200 kaarten lang alleen yo-vormen ziet. Kaarten met een écht verschillende
 * vervaldatum behouden hun volgorde (oudste eerst).
 */
function rotateNewCards(cards: Card[], groupIndex: number, offset: number): Card[] {
  if (cards.length < 2 || cards[0].nextReview !== cards[1].nextReview) return cards;
  const firstDue = cards[0].nextReview;
  let end = 2;
  while (end < cards.length && cards[end].nextReview === firstDue) end += 1;
  const shift = (groupIndex + offset) % end;
  return [...cards.slice(shift, end), ...cards.slice(0, shift), ...cards.slice(end)];
}

/**
 * Kies een roterende selectie uit `candidates`: één kaart per werkwoord per
 * passage, zodat een refillet niet uitgaat van steeds dezelfde handvol
 * frequentste werkwoorden. Binnen een werkwoord bepaalt `withinGroup` de
 * volgorde (standaard: oudste nextReview eerst; voor `hardest`: zwakste eerst).
 * Bij de standaardvolgorde wisselen gelijkwaardige nieuwe kaarten per werkwoord
 * van tijd/persoon (`mixNewCards`); de SR-volgorde blijft dan intact voor kaarten
 * met uiteenlopende vervaldatums. De cursor leeft in `state.settings` maar wordt
 * weggeschreven via de lokale oefenstaat (`sessionState.ts`), niet via de
 * settings: een rotatie is geen gedeelde voortgang en mag andere tabbladen niet
 * als "verouderd" markeren.
 */
function rotatedSelection(
  candidates: Card[],
  limit: number,
  withinGroup: (a: Card, b: Card) => number = byOldestFirst,
  mixNewCards = true
): Card[] {
  if (candidates.length === 0 || limit <= 0) return [];
  const span = candidates.reduce((m, c) => Math.max(m, c.verb.frequency_rank), 0) + 1;
  const offset = state.settings.queueRotation % span;

  const groups = new Map<number, Card[]>();
  for (const c of candidates) {
    const list = groups.get(c.verb.id);
    if (list) list.push(c);
    else groups.set(c.verb.id, [c]);
  }
  const ranked = [...groups.values()]
    .map((cards) => [...cards].sort(withinGroup))
    .sort((a, b) => {
      const ra = (a[0].verb.frequency_rank + offset) % span;
      const rb = (b[0].verb.frequency_rank + offset) % span;
      if (ra !== rb) return ra - rb;
      // Bij gelijke rank de CSV-volgorde (verb-id) aanhouden, zoals voorheen.
      return a[0].verb.id - b[0].verb.id;
    });
  const ordered = mixNewCards
    ? ranked.map((cards, index) => rotateNewCards(cards, index, offset))
    : ranked;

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

  // Expliciete focus-selectie vanuit de statistieken: alléén de nog onbeoordeelde
  // kaarten, zwakste eerst, ongeacht de standaard queue-filter. gradeCurrent()
  // haalt beoordeelde kaarten uit de selectie; bij herladen blijft de resterende
  // selectie behouden. Er is geen 200-kaartcap — een gerichte sessie over 500
  // zwakke kaarten moet ook echt 500 kaarten opleveren.
  if (state.focusCardKeys) {
    const focus = state.focusCardKeys;
    const focusStillInLater = state.laterQueue.some((c) => focus.has(c.key));
    const focused = candidates.filter((c) => focus.has(c.key)).sort(byHardest);
    if (focused.length > 0) {
      state.queue = focused;
      return;
    }
    // Alles uit de selectie is beoordeeld. Eventuele "Opnieuw"-kaarten komen
    // via de interleave nog terug, maar de expliciete selectie is afgelopen.
    if (!focusStillInLater) state.focusCardKeys = null;
  }

  if (state.queueFilter === 'due') {
    candidates = candidates.filter((c) => isDue(c, now));
  } else if (state.queueFilter === 'hard') {
    candidates = candidates.filter((c) => c.totalIncorrect > 0);
  } else if (state.queueFilter === 'hardest') {
    // Alleen kaarten die minstens 1 fout hebben; rotatedSelection() sorteert
    // daarna per werkwoord op laagste accuracy.
    candidates = candidates.filter((c) => c.totalIncorrect > 0);
  }
  const limit = QUEUE_REFILL_SIZE;

  // "hard"/"hardest" roteren nu ook over werkwoorden, met behoud van de
  // ranking bínnen een werkwoord. Zo komen niet steeds dezelfde 200 zwakste
  // kaarten terug, maar blijft de volgorde per werkwoord betekenisvol.
  if (state.queueFilter === 'hard' || state.queueFilter === 'hardest') {
    // Bij hard/hardest blijft de ranking (zwakste respectievelijk oudste
    // eerst) leidend: daar mag geen tijd/persoon-mix doorheen lopen.
    state.queue = rotatedSelection(
      candidates,
      limit,
      state.queueFilter === 'hardest' ? byHardest : byOldestFirst,
      false
    );
    return;
  }

  // 'due' en 'all': roteer over de werkwoorden, geen vaste top-50.
  state.queue = rotatedSelection(candidates, limit);
}

export function nextCard(): void {
  // Een verouderd tabblad mag geen kaart meer poppen en de gedeelde sessiestaat
  // overschrijven. De guard toont opnieuw de reload-melding als die nodig is.
  if (isBlockedByRemoteChange()) return;
  // Dagdoel gehaald? → toon samenvatting (vóórdat een kaart uit de wachtrij wordt gepopt)
  if (state.session && state.session.answered >= dailyGoalTarget() && state.view === 'practice') {
    state.current = null;
    saveSessionState();
    showSummary();
    return;
  }
  // Herhalingen uit de later-bucket worden afgewisseld met normale kaarten
  // (1 op de 5). Alleen als er (nog) geen normale kaarten zijn, komen ze achter
  // elkaar. Zo wacht een "Opnieuw"-kaart niet tot de hele buffer van 200 leeg is.
  if (state.queue.length === 0) refillQueue();
  const dueForLater = state.laterQueue.length > 0 && state.sinceLaterCard >= LATER_INTERLEAVE_EVERY;
  const fromLater = dueForLater || (state.queue.length === 0 && state.laterQueue.length > 0);
  if (fromLater) {
    state.current = state.laterQueue.shift() ?? null;
    state.sinceLaterCard = 0;
  } else {
    state.current = state.queue.shift() ?? null;
    if (state.current) state.sinceLaterCard += 1;
  }
  state.currentFromLater = fromLater;
  state.revealed = false;
  state.typedAnswer = '';
  state.typingFeedback = 'none';
  saveSessionState();
  renderPracticeCardSafe();
  // De kaart zelf wordt volledig opnieuw opgebouwd; meld de wissel daarom in
  // een live region die buiten #app staat en dus niet verdwijnt bij een render.
  const listening = isListeningMode(state.settings.practiceMode);
  if (state.current) {
    // In luistermodus geen infinitive weggeven via de screenreader; de
    // ondertitel-optie (standaard aan) toont de opdracht wel tekstueel.
    announce(
      listening
        ? 'Nieuwe kaart. Luister naar de Spaanse vorm.'
        : `Nieuwe kaart: ${state.current.verb.infinitive} — ${state.current.tense.name_es}.`
    );
  } else {
    announce('Geen kaarten meer te doen.');
  }
  if (
    (state.settings.practiceMode === 'type' || state.settings.practiceMode === 'dictate') &&
    state.current
  ) {
    state.app.querySelector<HTMLInputElement>('#type-input')?.focus();
  }
  // listening op een nieuwe kaart: laat de opdracht horen (geen herhaling nodig).
  if (listening) speakCardPrompt();
}

export async function gradeCurrent(grade: Grade): Promise<void> {
  if (!state.current || isGradeTransitionActive()) return; // dubbele klikken negeren
  if (isBlockedByRemoteChange()) return; // verouderd tabblad mag geen voortgang overschrijven
  beginGradeTransition();
  // Again en herhalingen uit de later-bucket tellen niet mee voor het dagdoel.
  recordGrade(grade, grade !== Grade.Again && !state.currentFromLater);
  const updated = updateSr(state.current, grade);
  state.cards.set(state.current.key, updated);
  // "Opnieuw" gaat naar een aparte later-bucket en wordt tussen de normale
  // kaarten door aangeboden. De SR-state is al reset door updateSr().
  if (grade === Grade.Again && !state.laterQueue.some((c) => c.key === updated.key)) {
    state.laterQueue.push(updated);
  }
  // Een beoordeelde kaart valt uit een gerichte sessie. Anders zou refillQueue()
  // dezelfde selectie opnieuw laden en de kaart blijven herhalen, ook na "Goed".
  // Bij "Opnieuw" komt de kaart wél terug via de later-bucket.
  if (state.focusCardKeys?.delete(updated.key) && state.focusCardKeys.size === 0) {
    state.focusCardKeys = null;
  }
  // Alleen de gewijzigde kaart incrementeel wegschrijven (O(1) i.p.v. de hele Map).
  storage.saveCard(updated, state.settings).catch(() => {
    // Deze aanroeper is bewust niet async; de fout is al via het centrale
    // opslagfout-handler gemeld.
  });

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
