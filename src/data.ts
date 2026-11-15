import { Verb, Tense } from './types';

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
    verbs.push({
      id: parseInt(r[0], 10),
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
  },
  {
    id: 2,
    mood: 'indicativo',
    name_es: 'Pretérito indefinido',
    name_nl: 'Onvoltooid verleden tijd',
    sort_order: 2,
    is_pro_only: false,
  },
  {
    id: 3,
    mood: 'indicativo',
    name_es: 'Pretérito imperfecto',
    name_nl: 'Imperfectum',
    sort_order: 3,
    is_pro_only: false,
  },
  {
    id: 4,
    mood: 'indicativo',
    name_es: 'Futuro simple',
    name_nl: 'Toekomende tijd',
    sort_order: 4,
    is_pro_only: false,
  },
  {
    id: 5,
    mood: 'indicativo',
    name_es: 'Condicional simple',
    name_nl: 'Voorwaardelijke wijs',
    sort_order: 5,
    is_pro_only: false,
  },
  {
    id: 6,
    mood: 'subjuntivo',
    name_es: 'Presente',
    name_nl: 'Aanvoegende wijs (tegenwoordig)',
    sort_order: 6,
    is_pro_only: false,
  },
  {
    id: 7,
    mood: 'subjuntivo',
    name_es: 'Pretérito imperfecto ra',
    name_nl: 'Aanvoegende wijs (verleden)',
    sort_order: 7,
    is_pro_only: true,
  },
  {
    id: 8,
    mood: 'imperativo',
    name_es: 'Afirmativo',
    name_nl: 'Gebiedende wijs',
    sort_order: 8,
    is_pro_only: false,
  },
  {
    id: 9,
    mood: 'indicativo',
    name_es: 'Pretérito perfecto',
    name_nl: 'Voltooid tegenwoordige tijd',
    sort_order: 9,
    is_pro_only: false,
  },
  {
    id: 10,
    mood: 'indicativo',
    name_es: 'Pretérito pluscuamperfecto',
    name_nl: 'Voltooid verleden tijd',
    sort_order: 10,
    is_pro_only: false,
  },
  {
    id: 11,
    mood: 'indicativo',
    name_es: 'Futuro perfecto',
    name_nl: 'Voltooid toekomende tijd',
    sort_order: 11,
    is_pro_only: false,
  },
  {
    id: 12,
    mood: 'indicativo',
    name_es: 'Condicional perfecto',
    name_nl: 'Voltooid voorwaardelijke tijd',
    sort_order: 12,
    is_pro_only: false,
  },
  {
    id: 13,
    mood: 'subjuntivo',
    name_es: 'Presente perfecto',
    name_nl: 'Aanvoegende wijs voltooid tegenwoordige tijd',
    sort_order: 13,
    is_pro_only: false,
  },
  {
    id: 14,
    mood: 'subjuntivo',
    name_es: 'Pretérito pluscuamperfecto (-ra)',
    name_nl: 'Aanvoegende wijs voltooid verleden tijd (-ra)',
    sort_order: 14,
    is_pro_only: true,
  },
  {
    id: 15,
    mood: 'imperativo',
    name_es: 'Negativo',
    name_nl: 'Gebiedende wijs ontkennend',
    sort_order: 15,
    is_pro_only: false,
  },
  {
    id: 16,
    mood: 'subjuntivo',
    name_es: 'Futuro',
    name_nl: 'Aanvoegende wijs toekomende tijd',
    sort_order: 16,
    is_pro_only: true,
  },
];
