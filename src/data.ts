import { Person, SentenceOrigin, Verb, Tense, TENSE_LEVELS } from './types';

export interface ExampleSentence {
  verb_id: number;
  infinitive: string;
  sentence_es: string;
  sentence_nl: string;
  tense_id?: number;
  is_cloze: boolean;
  /** 1-6 bij gerichte zinnen; leeg betekent persoononafhankelijk (oude content). */
  person_id?: Person;
  origin?: SentenceOrigin;
  /** Frame-familie die de zin produceerde, bijvoorbeeld F3a of F7. */
  family?: string;
}

/**
 * Bekende waarden voor irregularity_type in verbs_new.csv (ook gebruikt door de audit).
 *
 * De orthografie-tags (`zc_verb`, `gir_verb`, `uir_verb`, `ducir_verb`,
 * `guar_verb`) beschrijven een spellingspatroon. De vormen komen uit
 * `applyOrthography()` / de -ducir-stamregel, niet uit de tag zelf. `go_verb`
 * beschrijft alléén de 1e persoon op -go; de overige vormen van die werkwoorden
 * komen uit de onregelmatige tabellen. `go_verb_zc` en `stem_change_e_ie_zc`
 * blijven als legacy-tag herkend voor oudere gegevens.
 */
export const IRREGULARITY_TYPES = new Set([
  'regular',
  'fully_irregular',
  'go_verb',
  'go_verb_zc', // legacy: gebruik zc_verb
  'stem_change_e_ie',
  'stem_change_e_ie_zc', // e→ie + zc (bijv. empezar)
  'stem_change_o_ue',
  'stem_change_e_i',
  'stem_change_e_i_gu',
  'stem_change_u_ue',
  'stem_change_o_u',
  'zc_verb',
  'gir_verb',
  'uir_verb',
  'ducir_verb',
  'guar_verb',
]);

/**
 * Groepeer een irregularity_type (+ tijd) tot één foutcategorie.
 *
 * Gedeeld door de stats-view en de stats-export zodat beide altijd dezelfde
 * indeling tonen. De vroegere inline if-ketens misten `go_verb_zc` (conocer)
 * en `stem_change_e_i_gu` (seguir), waardoor die als "Regelmatig" werden
 * geteld en de verkeerde label "Zc-verb (z→c)" werd getoond.
 */
export function errorCategory(irregularityType: string | null, tenseId: number): string {
  const type = irregularityType ?? 'regular';
  switch (type) {
    case 'fully_irregular':
      return 'Volledig onregelmatig';
    case 'go_verb':
    case 'go_verb_zc':
      return 'Go-verb (-go)';
    case 'zc_verb':
      return 'Zc-vervanging (c→zc)';
    case 'stem_change_e_ie_zc':
      return 'Zc-stamverandering';
    case 'gir_verb':
      return 'g→j vóór a/o';
    case 'uir_verb':
      return '-uir: -uy- in pretérito';
    case 'ducir_verb':
      return '-ducir: -j-stam in pretérito';
    case 'guar_verb':
      return 'gu→gü vóór e';
    case 'stem_change_e_i_gu':
      return 'Gu→g-stamverandering';
    default:
      if (type.startsWith('stem_change_')) return 'Stamverandering';
      if (tenseId >= 9) return 'Samengestelde tijd';
      return 'Regelmatig';
  }
}

