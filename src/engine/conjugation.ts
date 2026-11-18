import { Person, Verb } from '../types';
import { lookupIrregular, getIrregularParticiple } from './irregular';
import { STEM_CHANGE_RULES, TENSE_RULES } from '../formalRules';

export type StemChangeType = 'e_ie' | 'o_ue' | 'e_i' | 'u_ue' | 'o_u' | 'go' | 'zc' | 'gu_g';

interface Endings {
  [person: number]: string;
}

const P = Person;

const PRESENT_ENDINGS: Record<'ar' | 'er' | 'ir', Endings> = {
  ar: {
    [P.Yo]: 'o',
    [P.Tu]: 'as',
    [P.El]: 'a',
    [P.Nosotros]: 'amos',
    [P.Vosotros]: 'áis',
    [P.Ellos]: 'an',
  },
  er: {
    [P.Yo]: 'o',
    [P.Tu]: 'es',
    [P.El]: 'e',
    [P.Nosotros]: 'emos',
    [P.Vosotros]: 'éis',
    [P.Ellos]: 'en',
  },
  ir: {
    [P.Yo]: 'o',
    [P.Tu]: 'es',
    [P.El]: 'e',
    [P.Nosotros]: 'imos',
    [P.Vosotros]: 'ís',
    [P.Ellos]: 'en',
  },
};
const SUBJ_PRES: Record<'ar' | 'er' | 'ir', Endings> = {
  ar: {
    [P.Yo]: 'e',
    [P.Tu]: 'es',
    [P.El]: 'e',
    [P.Nosotros]: 'emos',
    [P.Vosotros]: 'éis',
    [P.Ellos]: 'en',
  },
  er: {
    [P.Yo]: 'a',
    [P.Tu]: 'as',
    [P.El]: 'a',
    [P.Nosotros]: 'amos',
    [P.Vosotros]: 'áis',
    [P.Ellos]: 'an',
  },
  ir: {
    [P.Yo]: 'a',
    [P.Tu]: 'as',
    [P.El]: 'a',
    [P.Nosotros]: 'amos',
    [P.Vosotros]: 'áis',
    [P.Ellos]: 'an',
  },
};
const SUBJ_IMP_RA: Record<'ar' | 'er' | 'ir', Endings> = {
  ar: {
    [P.Yo]: 'ara',
    [P.Tu]: 'aras',
    [P.El]: 'ara',
    [P.Nosotros]: 'áramos',
    [P.Vosotros]: 'arais',
    [P.Ellos]: 'aran',
  },
  er: {
    [P.Yo]: 'iera',
    [P.Tu]: 'ieras',
    [P.El]: 'iera',
    [P.Nosotros]: 'iéramos',
    [P.Vosotros]: 'ierais',
    [P.Ellos]: 'ieran',
  },
  ir: {
    [P.Yo]: 'iera',
    [P.Tu]: 'ieras',
    [P.El]: 'iera',
    [P.Nosotros]: 'iéramos',
    [P.Vosotros]: 'ierais',
    [P.Ellos]: 'ieran',
  },
};
// Subjuntivo imperfecto (-se): alternatieve vorm van -ra
const SUBJ_IMP_SE: Record<'ar' | 'er' | 'ir', Endings> = {
  ar: {
    [P.Yo]: 'ase',
    [P.Tu]: 'ases',
    [P.El]: 'ase',
    [P.Nosotros]: 'ásemos',
    [P.Vosotros]: 'aseis',
    [P.Ellos]: 'asen',
  },
  er: {
    [P.Yo]: 'iese',
    [P.Tu]: 'ieses',
    [P.El]: 'iese',
    [P.Nosotros]: 'iésemos',
    [P.Vosotros]: 'ieseis',
    [P.Ellos]: 'iesen',
  },
  ir: {
    [P.Yo]: 'iese',
    [P.Tu]: 'ieses',
    [P.El]: 'iese',
    [P.Nosotros]: 'iésemos',
    [P.Vosotros]: 'ieseis',
    [P.Ellos]: 'iesen',
  },
};
const IMPERATIVO: Record<'ar' | 'er' | 'ir', Endings> = {
  ar: { [P.Tu]: 'a', [P.El]: 'e', [P.Nosotros]: 'emos', [P.Vosotros]: 'ad', [P.Ellos]: 'en' },
  er: { [P.Tu]: 'e', [P.El]: 'a', [P.Nosotros]: 'amos', [P.Vosotros]: 'ed', [P.Ellos]: 'an' },
  ir: { [P.Tu]: 'e', [P.El]: 'a', [P.Nosotros]: 'amos', [P.Vosotros]: 'id', [P.Ellos]: 'an' },
};
const FUTURO: Endings = {
  [P.Yo]: 'é',
  [P.Tu]: 'ás',
  [P.El]: 'á',
  [P.Nosotros]: 'emos',
  [P.Vosotros]: 'éis',
  [P.Ellos]: 'án',
};
const CONDICIONAL: Endings = {
  [P.Yo]: 'ía',
  [P.Tu]: 'ías',
  [P.El]: 'ía',
  [P.Nosotros]: 'íamos',
  [P.Vosotros]: 'íais',
  [P.Ellos]: 'ían',
};
const INDEF_AR: Endings = {
  [P.Yo]: 'é',
  [P.Tu]: 'aste',
  [P.El]: 'ó',
  [P.Nosotros]: 'amos',
  [P.Vosotros]: 'asteis',
  [P.Ellos]: 'aron',
};
const INDEF_ERIR: Endings = {
  [P.Yo]: 'í',
  [P.Tu]: 'iste',
  [P.El]: 'ió',
  [P.Nosotros]: 'imos',
  [P.Vosotros]: 'isteis',
  [P.Ellos]: 'ieron',
};
const IMPERF_AR: Endings = {
  [P.Yo]: 'aba',
  [P.Tu]: 'abas',
  [P.El]: 'aba',
  [P.Nosotros]: 'ábamos',
  [P.Vosotros]: 'abais',
  [P.Ellos]: 'aban',
};
const IMPERF_ERIR: Endings = {
  [P.Yo]: 'ía',
  [P.Tu]: 'ías',
  [P.El]: 'ía',
  [P.Nosotros]: 'íamos',
  [P.Vosotros]: 'íais',
  [P.Ellos]: 'ían',
};
// Subjuntivo futuro wordt inline afgehandeld (zie conjugate methode).

