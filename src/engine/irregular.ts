import { Person, ALL_PERSONS } from '../types';
import { TENSE_RULES } from '../formalRules';

/**
 * Volledig onregelmatige werkwoorden: per-vorm tabellen.
 * Key = `${infinitive}|${tenseKey}|${person}` → vorm.
 * TenseKeys zijn de genormaliseerde keys uit conjugation.ts tenseKey().
 */
const P = Person;

/*──────────────────── ser ────────────────────*/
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
const SER_SUBJ_SE = {
  [P.Yo]: 'fuese',
  [P.Tu]: 'fueses',
  [P.El]: 'fuese',
  [P.Nosotros]: 'fuésemos',
  [P.Vosotros]: 'fueseis',
  [P.Ellos]: 'fuesen',
};
const SER_IMP: Partial<Record<Person, string>> = {
  [P.Tu]: 'sé',
  [P.El]: 'sea',
  [P.Nosotros]: 'seamos',
  [P.Vosotros]: 'sed',
  [P.Ellos]: 'sean',
};

/*──────────────────── estar ────────────────────*/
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
const ESTAR_SUBJ_SE = {
  [P.Yo]: 'estuviese',
  [P.Tu]: 'estuvieses',
  [P.El]: 'estuviese',
  [P.Nosotros]: 'estuviésemos',
  [P.Vosotros]: 'estuvieseis',
  [P.Ellos]: 'estuviesen',
};
const ESTAR_IMP: Partial<Record<Person, string>> = {
  [P.Tu]: 'está',
  [P.El]: 'esté',
  [P.Nosotros]: 'estemos',
  [P.Vosotros]: 'estad',
  [P.Ellos]: 'estén',
};

/*──────────────────── ir ────────────────────*/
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
const IR_SUBJ_SE = {
  [P.Yo]: 'fuese',
  [P.Tu]: 'fueses',
  [P.El]: 'fuese',
  [P.Nosotros]: 'fuésemos',
  [P.Vosotros]: 'fueseis',
  [P.Ellos]: 'fuesen',
};
const IR_IMP: Partial<Record<Person, string>> = {
  [P.Tu]: 've',
  [P.El]: 'vaya',
  [P.Nosotros]: 'vamos',
  [P.Vosotros]: 'id',
  [P.Ellos]: 'vayan',
};

/*──────────────────── haber ────────────────────*/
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
const HABER_SUBJ_SE = {
  [P.Yo]: 'hubiese',
  [P.Tu]: 'hubieses',
  [P.El]: 'hubiese',
  [P.Nosotros]: 'hubiésemos',
  [P.Vosotros]: 'hubieseis',
  [P.Ellos]: 'hubiesen',
};
/*──────────────────── hacer ────────────────────*/
const HACER_PRES = {
  [P.Yo]: 'hago',
  [P.Tu]: 'haces',
  [P.El]: 'hace',
  [P.Nosotros]: 'hacemos',
  [P.Vosotros]: 'hacéis',
  [P.Ellos]: 'hacen',
};
const HACER_INDEF = {
  [P.Yo]: 'hice',
  [P.Tu]: 'hiciste',
  [P.El]: 'hizo',
  [P.Nosotros]: 'hicimos',
  [P.Vosotros]: 'hicisteis',
  [P.Ellos]: 'hicieron',
};
const HACER_IMPERF = {
  [P.Yo]: 'hacía',
  [P.Tu]: 'hacías',
  [P.El]: 'hacía',
  [P.Nosotros]: 'hacíamos',
  [P.Vosotros]: 'hacíais',
  [P.Ellos]: 'hacían',
};
const HACER_FUT = {
  [P.Yo]: 'haré',
  [P.Tu]: 'harás',
  [P.El]: 'hará',
  [P.Nosotros]: 'haremos',
  [P.Vosotros]: 'haréis',
  [P.Ellos]: 'harán',
};
const HACER_COND = {
  [P.Yo]: 'haría',
  [P.Tu]: 'harías',
  [P.El]: 'haría',
  [P.Nosotros]: 'haríamos',
  [P.Vosotros]: 'haríais',
  [P.Ellos]: 'harían',
};
const HACER_SUBJ = {
  [P.Yo]: 'haga',
  [P.Tu]: 'hagas',
  [P.El]: 'haga',
  [P.Nosotros]: 'hagamos',
  [P.Vosotros]: 'hagáis',
  [P.Ellos]: 'hagan',
};
const HACER_SUBJ_RA = {
  [P.Yo]: 'hiciera',
  [P.Tu]: 'hicieras',
  [P.El]: 'hiciera',
  [P.Nosotros]: 'hiciéramos',
  [P.Vosotros]: 'hicierais',
  [P.Ellos]: 'hicieran',
};
const HACER_IMP: Partial<Record<Person, string>> = {
  [P.Tu]: 'haz',
  [P.El]: 'haga',
  [P.Nosotros]: 'hagamos',
  [P.Vosotros]: 'haced',
  [P.Ellos]: 'hagan',
};

/*──────────────────── decir ────────────────────*/
const DECIR_PRES = {
  [P.Yo]: 'digo',
  [P.Tu]: 'dices',
  [P.El]: 'dice',
  [P.Nosotros]: 'decimos',
  [P.Vosotros]: 'decís',
  [P.Ellos]: 'dicen',
};
const DECIR_INDEF = {
  [P.Yo]: 'dije',
  [P.Tu]: 'dijiste',
  [P.El]: 'dijo',
  [P.Nosotros]: 'dijimos',
  [P.Vosotros]: 'dijisteis',
  [P.Ellos]: 'dijeron',
};
const DECIR_IMPERF = {
  [P.Yo]: 'decía',
  [P.Tu]: 'decías',
  [P.El]: 'decía',
  [P.Nosotros]: 'decíamos',
  [P.Vosotros]: 'decíais',
  [P.Ellos]: 'decían',
};
const DECIR_FUT = {
  [P.Yo]: 'diré',
  [P.Tu]: 'dirás',
  [P.El]: 'dirá',
  [P.Nosotros]: 'diremos',
  [P.Vosotros]: 'diréis',
  [P.Ellos]: 'dirán',
};
const DECIR_COND = {
  [P.Yo]: 'diría',
  [P.Tu]: 'dirías',
  [P.El]: 'diría',
  [P.Nosotros]: 'diríamos',
  [P.Vosotros]: 'diríais',
  [P.Ellos]: 'dirían',
};
const DECIR_SUBJ = {
  [P.Yo]: 'diga',
  [P.Tu]: 'digas',
  [P.El]: 'diga',
  [P.Nosotros]: 'digamos',
  [P.Vosotros]: 'digáis',
  [P.Ellos]: 'digan',
};
const DECIR_SUBJ_RA = {
  [P.Yo]: 'dijera',
  [P.Tu]: 'dijeras',
  [P.El]: 'dijera',
  [P.Nosotros]: 'dijiéramos',
  [P.Vosotros]: 'dijerais',
  [P.Ellos]: 'dijeran',
};
const DECIR_IMP: Partial<Record<Person, string>> = {
  [P.Tu]: 'di',
  [P.El]: 'diga',
  [P.Nosotros]: 'digamos',
  [P.Vosotros]: 'decid',
  [P.Ellos]: 'digan',
};