/** Eenvoudige CSV-parser met quote-ondersteuning ("..." met komma's erin). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      if (row.some((f) => f !== '')) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((f) => f !== '')) rows.push(row);
  return rows;
}

export function parseVerbs(text: string): Verb[] {
  const rows = parseCsv(text);
  const verbs: Verb[] = [];
  for (const r of rows.slice(1)) {
    if (r.length < 7 || !r[1]) continue;
    const id = parseInt(r[0], 10);
    if (!Number.isFinite(id)) continue;
    verbs.push({
      id,
      infinitive: r[1].trim(),
      translation_nl: r[2].trim(),
      group: parseInt(r[3], 10),
      irregularity_type: r[4]?.trim() || null,
      frequency_rank: r[5] ? parseInt(r[5], 10) : 9999,
      is_pro: r[6]?.trim() === 'true',
    });
  }
  return verbs;
}

/** Tijden — vaste lijst (komt uit migrations SQL). */
export const TENSES: Tense[] = [
  {
    id: 1,
    mood: 'indicativo',
    name_es: 'Presente',
    name_nl: 'Tegenwoordige tijd',
    sort_order: 1,
    is_pro_only: false,
    level: 'A1',
    register: 'algemeen',
    stage: 'A1',
    mastery: 'A1',
  },
  {
    id: 2,
    mood: 'indicativo',
    name_es: 'Pretérito indefinido',
    name_nl: 'Onvoltooid verleden tijd',
    sort_order: 2,
    is_pro_only: false,
    level: 'A2',
    register: 'algemeen',
    stage: 'A2',
    mastery: 'B1',
  },
  {
    id: 3,
    mood: 'indicativo',
    name_es: 'Pretérito imperfecto',
    name_nl: 'Imperfectum',
    sort_order: 3,
    is_pro_only: false,
    level: 'A2',
    register: 'algemeen',
    stage: 'A2',
    mastery: 'B2',
  },
  {
    id: 4,
    mood: 'indicativo',
    name_es: 'Futuro simple',
    name_nl: 'Toekomende tijd',
    sort_order: 4,
    is_pro_only: false,
    level: 'A2',
    register: 'algemeen',
    stage: 'B1',
    mastery: 'B2',
  },
  {
    id: 5,
    mood: 'indicativo',
    name_es: 'Condicional simple',
    name_nl: 'Voorwaardelijke wijs',
    sort_order: 5,
    is_pro_only: false,
    level: 'B1',
    register: 'algemeen',
    stage: 'B1',
    mastery: 'B2',
  },
  {
    id: 6,
    mood: 'subjuntivo',
    name_es: 'Presente',
    name_nl: 'Aanvoegende wijs (tegenwoordig)',
    sort_order: 6,
    is_pro_only: false,
    level: 'B1',
    register: 'algemeen',
    stage: 'B1',
    mastery: 'B2',
  },
  {
    id: 7,
    mood: 'subjuntivo',
    name_es: 'Pretérito imperfecto ra',
    name_nl: 'Aanvoegende wijs (verleden)',
    sort_order: 7,
    is_pro_only: true,
    level: 'B1',
    register: 'algemeen',
    stage: 'B2',
    mastery: 'C1',
  },
  {
    id: 8,
    mood: 'imperativo',
    name_es: 'Afirmativo',
    name_nl: 'Gebiedende wijs',
    sort_order: 8,
    is_pro_only: false,
    level: 'A1',
    register: 'algemeen',
    stage: 'A2',
    mastery: 'A2',
  },
  {
    id: 9,
    mood: 'indicativo',
    name_es: 'Pretérito perfecto',
    name_nl: 'Voltooid tegenwoordige tijd',
    sort_order: 9,
    is_pro_only: false,
    level: 'A2',
    register: 'algemeen',
    stage: 'A2',
    mastery: 'B1',
  },
  {
    id: 10,
    mood: 'indicativo',
    name_es: 'Pretérito pluscuamperfecto',
    name_nl: 'Voltooid verleden tijd',
    sort_order: 10,
    is_pro_only: false,
    level: 'B1',
    register: 'algemeen',
    stage: 'B1',
    mastery: 'B2',
  },
  {
    id: 11,
    mood: 'indicativo',
    name_es: 'Futuro perfecto',
    name_nl: 'Voltooid toekomende tijd',
    sort_order: 11,
    is_pro_only: false,
    level: 'B1',
    register: 'algemeen',
    stage: 'B2',
    mastery: 'B2',
  },
  {
    id: 12,
    mood: 'indicativo',
    name_es: 'Condicional perfecto',
    name_nl: 'Voltooid voorwaardelijke tijd',
    sort_order: 12,
    is_pro_only: false,
    level: 'B2',
    register: 'algemeen',
    stage: 'B2',
    mastery: 'C1',
  },
  {
    id: 13,
    mood: 'subjuntivo',
    name_es: 'Presente perfecto',
    name_nl: 'Aanvoegende wijs voltooid tegenwoordige tijd',
    sort_order: 13,
    is_pro_only: false,
    level: 'B2',
    register: 'algemeen',
    stage: 'B2',
    mastery: 'B2',
  },
  {
    id: 14,
    mood: 'subjuntivo',
    name_es: 'Pretérito pluscuamperfecto (-ra)',
    name_nl: 'Aanvoegende wijs voltooid verleden tijd (-ra)',
    sort_order: 14,
    is_pro_only: true,
    level: 'B2',
    register: 'algemeen',
    stage: 'B2',
    mastery: 'C1',
  },
  {
    id: 15,
    mood: 'imperativo',
    name_es: 'Negativo',
    name_nl: 'Gebiedende wijs ontkennend',
    sort_order: 15,
    is_pro_only: false,
    level: 'A2',
    register: 'algemeen',
    stage: 'A2',
    mastery: 'A2',
  },
  {
    id: 16,
    mood: 'subjuntivo',
    name_es: 'Futuro',
    name_nl: 'Aanvoegende wijs toekomende tijd',
    sort_order: 16,
    is_pro_only: true,
    level: 'C2',
    register: 'literair',
    stage: 'C2',
    mastery: 'C2',
  },
  // ── C1-C2 tijden ──
  {
    id: 17,
    mood: 'subjuntivo',
    name_es: 'Pretérito imperfecto se',
    name_nl: 'Aanvoegende wijs onvoltooid verleden (-se)',
    sort_order: 17,
    is_pro_only: true,
    level: 'C1',
    register: 'literair',
    stage: 'C1',
    mastery: 'C2',
  },
  {
    id: 18,
    mood: 'subjuntivo',
    name_es: 'Pretérito pluscuamperfecto (-se)',
    name_nl: 'Aanvoegende wijs voltooid verleden tijd (-se)',
    sort_order: 18,
    is_pro_only: true,
    level: 'C2',
    register: 'literair',
    stage: 'C1',
    mastery: 'C2',
  },
  {
    id: 19,
    mood: 'indicativo',
    name_es: 'Presente progresivo',
    name_nl: 'Tegenwoordige tijd (progressief)',
    sort_order: 19,
    is_pro_only: false,
    level: 'A2',
    register: 'algemeen',
    stage: 'A1',
    mastery: 'A2',
  },
  {
    id: 20,
    mood: 'indicativo',
    name_es: 'Pretérito imperfecto progresivo',
    name_nl: 'Onvoltooid verleden tijd (progressief)',
    sort_order: 20,
    is_pro_only: false,
    level: 'B1',
    register: 'algemeen',
    stage: 'B1',
    mastery: 'B2',
  },
  {
    id: 21,
    mood: 'indicativo',
    name_es: 'Futuro progresivo',
    name_nl: 'Toekomende tijd (progressief)',
    sort_order: 21,
    is_pro_only: true,
    level: 'B2',
    register: 'formeel',
    stage: 'B2',
    mastery: 'C1',
  },
  {
    id: 22,
    mood: 'indicativo',
    name_es: 'Condicional progresivo',
    name_nl: 'Voorwaardelijke wijs (progressief)',
    sort_order: 22,
    is_pro_only: true,
    level: 'B2',
    register: 'formeel',
    stage: 'B2',
    mastery: 'C1',
  },
  {
    id: 23,
    mood: 'subjuntivo',
    name_es: 'Presente progresivo',
    name_nl: 'Aanvoegende wijs tegenwoordige tijd (progressief)',
    sort_order: 23,
    is_pro_only: true,
    level: 'C1',
    register: 'formeel',
    stage: 'C1',
    mastery: 'C2',
  },
  {
    id: 24,
    mood: 'subjuntivo',
    name_es: 'Pretérito imperfecto progresivo (-ra)',
    name_nl: 'Aanvoegende wijs onvoltooid verleden (progressief, -ra)',
    sort_order: 24,
    is_pro_only: true,
    level: 'C1',
    register: 'formeel',
    stage: 'C1',
    mastery: 'C2',
  },
  {
    id: 25,
    mood: 'indicativo',
    name_es: 'Pretérito anterior',
    name_nl: 'Voltooid verleden tijd (anterior)',
    sort_order: 25,
    is_pro_only: true,
    level: 'C2',
    register: 'literair',
    stage: 'C2',
    mastery: 'C2',
  },
  {
    id: 26,
    mood: 'indicativo',
    name_es: 'Futuro perfecto progresivo',
    name_nl: 'Voltooid toekomende tijd (progressief)',
    sort_order: 26,
    is_pro_only: true,
    level: 'C1',
    register: 'formeel',
    stage: 'C1',
    mastery: 'C2',
  },
  // ── Gerundio (onpersoonlijke vorm) ──
  {
    id: 27,
    mood: 'gerundio',
    name_es: 'Gerundio',
    name_nl: 'Onvoltooid deelwoord (-ando/-iendo)',
    sort_order: 27,
    is_pro_only: false,
    level: 'B1',
    register: 'algemeen',
    stage: 'A2',
    mastery: 'B1',
  },
  // ── Imperativo con pronombre ──
  {
    id: 28,
    mood: 'imperativo',
    name_es: 'Afirmativo con pronombre',
    name_nl: 'Gebiedende wijs bevestigend met pronomen (háblame)',
    sort_order: 28,
    is_pro_only: false,
    level: 'A2',
    register: 'algemeen',
    stage: 'A2',
    mastery: 'B1',
  },
  {
    id: 29,
    mood: 'imperativo',
    name_es: 'Negativo con pronombre',
    name_nl: 'Gebiedende wijs ontkennend met pronomen (no me hables)',
    sort_order: 29,
    is_pro_only: false,
    level: 'A2',
    register: 'algemeen',
    stage: 'A2',
    mastery: 'B1',
  },
  // ── Ontbrekende C1-C2-tijden ──
  {
    id: 30,
    mood: 'subjuntivo',
    name_es: 'Futuro perfecto',
    name_nl: 'Aanvoegende wijs voltooid toekomende tijd',
    sort_order: 30,
    is_pro_only: true,
    level: 'C2',
    register: 'literair',
    stage: 'C2',
    mastery: 'C2',
  },
  {
    id: 31,
    mood: 'indicativo',
    name_es: 'Condicional perfecto progresivo',
    name_nl: 'Voltooid voorwaardelijke tijd (progressief)',
    sort_order: 31,
    is_pro_only: true,
    level: 'C1',
    register: 'formeel',
    stage: 'C1',
    mastery: 'C2',
  },
  {
    id: 32,
    mood: 'subjuntivo',
    name_es: 'Pretérito imperfecto progresivo (-se)',
    name_nl: 'Aanvoegende wijs onvoltooid verleden (progressief, -se)',
    sort_order: 32,
    is_pro_only: true,
    level: 'C2',
    register: 'literair',
    stage: 'C1',
    mastery: 'C2',
  },
  {
    id: 33,
    mood: 'subjuntivo',
    name_es: 'Pretérito pluscuamperfecto progresivo (-se)',
    name_nl: 'Aanvoegende wijs voltooid verleden (progressief, -se)',
    sort_order: 33,
    is_pro_only: true,
    level: 'C2',
    register: 'literair',
    stage: 'C1',
    mastery: 'C2',
  },
  {
    id: 34,
    mood: 'indicativo',
    name_es: 'Futuro próximo',
    name_nl: 'Toekomende tijd (ir + infinitief)',
    sort_order: 34,
    is_pro_only: false,
    level: 'A2',
    register: 'algemeen',
    stage: 'A1',
    mastery: 'A2',
  },
];

