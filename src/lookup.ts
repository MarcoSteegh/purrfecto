import { TENSES } from './data';
import { ConjugationEngine, tenseKey } from './engine/conjugation';
import { ALL_PERSONS, Tense, Verb } from './types';

/** Aantal zoekresultaten dat in de dropdown wordt getoond. */
export const LOOKUP_RESULT_LIMIT = 12;

const engine = new ConjugationEngine();

const MOOD_LABELS: Record<string, string> = {
  indicativo: 'Indicativo',
  subjuntivo: 'Subjuntivo',
  imperativo: 'Imperativo',
  gerundio: 'Onpersoonlijke vormen',
};

/** Zoeken moet ook werken zonder accenten en ongeacht hoofdletters. */
export function normalizeLookup(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Zoek werkwoorden op infinitief of Nederlandse vertaling. Exacte en
 * begin-vormen gaan vóór losse treffers; binnen dezelfde groep bepaalt de
 * frequentie-rank de volgorde.
 */
export function searchVerbs(query: string, verbs: Verb[], limit = LOOKUP_RESULT_LIMIT): Verb[] {
  const q = normalizeLookup(query);
  if (!q) {
    return [...verbs]
      .sort((a, b) => a.infinitive.localeCompare(b.infinitive, 'es'))
      .slice(0, limit);
  }

  const matches: { verb: Verb; score: number }[] = [];
  for (const verb of verbs) {
    const infinitive = normalizeLookup(verb.infinitive);
    const translation = normalizeLookup(verb.translation_nl);
    let score: number | null = null;
    if (infinitive === q) score = 0;
    else if (infinitive.startsWith(q)) score = 10;
    else if (infinitive.includes(q)) score = 20;
    else if (translation === q) score = 30;
    else if (translation.startsWith(q)) score = 40;
    else if (translation.includes(q)) score = 50;
    if (score !== null) matches.push({ verb, score });
  }

  matches.sort(
    (a, b) =>
      a.score - b.score ||
      a.verb.frequency_rank - b.verb.frequency_rank ||
      a.verb.infinitive.localeCompare(b.verb.infinitive, 'es')
  );
  return matches.slice(0, limit).map((m) => m.verb);
}

export interface VerbLookupRow {
  tense: Tense;
  /** Zes vormen, in de volgorde yo, tú, él/ella, nosotros, vosotros, ellos/ellas. */
  forms: string[];
}

export interface VerbLookupSection {
  mood: string;
  label: string;
  rows: VerbLookupRow[];
}

const lookupCache = new Map<number, VerbLookupSection[]>();

/**
 * Genereer alle tijden/personen voor één werkwoord met dezelfde engine als de
 * oefenkaarten. Het resultaat wordt gecachet: navigeert de gebruiker tussen
 * zoekresultaten, dan hoeft een eerder bekeken werkwoord niet opnieuw berekend
 * te worden.
 */
export function buildVerbLookup(verb: Verb, tenses: Tense[] = TENSES): VerbLookupSection[] {
  const cached = lookupCache.get(verb.id);
  if (cached) return cached;

  const sections = new Map<string, VerbLookupSection>();
  const sorted = [...tenses].sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
  for (const tense of sorted) {
    const key = tenseKey(tense.mood, tense.name_es);
    const forms = ALL_PERSONS.map((person, i) =>
      // Gerundio is onpersoonlijk: alleen de eerste cel krijgt een vorm.
      tense.mood === 'gerundio' && i > 0 ? '—' : (engine.conjugate(verb, key, person)?.form ?? '—')
    );
    if (forms.every((form) => form === '—')) continue;

    let section = sections.get(tense.mood);
    if (!section) {
      section = {
        mood: tense.mood,
        label: MOOD_LABELS[tense.mood] ?? tense.mood,
        rows: [],
      };
      sections.set(tense.mood, section);
    }
    section.rows.push({ tense, forms });
  }

  const result = [...sections.values()];
  lookupCache.set(verb.id, result);
  return result;
}