const ENDINGS_FOR: Record<string, Record<'ar' | 'er' | 'ir', Endings>> = {
  indicativo_presente: PRESENT_ENDINGS,
  indicativo_preterito_indefinido: { ar: INDEF_AR, er: INDEF_ERIR, ir: INDEF_ERIR },
  indicativo_preterito_imperfecto: { ar: IMPERF_AR, er: IMPERF_ERIR, ir: IMPERF_ERIR },
  subjuntivo_presente: SUBJ_PRES,
  subjuntivo_preterito_imperfecto_ra: SUBJ_IMP_RA,
  subjuntivo_preterito_imperfecto_se: SUBJ_IMP_SE,
  imperativo_afirmativo: IMPERATIVO,
};

/** Welke stamverandering hoort bij irregularity_type + tijd. */
function changeFor(
  irr: string | null,
  tenseKey: string,
  verbGroup: number
): StemChangeType | undefined {
  if (!irr) return undefined;
  const isPresentLike =
    tenseKey === 'indicativo_presente' ||
    tenseKey === 'subjuntivo_presente' ||
    tenseKey === 'subjuntivo_preterito_imperfecto_ra' ||
    tenseKey === 'subjuntivo_preterito_imperfecto_se' ||
    tenseKey === 'imperativo_afirmativo' ||
    tenseKey === 'imperativo_negativo';
  const isIndef = tenseKey === 'indicativo_preterito_indefinido';

  // genieksleutel: welk soort stamverandering
  // (gu_g alleen bij echte gu-verben zoals seguir/conseguir — type bevat 'gu'
  //  als onderdeel van 'stem_change_e_i_gu'; 'go' matcht anders ook in 'go_verb'!)
  let base: StemChangeType | undefined;
  if (irr.includes('e_i_gu')) base = 'gu_g';
  else if (irr.includes('e_ie')) base = 'e_ie';
  else if (irr.includes('u_ue')) base = 'u_ue';
  else if (irr.includes('o_ue')) base = 'o_ue';
  else if (irr.includes('e_i')) base = 'e_i';
  else if (irr.includes('zc')) base = 'zc';
  else if (irr.includes('go_verb')) base = 'go';

  if (isIndef) {
    if (verbGroup !== 3 && !(base === 'o_ue' || base === 'e_i')) return undefined;
    // dormir/morir → o→u ; pedir/... → e→i (alleen 3s/3p)
    if (base === 'o_ue') return 'o_u';
    if (base === 'e_i') return 'e_i';
    if (base === 'gu_g') return 'e_i';
    return undefined;
  }
  if (!isPresentLike) return undefined;
  return base;
}

