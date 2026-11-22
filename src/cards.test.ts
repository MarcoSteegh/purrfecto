import { describe, it, expect, beforeEach } from 'vitest';
import { buildCards } from './cards';
import { state } from './state';
import { TENSES } from './data';
import { Card, DEFAULT_SETTINGS, Person, Verb } from './types';

const verb: Verb = {
  id: 1,
  infinitive: 'hablar',
  translation_nl: 'spreken',
  group: 1,
  irregularity_type: null,
  frequency_rank: 1,
  is_pro: false,
};

/** Kaart zoals die uit localStorage/IndexedDB komt: alleen SR-state, person=0. */
function srCard(key: string): Card {
  return {
    key,
    verb: { ...verb, id: 0, infinitive: '' },
    tense: { ...TENSES[0], id: 0, name_es: '' },
    person: 0 as Person,
    form: '',
    explanation: '',
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    lastReviewed: null,
    nextReview: 0,
    totalCorrect: 0,
    totalIncorrect: 0,
    streakCorrect: 0,
  };
}

describe('buildCards', () => {
  beforeEach(() => {
    localStorage.clear();
    state.settings = {
      ...DEFAULT_SETTINGS,
      enabledTenseIds: [1],
      autoBackupEnabled: false,
    };
    state.verbs = [verb];
    state.sentences = new Map();
    state.cards = new Map();
  });

  it('restores person from the key when rebuilding an SR card', async () => {
    state.cards.set('1:1:4', srCard('1:1:4'));

    await buildCards();

    const card = state.cards.get('1:1:4')!;
    expect(card.person).toBe(Person.Nosotros);
    expect(card.verb.infinitive).toBe('hablar');
    expect(card.tense.id).toBe(1);
    expect(card.form).toBe('hablamos');
  });

  it('creates all six persons with the correct person value', async () => {
    await buildCards();

    expect(state.cards.size).toBe(6);
    for (const p of [1, 2, 3, 4, 5, 6]) {
      expect(state.cards.get(`1:1:${p}`)!.person).toBe(p);
    }
  });

  it('bouwt kaarten voor het futuro próximo met ir + infinitief', async () => {
    state.settings.enabledTenseIds = [34];

    await buildCards();

    expect(state.cards.size).toBe(6);
    expect(state.cards.get('1:34:1')?.form).toBe('voy a hablar');
    expect(state.cards.get('1:34:5')?.form).toBe('vais a hablar');
    expect(state.cards.get('1:34:1')?.tense.name_es).toBe('Futuro próximo');
  });

  it('keeps SR state when rebuilding', async () => {
    const existing = srCard('1:1:2');
    existing.easeFactor = 2.9;
    existing.totalCorrect = 5;
    state.cards.set(existing.key, existing);

    await buildCards();

    const card = state.cards.get('1:1:2')!;
    expect(card.person).toBe(Person.Tu);
    expect(card.easeFactor).toBe(2.9);
    expect(card.totalCorrect).toBe(5);
    expect(card.form).toBe('hablas');
  });

  it('koppelt een cloze-zin alleen in cloze-modus en bij een passende vorm', async () => {
    state.sentences.set(1, [
      {
        verb_id: 1,
        infinitive: 'hablar',
        sentence_es: 'Hablo español todos los días.',
        sentence_nl: 'Ik spreek elke dag Spaans.',
        tense_id: 1,
        is_cloze: false,
      },
      {
        verb_id: 1,
        infinitive: 'hablar',
        sentence_es: 'Hablo mucho en clase.',
        sentence_nl: 'Ik spreek veel in de les.',
        tense_id: 1,
        is_cloze: true,
      },
    ]);

    await buildCards();
    expect(state.cards.get('1:1:1')?.is_cloze).toBe(false);
    expect(state.cards.get('1:1:1')?.sentence_es).toBe('Hablo español todos los días.');

    state.settings.clozeMode = true;
    await buildCards();
    const yo = state.cards.get('1:1:1')!;
    expect(yo.is_cloze).toBe(true);
    expect(yo.cloze_answer).toBe('hablo');
    expect(yo.sentence_es).toBe('Hablo mucho en clase.');

    // De tú-vorm staat niet in de cloze-zin: geen gat, maar wél een voorbeeldzin.
    const tu = state.cards.get('1:1:2')!;
    expect(tu.is_cloze).toBe(false);
    expect(tu.sentence_es).toBe('Hablo español todos los días.');
  });

  it('bouwt geen PRO-tijden zonder de PRO-instelling', async () => {
    // Tijd 7 (subjuntivo pretérito imperfecto -ra) is is_pro_only.
    state.settings.enabledTenseIds = [7];
    state.settings.proOnly = false;

    await buildCards();
    expect(state.cards.size).toBe(0);

    state.settings.proOnly = true;
    await buildCards();
    expect(state.cards.size).toBe(6);
    expect(state.cards.get('1:7:1')?.person).toBe(Person.Yo);
  });
});