/** Korte didactische badge, bijvoorbeeld "B1" of "C2 · literair". */
export function tenseLabel(tense: Tense): string {
  return tense.register === 'algemeen' ? tense.level : `${tense.level} · ${tense.register}`;
}

/**
 * Toelichting bij de badge voor schermlezers en tooltip: naast het zichtbare
 * `level` ook de didactische introductie en beheersing. Legacy-tijden zonder
 * `stage`/`mastery` krijgen alleen het niveau.
 */
export function tenseLevelAria(tense: Tense): string {
  const learning =
    tense.stage || tense.mastery
      ? `, introductie ${tense.stage ?? tense.level}, beheersing ${tense.mastery ?? tense.level}`
      : '';
  const register = tense.register === 'algemeen' ? '' : `, ${tense.register}`;
  return `niveau ${tense.level}${learning}${register}`;
}

/**
 * Sorteert tijden op aanbevolen leervolgorde: introductiefase, daarna beheersing
 * en als tie-breaker de stabiele catalogusvolgorde. Oude Tense-objecten zonder
 * `stage`/`mastery` vallen terug op `level`, zodat snapshots niet migreren.
 */
export function byLearningOrder(a: Tense, b: Tense): number {
  const stage = TENSE_LEVELS.indexOf(a.stage ?? a.level) - TENSE_LEVELS.indexOf(b.stage ?? b.level);
  if (stage !== 0) return stage;
  const mastery =
    TENSE_LEVELS.indexOf(a.mastery ?? a.level) - TENSE_LEVELS.indexOf(b.mastery ?? b.level);
  if (mastery !== 0) return mastery;
  if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
  return a.id - b.id;
}