/*──────────────────── poder ────────────────────*/
const PODER_PRES = {
  [P.Yo]: 'puedo',
  [P.Tu]: 'puedes',
  [P.El]: 'puede',
  [P.Nosotros]: 'podemos',
  [P.Vosotros]: 'podéis',
  [P.Ellos]: 'pueden',
};
const PODER_INDEF = {
  [P.Yo]: 'pude',
  [P.Tu]: 'pudiste',
  [P.El]: 'pudo',
  [P.Nosotros]: 'pudimos',
  [P.Vosotros]: 'pudisteis',
  [P.Ellos]: 'pudieron',
};
const PODER_IMPERF = {
  [P.Yo]: 'podía',
  [P.Tu]: 'podías',
  [P.El]: 'podía',
  [P.Nosotros]: 'podíamos',
  [P.Vosotros]: 'podíais',
  [P.Ellos]: 'podían',
};
const PODER_FUT = {
  [P.Yo]: 'podré',
  [P.Tu]: 'podrás',
  [P.El]: 'podrá',
  [P.Nosotros]: 'podremos',
  [P.Vosotros]: 'podréis',
  [P.Ellos]: 'podrán',
};
const PODER_COND = {
  [P.Yo]: 'podría',
  [P.Tu]: 'podrías',
  [P.El]: 'podría',
  [P.Nosotros]: 'podríamos',
  [P.Vosotros]: 'podríais',
  [P.Ellos]: 'podrían',
};
const PODER_SUBJ = {
  [P.Yo]: 'pueda',
  [P.Tu]: 'puedas',
  [P.El]: 'pueda',
  [P.Nosotros]: 'podamos',
  [P.Vosotros]: 'podáis',
  [P.Ellos]: 'puedan',
};
const PODER_SUBJ_RA = {
  [P.Yo]: 'pudiera',
  [P.Tu]: 'pudieras',
  [P.El]: 'pudiera',
  [P.Nosotros]: 'pudiéramos',
  [P.Vosotros]: 'pudierais',
  [P.Ellos]: 'pudieran',
};
const PODER_IMP: Partial<Record<Person, string>> = {
  [P.Tu]: 'puede',
  [P.El]: 'pueda',
  [P.Nosotros]: 'podamos',
  [P.Vosotros]: 'poded',
  [P.Ellos]: 'puedan',
};

/*──────────────────── querer ────────────────────*/
const QUERER_PRES = {
  [P.Yo]: 'quiero',
  [P.Tu]: 'quieres',
  [P.El]: 'quiere',
  [P.Nosotros]: 'queremos',
  [P.Vosotros]: 'queréis',
  [P.Ellos]: 'quieren',
};
const QUERER_INDEF = {
  [P.Yo]: 'quise',
  [P.Tu]: 'quisiste',
  [P.El]: 'quiso',
  [P.Nosotros]: 'quisimos',
  [P.Vosotros]: 'quisisteis',
  [P.Ellos]: 'quisieron',
};
const QUERER_IMPERF = {
  [P.Yo]: 'quería',
  [P.Tu]: 'querías',
  [P.El]: 'quería',
  [P.Nosotros]: 'queríamos',
  [P.Vosotros]: 'queríais',
  [P.Ellos]: 'querían',
};
const QUERER_FUT = {
  [P.Yo]: 'querré',
  [P.Tu]: 'querrás',
  [P.El]: 'querrá',
  [P.Nosotros]: 'querremos',
  [P.Vosotros]: 'querréis',
  [P.Ellos]: 'querrán',
};
const QUERER_COND = {
  [P.Yo]: 'querría',
  [P.Tu]: 'querrías',
  [P.El]: 'querría',
  [P.Nosotros]: 'querríamos',
  [P.Vosotros]: 'querríais',
  [P.Ellos]: 'querrían',
};
const QUERER_SUBJ = {
  [P.Yo]: 'quiera',
  [P.Tu]: 'quieras',
  [P.El]: 'quiera',
  [P.Nosotros]: 'queramos',
  [P.Vosotros]: 'queráis',
  [P.Ellos]: 'quieran',
};
const QUERER_SUBJ_RA = {
  [P.Yo]: 'quisiera',
  [P.Tu]: 'quisieras',
  [P.El]: 'quisiera',
  [P.Nosotros]: 'quisiéramos',
  [P.Vosotros]: 'quisierais',
  [P.Ellos]: 'quisieran',
};
const QUERER_IMP: Partial<Record<Person, string>> = {
  [P.Tu]: 'quiere',
  [P.El]: 'quiera',
  [P.Nosotros]: 'queramos',
  [P.Vosotros]: 'quered',
  [P.Ellos]: 'quieran',
};

/*──────────────────── saber ────────────────────*/
const SABER_PRES = {
  [P.Yo]: 'sé',
  [P.Tu]: 'sabes',
  [P.El]: 'sabe',
  [P.Nosotros]: 'sabemos',
  [P.Vosotros]: 'sabéis',
  [P.Ellos]: 'saben',
};
const SABER_INDEF = {
  [P.Yo]: 'supe',
  [P.Tu]: 'supiste',
  [P.El]: 'supo',
  [P.Nosotros]: 'supimos',
  [P.Vosotros]: 'supisteis',
  [P.Ellos]: 'supieron',
};
const SABER_IMPERF = {
  [P.Yo]: 'sabía',
  [P.Tu]: 'sabías',
  [P.El]: 'sabía',
  [P.Nosotros]: 'sabíamos',
  [P.Vosotros]: 'sabíais',
  [P.Ellos]: 'sabían',
};
const SABER_FUT = {
  [P.Yo]: 'sabré',
  [P.Tu]: 'sabrás',
  [P.El]: 'sabrá',
  [P.Nosotros]: 'sabremos',
  [P.Vosotros]: 'sabréis',
  [P.Ellos]: 'sabrán',
};
const SABER_COND = {
  [P.Yo]: 'sabría',
  [P.Tu]: 'sabrías',
  [P.El]: 'sabría',
  [P.Nosotros]: 'sabríamos',
  [P.Vosotros]: 'sabríais',
  [P.Ellos]: 'sabrían',
};
const SABER_SUBJ = {
  [P.Yo]: 'sepa',
  [P.Tu]: 'sepas',
  [P.El]: 'sepa',
  [P.Nosotros]: 'sepamos',
  [P.Vosotros]: 'sepáis',
  [P.Ellos]: 'sepan',
};
const SABER_SUBJ_RA = {
  [P.Yo]: 'supiera',
  [P.Tu]: 'supieras',
  [P.El]: 'supiera',
  [P.Nosotros]: 'supiéramos',
  [P.Vosotros]: 'supierais',
  [P.Ellos]: 'supieran',
};
const SABER_IMP: Partial<Record<Person, string>> = {
  [P.Tu]: 'sabe',
  [P.El]: 'sepa',
  [P.Nosotros]: 'sepamos',
  [P.Vosotros]: 'sabed',
  [P.Ellos]: 'sepan',
};

