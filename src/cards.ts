import { Person, ALL_PERSONS } from './types';
import { ConjugationEngine, tenseKey as tenseKeyOf } from './engine/conjugation';
import { parseVerbs, TENSES } from './data';
import * as storage from './storage';
import { state } from './state';

const engine = new ConjugationEngine();

export async function loadVerbs(): Promise<void> {
  const res = await fetch('/content/verbs_new.csv');
  const text = await res.text();
  state.verbs = parseVerbs(text);
}

/** Bouw kaarten voor alle verb×tense×person combinaties (met SR-state). */
export function buildCards(): void {
  const now = Date.now();
  for (const v of state.verbs) {
    if (v.is_pro && !state.settings.proOnly) continue;
    if (!state.settings.includeReflexive && v.group === 4 && v.infinitive.endsWith('se')) continue;
    for (const t of TENSES) {
      if (!state.settings.enabledTenseIds.includes(t.id)) continue;
      const tenseKey = tenseKeyOf(t.mood, t.name_es);
      for (const p of ALL_PERSONS) {
        // Imperativo heeft geen 1e persoon
        if (t.mood === 'imperativo' && p === Person.Yo) continue;
        const result = engine.conjugate(v, tenseKey, p);
        if (!result) continue;
        const key = `${v.id}:${t.id}:${p}`;
        let card = state.cards.get(key);
        if (!card) {
          card = {
            key,
            verb: v,
            tense: t,
            person: p,
            form: result.form,
            explanation: result.explanation,
            easeFactor: 2.5,
            intervalDays: 0,
            repetitions: 0,
            lastReviewed: null,
            nextReview: now,
            totalCorrect: 0,
            totalIncorrect: 0,
            streakCorrect: 0,
          };
          state.cards.set(key, card);
        } else {
          card.form = result.form;
          card.explanation = result.explanation;
          card.verb = v;
          card.tense = t;
        }
      }
    }
  }
  storage.saveCards(state.cards);
}