/**
 * Stam voor -guir-werkwoorden (seguir, conseguir, distinguir, ...).
 * De stomme 'u' van 'gu' vervalt vóór a/o; de e→i-verandering (waar aanwezig)
 * treedt op in de personen die de stam veranderen. Geeft null voor andere werkwoorden.
 */
function guirStem(inf: string, tenseKey: string, person: Person): string | null {
  if (!inf.endsWith('guir')) return null;
  const stem = inf.slice(0, -2); // 'segu', 'consegu', 'distingu'
  const eIndex = stem.lastIndexOf('e');
  const switched = eIndex === -1 ? stem : stem.slice(0, eIndex) + 'i' + stem.slice(eIndex + 1);
  const hardG = switched.replace(/gu$/, 'g');

  switch (tenseKey) {
    case 'indicativo_presente':
      if (person === Person.Nosotros || person === Person.Vosotros) return stem;
      return person === Person.Yo ? hardG : switched;
    case 'subjuntivo_presente':
      return hardG;
    case 'imperativo_afirmativo':
      if (person === Person.Vosotros) return stem;
      return person === Person.Tu ? switched : hardG;
    default:
      return null;
  }
}

const KIND_BY_VERB_GROUP: Record<number, 'ar' | 'er' | 'ir'> = { 1: 'ar', 2: 'er', 3: 'ir' };

/** Go-verben die óók een e→ie stamverandering hebben (tener → tienes). */
const GO_WITH_E_IE = new Set([
  'tener',
  'venir',
  'contener',
  'mantener',
  'obtener',
  'detener',
  'convenir',
  'entretener',
  'preterver',
  'prever',
]);

/** Reflexieve pronomen per persoon (lavarse → me lavo, te lavas, ...). */
const REFLEXIVE_PRONOUNS: Record<Person, string> = {
  [Person.Yo]: 'me',
  [Person.Tu]: 'te',
  [Person.El]: 'se',
  [Person.Nosotros]: 'nos',
  [Person.Vosotros]: 'os',
  [Person.Ellos]: 'se',
};

function reflexivePronounFor(person: Person): string {
  return REFLEXIVE_PRONOUNS[person] ?? '';
}

function isReflexive(verb: Verb): boolean {
  return verb.infinitive.endsWith('se');
}

/** Infinitief zonder reflexieve 'se' (lavarse → lavar). */
function bareInfinitive(verb: Verb): string {
  return isReflexive(verb) ? verb.infinitive.slice(0, -2) : verb.infinitive;
}

const ACCENTED_VOWELS: Record<string, string> = {
  a: 'á',
  e: 'é',
  i: 'í',
  o: 'ó',
  u: 'ú',
};

/** Zet een accent op de klinker op de gegeven positie (indien aanwezig). */
function accentAt(word: string, index: number): string {
  const ch = word[index]?.toLowerCase();
  if (!ch || !ACCENTED_VOWELS[ch]) return word;
  return word.slice(0, index) + ACCENTED_VOWELS[ch] + word.slice(index + 1);
}

/** Accentueer de laatste klinker van de stam (lavemo → lavémo). */
function accentLastStemVowel(stem: string): string {
  for (let i = stem.length - 1; i >= 0; i--) {
    if (ACCENTED_VOWELS[stem[i].toLowerCase()]) return accentAt(stem, i);
  }
  return stem;
}

/** Accentueer de eerste klinker (habla → hábla, come → cóme). */
function accentFirstVowel(word: string): string {
  const index = word.search(/[aeiouáéíóú]/i);
  return index === -1 ? word : accentAt(word, index);
}

/** Reflexief gerundium: lavando → lavándose, comiendo → comiéndose. */
function reflexiveGerundio(gerundio: string): string {
  return accentAt(gerundio, Math.max(0, gerundio.length - 4)) + 'se';
}

/** Alleen meerlettergrepige vormen hebben een accent nodig bij een enclitisch pronomen. */
function accentForEnclitic(form: string): string {
  const vowels = form.match(/[aeiouáéíóú]/gi)?.length ?? 0;
  return vowels > 1 ? accentFirstVowel(form) : form;
}

