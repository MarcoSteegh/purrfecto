import { Person } from '../types';

/**
 * Volledig onregelmatige werkwoorden: per-vorm tabellen.
 * Key = `${infinitive}|${tenseKey}|${person}` → vorm.
 * TenseKeys zijn de genormaliseerde keys uit conjugation.ts tenseKey().
 */
const P = Person;

const SER_PRES = {
  [P.Yo]: 'soy',
  [P.Tu]: 'eres',
  [P.El]: 'es',
  [P.Nosotros]: 'somos',
  [P.Vosotros]: 'sois',
  [P.Ellos]: 'son',
};
const SER_INDEF = {
  [P.Yo]: 'fui',
  [P.Tu]: 'fuiste',
  [P.El]: 'fue',
  [P.Nosotros]: 'fuimos',
  [P.Vosotros]: 'fuisteis',
  [P.Ellos]: 'fueron',
};
const SER_IMPERF = {
  [P.Yo]: 'era',
  [P.Tu]: 'eras',
  [P.El]: 'era',
  [P.Nosotros]: 'éramos',
  [P.Vosotros]: 'erais',
  [P.Ellos]: 'eran',
};
const SER_FUT = {
  [P.Yo]: 'seré',
  [P.Tu]: 'serás',
  [P.El]: 'será',
  [P.Nosotros]: 'seremos',
  [P.Vosotros]: 'seréis',
  [P.Ellos]: 'serán',
};
const SER_COND = {
  [P.Yo]: 'sería',
  [P.Tu]: 'serías',
  [P.El]: 'sería',
  [P.Nosotros]: 'seríamos',
  [P.Vosotros]: 'seríais',
  [P.Ellos]: 'serían',
};
const SER_SUBJ = {
  [P.Yo]: 'sea',
  [P.Tu]: 'seas',
  [P.El]: 'sea',
  [P.Nosotros]: 'seamos',
  [P.Vosotros]: 'seáis',
  [P.Ellos]: 'sean',
};
const SER_SUBJ_RA = {
  [P.Yo]: 'fuera',
  [P.Tu]: 'fueras',
  [P.El]: 'fuera',
  [P.Nosotros]: 'fuéramos',
  [P.Vosotros]: 'fuerais',
  [P.Ellos]: 'fueran',
};
const SER_IMP: Partial<Record<Person, string>> = {
  [P.Tu]: 'sé',
  [P.El]: 'sea',
  [P.Nosotros]: 'seamos',
  [P.Vosotros]: 'sed',
  [P.Ellos]: 'sean',
};

const ESTAR_PRES = {
  [P.Yo]: 'estoy',
  [P.Tu]: 'estás',
  [P.El]: 'está',
  [P.Nosotros]: 'estamos',
  [P.Vosotros]: 'estáis',
  [P.Ellos]: 'están',
};
const ESTAR_INDEF = {
  [P.Yo]: 'estuve',
  [P.Tu]: 'estuviste',
  [P.El]: 'estuvo',
  [P.Nosotros]: 'estuvimos',
  [P.Vosotros]: 'estuvisteis',
  [P.Ellos]: 'estuvieron',
};
const ESTAR_IMPERF = {
  [P.Yo]: 'estaba',
  [P.Tu]: 'estabas',
  [P.El]: 'estaba',
  [P.Nosotros]: 'estábamos',
  [P.Vosotros]: 'estabais',
  [P.Ellos]: 'estaban',
};
const ESTAR_FUT = {
  [P.Yo]: 'estaré',
  [P.Tu]: 'estarás',
  [P.El]: 'estará',
  [P.Nosotros]: 'estaremos',
  [P.Vosotros]: 'estaréis',
  [P.Ellos]: 'estarán',
};
const ESTAR_COND = {
  [P.Yo]: 'estaría',
  [P.Tu]: 'estarías',
  [P.El]: 'estaría',
  [P.Nosotros]: 'estaríamos',
  [P.Vosotros]: 'estaríais',
  [P.Ellos]: 'estarían',
};
const ESTAR_SUBJ = {
  [P.Yo]: 'esté',
  [P.Tu]: 'estés',
  [P.El]: 'esté',
  [P.Nosotros]: 'estemos',
  [P.Vosotros]: 'estéis',
  [P.Ellos]: 'estén',
};
const ESTAR_SUBJ_RA = {
  [P.Yo]: 'estuviera',
  [P.Tu]: 'estuvieras',
  [P.El]: 'estuviera',
  [P.Nosotros]: 'estuviéramos',
  [P.Vosotros]: 'estuvierais',
  [P.Ellos]: 'estuvieran',
};
const ESTAR_IMP: Partial<Record<Person, string>> = {
  [P.Tu]: 'está',
  [P.El]: 'esté',
  [P.Nosotros]: 'estemos',
  [P.Vosotros]: 'estad',
  [P.Ellos]: 'estén',
};