/*──────────────────── poner ────────────────────*/
const PONER_PRES = {
  [P.Yo]: 'pongo',
  [P.Tu]: 'pones',
  [P.El]: 'pone',
  [P.Nosotros]: 'ponemos',
  [P.Vosotros]: 'ponéis',
  [P.Ellos]: 'ponen',
};
const PONER_INDEF = {
  [P.Yo]: 'puse',
  [P.Tu]: 'pusiste',
  [P.El]: 'puso',
  [P.Nosotros]: 'pusimos',
  [P.Vosotros]: 'pusisteis',
  [P.Ellos]: 'pusieron',
};
const PONER_IMPERF = {
  [P.Yo]: 'ponía',
  [P.Tu]: 'ponías',
  [P.El]: 'ponía',
  [P.Nosotros]: 'poníamos',
  [P.Vosotros]: 'poníais',
  [P.Ellos]: 'ponían',
};
const PONER_FUT = {
  [P.Yo]: 'pondré',
  [P.Tu]: 'pondrás',
  [P.El]: 'pondrá',
  [P.Nosotros]: 'pondremos',
  [P.Vosotros]: 'pondréis',
  [P.Ellos]: 'pondrán',
};
const PONER_COND = {
  [P.Yo]: 'pondría',
  [P.Tu]: 'pondrías',
  [P.El]: 'pondría',
  [P.Nosotros]: 'pondríamos',
  [P.Vosotros]: 'pondríais',
  [P.Ellos]: 'pondrían',
};
const PONER_SUBJ = {
  [P.Yo]: 'ponga',
  [P.Tu]: 'pongas',
  [P.El]: 'ponga',
  [P.Nosotros]: 'pongamos',
  [P.Vosotros]: 'pongáis',
  [P.Ellos]: 'pongan',
};
const PONER_SUBJ_RA = {
  [P.Yo]: 'pusiera',
  [P.Tu]: 'pusieras',
  [P.El]: 'pusiera',
  [P.Nosotros]: 'pusiéramos',
  [P.Vosotros]: 'pusierais',
  [P.Ellos]: 'pusieran',
};
const PONER_IMP: Partial<Record<Person, string>> = {
  [P.Tu]: 'pon',
  [P.El]: 'ponga',
  [P.Nosotros]: 'pongamos',
  [P.Vosotros]: 'poned',
  [P.Ellos]: 'pongan',
};

/*──────────────────── salir ────────────────────*/
const SALIR_PRES = {
  [P.Yo]: 'salgo',
  [P.Tu]: 'sales',
  [P.El]: 'sale',
  [P.Nosotros]: 'salimos',
  [P.Vosotros]: 'salís',
  [P.Ellos]: 'salen',
};
const SALIR_INDEF = {
  [P.Yo]: 'salí',
  [P.Tu]: 'saliste',
  [P.El]: 'salió',
  [P.Nosotros]: 'salimos',
  [P.Vosotros]: 'salisteis',
  [P.Ellos]: 'salieron',
};
const SALIR_IMPERF = {
  [P.Yo]: 'salía',
  [P.Tu]: 'salías',
  [P.El]: 'salía',
  [P.Nosotros]: 'salíamos',
  [P.Vosotros]: 'salíais',
  [P.Ellos]: 'salían',
};
const SALIR_FUT = {
  [P.Yo]: 'saldré',
  [P.Tu]: 'saldrás',
  [P.El]: 'saldrá',
  [P.Nosotros]: 'saldremos',
  [P.Vosotros]: 'saldréis',
  [P.Ellos]: 'saldrán',
};
const SALIR_COND = {
  [P.Yo]: 'saldría',
  [P.Tu]: 'saldrías',
  [P.El]: 'saldría',
  [P.Nosotros]: 'saldríamos',
  [P.Vosotros]: 'saldríais',
  [P.Ellos]: 'saldrían',
};
const SALIR_SUBJ = {
  [P.Yo]: 'salga',
  [P.Tu]: 'salgas',
  [P.El]: 'salga',
  [P.Nosotros]: 'salgamos',
  [P.Vosotros]: 'salgáis',
  [P.Ellos]: 'salgan',
};
const SALIR_SUBJ_RA = {
  [P.Yo]: 'saliera',
  [P.Tu]: 'salieras',
  [P.El]: 'saliera',
  [P.Nosotros]: 'saliéramos',
  [P.Vosotros]: 'salierais',
  [P.Ellos]: 'salieran',
};
const SALIR_IMP: Partial<Record<Person, string>> = {
  [P.Tu]: 'sal',
  [P.El]: 'salga',
  [P.Nosotros]: 'salgamos',
  [P.Vosotros]: 'salid',
  [P.Ellos]: 'salgan',
};

/*──────────────────── traer ────────────────────*/
const TRAER_PRES = {
  [P.Yo]: 'traigo',
  [P.Tu]: 'traes',
  [P.El]: 'trae',
  [P.Nosotros]: 'traemos',
  [P.Vosotros]: 'traéis',
  [P.Ellos]: 'traen',
};
const TRAER_INDEF = {
  [P.Yo]: 'traje',
  [P.Tu]: 'trajiste',
  [P.El]: 'trajo',
  [P.Nosotros]: 'trajimos',
  [P.Vosotros]: 'trajisteis',
  [P.Ellos]: 'trajeron',
};
const TRAER_IMPERF = {
  [P.Yo]: 'traía',
  [P.Tu]: 'traías',
  [P.El]: 'traía',
  [P.Nosotros]: 'traíamos',
  [P.Vosotros]: 'traíais',
  [P.Ellos]: 'traían',
};
const TRAER_FUT = {
  [P.Yo]: 'traeré',
  [P.Tu]: 'traerás',
  [P.El]: 'traerá',
  [P.Nosotros]: 'traeremos',
  [P.Vosotros]: 'traeréis',
  [P.Ellos]: 'traerán',
};
const TRAER_COND = {
  [P.Yo]: 'traería',
  [P.Tu]: 'traerías',
  [P.El]: 'traería',
  [P.Nosotros]: 'traeríamos',
  [P.Vosotros]: 'traeríais',
  [P.Ellos]: 'traerían',
};
const TRAER_SUBJ = {
  [P.Yo]: 'traiga',
  [P.Tu]: 'traigas',
  [P.El]: 'traiga',
  [P.Nosotros]: 'traigamos',
  [P.Vosotros]: 'traigáis',
  [P.Ellos]: 'traigan',
};
const TRAER_SUBJ_RA = {
  [P.Yo]: 'trajera',
  [P.Tu]: 'trajieras',
  [P.El]: 'trajera',
  [P.Nosotros]: 'trajéramos',
  [P.Vosotros]: 'trajerais',
  [P.Ellos]: 'trajeran',
};
const TRAER_IMP: Partial<Record<Person, string>> = {
  [P.Tu]: 'trae',
  [P.El]: 'traiga',
  [P.Nosotros]: 'traigamos',
  [P.Vosotros]: 'traed',
  [P.Ellos]: 'traigan',
};

