import { Person, ALL_PERSONS } from './types';
import { ConjugationEngine, tenseKey as tenseKeyOf } from './engine/conjugation';
import { ExampleSentence, parseSentences, parseVerbs, TENSES } from './data';
import * as storage from './storage';
import { state } from './state';

const engine = new ConjugationEngine();

export async function loadVerbs(): Promise<void> {
  const res = await fetch('/content/verbs_new.csv');
  const text = await res.text();
  state.verbs = parseVerbs(text);
}

export async function loadSentences(): Promise<void> {
  try {
    const res = await fetch('/content/example_sentences.csv');
    const text = await res.text();
    state.sentences = parseSentences(text);
  } catch {
    state.sentences = new Map();
  }
}

/** Kies de beste passende zin voor een kaart (voorkeur exacte tense, anders eerste beschikbare). */
function pickSentence(verbId: number, tenseId: number): ExampleSentence | undefined {
  const sentences = state.sentences.get(verbId);
  if (!sentences) return undefined;
  // Probeer eerst een zin met exacte tense match
  const exact = sentences.find((s) => s.tense_id === tenseId);
  if (exact) return exact;
  // Anders de eerste beschikbare zin voor dit werkwoord
  return sentences[0];
}

/** Koppel voorbeeldzinnen aan een kaart (wordt bij nieuwe kaarten en bij herbuild gebruikt). */
export function attachSentences(): void {
  for (const card of state.cards.values()) {
    const sentence = pickSentence(card.verb.id, card.tense.id);
    if (sentence) {
      card.sentence_es = sentence.sentence_es;
      card.sentence_nl = sentence.sentence_nl;
      card.is_cloze = sentence.is_cloze;
      card.cloze_answer = sentence.is_cloze ? card.form : undefined;
    } else {
      delete card.sentence_es;
      delete card.sentence_nl;
      delete card.is_cloze;
      delete card.cloze_answer;
    }
  }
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
            formalExplanation: result.formalExplanation,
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
          card.formalExplanation = result.formalExplanation;
          card.verb = v;
          card.tense = t;
        }
        // Koppel zin aan nieuwe of bestaande kaart
        const sentence = pickSentence(v.id, t.id);
        if (sentence) {
          card.sentence_es = sentence.sentence_es;
          card.sentence_nl = sentence.sentence_nl;
          card.is_cloze = sentence.is_cloze;
          card.cloze_answer = sentence.is_cloze ? card.form : undefined;
        } else {
          delete card.sentence_es;
          delete card.sentence_nl;
          delete card.is_cloze;
          delete card.cloze_answer;
        }
      }
    }
  }
  attachSentences();
  storage.saveCards(state.cards);
}
