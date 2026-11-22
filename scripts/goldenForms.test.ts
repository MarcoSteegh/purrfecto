import { describe, it, expect } from 'vitest';
import { ConjugationEngine } from '../src/engine/conjugation';
import { checkGoldenForms, loadGoldenForms } from './goldenForms';

describe('golden answer key', () => {
  it('bevat zowel fixes als controles, inclusief een verwachte null-vorm', () => {
    const forms = loadGoldenForms();

    expect(forms.length).toBeGreaterThanOrEqual(25);
    expect(forms.some((f) => f.note.startsWith('fix:'))).toBe(true);
    expect(forms.some((f) => f.expected === null)).toBe(true);
  });

  it('valideert elke handmatige vorm tegen de engine', () => {
    expect(checkGoldenForms(new ConjugationEngine())).toEqual([]);
  });
});