/*──────────────────── ver ────────────────────*/
const VER_PRES = {
  [P.Yo]: 'veo',
  [P.Tu]: 'ves',
  [P.El]: 've',
  [P.Nosotros]: 'vemos',
  [P.Vosotros]: 'veis',
  [P.Ellos]: 'ven',
};
const VER_INDEF = {
  [P.Yo]: 'vi',
  [P.Tu]: 'viste',
  [P.El]: 'vio',
  [P.Nosotros]: 'vimos',
  [P.Vosotros]: 'visteis',
  [P.Ellos]: 'vieron',
};
const VER_IMPERF = {
  [P.Yo]: 'veía',
  [P.Tu]: 'veías',
  [P.El]: 'veía',
  [P.Nosotros]: 'veíamos',
  [P.Vosotros]: 'veíais',
  [P.Ellos]: 'veían',
};
const VER_FUT = {
  [P.Yo]: 'veré',
  [P.Tu]: 'verás',
  [P.El]: 'verá',
  [P.Nosotros]: 'veremos',
  [P.Vosotros]: 'veréis',
  [P.Ellos]: 'verán',
};
const VER_COND = {
  [P.Yo]: 'vería',
  [P.Tu]: 'verías',
  [P.El]: 'vería',
  [P.Nosotros]: 'veríamos',
  [P.Vosotros]: 'veríais',
  [P.Ellos]: 'verían',
};
const VER_SUBJ = {
  [P.Yo]: 'vea',
  [P.Tu]: 'veas',
  [P.El]: 'vea',
  [P.Nosotros]: 'veamos',
  [P.Vosotros]: 'veáis',
  [P.Ellos]: 'vean',
};
const VER_SUBJ_RA = {
  [P.Yo]: 'viera',
  [P.Tu]: 'vieras',
  [P.El]: 'viera',
  [P.Nosotros]: 'viéramos',
  [P.Vosotros]: 'vierais',
  [P.Ellos]: 'vieran',
};
const VER_IMP: Partial<Record<Person, string>> = {
  [P.Tu]: 've',
  [P.El]: 'vea',
  [P.Nosotros]: 'veamos',
  [P.Vosotros]: 'ved',
  [P.Ellos]: 'vean',
};

/*──────────────────── oír ────────────────────*/
const OIR_PRES = {
  [P.Yo]: 'oigo',
  [P.Tu]: 'oyes',
  [P.El]: 'oye',
  [P.Nosotros]: 'oímos',
  [P.Vosotros]: 'oís',
  [P.Ellos]: 'oyen',
};
const OIR_INDEF = {
  [P.Yo]: 'oí',
  [P.Tu]: 'oíste',
  [P.El]: 'oyó',
  [P.Nosotros]: 'oímos',
  [P.Vosotros]: 'oísteis',
  [P.Ellos]: 'oyeron',
};
const OIR_IMPERF = {
  [P.Yo]: 'oía',
  [P.Tu]: 'oías',
  [P.El]: 'oía',
  [P.Nosotros]: 'oíamos',
  [P.Vosotros]: 'oíais',
  [P.Ellos]: 'oían',
};
const OIR_FUT = {
  [P.Yo]: 'oiré',
  [P.Tu]: 'oirás',
  [P.El]: 'oirá',
  [P.Nosotros]: 'oiremos',
  [P.Vosotros]: 'oiréis',
  [P.Ellos]: 'oirán',
};
const OIR_COND = {
  [P.Yo]: 'oiría',
  [P.Tu]: 'oirías',
  [P.El]: 'oiría',
  [P.Nosotros]: 'oiríamos',
  [P.Vosotros]: 'oiríais',
  [P.Ellos]: 'oirían',
};
const OIR_SUBJ = {
  [P.Yo]: 'oiga',
  [P.Tu]: 'oigas',
  [P.El]: 'oiga',
  [P.Nosotros]: 'oigamos',
  [P.Vosotros]: 'oigáis',
  [P.Ellos]: 'oigan',
};
const OIR_SUBJ_RA = {
  [P.Yo]: 'oyera',
  [P.Tu]: 'oyeras',
  [P.El]: 'oyera',
  [P.Nosotros]: 'oyéramos',
  [P.Vosotros]: 'oyerais',
  [P.Ellos]: 'oyeran',
};
const OIR_IMP: Partial<Record<Person, string>> = {
  [P.Tu]: 'oye',
  [P.El]: 'oiga',
  [P.Nosotros]: 'oigamos',
  [P.Vosotros]: 'oíd',
  [P.Ellos]: 'oigan',
};

/*──────────────────── leer ────────────────────*/
const LEER_PRES = {
  [P.Yo]: 'leo',
  [P.Tu]: 'lees',
  [P.El]: 'lee',
  [P.Nosotros]: 'leemos',
  [P.Vosotros]: 'leéis',
  [P.Ellos]: 'leen',
};
const LEER_INDEF = {
  [P.Yo]: 'leí',
  [P.Tu]: 'leíste',
  [P.El]: 'leyó',
  [P.Nosotros]: 'leímos',
  [P.Vosotros]: 'leísteis',
  [P.Ellos]: 'leyeron',
};
const LEER_IMPERF = {
  [P.Yo]: 'leía',
  [P.Tu]: 'leías',
  [P.El]: 'leía',
  [P.Nosotros]: 'leíamos',
  [P.Vosotros]: 'leíais',
  [P.Ellos]: 'leían',
};
const LEER_FUT = {
  [P.Yo]: 'leeré',
  [P.Tu]: 'leerás',
  [P.El]: 'leerá',
  [P.Nosotros]: 'learemos',
  [P.Vosotros]: 'leeréis',
  [P.Ellos]: 'leerán',
};
const LEER_COND = {
  [P.Yo]: 'leería',
  [P.Tu]: 'leerías',
  [P.El]: 'leería',
  [P.Nosotros]: 'leeríamos',
  [P.Vosotros]: 'leeríais',
  [P.Ellos]: 'leerían',
};
const LEER_SUBJ = {
  [P.Yo]: 'lea',
  [P.Tu]: 'leas',
  [P.El]: 'lea',
  [P.Nosotros]: 'leamos',
  [P.Vosotros]: 'leáis',
  [P.Ellos]: 'lean',
};
const LEER_SUBJ_RA = {
  [P.Yo]: 'leyera',
  [P.Tu]: 'leyeras',
  [P.El]: 'leyera',
  [P.Nosotros]: 'leyéramos',
  [P.Vosotros]: 'leyerais',
  [P.Ellos]: 'leyeran',
};
const LEER_IMP: Partial<Record<Person, string>> = {
  [P.Tu]: 'lee',
  [P.El]: 'lea',
  [P.Nosotros]: 'leamos',
  [P.Vosotros]: 'leed',
  [P.Ellos]: 'lean',
};

