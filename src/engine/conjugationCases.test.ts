import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { parseVerbs } from '../data';
import { Person, Verb } from '../types';
import { ConjugationEngine } from './conjugation';
import { conjugationCases } from './conjugationCases';

const verbs = parseVerbs(readFileSync('public/content/verbs_new.csv', 'utf-8'));
const engine = new ConjugationEngine();

// Een handvol afgeleide werkwoorden (maldecir, entrever, …) staat niet in de CSV.
// Net als in de vroegere standalone runner toetsen we daar de engine-regels met een
// synthetisch, regulier werkwoord; de infinitief blijft leidend voor de stamvorming.
const find = (infinitive: string): Verb =>
  verbs.find((v) => v.infinitive === infinitive) ?? {
    id: -1,
    infinitive,
    translation_nl: '',
    group: 1,
    irregularity_type: null,
    frequency_rank: 9999,
    is_pro: false,
  };

describe('conjugatie-engine: regressiecases', () => {
  it.each(conjugationCases)('%s', (_label, [infinitive, person, tense], expected) => {
    expect(engine.conjugate(find(infinitive), tense, person as Person)?.form).toBe(expected);
  });
});
