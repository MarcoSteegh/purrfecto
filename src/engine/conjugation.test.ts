import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { parseVerbs } from '../data';
import { Person } from '../types';
import { ConjugationEngine, tenseKey } from './conjugation';

const verbs = parseVerbs(readFileSync('public/content/verbs_new.csv', 'utf-8'));
const engine = new ConjugationEngine();
const find = (infinitive: string) => {
  const verb = verbs.find((v) => v.infinitive === infinitive);
  if (!verb) throw new Error(`${infinitive} niet gevonden in de werkwoorden-CSV`);
  return verb;
};
const subjPresente = tenseKey('subjuntivo', 'Presente');

describe('subjuntivo presente: -ir tegenover -ar/-er', () => {
  it('gebruikt bij -ir de sterke stam in 1p/2p en legt dat uit', () => {
    for (const [infinitive, expected] of [
      ['pedir', 'pidamos'],
      ['dormir', 'durmamos'],
      ['servir', 'sirvamos'],
      ['mentir', 'mintamos'],
    ] as const) {
      const result = engine.conjugate(find(infinitive), subjPresente, Person.Nosotros);

      expect(result?.form).toBe(expected);
      expect(result?.explanation).toContain('ook in nosotros/vosotros');
      expect(result?.explanation).not.toContain('Geldt niet voor nosotros/vosotros');
    }
  });

  it('houdt bij -ar/-er de zwakke stam zonder een -ir-uitleg te geven', () => {
    for (const [infinitive, expected] of [
      ['pensar', 'pensemos'],
      ['volver', 'volvamos'],
    ] as const) {
      const result = engine.conjugate(find(infinitive), subjPresente, Person.Nosotros);

      expect(result?.form).toBe(expected);
      expect(result?.explanation).not.toContain('ook in nosotros/vosotros');
    }
  });
});

describe('uitleg van spellingwissels', () => {
  it('legt de g→j-wissel uit bij coger en toont de definitieve vorm', () => {
    const result = engine.conjugate(find('coger'), 'indicativo_presente', Person.Yo);

    expect(result?.form).toBe('cojo');
    expect(result?.explanation).toBe('coger: stam "cog" + o. g vóór a/o → j: cojo.');
    expect(result?.formalExplanation).toContain('g → j vóór a/o');
    expect(result?.formalExplanation).toContain('coger → cojo');
  });

  it('zwijgt over de wissel in personen en tijden waar hij niet geldt', () => {
    const el = engine.conjugate(find('coger'), 'indicativo_presente', Person.El);
    expect(el?.form).toBe('coge');
    expect(el?.explanation).toBe('coger: stam "cog" + e.');

    const pret = engine.conjugate(find('coger'), 'indicativo_preterito_indefinido', Person.El);
    expect(pret?.form).toBe('cogió');
    expect(pret?.explanation).not.toContain('→ j');
  });

  it('legt c→qu, g→gu, z→c, gu→gü en c→zc uit', () => {
    const cases: Array<[string, string, string, string]> = [
      ['buscar', 'indicativo_preterito_indefinido', 'busqué', 'c vóór e → qu'],
      ['pagar', 'indicativo_preterito_indefinido', 'pagué', 'g vóór e → gu'],
      ['empezar', 'indicativo_preterito_indefinido', 'empecé', 'z vóór e → c'],
      ['averiguar', 'indicativo_preterito_indefinido', 'averigüé', 'gu vóór e → gü'],
      ['conocer', 'indicativo_presente', 'conozco', 'c vóór a/o → zc'],
      ['ejercer', 'indicativo_presente', 'ejerzo', 'c vóór a/o → z'],
    ];
    for (const [infinitive, tense, form, note] of cases) {
      const result = engine.conjugate(find(infinitive), tense, Person.Yo);

      expect(result?.form, infinitive).toBe(form);
      expect(result?.explanation, infinitive).toContain(note);
      expect(result?.explanation, infinitive).toContain(`: ${form}.`);
      expect(result?.formalExplanation, infinitive).not.toContain('undefined');
    }
  });

  it('toont de definitieve vorm in een gecombineerde stamveranderingsuitleg (regressie)', () => {
    const result = engine.conjugate(find('empezar'), subjPresente, Person.Yo);

    expect(result?.form).toBe('empiece');
    expect(result?.explanation).toContain('empezar → empiece');
    expect(result?.explanation).not.toContain('empieze');
    expect(result?.explanation).toContain('z vóór e → c: empiece.');
  });
});