/*──────────────────── dar ────────────────────*/
const DAR_PRES = {
  [P.Yo]: 'doy',
  [P.Tu]: 'das',
  [P.El]: 'da',
  [P.Nosotros]: 'damos',
  [P.Vosotros]: 'dais',
  [P.Ellos]: 'dan',
};
const DAR_INDEF = {
  [P.Yo]: 'di',
  [P.Tu]: 'diste',
  [P.El]: 'dio',
  [P.Nosotros]: 'dimos',
  [P.Vosotros]: 'disteis',
  [P.Ellos]: 'dieron',
};
const DAR_SUBJ = {
  [P.Yo]: 'dé',
  [P.Tu]: 'des',
  [P.El]: 'dé',
  [P.Nosotros]: 'demos',
  [P.Vosotros]: 'deis',
  [P.Ellos]: 'den',
};
const DAR_SUBJ_RA = {
  [P.Yo]: 'diera',
  [P.Tu]: 'dieras',
  [P.El]: 'diera',
  [P.Nosotros]: 'diéramos',
  [P.Vosotros]: 'dierais',
  [P.Ellos]: 'dieran',
};
const DAR_FUT = {
  [P.Yo]: 'daré',
  [P.Tu]: 'darás',
  [P.El]: 'dará',
  [P.Nosotros]: 'daremos',
  [P.Vosotros]: 'daréis',
  [P.Ellos]: 'darán',
};
const DAR_COND = {
  [P.Yo]: 'daría',
  [P.Tu]: 'darías',
  [P.El]: 'daría',
  [P.Nosotros]: 'daríamos',
  [P.Vosotros]: 'daríais',
  [P.Ellos]: 'darían',
};
const DAR_IMP: Partial<Record<Person, string>> = {
  [P.Tu]: 'da',
  [P.El]: 'dé',
  [P.Nosotros]: 'demos',
  [P.Vosotros]: 'dad',
  [P.Ellos]: 'den',
};

/*──────────────────── caber ────────────────────*/
const CABER_PRES = {
  [P.Yo]: 'quepo',
  [P.Tu]: 'cabes',
  [P.El]: 'cabe',
  [P.Nosotros]: 'cabemos',
  [P.Vosotros]: 'cabéis',
  [P.Ellos]: 'caben',
};
const CABER_INDEF = {
  [P.Yo]: 'cupe',
  [P.Tu]: 'cupiste',
  [P.El]: 'cupo',
  [P.Nosotros]: 'cupimos',
  [P.Vosotros]: 'cupisteis',
  [P.Ellos]: 'cupieron',
};
const CABER_FUT = {
  [P.Yo]: 'cabré',
  [P.Tu]: 'cabrás',
  [P.El]: 'cabrá',
  [P.Nosotros]: 'cabremos',
  [P.Vosotros]: 'cabréis',
  [P.Ellos]: 'cabrán',
};
const CABER_COND = {
  [P.Yo]: 'cabría',
  [P.Tu]: 'cabrías',
  [P.El]: 'cabría',
  [P.Nosotros]: 'cabríamos',
  [P.Vosotros]: 'cabríais',
  [P.Ellos]: 'cabrían',
};
const CABER_SUBJ = {
  [P.Yo]: 'quepa',
  [P.Tu]: 'quepas',
  [P.El]: 'quepa',
  [P.Nosotros]: 'quepamos',
  [P.Vosotros]: 'quepáis',
  [P.Ellos]: 'quepan',
};
const CABER_SUBJ_RA = {
  [P.Yo]: 'cupiera',
  [P.Tu]: 'cupieras',
  [P.El]: 'cupiera',
  [P.Nosotros]: 'cupiéramos',
  [P.Vosotros]: 'cupierais',
  [P.Ellos]: 'cupieran',
};
const CABER_IMP: Partial<Record<Person, string>> = {
  [P.Tu]: 'cabe',
  [P.El]: 'quepa',
  [P.Nosotros]: 'quepamos',
  [P.Vosotros]: 'cabed',
  [P.Ellos]: 'quepan',
};

/*──────────────────── andar ────────────────────*/
const ANDAR_INDEF = {
  [P.Yo]: 'anduve',
  [P.Tu]: 'anduviste',
  [P.El]: 'anduvo',
  [P.Nosotros]: 'anduvimos',
  [P.Vosotros]: 'anduvisteis',
  [P.Ellos]: 'anduvieron',
};
const ANDAR_SUBJ_RA = {
  [P.Yo]: 'anduviera',
  [P.Tu]: 'anduvieras',
  [P.El]: 'anduviera',
  [P.Nosotros]: 'anduviéramos',
  [P.Vosotros]: 'anduvierais',
  [P.Ellos]: 'anduvieran',
};

const ANDAR_PRES = {
  [P.Yo]: 'ando',
  [P.Tu]: 'andas',
  [P.El]: 'anda',
  [P.Nosotros]: 'andamos',
  [P.Vosotros]: 'andáis',
  [P.Ellos]: 'andan',
};
const ANDAR_SUBJ = {
  [P.Yo]: 'ande',
  [P.Tu]: 'andes',
  [P.El]: 'ande',
  [P.Nosotros]: 'andemos',
  [P.Vosotros]: 'andéis',
  [P.Ellos]: 'anden',
};
const ANDAR_FUT = {
  [P.Yo]: 'andaré',
  [P.Tu]: 'andarás',
  [P.El]: 'andará',
  [P.Nosotros]: 'andaremos',
  [P.Vosotros]: 'andaréis',
  [P.Ellos]: 'andarán',
};
const ANDAR_COND = {
  [P.Yo]: 'andaría',
  [P.Tu]: 'andarías',
  [P.El]: 'andaría',
  [P.Nosotros]: 'andaríamos',
  [P.Vosotros]: 'andaríais',
  [P.Ellos]: 'andarían',
};
/*──────────────────── oler ────────────────────*/
const OLER_PRES = {
  [P.Yo]: 'huelo',
  [P.Tu]: 'hueles',
  [P.El]: 'huele',
  [P.Nosotros]: 'olemos',
  [P.Vosotros]: 'oléis',
  [P.Ellos]: 'huelen',
};
const OLER_SUBJ = {
  [P.Yo]: 'huela',
  [P.Tu]: 'huelas',
  [P.El]: 'huela',
  [P.Nosotros]: 'olamos',
  [P.Vosotros]: 'oláis',
  [P.Ellos]: 'huelan',
};
const OLER_IMP: Partial<Record<Person, string>> = {
  [P.Tu]: 'huele',
  [P.El]: 'huela',
  [P.Nosotros]: 'olamos',
  [P.Vosotros]: 'oled',
  [P.Ellos]: 'huelan',
};

