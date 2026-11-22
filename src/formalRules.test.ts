import { describe, it, expect } from 'vitest';
import { EXAMPLE_CONJUGATION_TABLES, TENSE_RULES } from './formalRules';
import { lookupIrregular } from './engine/irregular';
import { Person } from './types';

describe('formele grammaticale uitleg', () => {
  it('legt hay en hay que + infinitief uit bij haber', () => {
    const haber = lookupIrregular('haber', 'indicativo_presente', Person.El);

    expect(haber).not.toBeNull();
    expect(haber!.form).toBe('ha');
    expect(haber!.explanation).toContain('hay');
    expect(haber!.explanation).toContain('hay que');
    expect(haber!.formalExplanation).toContain('Hay que estudiar');
  });

  it('biedt triggers voor het subjuntivo presente aan', () => {
    const rule = TENSE_RULES.subjuntivo_presente;

    expect(rule).toContain('espero que');
    expect(rule).toContain('para que');
    expect(rule).toContain('ojalá');
  });

  it('biedt si als trigger voor het subjuntivo imperfecto aan', () => {
    expect(TENSE_RULES.subjuntivo_preterito_imperfecto_ra).toContain('si');
    expect(TENSE_RULES.subjuntivo_preterito_imperfecto_se).toContain('si');
  });

  it('legt het futuro próximo uit met ir + infinitief en enclitische pronomena', () => {
    const rule = TENSE_RULES.indicativo_futuro_proximo;

    expect(rule).toContain('voy a hablar');
    expect(rule).toContain('voy a lavarme');
    expect(rule).toContain('vais a lavaros');

    const table = EXAMPLE_CONJUGATION_TABLES.find((t) => t.tense === 'Futuro próximo (indicativo)');
    expect(table?.groups.map((g) => g.infinitive)).toEqual(['hablar', 'comer', 'vivir', 'lavarse']);
    expect(table?.groups[3].forms).toEqual([
      'voy a lavarme',
      'vas a lavarte',
      'va a lavarse',
      'vamos a lavarnos',
      'vais a lavaros',
      'van a lavarse',
    ]);
  });
});