/** Gebiedende wijs met enclitisch reflexief pronomen (lávate, lavémonos, lavaos). */
function reflexiveImperative(person: Person, form: string): string {
  switch (person) {
    case Person.Tu:
    case Person.El:
    case Person.Ellos:
      return accentForEnclitic(form) + reflexivePronounFor(person);
    case Person.Nosotros:
      // form eindigt op -mos: lavemos → lavémonos, vamos → vámonos
      return accentAt(form, form.length - 4).slice(0, -1) + 'nos';
    case Person.Vosotros: {
      // form eindigt op -d: lavad → lavaos, comed → comeos, id → íos
      const bareStem = form.slice(0, -1);
      return bareStem.endsWith('i')
        ? accentAt(bareStem, bareStem.length - 1) + 'os'
        : bareStem + 'os';
    }
    default:
      return form;
  }
}

/** Voeg het reflexieve pronomen op de juiste plek toe. */
function withReflexive(verb: Verb, tenseKey: string, person: Person, form: string): string {
  if (!isReflexive(verb)) return form;
  if (tenseKey === 'gerundio_gerundio') return reflexiveGerundio(form);
  if (tenseKey === 'imperativo_afirmativo') return reflexiveImperative(person, form);
  return `${reflexivePronounFor(person)} ${form}`;
}

/** Map van samengestelde tenseKey → tenseKey van het hulpwerkwoord "haber". */
const COMPOUND_TENSE_MAP: Record<string, string> = {
  indicativo_preterito_perfecto: 'indicativo_presente', // he hablado
  indicativo_preterito_pluscuamperfecto: 'indicativo_preterito_imperfecto', // había hablado
  indicativo_futuro_perfecto: 'indicativo_futuro_simple', // habré hablado
  indicativo_condicional_perfecto: 'indicativo_condicional_simple', // habría hablado
  subjuntivo_presente_perfecto: 'subjuntivo_presente', // haya hablado
  'subjuntivo_preterito_pluscuamperfecto_(-ra)': 'subjuntivo_preterito_imperfecto_ra', // hubiera hablado
  'subjuntivo_preterito_pluscuamperfecto_(-se)': 'subjuntivo_preterito_imperfecto_se', // hubiese hablado
  indicativo_preterito_anterior: 'indicativo_preterito_indefinido', // hube hablado
  // Progresieve tijden: estar + gerundio
  indicativo_presente_progresivo: 'indicativo_presente', // estoy hablando
  indicativo_preterito_imperfecto_progresivo: 'indicativo_preterito_imperfecto', // estaba hablando
  indicativo_futuro_progresivo: 'indicativo_futuro_simple', // estaré hablando
  indicativo_condicional_progresivo: 'indicativo_condicional_simple', // estaría hablando
  subjuntivo_presente_progresivo: 'subjuntivo_presente', // esté hablando
  'subjuntivo_preterito_imperfecto_progresivo_(-ra)': 'subjuntivo_preterito_imperfecto_ra', // estuviera hablando
};

/** Bereken het participio van een regelmatig werkwoord. */
function getParticiple(infinitive: string): string | null {
  // Strip optionele reflexieve 'se' voor participio-berekening (lavarse → lavar → lavado)
  const base = infinitive.endsWith('se') ? infinitive.slice(0, -2) : infinitive;
  const stem = base.slice(0, -2);
  const ending = base.slice(-2);
  if (ending === 'ar') return stem + 'ado';
  if (ending === 'er' || ending === 'ir') return stem + 'ido';
  return null;
}

/** Bereken het gerundio (ook voor de progresieve tijden), inclusief onregelmatige vormen. */
function gerundioFor(verb: Verb): string | null {
  const base = bareInfinitive(verb);
  const stem = base.slice(0, -2);
  const ending = base
    .slice(-2)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (ending === 'ar') return stem + 'ando';
  if (ending !== 'er' && ending !== 'ir') return null;

  const irr = verb.irregularity_type ?? '';
  let gStem = stem;
  if (base === 'ir') return 'yendo';
  if (base === 'poder') return 'pudiendo';
  // freír → friendo, reír → riendo
  if (base.endsWith('eír')) gStem = gStem.slice(0, -1);
  if (irr.includes('e_i') || irr.includes('e_i_gu')) {
    const idx = gStem.lastIndexOf('e');
    if (idx !== -1) gStem = gStem.slice(0, idx) + 'i' + gStem.slice(idx + 1);
  } else if (irr.includes('o_ue')) {
    const idx = gStem.lastIndexOf('o');
    if (idx !== -1) gStem = gStem.slice(0, idx) + 'u' + gStem.slice(idx + 1);
  }
  // -guir-werkwoorden houden de stomme u vóór de -iendo (seguir → siguiendo,
  // distinguir → distinguiendo); de 'u' is geen echte klinkeruitgang.
  if (base.endsWith('guir')) return gStem + 'iendo';
  // Werkwoorden op een klinker krijgen een 'y' tussen stam en -endo
  // (leer → leyendo, traer → trayendo, oír → oyendo).
  if (/[aeiouáéíóú]$/i.test(gStem)) return gStem + 'yendo';
  return gStem + 'iendo';
}

