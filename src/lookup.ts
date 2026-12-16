import { TENSES } from './data';
import { ConjugationEngine, tenseKey } from './engine/conjugation';
import { ALL_PERSONS, Tense, Verb } from './types';

/** Aantal zoekresultaten dat in de dropdown wordt getoond. */
export const LOOKUP_RESULT_LIMIT = 12;

/**
 * Resultaat van zoekopdracht, gesplitst in twee kwaliteitklassen:
 * - `exact`: de zoekterm is de infinitief of de hele vertaling, of begint ermee
 *   (dus ook "habla" → hablar, "spre" → spreken); ook substring-treffers in de
 *   infinitief horen hier bij zinnen als "sentar" waar de substring betekenisvol is.
 * - `partial`: substring-treffers in de vertaling ("spreken" vindt ook "ontspreken"-achtige
 *   vertalingen); dit is de fuzzy ruis die visueel gescheiden wordt getoond.
 */
export interface LookupResults {
  exact: Verb[];
  partial: Verb[];
}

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
 * Zoek werkwoorden op infinitief of Nederlandse vertaling. Het resultaat is
 * gesplitst in `exact` (betekenisvolle treffers: naam-match of vertaal-match)
 * en `partial` (losse vertaal-substrings; mogelijke ruis). Binnen elke groep
 * bepaalt eerst de match-scherpte, daarna de frequentie-rank de volgorde.
 * Zonder zoekterm zijn er geen suggesties.
 */
export function searchVerbsDetailed(
  query: string,
  verbs: Verb[],
  limit = LOOKUP_RESULT_LIMIT
): LookupResults {
  const q = normalizeLookup(query);
  if (!q) return { exact: [], partial: [] };

  const matches: { verb: Verb; score: number; partial: boolean }[] = [];
  for (const verb of verbs) {
    const infinitive = normalizeLookup(verb.infinitive);
    const translation = normalizeLookup(verb.translation_nl);
    let score: number | null = null;
    let partial = false;
    if (infinitive === q) score = 0;
    else if (infinitive.startsWith(q)) score = 10;
    else if (infinitive.includes(q)) score = 20;
    else if (translation === q) score = 30;
    else if (translation.startsWith(q)) score = 40;
    else if (translation.includes(q)) {
      score = 50;
      partial = true;
    }
    if (score !== null) matches.push({ verb, score, partial });
  }

  matches.sort(
    (a, b) =>
      a.score - b.score ||
      a.verb.frequency_rank - b.verb.frequency_rank ||
      a.verb.infinitive.localeCompare(b.verb.infinitive, 'es')
  );

  const exact: Verb[] = [];
  const partialList: Verb[] = [];
  for (const m of matches) {
    if (exact.length + partialList.length >= limit) break;
    (m.partial ? partialList : exact).push(m.verb);
  }
  return { exact, partial: partialList };
}

/** Vlak lijstresultaat (compatibiliteit met bestaande aanroepers). */
export function searchVerbs(query: string, verbs: Verb[], limit = LOOKUP_RESULT_LIMIT): Verb[] {
  const r = searchVerbsDetailed(query, verbs, limit);
  return [...r.exact, ...r.partial];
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

const lookupCache = new Map<string, VerbLookupSection[]>();

/**
 * Genereer alle tijden/personen voor één werkwoord met dezelfde engine als de
 * oefenkaarten. Het resultaat wordt gecachet: navigeert de gebruiker tussen
 * zoekresultaten, dan hoeft een eerder bekeken werkwoord niet opnieuw berekend
 * te worden.
 */
export function buildVerbLookup(verb: Verb, tenses: Tense[] = TENSES): VerbLookupSection[] {
  // De cache-sleutel bevat de geselecteerde tijden, anders zou een andere
  // `tenses`-selectie het cached resultaat van de eerste selectie retourneren.
  const cacheKey = `${verb.id}:${tenses.map((t) => t.id).join(',')}`;
  const cached = lookupCache.get(cacheKey);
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
  lookupCache.set(cacheKey, result);
  return result;
}