const IR_PRES = {
  [P.Yo]: 'voy',
  [P.Tu]: 'vas',
  [P.El]: 'va',
  [P.Nosotros]: 'vamos',
  [P.Vosotros]: 'vais',
  [P.Ellos]: 'van',
};
const IR_INDEF = {
  [P.Yo]: 'fui',
  [P.Tu]: 'fuiste',
  [P.El]: 'fue',
  [P.Nosotros]: 'fuimos',
  [P.Vosotros]: 'fuisteis',
  [P.Ellos]: 'fueron',
};
const IR_IMPERF = {
  [P.Yo]: 'iba',
  [P.Tu]: 'ibas',
  [P.El]: 'iba',
  [P.Nosotros]: 'íbamos',
  [P.Vosotros]: 'ibais',
  [P.Ellos]: 'iban',
};
const IR_FUT = {
  [P.Yo]: 'iré',
  [P.Tu]: 'irás',
  [P.El]: 'irá',
  [P.Nosotros]: 'iremos',
  [P.Vosotros]: 'iréis',
  [P.Ellos]: 'irán',
};
const IR_COND = {
  [P.Yo]: 'iría',
  [P.Tu]: 'irías',
  [P.El]: 'iría',
  [P.Nosotros]: 'iríamos',
  [P.Vosotros]: 'iríais',
  [P.Ellos]: 'irían',
};
const IR_SUBJ = {
  [P.Yo]: 'vaya',
  [P.Tu]: 'vayas',
  [P.El]: 'vaya',
  [P.Nosotros]: 'vayamos',
  [P.Vosotros]: 'vayáis',
  [P.Ellos]: 'vayan',
};
const IR_SUBJ_RA = {
  [P.Yo]: 'fuera',
  [P.Tu]: 'fueras',
  [P.El]: 'fuera',
  [P.Nosotros]: 'fuéramos',
  [P.Vosotros]: 'fuerais',
  [P.Ellos]: 'fueran',
};
const IR_IMP: Partial<Record<Person, string>> = {
  [P.Tu]: 've',
  [P.El]: 'vaya',
  [P.Nosotros]: 'vamos',
  [P.Vosotros]: 'id',
  [P.Ellos]: 'vayan',
};

const HABER_PRES = {
  [P.Yo]: 'he',
  [P.Tu]: 'has',
  [P.El]: 'ha',
  [P.Nosotros]: 'hemos',
  [P.Vosotros]: 'habéis',
  [P.Ellos]: 'han',
};
const HABER_INDEF = {
  [P.Yo]: 'hube',
  [P.Tu]: 'hubiste',
  [P.El]: 'hubo',
  [P.Nosotros]: 'hubimos',
  [P.Vosotros]: 'hubisteis',
  [P.Ellos]: 'hubieron',
};
const HABER_IMPERF = {
  [P.Yo]: 'había',
  [P.Tu]: 'habías',
  [P.El]: 'había',
  [P.Nosotros]: 'habíamos',
  [P.Vosotros]: 'habíais',
  [P.Ellos]: 'habían',
};
const HABER_FUT = {
  [P.Yo]: 'habré',
  [P.Tu]: 'habrás',
  [P.El]: 'habrá',
  [P.Nosotros]: 'habremos',
  [P.Vosotros]: 'habréis',
  [P.Ellos]: 'habrán',
};
const HABER_COND = {
  [P.Yo]: 'habría',
  [P.Tu]: 'habrías',
  [P.El]: 'habría',
  [P.Nosotros]: 'habríamos',
  [P.Vosotros]: 'habríais',
  [P.Ellos]: 'habrían',
};
const HABER_SUBJ = {
  [P.Yo]: 'haya',
  [P.Tu]: 'hayas',
  [P.El]: 'haya',
  [P.Nosotros]: 'hayamos',
  [P.Vosotros]: 'hayáis',
  [P.Ellos]: 'hayan',
};
const HABER_SUBJ_RA = {
  [P.Yo]: 'hubiera',
  [P.Tu]: 'hubieras',
  [P.El]: 'hubiera',
  [P.Nosotros]: 'hubiéramos',
  [P.Vosotros]: 'hubierais',
  [P.Ellos]: 'hubieran',
};
const HABER_IMP: Partial<Record<Person, string>> = {
  [P.Tu]: 'he',
  [P.El]: 'haya',
  [P.Nosotros]: 'hayamos',
  [P.Vosotros]: 'habed',
  [P.Ellos]: 'hayan',
};

