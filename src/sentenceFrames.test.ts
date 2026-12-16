import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseVerbs, TENSES } from './data';
import { ConjugationEngine, tenseKey } from './engine/conjugation';
import {
  generateSentences,
  parseFrames,
  personsForTense,
  type SentenceFrame,
} from './sentenceFrames';
import { Person, type Verb } from './types';

const hablar: Verb = {
  id: 1,
  infinitive: 'hablar',
  translation_nl: 'spreken',
  group: 1,
  irregularity_type: null,
  frequency_rank: 1,
  is_pro: false,
};

function frame(overrides: Partial<SentenceFrame> = {}): SentenceFrame {
  return {
    verb_id: 1,
    infinitive: 'hablar',
    comp_es: 'español todos los días',
    comp_nl: 'Spaans elke dag',
    nl_inf: 'spreken',
    nl_part: 'gesproken',
    nl_aux_inf: 'hebben',
    nl_imp: 'Spreek',
    nl_present: [
      'spreek',
      'spreekt',
      'spreekt',
      'spreken',
      'spreken',
      'spreken',
    ] as SentenceFrame['nl_present'],
    nl_past: [
      'sprak',
      'sprak',
      'sprak',
      'spraken',
      'spraken',
      'spraken',
    ] as SentenceFrame['nl_past'],
    nl_aux: ['heb', 'heb', 'heeft', 'hebben', 'hebben', 'hebben'] as SentenceFrame['nl_aux'],
    nl_modal: false,
    ...overrides,
  };
}

const frames = new Map([[hablar.id, frame()]]);
const generated = generateSentences(frames, [hablar]);
const at = (tenseId: number, person: Person) =>
  generated.find((s) => s.tense_id === tenseId && s.person_id === person);

const FRAME_CSV = readFileSync('public/content/sentence_frames.csv', 'utf-8');

describe('parseFrames', () => {
  it('leest de echte frame-catalogus met Nederlandse principal parts', () => {
    const parsed = parseFrames(FRAME_CSV);
    expect(parsed.size).toBe(300);
    expect(parsed.get(1)?.comp_es).toBe('español todos los días');
    expect(parsed.get(1)?.nl_present[0]).toBe('spreek');
    expect(parsed.get(9)?.nl_modal).toBe(true);
  });

  it('houdt Nederlandse infinitieven scheidbaar-vrij zodat de volgorde klopt', () => {
    const parsed = parseFrames(FRAME_CSV);
    const scheidbaar = [...parsed.values()].filter(
      (f) => /\s/.test(f.nl_inf) && !f.nl_inf.startsWith('zich ')
    );
    expect(scheidbaar.map((f) => f.infinitive)).toEqual([]);
  });

  it('faalt duidelijk bij een ontbrekende kolom of onvolledige persoonsvormen', () => {
    expect(() => parseFrames('verb_id,infinitive\n1,hablar')).toThrow(/mist kolom/);
    const broken = FRAME_CSV.replace(
      'sprak|sprak|sprak|spraken|spraken|spraken',
      'sprak|sprak|sprak|spraken|spraken'
    );
    expect(() => parseFrames(broken)).toThrow(/6 Nederlandse vormen/);
  });
});

describe('personsForTense', () => {
  const tense = (id: number) => TENSES.find((t) => t.id === id)!;

  it('beperkt imperatief, pronomen en gerundium tot de juiste personen', () => {
    expect(personsForTense(tense(1))).toEqual([1, 2, 3, 4, 5, 6]);
    expect(personsForTense(tense(8))).toEqual([2, 3, 4, 5, 6]);
    expect(personsForTense(tense(27))).toEqual([Person.Yo]);
    expect(personsForTense(tense(28))).toEqual([Person.Tu]);
    expect(personsForTense(tense(29))).toEqual([Person.Tu]);
  });
});