/** Onregelmatige stammen van de tener-/venir-familie (ook met prefix). */
function tenerVenirStem(base: string): { preterite: string; subj: string } | null {
  if (base.endsWith('tener')) {
    const prefix = base.slice(0, -5);
    return { preterite: `${prefix}tuv`, subj: `${prefix}teng` };
  }
  if (base.endsWith('venir')) {
    const prefix = base.slice(0, -5);
    return { preterite: `${prefix}vin`, subj: `${prefix}veng` };
  }
  return null;
}

/** Onregelmatige futuro-stam (ook voor afgeleide werkwoorden: contener → contendr-). */
const FUTURO_STEM_EXACT: Record<string, string> = {
  tener: 'tendr',
  poner: 'pondr',
  salir: 'saldr',
  hacer: 'har',
  poder: 'podr',
  saber: 'sabr',
  querer: 'querr',
  venir: 'vendr',
  decir: 'dir',
  haber: 'habr',
};

function futureStem(base: string): string | undefined {
  const exact = FUTURO_STEM_EXACT[base];
  if (exact) return exact;
  const suffixes: [string, string][] = [
    ['tener', 'tendr'],
    ['venir', 'vendr'],
    ['poner', 'pondr'],
    ['hacer', 'har'],
    ['decir', 'dir'],
    ['poder', 'podr'],
    ['saber', 'sabr'],
    ['querer', 'querr'],
    ['salir', 'saldr'],
    ['haber', 'habr'],
  ];
  for (const [suffix, stem] of suffixes) {
    if (base.endsWith(suffix) && base.length > suffix.length) {
      return base.slice(0, -suffix.length) + stem;
    }
  }
  return undefined;
}

export function tenseKey(mood: string, nameEs: string): string {
  return `${mood}_${nameEs
    .toLowerCase()
    .replace(/ /g, '_')
    .replace(/é/g, 'e')
    .replace(/í/g, 'i')
    .replace(/ó/g, 'o')
    .replace(/ú/g, 'u')}`;
}