/** Parse example sentences CSV into a map: verb_id -> ExampleSentence[]. */
export function parseSentences(text: string): Map<number, ExampleSentence[]> {
  const rows = parseCsv(text);
  const byVerb: Map<number, ExampleSentence[]> = new Map();
  for (const r of rows.slice(1)) {
    if (r.length < 6 || !r[0]) continue;
    const verb_id = parseInt(r[0], 10);
    if (!Number.isFinite(verb_id)) continue;
    const personRaw = r[6]?.trim();
    const personId = personRaw ? (parseInt(personRaw, 10) as Person) : undefined;
    const sentence: ExampleSentence = {
      verb_id,
      infinitive: r[1]?.trim() || '',
      sentence_es: r[2]?.trim() || '',
      sentence_nl: r[3]?.trim() || '',
      tense_id: r[4]?.trim() ? parseInt(r[4], 10) : undefined,
      is_cloze: r[5]?.trim() === 'true',
      person_id:
        personId && Object.values(Person).includes(personId) && Number.isInteger(personId)
          ? personId
          : undefined,
      origin: r[7]?.trim() === 'generated' ? 'generated' : 'curated',
      family: r[8]?.trim() || undefined,
    };
    const existing = byVerb.get(verb_id) ?? [];
    existing.push(sentence);
    byVerb.set(verb_id, existing);
  }
  return byVerb;
}