const TABLES: Record<string, Partial<Record<string, Partial<Record<Person, string>>>>> = {
  ser: {
    indicativo_presente: SER_PRES,
    indicativo_preterito_indefinido: SER_INDEF,
    indicativo_preterito_imperfecto: SER_IMPERF,
    indicativo_futuro_simple: SER_FUT,
    indicativo_condicional_simple: SER_COND,
    subjuntivo_presente: SER_SUBJ,
    subjuntivo_preterito_imperfecto_ra: SER_SUBJ_RA,
    imperativo_afirmativo: SER_IMP,
  },
  estar: {
    indicativo_presente: ESTAR_PRES,
    indicativo_preterito_indefinido: ESTAR_INDEF,
    indicativo_preterito_imperfecto: ESTAR_IMPERF,
    indicativo_futuro_simple: ESTAR_FUT,
    indicativo_condicional_simple: ESTAR_COND,
    subjuntivo_presente: ESTAR_SUBJ,
    subjuntivo_preterito_imperfecto_ra: ESTAR_SUBJ_RA,
    imperativo_afirmativo: ESTAR_IMP,
  },
  ir: {
    indicativo_presente: IR_PRES,
    indicativo_preterito_indefinido: IR_INDEF,
    indicativo_preterito_imperfecto: IR_IMPERF,
    indicativo_futuro_simple: IR_FUT,
    indicativo_condicional_simple: IR_COND,
    subjuntivo_presente: IR_SUBJ,
    subjuntivo_preterito_imperfecto_ra: IR_SUBJ_RA,
    imperativo_afirmativo: IR_IMP,
  },
  haber: {
    indicativo_presente: HABER_PRES,
    indicativo_preterito_indefinido: HABER_INDEF,
    indicativo_preterito_imperfecto: HABER_IMPERF,
    indicativo_futuro_simple: HABER_FUT,
    indicativo_condicional_simple: HABER_COND,
    subjuntivo_presente: HABER_SUBJ,
    subjuntivo_preterito_imperfecto_ra: HABER_SUBJ_RA,
    imperativo_afirmativo: HABER_IMP,
  },
};

const EXPLANATIONS: Record<string, string> = {
  ser: `${'ser'} is volledig onregelmatig — leer de vormen uit je hoofd.`,
  estar: 'estar is volledig onregelmatig — leer de vormen uit je hoofd.',
  ir: 'ir is volledig onregelmatig — leer de vormen uit je hoofd.',
  haber: 'haber is volledig onregelmatig (hulpwerkwoord voor perfecto-tijden).',
};

export function lookupIrregular(
  infinitive: string,
  tenseKey: string,
  person: Person
): { form: string; explanation: string } | null {
  const table = TABLES[infinitive];
  if (!table) return null;
  const forms = table[tenseKey];
  if (!forms) return null;
  const form = forms[person];
  if (form === undefined) return null;
  return {
    form,
    explanation: EXPLANATIONS[infinitive] ?? `${infinitive} is volledig onregelmatig.`,
  };
}

export function hasIrregularTable(infinitive: string): boolean {
  return infinitive in TABLES;
}

export const IRREGULAR_VERBS = Object.keys(TABLES);
