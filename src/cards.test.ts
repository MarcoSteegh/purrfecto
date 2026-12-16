import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { buildCards, contentUrl, loadSentences, loadVerbs } from './cards';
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
  afterEach(() => {
    vi.unstubAllGlobals();
  });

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

  it('gebruikt in cloze-modus alleen de zin van de eigen persoon', async () => {
    state.settings.clozeMode = true;
    state.sentences.set(1, [
      {
        verb_id: 1,
        infinitive: 'hablar',
        sentence_es: 'Hablo español todos los días.',
        sentence_nl: 'Ik spreek Spaans elke dag.',
        tense_id: 1,
        is_cloze: true,
        person_id: Person.Yo,
        origin: 'generated',
        family: 'F1',
      },
      {
        verb_id: 1,
        infinitive: 'hablar',
        sentence_es: 'Hablas español todos los días.',
        sentence_nl: 'Je spreekt Spaans elke dag.',
        tense_id: 1,
        is_cloze: true,
        person_id: Person.Tu,
        origin: 'generated',
        family: 'F1',
      },
    ]);

    await buildCards();

    expect(state.cards.get('1:1:1')?.cloze_answer).toBe('hablo');
    expect(state.cards.get('1:1:1')?.sentence_es).toBe('Hablo español todos los días.');
    expect(state.cards.get('1:1:2')?.cloze_answer).toBe('hablas');
    expect(state.cards.get('1:1:2')?.sentence_es).toBe('Hablas español todos los días.');
    expect(state.cards.get('1:1:3')?.is_cloze).toBeUndefined();
  });

  it('valt in cloze-modus niet terug op een zin van een andere persoon', async () => {
    state.settings.clozeMode = true;
    state.sentences.set(1, [
      {
        verb_id: 1,
        infinitive: 'hablar',
        sentence_es: 'Hablo español todos los días.',
        sentence_nl: 'Ik spreek Spaans elke dag.',
        tense_id: 1,
        is_cloze: true,
        person_id: Person.Yo,
        origin: 'generated',
        family: 'F1',
      },
    ]);

    await buildCards();

    const tu = state.cards.get('1:1:2')!;
    expect(tu.is_cloze).toBeUndefined();
    expect(tu.sentence_es).toBeUndefined();
    expect(tu.cloze_answer).toBeUndefined();
  });

  it('laat oude zinnen zonder person_id werken als persoononafhankelijk', async () => {
    state.settings.clozeMode = true;
    state.sentences.set(1, [
      {
        verb_id: 1,
        infinitive: 'hablar',
        sentence_es: 'Hablo español todos los días.',
        sentence_nl: 'Ik spreek elke dag Spaans.',
        tense_id: 1,
        is_cloze: true,
      },
    ]);

    await buildCards();

    // De zin past bij yo. Bij tú valt clozeSentence() af; omdat er geen
    // gewone voorbeeldzin is, blijft het veld leeg (net als vóór de uitbreiding).
    expect(state.cards.get('1:1:1')?.cloze_answer).toBe('hablo');
    expect(state.cards.get('1:1:2')?.is_cloze).toBeUndefined();
    expect(state.cards.get('1:1:2')?.sentence_es).toBeUndefined();
  });

  it('valt in de exacte tijd terug op alleen persoonsmatchende zinnen', async () => {
    state.sentences.set(1, [
      {
        verb_id: 1,
        infinitive: 'hablar',
        sentence_es: 'Hablo español todos los días.',
        sentence_nl: 'Ik spreek Spaans elke dag.',
        tense_id: 1,
        is_cloze: false,
        person_id: Person.Yo,
        origin: 'generated',
        family: 'F1',
      },
      {
        verb_id: 1,
        infinitive: 'hablar',
        sentence_es: 'Puedo hablar español.',
        sentence_nl: 'Ik kan Spaans spreken.',
        is_cloze: false,
      },
      {
        verb_id: 1,
        infinitive: 'hablar',
        sentence_es: 'Hablamos español.',
        sentence_nl: 'Wij spreken Spaans.',
        tense_id: undefined,
        is_cloze: false,
        person_id: undefined,
      },
    ]);

    await buildCards();

    // yo heeft een zin in de exacte tijd; tú heeft geen persoonsmatchende zin
    // en valt terug op de tijdloze zin zonder person_id (laatste redmiddel).
    expect(state.cards.get('1:1:1')?.sentence_es).toBe('Hablo español todos los días.');
    expect(state.cards.get('1:1:2')?.sentence_es).toBe('Puedo hablar español.');
  });

  it('geeft een zin zonder person_id alleen als er geen persoonsmatchende zin is', async () => {
    state.settings.clozeMode = false;
    state.sentences.set(1, [
      {
        verb_id: 1,
        infinitive: 'hablar',
        sentence_es: 'Hablo español todos los días.',
        sentence_nl: 'Ik spreek Spaans elke dag.',
        tense_id: 1,
        is_cloze: false,
      },
      {
        verb_id: 1,
        infinitive: 'hablar',
        sentence_es: 'Hablas español todos los días.',
        sentence_nl: 'Je spreekt Spaans elke dag.',
        tense_id: 1,
        is_cloze: false,
        person_id: Person.Tu,
      },
    ]);

    await buildCards();

    // tú heeft een persoonsmatchende zin; die wint van de persoonloze zin.
    expect(state.cards.get('1:1:2')?.sentence_es).toBe('Hablas español todos los días.');
  });
});