export class ConjugationEngine {
  /** irregularity_type → extra 1s-vervoeging (go/zc) of stamverandering */
  conjugate(
    verb: Verb,
    tenseKey: string,
    person: Person
  ): { form: string; explanation: string; formalExplanation: string } | null {
    // 0. Gerundio (onpersoonlijke vorm: -ando/-iendo)
    if (tenseKey === 'gerundio_gerundio') {
      const gerundio = gerundioFor(verb);
      if (!gerundio) return null;
      const form = withReflexive(verb, tenseKey, person, gerundio);
      return {
        form,
        explanation: `Gerundio van "${verb.infinitive}": ${form}.`,
        formalExplanation: 'Onvoltooid deelwoord (-ando voor -ar, -iendo voor -er/-ir).',
      };
    }

    // 0a. Progresieve tijden: estar + gerundio
    const estarTenseKey = COMPOUND_TENSE_MAP[tenseKey];
    if (estarTenseKey && tenseKey.includes('progresivo')) {
      const gerundio = gerundioFor(verb);
      if (!gerundio) return null;
      const estarLookup = lookupIrregular('estar', estarTenseKey, person);
      if (!estarLookup) return null;
      // Reflexieve werkwoorden: voeg het reflexief pronomen toe (lavarse → me estoy lavando)
      const pron = isReflexive(verb) ? `${reflexivePronounFor(person)} ` : '';
      const form = `${pron}${estarLookup.form} ${gerundio}`;
      return {
        form,
        explanation: `Progresieve tijd: "${estarLookup.form}" + gerundio "${gerundio}".`,
        formalExplanation: `${TENSE_RULES[tenseKey] ?? ''}`,
      };
    }

    // 0. Samengestelde tijden: haber + participio
    const haberTenseKey = COMPOUND_TENSE_MAP[tenseKey];
    if (haberTenseKey) {
      const bareInf = verb.infinitive.replace(/se$/, '');
      let participle = getIrregularParticiple(bareInf);
      if (!participle) participle = getParticiple(bareInf);
      if (!participle) return null;
      const haberLookup = lookupIrregular('haber', haberTenseKey, person);
      if (!haberLookup) return null;
      // Reflexieve werkwoorden: voeg het reflexief pronomen toe (lavarse → me he lavado, ...)
      const form = withReflexive(verb, tenseKey, person, `${haberLookup.form} ${participle}`);
      return {
        form,
        explanation: `Samengestelde tijd: "${haberLookup.form}" + participio "${participle}".`,
        formalExplanation: `${TENSE_RULES[tenseKey] ?? ''}`,
      };
    }

    // Futuro simple & Condicional simple: eindingen worden toegevoegd aan de volledige infinitief (niet de stam)
    if (tenseKey === 'indicativo_futuro_simple' || tenseKey === 'indicativo_condicional_simple') {
      const endings = tenseKey === 'indicativo_futuro_simple' ? FUTURO : CONDICIONAL;
      const suffix = endings[person];
      if (suffix === undefined) return null;
      // Onregelmatige stammen voor futuro/condicional (ook bij afgeleide werkwoorden)
      const irregularStem = futureStem(bareInfinitive(verb));
      const base = irregularStem ?? bareInfinitive(verb);
      const form = withReflexive(verb, tenseKey, person, `${base}${suffix}`);
      return {
        form,
        explanation: `${tenseKey === 'indicativo_futuro_simple' ? 'Futuro simple' : 'Condicional simple'}: "${base}" + "${suffix}".${isReflexive(verb) ? ` Reflexief: ${reflexivePronounFor(person)}.` : ''}`,
        formalExplanation: `${TENSE_RULES[tenseKey] ?? ''}`,
      };
    }

    // Subjuntivo futuro: gevormd uit de 3e persoon meervoud van het pretérito indefinido
    if (tenseKey === 'subjuntivo_futuro' || tenseKey === 'subjuntivo_futuro_(-ra)') {
      const base = bareInfinitive(verb);
      // Leid de 3p van het indefinido af via de gewone conjugatie, zodat ook
      // stamveranderingen (pedir → pidieron, dormir → durmieron, seguir →
      // siguieron) hier worden meegenomen.
      const bareVerb: Verb = { ...verb, infinitive: base };
      const preterite3pl =
        this.conjugate(bareVerb, 'indicativo_preterito_indefinido', Person.Ellos)?.form ?? null;
      if (!preterite3pl) return null;
      const stem = preterite3pl.replace(/ron$/, '');
      let bareForm: string;
      switch (person) {
        case Person.Yo:
        case Person.El:
          bareForm = stem + 're';
          break;
        case Person.Tu:
          bareForm = stem + 'res';
          break;
        case Person.Nosotros:
          bareForm = accentLastStemVowel(stem) + 'remos';
          break;
        case Person.Vosotros:
          bareForm = stem + 'reis';
          break;
        case Person.Ellos:
          bareForm = stem + 'ren';
          break;
        default:
          return null;
      }
      const form = withReflexive(verb, tenseKey, person, bareForm);
      return {
        form,
        explanation:
          'Subjuntivo futuro: uit pretérito indefinido 3pl ' + preterite3pl + ' -> ' + form + '.',
        formalExplanation: `${TENSE_RULES[tenseKey] ?? TENSE_RULES['subjuntivo_futuro'] ?? ''}`,
      };
    }

    // 1. Volledig onregelmatige werkwoorden (ser/estar/ir/haber) uit tabellen
    const irrLookup = lookupIrregular(verb.infinitive, tenseKey, person);
    if (irrLookup) {
      return { ...irrLookup, form: withReflexive(verb, tenseKey, person, irrLookup.form) };
    }
    if (verb.irregularity_type === 'fully_irregular') return null; // geen tabel → overslaan

    // Imperativo negativo: "no" + subjuntivo presente
    if (tenseKey === 'imperativo_negativo') {
      if (person === Person.Yo) return null; // imperativo heeft geen 1e persoon
      const subjResult = this.conjugate(verb, 'subjuntivo_presente', person);
      if (!subjResult) return null;
      return {
        form: `no ${subjResult.form}`,
        explanation: `Imperativo negativo: "no" + subjuntivo presente ("${subjResult.form}").`,
        formalExplanation: `${TENSE_RULES['imperativo_negativo'] ?? ''}`,
      };
    }

    // Imperativo afirmativo con pronombre: imperativo tú + enclitisch pronomen (háblame)
    if (tenseKey === 'imperativo_afirmativo_con_pronombre') {
      if (person !== Person.Tu) return null; // alleen tú-vorm
      const impResult = this.conjugate(verb, 'imperativo_afirmativo', person);
      if (!impResult) return null;
      // Bij reflexieve werkwoorden is het enclitische pronomen al het reflexieve
      // pronomen (lavarse → lávate), dus de uitkomst is identiek aan de gewone
      // imperativo. Bij andere werkwoorden plakken we 'me' achteraan.
      const form = isReflexive(verb) ? impResult.form : `${accentForEnclitic(impResult.form)}me`;
      return {
        form,
        explanation: `Imperativo afirmativo con pronombre: "${impResult.form}" + enclitisch "${isReflexive(verb) ? reflexivePronounFor(person) : 'me'}" → "${form}".`,
        formalExplanation: `${TENSE_RULES['imperativo_afirmativo_con_pronombre'] ?? ''}`,
      };
    }

    // Imperativo negativo con pronombre: "no" + pronomen + subjuntivo presente
    if (tenseKey === 'imperativo_negativo_con_pronombre') {
      if (person !== Person.Tu) return null; // alleen tú-vorm
      const subjResult = this.conjugate(verb, 'subjuntivo_presente', person);
      if (!subjResult) return null;
      const pron = isReflexive(verb) ? '' : 'me '; // reflexief pronomen zit al in subjResult.form
      return {
        form: `no ${pron}${subjResult.form}`,
        explanation: `Imperativo negativo con pronombre: "no" + "${pron.trim()}" + subjuntivo presente ("${subjResult.form}").`,
        formalExplanation: `${TENSE_RULES['imperativo_negativo_con_pronombre'] ?? ''}`,
      };
    }

    // reflexieven van ser/estar/ir (serse bestaat niet, maar evt. toekomst)
    const baseInf = bareInfinitive(verb);
    if (baseInf !== verb.infinitive) {
      const reflLookup = lookupIrregular(baseInf, tenseKey, person);
      if (reflLookup) {
        return {
          ...reflLookup,
          form: withReflexive(verb, tenseKey, person, reflLookup.form),
        };
      }
    }
    // Groep bepalen op basis van de werkelijke uitgang (CSV-groep is soms fout,
    // bijv. empezar staat op groep 2 maar eindigt op -ar, reflexieven op 4).
    const inf = baseInf;
    let group = 0;
    if (inf.endsWith('ar')) group = 1;
    else if (inf.endsWith('er')) group = 2;
    else if (inf.endsWith('ir')) group = 3;
    const kind = KIND_BY_VERB_GROUP[group];
    if (!kind) return null;

    const endings = ENDINGS_FOR[tenseKey]?.[kind];
    if (!endings) return null;
    const suffix = endings[person];
    if (suffix === undefined) return null; // bv. imperativo yo

    const change = changeFor(verb.irregularity_type, tenseKey, group);
    const irr = verb.irregularity_type ?? '';
    const tv = tenerVenirStem(inf);
    let stem = inf.slice(0, -2);

    const isYo = person === Person.Yo;
    const noChangePerson = person === Person.Nosotros || person === Person.Vosotros;

    // De tener-/venir-familie heeft twee onregelmatige stammen:
    // pretérito (tuv-/vin-) en subjuntivo/imperativo (teng-/veng-).
    if (tv) {
      if (
        tenseKey === 'indicativo_preterito_indefinido' ||
        tenseKey.startsWith('subjuntivo_preterito_imperfecto')
      ) {
        stem = tv.preterite;
      } else if (
        tenseKey === 'subjuntivo_presente' ||
        tenseKey === 'imperativo_afirmativo' ||
        tenseKey === 'imperativo_negativo'
      ) {
        stem = tv.subj;
        // "ten", "ven", "tened", "venid" gebruiken de gewone stam
        if (
          tenseKey === 'imperativo_afirmativo' &&
          (person === Person.Tu || person === Person.Vosotros)
        ) {
          stem = inf.slice(0, -2);
        }
      }
    }

    // -guir-werkwoorden hebben een eigen stamregel (gu→g vóór a/o, e→i waar van toepassing).
    const gStem = guirStem(inf, tenseKey, person);
    if (gStem !== null) stem = gStem;

    // 1. Stamverandering (e_ie/o_ue/e_i/u_ue/o_u) — niet in nosotros/vosotros.
    // In het pretérito indefinido geldt de e→i/o→u uitsluitend in 3s en 3p.
    const vowelChange =
      change && ['e_ie', 'o_ue', 'e_i', 'u_ue', 'o_u'].includes(change) ? change : undefined;
    if (vowelChange && !tv && gStem === null) {
      const onlyThirdPerson =
        tenseKey === 'indicativo_preterito_indefinido' &&
        (vowelChange === 'e_i' || vowelChange === 'o_u');
      if (onlyThirdPerson ? person === Person.El || person === Person.Ellos : !noChangePerson) {
        stem = applyStemChange(stem, vowelChange, person);
      }
    }

    // go-verben met stem change (tener→tienes, venir→vienes): e_ie in 2s/3s/3p
    // Alleen in de presente; de andere tijden gebruiken de tv-stammen hierboven.
    if (tenseKey === 'indicativo_presente' && GO_WITH_E_IE.has(inf) && !noChangePerson && !isYo) {
      stem = applyStemChange(stem, 'e_ie', person);
    }

    // 2. 1s-afwijkingen: go / zc (combinatie met stamverandering mogelijk)
    let finalSuffix = suffix;
    let explanation = '';
    if (gStem !== null) {
      explanation = `-guirwerkwoord: stam "${stem}" + "${finalSuffix}" (${inf} → ${stem}${finalSuffix}).`;
    } else if (change === 'go' && isYo && tenseKey === 'indicativo_presente') {
      finalSuffix = 'go';
      explanation = `Onregelmatige -go vervoeging in 1e persoon (${verb.infinitive} → ${stem}go).`;
    } else if (
      irr.includes('zc') &&
      isYo &&
      tenseKey === 'indicativo_presente' &&
      /c[eé]r$|cir$/.test(inf)
    ) {
      // z→c: conocer → conozco (stam 'conoc' + z + c)
      stem = stem.slice(0, -1) + 'zc';
      explanation = `z → c voor 1e persoon (${verb.infinitive} → ${stem}o).`;
    } else {
      explanation = explanationFor(
        verb,
        tenseKey,
        person,
        vowelChange ?? change,
        finalSuffix,
        stem
      );
    }

    const formalExplanation =
      `${STEM_CHANGE_RULES[change ?? ''] ?? ''} ${TENSE_RULES[tenseKey] ?? ''}`.trim();
    const form = withReflexive(verb, tenseKey, person, stem + finalSuffix);
    return { form, explanation, formalExplanation };
  }
}

