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