/*──────────────────── errar ────────────────────*/
const ERRAR_PRES = {
  [P.Yo]: 'yerro',
  [P.Tu]: 'yerras',
  [P.El]: 'yerra',
  [P.Nosotros]: 'erramos',
  [P.Vosotros]: 'erráis',
  [P.Ellos]: 'yerran',
};
const ERRAR_SUBJ = {
  [P.Yo]: 'yerre',
  [P.Tu]: 'yerres',
  [P.El]: 'yerre',
  [P.Nosotros]: 'erremos',
  [P.Vosotros]: 'erréis',
  [P.Ellos]: 'yerren',
};
const ERRAR_IMP: Partial<Record<Person, string>> = {
  [P.Tu]: 'yerra',
  [P.El]: 'yerre',
  [P.Nosotros]: 'erremos',
  [P.Vosotros]: 'errad',
  [P.Ellos]: 'yerren',
};

/*──────────────────── reír ────────────────────*/
const REIR_PRES = {
  [P.Yo]: 'río',
  [P.Tu]: 'ríes',
  [P.El]: 'ríe',
  [P.Nosotros]: 'reímos',
  [P.Vosotros]: 'reís',
  [P.Ellos]: 'ríen',
};
const REIR_INDEF = {
  [P.Yo]: 'reí',
  [P.Tu]: 'reíste',
  [P.El]: 'rió',
  [P.Nosotros]: 'reímos',
  [P.Vosotros]: 'reísteis',
  [P.Ellos]: 'rieron',
};
const REIR_SUBJ = {
  [P.Yo]: 'ría',
  [P.Tu]: 'rías',
  [P.El]: 'ría',
  [P.Nosotros]: 'riamos',
  [P.Vosotros]: 'riáis',
  [P.Ellos]: 'rían',
};
const REIR_SUBJ_RA = {
  [P.Yo]: 'riera',
  [P.Tu]: 'rieras',
  [P.El]: 'riera',
  [P.Nosotros]: 'riéramos',
  [P.Vosotros]: 'rierais',
  [P.Ellos]: 'rieran',
};
const REIR_IMP: Partial<Record<Person, string>> = {
  [P.Tu]: 'ríe',
  [P.El]: 'ría',
  [P.Nosotros]: 'riamos',
  [P.Vosotros]: 'reíd',
  [P.Ellos]: 'rían',
};

/*──────────────────── Tabellen ────────────────────*/
const TABLES: Record<string, Partial<Record<string, Partial<Record<Person, string>>>>> = {
  ser: {
    indicativo_presente: SER_PRES,
    indicativo_preterito_indefinido: SER_INDEF,
    indicativo_preterito_imperfecto: SER_IMPERF,
    indicativo_futuro_simple: SER_FUT,
    indicativo_condicional_simple: SER_COND,
    subjuntivo_presente: SER_SUBJ,
    subjuntivo_preterito_imperfecto_ra: SER_SUBJ_RA,
    subjuntivo_preterito_imperfecto_se: SER_SUBJ_SE,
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
    subjuntivo_preterito_imperfecto_se: ESTAR_SUBJ_SE,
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
    subjuntivo_preterito_imperfecto_se: IR_SUBJ_SE,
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
    subjuntivo_preterito_imperfecto_se: HABER_SUBJ_SE,
  },
  hacer: {
    indicativo_presente: HACER_PRES,
    indicativo_preterito_indefinido: HACER_INDEF,
    indicativo_preterito_imperfecto: HACER_IMPERF,
    indicativo_futuro_simple: HACER_FUT,
    indicativo_condicional_simple: HACER_COND,
    subjuntivo_presente: HACER_SUBJ,
    subjuntivo_preterito_imperfecto_ra: HACER_SUBJ_RA,
    imperativo_afirmativo: HACER_IMP,
  },
  decir: {
    indicativo_presente: DECIR_PRES,
    indicativo_preterito_indefinido: DECIR_INDEF,
    indicativo_preterito_imperfecto: DECIR_IMPERF,
    indicativo_futuro_simple: DECIR_FUT,
    indicativo_condicional_simple: DECIR_COND,
    subjuntivo_presente: DECIR_SUBJ,
    subjuntivo_preterito_imperfecto_ra: DECIR_SUBJ_RA,
    imperativo_afirmativo: DECIR_IMP,
  },
  poder: {
    indicativo_presente: PODER_PRES,
    indicativo_preterito_indefinido: PODER_INDEF,
    indicativo_preterito_imperfecto: PODER_IMPERF,
    indicativo_futuro_simple: PODER_FUT,
    indicativo_condicional_simple: PODER_COND,
    subjuntivo_presente: PODER_SUBJ,
    subjuntivo_preterito_imperfecto_ra: PODER_SUBJ_RA,
    imperativo_afirmativo: PODER_IMP,
  },
  querer: {
    indicativo_presente: QUERER_PRES,
    indicativo_preterito_indefinido: QUERER_INDEF,
    indicativo_preterito_imperfecto: QUERER_IMPERF,
    indicativo_futuro_simple: QUERER_FUT,
    indicativo_condicional_simple: QUERER_COND,
    subjuntivo_presente: QUERER_SUBJ,
    subjuntivo_preterito_imperfecto_ra: QUERER_SUBJ_RA,
    imperativo_afirmativo: QUERER_IMP,
  },
  saber: {
    indicativo_presente: SABER_PRES,
    indicativo_preterito_indefinido: SABER_INDEF,
    indicativo_preterito_imperfecto: SABER_IMPERF,
    indicativo_futuro_simple: SABER_FUT,
    indicativo_condicional_simple: SABER_COND,
    subjuntivo_presente: SABER_SUBJ,
    subjuntivo_preterito_imperfecto_ra: SABER_SUBJ_RA,
    imperativo_afirmativo: SABER_IMP,
  },
  poner: {
    indicativo_presente: PONER_PRES,
    indicativo_preterito_indefinido: PONER_INDEF,
    indicativo_preterito_imperfecto: PONER_IMPERF,
    indicativo_futuro_simple: PONER_FUT,
    indicativo_condicional_simple: PONER_COND,
    subjuntivo_presente: PONER_SUBJ,
    subjuntivo_preterito_imperfecto_ra: PONER_SUBJ_RA,
    imperativo_afirmativo: PONER_IMP,
  },
  salir: {
    indicativo_presente: SALIR_PRES,
    indicativo_preterito_indefinido: SALIR_INDEF,
    indicativo_preterito_imperfecto: SALIR_IMPERF,
    indicativo_futuro_simple: SALIR_FUT,
    indicativo_condicional_simple: SALIR_COND,
    subjuntivo_presente: SALIR_SUBJ,
    subjuntivo_preterito_imperfecto_ra: SALIR_SUBJ_RA,
    imperativo_afirmativo: SALIR_IMP,
  },
  traer: {
    indicativo_presente: TRAER_PRES,
    indicativo_preterito_indefinido: TRAER_INDEF,
    indicativo_preterito_imperfecto: TRAER_IMPERF,
    indicativo_futuro_simple: TRAER_FUT,
    indicativo_condicional_simple: TRAER_COND,
    subjuntivo_presente: TRAER_SUBJ,
    subjuntivo_preterito_imperfecto_ra: TRAER_SUBJ_RA,
    imperativo_afirmativo: TRAER_IMP,
  },
  ver: {
    indicativo_presente: VER_PRES,
    indicativo_preterito_indefinido: VER_INDEF,
    indicativo_preterito_imperfecto: VER_IMPERF,
    indicativo_futuro_simple: VER_FUT,
    indicativo_condicional_simple: VER_COND,
    subjuntivo_presente: VER_SUBJ,
    subjuntivo_preterito_imperfecto_ra: VER_SUBJ_RA,
    imperativo_afirmativo: VER_IMP,
  },
  oír: {
    indicativo_presente: OIR_PRES,
    indicativo_preterito_indefinido: OIR_INDEF,
    indicativo_preterito_imperfecto: OIR_IMPERF,
    indicativo_futuro_simple: OIR_FUT,
    indicativo_condicional_simple: OIR_COND,
    subjuntivo_presente: OIR_SUBJ,
    subjuntivo_preterito_imperfecto_ra: OIR_SUBJ_RA,
    imperativo_afirmativo: OIR_IMP,
  },
  leer: {
    indicativo_presente: LEER_PRES,
    indicativo_preterito_indefinido: LEER_INDEF,
    indicativo_preterito_imperfecto: LEER_IMPERF,
    indicativo_futuro_simple: LEER_FUT,
    indicativo_condicional_simple: LEER_COND,
    subjuntivo_presente: LEER_SUBJ,
    subjuntivo_preterito_imperfecto_ra: LEER_SUBJ_RA,
    imperativo_afirmativo: LEER_IMP,
  },
  dar: {
    indicativo_presente: DAR_PRES,
    indicativo_preterito_indefinido: DAR_INDEF,
    indicativo_futuro_simple: DAR_FUT,
    indicativo_condicional_simple: DAR_COND,
    subjuntivo_presente: DAR_SUBJ,
    subjuntivo_preterito_imperfecto_ra: DAR_SUBJ_RA,
    imperativo_afirmativo: DAR_IMP,
  },
  caber: {
    indicativo_presente: CABER_PRES,
    indicativo_preterito_indefinido: CABER_INDEF,
    indicativo_futuro_simple: CABER_FUT,
    indicativo_condicional_simple: CABER_COND,
    subjuntivo_presente: CABER_SUBJ,
    subjuntivo_preterito_imperfecto_ra: CABER_SUBJ_RA,
    imperativo_afirmativo: CABER_IMP,
  },
  andar: {
    indicativo_presente: ANDAR_PRES,
    indicativo_preterito_indefinido: ANDAR_INDEF,
    indicativo_futuro_simple: ANDAR_FUT,
    indicativo_condicional_simple: ANDAR_COND,
    subjuntivo_presente: ANDAR_SUBJ,
    subjuntivo_preterito_imperfecto_ra: ANDAR_SUBJ_RA,
  },
  oler: {
    indicativo_presente: OLER_PRES,
    subjuntivo_presente: OLER_SUBJ,
    imperativo_afirmativo: OLER_IMP,
  },
  errar: {
    indicativo_presente: ERRAR_PRES,
    subjuntivo_presente: ERRAR_SUBJ,
    imperativo_afirmativo: ERRAR_IMP,
  },
  reír: {
    indicativo_presente: REIR_PRES,
    indicativo_preterito_indefinido: REIR_INDEF,
    subjuntivo_presente: REIR_SUBJ,
    subjuntivo_preterito_imperfecto_ra: REIR_SUBJ_RA,
    imperativo_afirmativo: REIR_IMP,
  },
};