function explanationFor(
  verb: Verb,
  _tense: string,
  person: Person,
  change: StemChangeType | undefined,
  suffix: string,
  stem: string
): string {
  if (change && person !== Person.Nosotros && person !== Person.Vosotros) {
    const map: Record<string, string> = {
      e_ie: `Stamverandering e → ie (${verb.infinitive} → ${stem}${suffix}). Geldt niet voor nosotros/vosotros.`,
      o_ue: `Stamverandering o → ue (${verb.infinitive} → ${stem}${suffix}). Geldt niet voor nosotros/vosotros.`,
      e_i: `Stamverandering e → i (${verb.infinitive} → ${stem}${suffix}). Geldt niet voor nosotros/vosotros.`,
      u_ue: `Stamverandering u → ue (${verb.infinitive} → ${stem}${suffix}). Geldt niet voor nosotros/vosotros.`,
      o_u: `Stamverandering o → u in 3s/3p van de indefinido (${verb.infinitive}).`,
    };
    return map[change] ?? `${verb.infinitive}: stam + ${suffix}.`;
  }
  return `${verb.infinitive}: stam "${stem}" + ${suffix}.`;
}

export function applyStemChange(
  stem: string,
  change: StemChangeType | string,
  _person?: Person
): string {
  // Vervang de LAATSTE klinker in de stam (pensar → piens-o, poder → pued-o, pedir → pid-o)
  const swapVowel = (vowel: string, to: string) => {
    const idx = stem.lastIndexOf(vowel);
    if (idx === -1) return stem;
    return stem.slice(0, idx) + to + stem.slice(idx + 1);
  };
  switch (change) {
    case 'e_ie':
      return swapVowel('e', 'ie');
    case 'e_i':
      return swapVowel('e', 'i');
    case 'o_ue':
      return swapVowel('o', 'ue');
    case 'u_ue':
      return swapVowel('u', 'ue');
    case 'o_u':
      return swapVowel('o', 'u');
    default:
      return stem;
  }
}