describe('generateSentences', () => {
  it('dekt alle 34 tijden zonder dubbele verb×tijd×persoon-combinaties', () => {
    expect(new Set(generated.map((s) => s.tense_id)).size).toBe(TENSES.length);
    const keys = generated.map((s) => `${s.verb_id}:${s.tense_id}:${s.person_id}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(generated.every((s) => s.is_cloze && s.origin === 'generated')).toBe(true);
  });

  it('gebruikt de engine-vorm als heel woord in de Spaanse zin', () => {
    const engine = new ConjugationEngine();
    const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    for (const s of generated) {
      const t = TENSES.find((x) => x.id === s.tense_id)!;
      const form = engine.conjugate(hablar, tenseKey(t.mood, t.name_es), s.person_id)?.form;
      expect(form).toBeTruthy();
      expect(s.sentence_es).toMatch(
        new RegExp(`(^|[^\\p{L}\\d])${escape(form!)}($|[^\\p{L}\\d])`, 'iu')
      );
      expect(s.sentence_es + s.sentence_nl).not.toMatch(/[{}]/);
    }
  });

  it('past de familie de juiste Spaanse trigger en Nederlandse volgorde toe', () => {
    expect(at(1, Person.Yo)?.sentence_es).toBe('Hablo español todos los días.');
    expect(at(1, Person.Yo)?.sentence_nl).toBe('Ik spreek Spaans elke dag.');
    expect(at(6, Person.Yo)?.sentence_es).toBe('Espero que hable español todos los días.');
    expect(at(6, Person.Yo)?.sentence_nl).toBe('Ik hoop dat ik Spaans elke dag spreek.');
    expect(at(14, Person.Yo)?.sentence_nl).toBe('Ik hoopte dat ik Spaans elke dag had gesproken.');
    expect(at(23, Person.Yo)?.sentence_nl).toBe(
      'Ik hoop dat ik Spaans elke dag aan het spreken ben.'
    );
  });

  it('gebruikt voor de futuro de subjuntivo een voorwaardelijke bijzin (si ...)', () => {
    expect(at(16, Person.Yo)?.family).toBe('F3c');
    expect(at(16, Person.Yo)?.sentence_es).toBe('Si hablare español todos los días, será mejor.');
    expect(at(16, Person.Yo)?.sentence_nl).toBe('Als ik Spaans elke dag spreek, is dat beter.');
    expect(at(30, Person.Yo)?.family).toBe('F3c');
    expect(at(30, Person.Yo)?.sentence_es).toBe(
      'Si hubiere hablado español todos los días, será mejor.'
    );
    expect(at(30, Person.Yo)?.sentence_nl).toBe(
      'Als ik Spaans elke dag heb gesproken, is dat beter.'
    );
  });

  it('houdt de Nederlandse volgorde kloppend bij modale werkwoorden', () => {
    const modalFrame = frame({
      verb_id: 9,
      infinitive: 'poder',
      comp_es: 'ayudar',
      comp_nl: 'helpen',
      nl_inf: 'kunnen',
      nl_part: 'gekund',
      nl_present: [
        'kan',
        'kan',
        'kan',
        'kunnen',
        'kunnen',
        'kunnen',
      ] as SentenceFrame['nl_present'],
      nl_modal: true,
    });
    const rows = generateSentences(new Map([[9, modalFrame]]), [
      { ...hablar, id: 9, infinitive: 'poder', group: 2 },
    ]);
    const row16 = rows.find((s) => s.tense_id === 16 && s.person_id === Person.Yo);
    expect(row16?.sentence_es).toBe('Si pudiere ayudar, será mejor.');
    expect(row16?.sentence_nl).toBe('Als ik helpen kan, is dat beter.');
    const row30 = rows.find((s) => s.tense_id === 30 && s.person_id === Person.Yo);
    expect(row30?.sentence_es).toBe('Si hubiere podido ayudar, será mejor.');
    expect(row30?.sentence_nl).toBe('Als ik heb kunnen helpen, is dat beter.');
  });

  it('geen imperatief voor yo, één gerundium en pronomen zonder dubbel object', () => {
    expect(generated.filter((s) => s.tense_id === 8 && s.person_id === Person.Yo)).toEqual([]);
    const gerund = generated.filter((s) => s.tense_id === 27);
    expect(gerund).toHaveLength(1);
    expect(gerund[0].sentence_es).toBe('Estoy hablando español todos los días.');

    const pronoun = generated.filter((s) => s.tense_id === 28);
    expect(pronoun).toHaveLength(1);
    expect(pronoun[0].person_id).toBe(Person.Tu);
    expect(pronoun[0].sentence_es).toBe('Háblame.');
    expect(pronoun[0].sentence_nl).toBe('Spreek!');
  });

  it('genereert geen zinnen voor werkwoorden zonder frame', () => {
    expect(generateSentences(frames, [{ ...hablar, id: 999, infinitive: 'onbekend' }])).toEqual([]);
  });
});

describe('frame-gebaseerde pilotdata', () => {
  it('levert de verwachte 56100 cloze-regels voor de top-300 werkwoorden', () => {
    const parsed = parseFrames(FRAME_CSV);
    const verbs = parseVerbs(readFileSync('public/content/verbs_new.csv', 'utf-8'));
    const pilotIds = new Set(parsed.keys());
    const pilotVerbs = verbs.filter((v) => pilotIds.has(v.id));
    const rows = generateSentences(parsed, pilotVerbs);

    expect(pilotVerbs).toHaveLength(300);
    expect(pilotVerbs.map((v) => v.frequency_rank).sort((a, b) => a - b)).toEqual(
      Array.from({ length: 300 }, (_, i) => i + 1)
    );
    expect(rows).toHaveLength(56100);
    expect(new Set(rows.map((s) => s.family)).size).toBe(10);
  });

  it('houdt Nederlandse volgordes ook in toekomst en perfect kloppend', () => {
    const parsed = parseFrames(FRAME_CSV);
    const verbs = parseVerbs(readFileSync('public/content/verbs_new.csv', 'utf-8'));
    const rows = generateSentences(
      parsed,
      verbs.filter((v) => parsed.has(v.id))
    );
    const expected: Array<[number, number, string]> = [
      [22, 4, 'Ik ga het schip betreden.'],
      [23, 9, 'Ik heb het plan gestopt.'],
      [29, 4, 'Ik ga het rapport vandaag voltooien.'],
      [40, 4, 'Ik ga de kinderen om negen uur in bed leggen.'],
      [57, 9, 'Ik heb je voor je hulp bedankt.'],
      [59, 4, 'Ik ga de bandiet aan de galg hangen.'],
      [70, 9, 'Ik heb met prijsverhogingen gedreigd.'],
      [74, 9, 'Ik heb het licht gedoofd.'],
      [102, 4, 'Ik ga er een beetje zout in doen.'],
      [126, 4, 'Ik ga warm bij de kachel worden.'],
      [126, 9, 'Ik ben warm bij de kachel geworden.'],
      [145, 4, 'Ik ga mijn tanden borstelen.'],
      [192, 4, 'Ik ga bij de groep passen.'],
      [212, 9, 'Ik heb de schuld aan mijn broer gegeven.'],
      [222, 4, 'Ik ga mijn leven aan de muziek wijden.'],
      [223, 9, 'Ik heb mijn tijd aan het project gewijd.'],
      [242, 4, 'Ik ga de fout ongedaan maken.'],
      [250, 9, 'Ik heb het boek geretourneerd.'],
      [254, 4, 'Ik ga een poster ontwerpen.'],
      [272, 9, 'Ik ben op de bank gelegen.'],
      [273, 4, 'Ik ga de kinderen onderwijzen.'],
      [293, 9, 'Ik heb de klanten bedrogen.'],
      [297, 4, 'Ik ga door de verkoop rijk worden.'],
      [298, 9, 'Ik heb de weg getoond.'],
    ];
    for (const [verbId, tenseId, sentenceNl] of expected) {
      expect(
        rows.find(
          (s) => s.verb_id === verbId && s.tense_id === tenseId && s.person_id === Person.Yo
        )?.sentence_nl
      ).toBe(sentenceNl);
    }
  });
});