const EXPLANATIONS: Record<string, string> = {
  ser: 'ser is volledig onregelmatig — leer de vormen uit je hoofd.',
  estar: 'estar is volledig onregelmatig — leer de vormen uit je hoofd.',
  ir: 'ir is volledig onregelmatig — leer de vormen uit je hoofd.',
  haber:
    'haber is volledig onregelmatig (hulpwerkwoord voor perfecto-tijden). De onpersoonlijke 3e persoon hay betekent "er is/er zijn" (Hay libros); hay que + infinitief betekent "men moet …" (Hay que estudiar).',
  hacer: 'hacer is volledig onregelmatig (hago, hice, hecho).',
  decir: 'decir is volledig onregelmatig (digo, dije, dicho).',
  poder: 'poder is volledig onregelmatig (puedo, pude, podido).',
  querer: 'querer is volledig onregelmatig (quiero, quise, querido).',
  saber: 'saber is volledig onregelmatig (sé, supe, sabido).',
  poner: 'poner is volledig onregelmatig (pongo, puse, puesto).',
  salir: 'salir is volledig onregelmatig (salgo, salí, salido).',
  traer: 'traer is volledig onregelmatig (traigo, traje, traído).',
  ver: 'ver is volledig onregelmatig (veo, vi, visto).',
  oír: 'oír is volledig onregelmatig (oigo, oí, oído).',
  leer: 'leer is volledig onregelmatig (leo, leí, leído).',
  dar: 'dar is volledig onregelmatig (doy, di, dado).',
  caber: 'caber is volledig onregelmatig (quepo, cupe, cabido).',
  andar: 'andar is onregelmatig in de pretérito (anduve, anduviste, anduvo).',
  oler: 'oler is onregelmatig (huelo, hueles, huele) — de o→ue verandert in hue-.',
  errar: 'errar is onregelmatig (yerro, yerras, yerra) — de e→ie wordt ye-.',
  reír: 'reír is volledig onregelmatig (río, reí, rió, reído).',
};

