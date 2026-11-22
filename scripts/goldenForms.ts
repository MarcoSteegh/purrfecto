/**
 * Onafhankelijke golden answer key voor kritieke Spaanse vormen.
 *
 * De verwachte vormen staan handmatig in `golden_forms.csv` en worden nergens
 * door de engine gegenereerd. Dat is bewust: de content-audit controleert
 * voorbeeldzinnen tegen engine-vormen en de e2e-tests berekenen hun verwachte
 * antwoord met dezelfde engine. Die circulaire validatie bevestigt consistentie,
 * maar geen taalkundige juistheid. Deze key doorbreekt die cirkel.
 */
import { readFileSync } from 'fs';
import { parseCsv, parseVerbs } from '../src/data';
import { ConjugationEngine } from '../src/engine/conjugation';
import { Person, Verb } from '../src/types';

const GOLDEN_PATH = 'scripts/golden_forms.csv';
const VERBS_PATH = 'public/content/verbs_new.csv';
const HEADER = 'infinitive,tense_key,person,form,note';

export interface GoldenForm {
  infinitive: string;
  tenseKey: string;
  person: Person;
  /** Leeg in de CSV betekent: de combinatie moet geen vorm opleveren (null). */
  expected: string | null;
  note: string;
}

export function loadGoldenForms(): GoldenForm[] {
  const rows = parseCsv(readFileSync(GOLDEN_PATH, 'utf-8'));
  if (rows[0]?.join(',') !== HEADER) {
    throw new Error(`Onverwachte header in ${GOLDEN_PATH}: ${rows[0]?.join(',') ?? '(leeg)'}`);
  }
  return rows.slice(1).map((row) => ({
    infinitive: row[0],
    tenseKey: row[1],
    person: Number(row[2]) as Person,
    expected: row[3] || null,
    note: row[4],
  }));
}

/** Geeft een lijst met afwijkingen terug; leeg betekent dat alles klopt. */
export function checkGoldenForms(engine: ConjugationEngine): string[] {
  const verbs = parseVerbs(readFileSync(VERBS_PATH, 'utf-8'));
  const byInfinitive = new Map<string, Verb>(verbs.map((v) => [v.infinitive, v]));
  const problems: string[] = [];

  for (const form of loadGoldenForms()) {
    const verb = byInfinitive.get(form.infinitive);
    if (!verb) {
      problems.push(`${form.infinitive}: niet gevonden in ${VERBS_PATH}`);
      continue;
    }
    const actual = engine.conjugate(verb, form.tenseKey, form.person)?.form ?? null;
    if (actual !== form.expected) {
      problems.push(
        `${form.infinitive}/${form.tenseKey}/p${form.person}: "${actual ?? 'geen vorm'}" i.p.v. "${form.expected ?? 'geen vorm'}" (${form.note})`
      );
    }
  }
  return problems;
}
