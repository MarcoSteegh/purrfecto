import { describe, it, expect } from 'vitest';

import { buildVerbLookup, normalizeLookup, searchVerbs, searchVerbsDetailed } from './lookup';
import { TENSES } from './data';
import { Verb } from './types';

function makeVerb(
  id: number,
  infinitive: string,
  translation_nl: string,
  frequency_rank: number
): Verb {
  return {
    id,
    infinitive,
    translation_nl,
    group: 1,
    irregularity_type: null,
    frequency_rank,
    is_pro: false,
  };
}

const verbs: Verb[] = [
  makeVerb(1, 'hablar', 'spreken', 1),
  makeVerb(2, 'haber', 'hebben (hulpwerkwoord)', 2),
  makeVerb(3, 'necesitar', 'nodig hebben', 3),
  makeVerb(4, 'caminar', 'lopen', 4),
];

describe('normalizeLookup', () => {
  it('verwijdert accenten en hoofdletters', () => {
    expect(normalizeLookup('  ÁÉÍÓÚÑ  ')).toBe('aeioun');
  });
});

describe('searchVerbs', () => {
  it('vindt een werkwoord ongeacht accenten of hoofdletters', () => {
    expect(searchVerbs('HABLAR', verbs).map((v) => v.infinitive)).toEqual(['hablar']);
    expect(searchVerbs('habla', verbs)[0].infinitive).toBe('hablar');
  });

  it('zoeken in de Nederlandse vertaling werkt', () => {
    expect(searchVerbs('spreken', verbs).map((v) => v.infinitive)).toEqual(['hablar']);
    expect(searchVerbs('HEBBEN', verbs).map((v) => v.infinitive)).toEqual(['haber', 'necesitar']);
  });

  it('sorteert dubbele vertalingen op frequency_rank, daarna alfabetisch', () => {
    const synonyms = [
      makeVerb(1, 'comenzar', 'beginnen', 40),
      makeVerb(2, 'empezar', 'beginnen', 15),
      makeVerb(3, 'aanvangen', 'beginnen', 15),
    ];

    expect(searchVerbs('beginnen', synonyms).map((v) => v.infinitive)).toEqual([
      'aanvangen',
      'empezar',
      'comenzar',
    ]);
  });

  it('geeft geen suggesties bij een lege of alleen uit spaties bestaande zoekterm', () => {
    expect(searchVerbs('', verbs)).toEqual([]);
    expect(searchVerbs('   ', verbs)).toEqual([]);
  });

  it('respecteert de limiet bij een zoekterm met meerdere treffers', () => {
    expect(searchVerbs('hab', verbs, 1).map((v) => v.infinitive)).toEqual(['hablar']);
  });

  describe('searchVerbsDetailed', () => {
    it('splitst vertaal-substrings af als partial', () => {
      const extended = [...verbs, makeVerb(5, 'responder', 'antwoorden; weerspreken', 5)];
      const r = searchVerbsDetailed('spreken', extended);
      expect(r.exact.map((v) => v.infinitive)).toEqual(['hablar']);
      expect(r.partial.map((v) => v.infinitive)).toEqual(['responder']);
    });

    it('een vertaling die exact of als prefix matcht is exact, geen partial', () => {
      const extended = [...verbs, makeVerb(6, 'bespreken', 'bespreken', 6)];
      const r = searchVerbsDetailed('bespre', extended);
      expect(r.exact.map((v) => v.infinitive)).toEqual(['bespreken']);
      expect(r.partial).toEqual([]);
    });

    it('de limiet geldt over beide groepen samen', () => {
      const many = [
        makeVerb(1, 'hablar', 'spreken', 1),
        makeVerb(2, 'hablarse', 'spreken (elkaar)', 2),
        makeVerb(3, 'otrospeak', 'weerspreken', 3),
      ];
      const r = searchVerbsDetailed('spreken', many, 2);
      expect([...r.exact, ...r.partial]).toHaveLength(2);
      expect(r.partial).toEqual([]);
    });

    it('leidt tot dezelfde vlakke lijst via searchVerbs (exact eerst)', () => {
      const extended = [...verbs, makeVerb(5, 'responder', 'antwoorden; weerspreken', 5)];
      expect(searchVerbs('spreken', extended).map((v) => v.infinitive)).toEqual([
        'hablar',
        'responder',
      ]);
    });
  });
});

describe('buildVerbLookup', () => {
  it('genereert alle personen voor een tijd met de oefen-engine', () => {
    const sections = buildVerbLookup(verbs[0]);
    const indicativo = sections.find((s) => s.mood === 'indicativo')!;
    const presente = indicativo.rows.find((r) => r.tense.id === 1)!;

    expect(presente.forms).toEqual(['hablo', 'hablas', 'habla', 'hablamos', 'habláis', 'hablan']);
  });

  it('toont het gerundio als onpersoonlijke vorm', () => {
    const sections = buildVerbLookup(verbs[0]);
    const gerundio = sections.find((s) => s.mood === 'gerundio')!;
    expect(gerundio.rows).toHaveLength(1);
    expect(gerundio.rows[0].forms[0]).toBe('hablando');
    expect(gerundio.rows[0].forms.slice(1)).toEqual(['—', '—', '—', '—', '—']);
  });

  it('cacht de gegenereerde tijden per werkwoord', () => {
    expect(buildVerbLookup(verbs[0])).toBe(buildVerbLookup(verbs[0]));
    expect(TENSES.length).toBeGreaterThan(0);
  });
});