/** Onregelmatige participia die niet uit de stam + ado/ido komen. */
const PARTICIPLES: Record<string, string> = {
  ser: 'sido',
  ir: 'ido',
  estar: 'estado',
  haber: 'habido',
  hacer: 'hecho',
  decir: 'dicho',
  poder: 'podido',
  querer: 'querido',
  saber: 'sabido',
  poner: 'puesto',
  salir: 'salido',
  traer: 'traído',
  ver: 'visto',
  oír: 'oído',
  leer: 'leído',
  // Reguliere werkwoorden met onregelmatig participio
  abrir: 'abierto',
  cubrir: 'cubierto',
  descubrir: 'descubierto',
  escribir: 'escrito',
  freír: 'frito',
  imprimir: 'impreso',
  morir: 'muerto',
  resolver: 'resuelto',
  romper: 'roto',
  volver: 'vuelto',
  // Samengestelde participia (prefix + onregelmatig participio)
  deshacer: 'deshecho',
  rehacer: 'rehecho',
  componer: 'compuesto',
  descomponer: 'descompuesto',
  proponer: 'propuesto',
  suponer: 'supuesto',
  oponer: 'opuesto',
  // Afgeleiden van decir (onregelmatig participio)
  maldecir: 'maldito',
  bendecir: 'bendito',
  predecir: 'predicho',
  contradecir: 'contradicho',
  // Afgeleiden van hacer
  satisfacer: 'satisfecho',
  // Afgeleiden van cubrir/descubrir
  encubrir: 'encubierto',
  // Afgeleiden van romper
  corromper: 'corrupto',
  // Afgeleiden van volver
  devolver: 'devuelto',
  envolver: 'envuelto',
  revolver: 'revuelto',
  // Afgeleiden van poner
  disponer: 'dispuesto',
  exponer: 'expuesto',
  imponer: 'impuesto',
  // Vowel+er/-ir werkwoorden: klemtoon-teken op de i
  caer: 'caído',
  creer: 'creído',
  poseer: 'poseído',
  proveer: 'proveído',
  sobreseer: 'sobreseído',
  // -uir werkwoorden (geen accent op de u)
  huir: 'huido',
  construir: 'construido',
  // reír-familie (freír → frito staat hierboven)
  reír: 'reído',
  sonreír: 'sonreído',
  // afgeleiden van ver
  prever: 'previsto',
};

/**
 * Afgeleide werkwoorden die de vervoeging van een basiswerkwoord volgen.
 * De vorm wordt gevormd door het prefix vóór de tabelvorm van het
 * basiswerkwoord te plaatsen (suponer → su + puse = supuse).
 */
const DERIVATIVES: Record<string, string> = {
  // hacer
  deshacer: 'hacer',
  rehacer: 'hacer',
  satisfacer: 'hacer',
  // decir (futuro/condicional en imperativo-tú zijn regelmatig → zie lookupIrregular)
  bendecir: 'decir',
  predecir: 'decir',
  contradecir: 'decir',
  maldecir: 'decir',
  // poner
  componer: 'poner',
  descomponer: 'poner',
  disponer: 'poner',
  exponer: 'poner',
  imponer: 'poner',
  oponer: 'poner',
  proponer: 'poner',
  suponer: 'poner',
  // traer
  atraer: 'traer',
  // ver
  prever: 'ver',
  entrever: 'ver',
  // reír
  freír: 'reír',
  sonreír: 'reír',
};

/** Zet de subjuntivo imperfecto op -ra om naar de -se-variant (hiciera → hiciese). */
const RA_TO_SE: [string, string][] = [
  ['iéramos', 'iésemos'],
  ['ierais', 'ieseis'],
  ['ieras', 'ieses'],
  ['ieran', 'iesen'],
  ['iera', 'iese'],
  ['éramos', 'ésemos'],
  ['erais', 'eseis'],
  ['eras', 'eses'],
  ['eran', 'esen'],
  ['era', 'ese'],
  ['áramos', 'ásemos'],
  ['arais', 'aseis'],
  ['aras', 'ases'],
  ['aran', 'asen'],
  ['ara', 'ase'],
];

function seFromRa(form: string): string {
  for (const [from, to] of RA_TO_SE) {
    if (form.endsWith(from)) return form.slice(0, -from.length) + to;
  }
  return form;
}

export function lookupIrregular(
  infinitive: string,
  tenseKey: string,
  person: Person
): { form: string; explanation: string; formalExplanation: string } | null {
  const base = DERIVATIVES[infinitive];
  const key = base ?? infinitive;
  const prefix = base ? infinitive.slice(0, infinitive.length - base.length) : '';
  const table = TABLES[key];
  if (!table) return null;

  // decir-afgeleiden hebben een regelmatige futuro/condicional (bendeciré).
  if (
    prefix &&
    key === 'decir' &&
    (tenseKey === 'indicativo_futuro_simple' || tenseKey === 'indicativo_condicional_simple')
  ) {
    return null;
  }

  let forms = table[tenseKey];
  // De -se-variant ontbreekt voor sommige werkwoorden; leid hem af uit de -ra-tabel.
  if (!forms && tenseKey.endsWith('_se')) {
    const raForms = table[tenseKey.slice(0, -3) + '_ra'];
    if (raForms) {
      const derived: Partial<Record<Person, string>> = {};
      for (const p of ALL_PERSONS) {
        const value = raForms[p];
        if (value !== undefined) derived[p] = seFromRa(value);
      }
      forms = derived;
    }
  }
  if (!forms) return null;

  let form = forms[person];
  if (form === undefined) return null;

  // decir-afgeleiden: imperativo tú is regelmatig (bendice, predice).
  if (prefix && key === 'decir' && tenseKey === 'imperativo_afirmativo' && person === Person.Tu) {
    form = 'dice';
  }

  // poner-afgeleiden: imperativo tú is meerlettergrepig en krijgt een accent
  // (compón, supón), terwijl de basisvorm 'pon' geen accent heeft.
  if (prefix && key === 'poner' && tenseKey === 'imperativo_afirmativo' && person === Person.Tu) {
    form = 'pón';
  }

  // ver-afgeleiden krijgen een accent op alle vormen met een begin-klemtoon:
  // prever → prevés/prevé/prevéis, imperativo prevé, en preví/previó.
  // De ver-tabel zelf heeft die accenten niet (ves/ve/veis, ve, vi/vio).
  if (prefix && key === 'ver') {
    let accented: string | undefined;
    if (tenseKey === 'indicativo_presente') {
      if (person === Person.Tu) accented = 'vés';
      else if (person === Person.El) accented = 'vé';
      else if (person === Person.Vosotros) accented = 'véis';
      else if (person === Person.Ellos) accented = 'vén';
    } else if (tenseKey === 'imperativo_afirmativo') {
      if (person === Person.Tu) accented = 'vé';
    } else if (tenseKey === 'indicativo_preterito_indefinido') {
      if (person === Person.Yo) accented = 'ví';
      else if (person === Person.El) accented = 'vió';
    }
    if (accented !== undefined) form = accented;
  }

  // satisfacer: in de hacer-vormen wordt de begin-h een f (hago → satisfago).
  if (prefix === 'satis' && key === 'hacer' && form.startsWith('h')) {
    form = 'f' + form.slice(1);
  }

  form = prefix + form;

  const explanation = base
    ? `${infinitive} volgt de onregelmatige vervoeging van ${key}.`
    : (EXPLANATIONS[key] ?? `${infinitive} is volledig onregelmatig.`);
  return {
    form,
    explanation,
    formalExplanation: `${explanation} ${TENSE_RULES[tenseKey] ?? ''}`.trim(),
  };
}

export function getIrregularParticiple(infinitive: string): string | null {
  return PARTICIPLES[infinitive] ?? null;
}