describe('loadSentences', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const curated =
    'verb_id,infinitive,sentence_es,sentence_nl,tense_id,is_cloze\n' +
    '1,hablar,Hablo español,Ik spreek,1,false';
  const generated =
    'verb_id,infinitive,sentence_es,sentence_nl,tense_id,is_cloze,person_id,origin,family\n' +
    '1,hablar,Hablas español,Je spreekt,1,true,2,generated,F1';

  it('voegt gegenereerde zinnen samen met de handmatige content', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => ({
        ok: true,
        text: async () => (url.includes('generated') ? generated : curated),
      }))
    );

    await loadSentences();

    const sentences = state.sentences.get(1)!;
    expect(sentences).toHaveLength(2);
    expect(sentences[0].origin).toBe('curated');
    expect(sentences[1]).toMatchObject({
      person_id: Person.Tu,
      origin: 'generated',
      family: 'F1',
      is_cloze: true,
    });
  });

  it('werkt gewoon door als het gegenereerde bestand ontbreekt', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url.includes('generated')
          ? { ok: false, status: 404 }
          : { ok: true, text: async () => curated }
      )
    );

    await loadSentences();

    expect(state.sentences.get(1)).toHaveLength(1);
    expect(state.sentences.get(1)?.[0].sentence_es).toBe('Hablo español');
  });
});

describe('content-paden onder een Vite-base', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('gebruikt BASE_URL voor content-bestanden', () => {
    expect(contentUrl('verbs_new.csv')).toBe('/content/verbs_new.csv');
    vi.stubEnv('BASE_URL', '/purrfecto/');
    expect(contentUrl('verbs_new.csv')).toBe('/purrfecto/content/verbs_new.csv');
  });

  it('haalt werkwoorden en zinnen op onder /purrfecto/content/', async () => {
    vi.stubEnv('BASE_URL', '/purrfecto/');
    const verbsCsv =
      'verb_id,infinitive,translation_nl,group,irregularity_type,frequency_rank,is_pro\n' +
      '1,hablar,spreken,1,,1,false';
    const fetchMock = vi.fn(async (url: string) => ({
      ok: true,
      text: async () => (url.includes('verbs_new') ? verbsCsv : ''),
    }));
    vi.stubGlobal('fetch', fetchMock);

    await loadVerbs();
    await loadSentences();

    expect(state.verbs[0].infinitive).toBe('hablar');
    expect(fetchMock).toHaveBeenCalledWith('/purrfecto/content/verbs_new.csv');
    expect(fetchMock).toHaveBeenCalledWith('/purrfecto/content/example_sentences.csv');
    expect(fetchMock).toHaveBeenCalledWith('/purrfecto/content/example_sentences.generated.csv');
  });
});
